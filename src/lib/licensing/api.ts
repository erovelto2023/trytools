import { NextResponse } from "next/server";
import { dbConnect } from "../mongodb.ts";
import { overLimit } from "../rate-limit.ts";
import { License, LicenseApp, type LicenseDoc } from "./models.ts";
import {
  activationView,
  ensureAppProductId,
  hashAppKey,
  publicLicenseSummary,
  readJsonBody,
} from "./server.ts";
import { normalizeLicenseKey } from "./keys.ts";
import { issueOfflineGrant } from "./offline.ts";
import { resolveLicenseFeatures } from "./plans.ts";
import { getLicenseSettings } from "./settings.ts";
import { logLicenseApiCall } from "./events.ts";
import { dispatchLicenseWebhooks } from "./webhooks.ts";
import {
  LICENSE_LIMITS,
  activateDevice,
  cleanDeviceId,
  cleanDeviceName,
  cleanVersion,
  deactivateDevice,
  transferDevice,
  validateDevice,
  versionAllowed,
  type LicenseActionFailure,
} from "./rules.ts";

const NO_STORE = { "Cache-Control": "no-store" };
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-App-Key",
  "Access-Control-Max-Age": "86400",
};
const MAX_BODY_BYTES = 16_384;
const RATE_LIMIT_PER_MINUTE = 600;

type AppLike = {
  _id: unknown;
  name: string;
  keyHash: string;
  productId?: string;
  version?: string;
};
type LicenseDocLike = LicenseDoc & { _id: unknown };

export function preflight(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: { ...NO_STORE, ...CORS_HEADERS },
  });
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { ...NO_STORE, ...CORS_HEADERS, ...headers },
  });
}

function fail(
  code: string,
  message: string,
  status: number,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {}
): NextResponse {
  return json({ valid: false, code, error: message, ...extra }, status, headers);
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim().slice(0, 80);
  return (request.headers.get("x-real-ip") || "local").slice(0, 80);
}

async function successJson(
  app: AppLike,
  doc: LicenseDocLike,
  deviceId: string,
  now: Date
): Promise<NextResponse> {
  const activations = doc.activations ?? [];
  const activation = activations.find((item) => item.deviceId === deviceId) ?? activations[0];
  const features = await resolveLicenseFeatures(
    doc.appId,
    doc.plan ?? "Standard",
    Array.isArray(doc.features) ? doc.features : []
  );
  const settings = await getLicenseSettings();
  const productId = await ensureAppProductId(app).catch(() => app.productId ?? "");
  const offline = await issueOfflineGrant({
    appKeyHash: app.keyHash,
    license: doc,
    deviceId,
    now,
    productId,
    features,
    versionLimit: doc.versionLimit ?? "",
  }).catch((error) => {
    console.error("[licensing/api offline]", error);
    return null;
  });
  const summary = publicLicenseSummary(app.name, doc, activations, now, {
    features,
    versionLimit: doc.versionLimit ?? "",
    trial: Boolean(doc.isTrial && !doc.trialConvertedAt),
  });
  return json({
    valid: true,
    productId,
    app: { id: productId, name: app.name, version: String(app.version ?? "") },
    license: summary,
    activation: activation ? activationView(activation) : null,
    nextCheckAt: new Date(now.getTime() + settings.checkIntervalHours * 60 * 60 * 1000).toISOString(),
    ...(offline ? { offline } : {}),
  });
}

function actionFailure(outcome: LicenseActionFailure): NextResponse {
  const status =
    outcome.code === "license_revoked" ||
    outcome.code === "license_suspended" ||
    outcome.code === "license_expired" ||
    outcome.code === "version_not_allowed" ||
    outcome.code === "device_not_activated"
      ? 403
      : outcome.code === "seat_limit_reached"
        ? 409
        : 400;
  const extra: Record<string, unknown> = {};
  if (outcome.code === "seat_limit_reached") {
    extra.activationsUsed = outcome.activationsUsed;
    extra.activationsLimit = outcome.activationsLimit;
  }
  return fail(outcome.code, outcome.message, status, extra);
}

type LicenseRequest = {
  body: Record<string, unknown>;
  appKey: string;
  keyNormalized: string;
  version: string;
  ip: string;
};

/** Shared checks for every public licensing call: rate limit, body size, app key, JSON body and license key shape. */
async function readLicenseRequest(request: Request, action: string): Promise<LicenseRequest | NextResponse> {
  const ip = clientIp(request);
  const failed = async (
    code: string,
    message: string,
    status: number,
    extra: Record<string, unknown> = {},
    headers: Record<string, string> = {}
  ) => {
    const response = fail(code, message, status, extra, headers);
    await logLicenseApiCall({ action, ok: false, code, status, ip });
    return response;
  };

  if (overLimit(`licensing:ip:${ip}`, RATE_LIMIT_PER_MINUTE, 60_000)) {
    return failed(
      "rate_limited",
      "Too many license checks. Try again in a minute.",
      429,
      {},
      { "Retry-After": "60" }
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return failed("invalid_request", "The request body is too large.", 413);
  }

  const appKey = (request.headers.get("x-app-key") ?? "").trim();
  if (!appKey) {
    return failed("invalid_app_key", "Send your app key in the X-App-Key header.", 401);
  }

  const body = await readJsonBody(request);
  if (!body) return failed("invalid_request", "Send a JSON object.", 400);

  const rawLicenseKey = typeof body.licenseKey === "string" ? body.licenseKey : "";
  const keyNormalized = normalizeLicenseKey(rawLicenseKey);
  if (keyNormalized.length < 8 || keyNormalized.length > 80) {
    return failed("invalid_request", "Send a valid licenseKey.", 400);
  }

  return { body, appKey, keyNormalized, version: cleanVersion(body.version), ip };
}

type LicenseTarget = { app: AppLike; license: LicenseDocLike; now: Date };

async function resolveLicense(
  appKey: string,
  keyNormalized: string,
  action: string,
  ip: string
): Promise<LicenseTarget | NextResponse> {
  await dbConnect();
  const app = (await LicenseApp.findOne({ keyHash: hashAppKey(appKey) }).lean()) as AppLike | null;
  if (!app) {
    const response = fail("invalid_app_key", "The app key is not valid.", 401);
    await logLicenseApiCall({ action, ok: false, code: "invalid_app_key", status: 401, ip });
    return response;
  }

  const productId = await ensureAppProductId(app).catch(() => app.productId ?? "");
  app.productId = productId;

  const now = new Date();
  const license = (await License.findOne({
    appId: String(app._id),
    keyNormalized,
  }).lean()) as LicenseDocLike | null;
  if (!license) {
    const response = fail("license_not_found", "No license key matches this app.", 404);
    await logLicenseApiCall({
      action,
      ok: false,
      code: "license_not_found",
      status: 404,
      appId: String(app._id),
      ip,
    });
    return response;
  }

  return { app, license, now };
}

type ActionContext = {
  action: string;
  ip: string;
  version: string;
  appId: string;
  licenseId: string;
  deviceId?: string;
};

function webhookData(app: AppLike, doc: LicenseDocLike): Record<string, unknown> {
  return {
    licenseId: String(doc._id),
    appId: String(app._id),
    productId: app.productId ?? "",
    appName: app.name,
    licenseKey: doc.key,
    plan: doc.plan ?? "Standard",
    customerName: doc.customerName ?? "",
    customerEmail: doc.customerEmail ?? "",
    status: doc.status,
    isTrial: Boolean(doc.isTrial),
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
  };
}

async function versionFailure(
  license: LicenseDocLike,
  ctx: ActionContext
): Promise<NextResponse | null> {
  if (versionAllowed(license.versionLimit, ctx.version)) return null;
  const response = fail(
    "version_not_allowed",
    `This license allows versions up to ${license.versionLimit}.`,
    403
  );
  await logLicenseApiCall({
    action: ctx.action,
    ok: false,
    code: "version_not_allowed",
    status: 403,
    appId: ctx.appId,
    licenseId: ctx.licenseId,
    deviceId: ctx.deviceId,
    ip: ctx.ip,
    version: ctx.version,
  });
  return response;
}

async function runActivate(
  app: AppLike,
  license: LicenseDocLike,
  input: { deviceId: string; deviceName: string },
  now: Date,
  ctx: ActionContext
): Promise<NextResponse> {
  let current = license;
  const appId = String(app._id);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const outcome = activateDevice(current, input, now);
    if (!outcome.ok) {
      const response = actionFailure(outcome);
      await logLicenseApiCall({
        action: "activate",
        ok: false,
        code: outcome.code,
        status: response.status,
        appId,
        licenseId: String(current._id),
        deviceId: input.deviceId,
        ip: ctx.ip,
        version: ctx.version,
      });
      return response;
    }

    let updated: LicenseDocLike | null;
    if (outcome.reused) {
      updated = (await License.findOneAndUpdate(
        {
          _id: current._id,
          appId,
          status: "active",
          "activations.deviceId": input.deviceId,
          $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
        },
        {
          $set: {
            "activations.$.deviceName": outcome.activation.deviceName,
            "activations.$.lastSeenAt": now,
            lastValidatedAt: now,
          },
        },
        { new: true }
      ).lean()) as LicenseDocLike | null;
    } else {
      updated = (await License.findOneAndUpdate(
        {
          _id: current._id,
          appId,
          status: "active",
          "activations.deviceId": { $ne: input.deviceId },
          $expr: { $lt: [{ $size: { $ifNull: ["$activations", []] } }, "$maxDevices"] },
          $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
        },
        {
          $push: { activations: outcome.activation },
          $set: { lastValidatedAt: now },
        },
        { new: true }
      ).lean()) as LicenseDocLike | null;
    }

    if (updated) {
      const response = await successJson(app, updated, input.deviceId, now);
      await logLicenseApiCall({
        action: "activate",
        ok: true,
        code: "ok",
        status: 200,
        appId,
        licenseId: String(updated._id),
        deviceId: input.deviceId,
        ip: ctx.ip,
        version: ctx.version,
      });
      void dispatchLicenseWebhooks("license.activated", {
        ...webhookData(app, updated),
        deviceId: input.deviceId,
        deviceName: input.deviceName,
      });
      return response;
    }

    const fresh = (await License.findOne({ _id: current._id, appId }).lean()) as LicenseDocLike | null;
    if (!fresh) {
      const response = fail("license_not_found", "No license key matches this app.", 404);
      await logLicenseApiCall({
        action: "activate",
        ok: false,
        code: "license_not_found",
        status: 404,
        appId,
        ip: ctx.ip,
        version: ctx.version,
      });
      return response;
    }
    current = fresh;
  }

  const response = fail("server_error", "Could not update the license. Try again.", 500);
  await logLicenseApiCall({
    action: "activate",
    ok: false,
    code: "server_error",
    status: 500,
    appId,
    licenseId: String(current._id),
    deviceId: input.deviceId,
    ip: ctx.ip,
    version: ctx.version,
  });
  return response;
}

async function runValidate(
  app: AppLike,
  license: LicenseDocLike,
  deviceId: string,
  now: Date,
  ctx: ActionContext
): Promise<NextResponse> {
  let current = license;
  const appId = String(app._id);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const outcome = validateDevice(current, deviceId, now);
    if (!outcome.ok) {
      const response = actionFailure(outcome);
      await logLicenseApiCall({
        action: "validate",
        ok: false,
        code: outcome.code,
        status: response.status,
        appId,
        licenseId: String(current._id),
        deviceId,
        ip: ctx.ip,
        version: ctx.version,
      });
      return response;
    }

    const updated = (await License.findOneAndUpdate(
      {
        _id: current._id,
        appId,
        status: "active",
        "activations.deviceId": deviceId,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      },
      {
        $set: {
          "activations.$.lastSeenAt": now,
          lastValidatedAt: now,
        },
      },
      { new: true }
    ).lean()) as LicenseDocLike | null;

    if (updated) {
      const response = await successJson(app, updated, deviceId, now);
      await logLicenseApiCall({
        action: "validate",
        ok: true,
        code: "ok",
        status: 200,
        appId,
        licenseId: String(updated._id),
        deviceId,
        ip: ctx.ip,
        version: ctx.version,
      });
      return response;
    }

    const fresh = (await License.findOne({ _id: current._id, appId }).lean()) as LicenseDocLike | null;
    if (!fresh) {
      const response = fail("license_not_found", "No license key matches this app.", 404);
      await logLicenseApiCall({
        action: "validate",
        ok: false,
        code: "license_not_found",
        status: 404,
        appId,
        ip: ctx.ip,
        version: ctx.version,
      });
      return response;
    }
    current = fresh;
  }

  const response = fail("server_error", "Could not update the license. Try again.", 500);
  await logLicenseApiCall({
    action: "validate",
    ok: false,
    code: "server_error",
    status: 500,
    appId,
    licenseId: String(current._id),
    deviceId,
    ip: ctx.ip,
    version: ctx.version,
  });
  return response;
}

async function runDeactivate(
  app: AppLike,
  license: LicenseDocLike,
  deviceId: string,
  now: Date,
  ctx: ActionContext
): Promise<NextResponse> {
  const result = deactivateDevice(license, deviceId);
  if (!result.removed) {
    const response = fail(
      "device_not_activated",
      "This device is not active for this license.",
      403
    );
    await logLicenseApiCall({
      action: "deactivate",
      ok: false,
      code: "device_not_activated",
      status: 403,
      appId: String(app._id),
      licenseId: String(license._id),
      deviceId,
      ip: ctx.ip,
      version: ctx.version,
    });
    return response;
  }

  const updated = (await License.findOneAndUpdate(
    { _id: license._id, appId: String(app._id) },
    { $pull: { activations: { deviceId } } },
    { new: true }
  ).lean()) as LicenseDocLike | null;
  if (!updated) {
    const response = fail("license_not_found", "No license key matches this app.", 404);
    await logLicenseApiCall({
      action: "deactivate",
      ok: false,
      code: "license_not_found",
      status: 404,
      appId: String(app._id),
      licenseId: String(license._id),
      ip: ctx.ip,
      version: ctx.version,
    });
    return response;
  }

  const features = await resolveLicenseFeatures(
    updated.appId,
    updated.plan ?? "Standard",
    Array.isArray(updated.features) ? updated.features : []
  );
  const response = json({
    ok: true,
    deactivated: true,
    deviceId,
    license: publicLicenseSummary(app.name, updated, updated.activations ?? [], now, {
      features,
      versionLimit: updated.versionLimit ?? "",
      trial: Boolean(updated.isTrial && !updated.trialConvertedAt),
    }),
  });
  await logLicenseApiCall({
    action: "deactivate",
    ok: true,
    code: "ok",
    status: 200,
    appId: String(app._id),
    licenseId: String(updated._id),
    deviceId,
    ip: ctx.ip,
    version: ctx.version,
  });
  void dispatchLicenseWebhooks("license.deactivated", {
    ...webhookData(app, updated),
    deviceId,
  });
  return response;
}

async function runTransfer(
  app: AppLike,
  license: LicenseDocLike,
  input: { fromDeviceId: string; toDeviceId: string; deviceName: string },
  now: Date,
  ctx: ActionContext
): Promise<NextResponse> {
  let current = license;
  const appId = String(app._id);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const outcome = transferDevice(current, input, now);
    if (!outcome.ok) {
      const response = actionFailure(outcome);
      await logLicenseApiCall({
        action: "transfer",
        ok: false,
        code: outcome.code,
        status: response.status,
        appId,
        licenseId: String(current._id),
        deviceId: input.toDeviceId,
        ip: ctx.ip,
        version: ctx.version,
      });
      return response;
    }

    const updated = (await License.findOneAndUpdate(
      {
        _id: current._id,
        appId,
        status: "active",
        "activations.deviceId": input.fromDeviceId,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      },
      { $set: { activations: outcome.activations, lastValidatedAt: now } },
      { new: true }
    ).lean()) as LicenseDocLike | null;

    if (updated) {
      const response = await successJson(app, updated, input.toDeviceId, now);
      await logLicenseApiCall({
        action: "transfer",
        ok: true,
        code: "ok",
        status: 200,
        appId,
        licenseId: String(updated._id),
        deviceId: input.toDeviceId,
        ip: ctx.ip,
        version: ctx.version,
      });
      void dispatchLicenseWebhooks("license.transferred", {
        ...webhookData(app, updated),
        fromDeviceId: outcome.removedDeviceId,
        toDeviceId: input.toDeviceId,
        deviceName: input.deviceName,
      });
      return response;
    }

    const fresh = (await License.findOne({ _id: current._id, appId }).lean()) as LicenseDocLike | null;
    if (!fresh) {
      const response = fail("license_not_found", "No license key matches this app.", 404);
      await logLicenseApiCall({
        action: "transfer",
        ok: false,
        code: "license_not_found",
        status: 404,
        appId,
        ip: ctx.ip,
        version: ctx.version,
      });
      return response;
    }
    current = fresh;
  }

  const response = fail("server_error", "Could not update the license. Try again.", 500);
  await logLicenseApiCall({
    action: "transfer",
    ok: false,
    code: "server_error",
    status: 500,
    appId,
    licenseId: String(current._id),
    deviceId: input.toDeviceId,
    ip: ctx.ip,
    version: ctx.version,
  });
  return response;
}

export async function handleLicenseStatus(request: Request): Promise<NextResponse> {
  try {
    const parsed = await readLicenseRequest(request, "status");
    if (parsed instanceof NextResponse) return parsed;

    const target = await resolveLicense(parsed.appKey, parsed.keyNormalized, "status", parsed.ip);
    if (target instanceof NextResponse) return target;

    const { app, license, now } = target;
    const activations = license.activations ?? [];
    const features = await resolveLicenseFeatures(
      license.appId,
      license.plan ?? "Standard",
      Array.isArray(license.features) ? license.features : []
    );
    const summary = publicLicenseSummary(app.name, license, activations, now, {
      features,
      versionLimit: license.versionLimit ?? "",
      trial: Boolean(license.isTrial && !license.trialConvertedAt),
    });
    const productId = app.productId ?? "";
    const valid = summary.status === "active";
    await logLicenseApiCall({
      action: "status",
      ok: valid,
      code: valid ? "ok" : `license_${summary.status}`,
      status: 200,
      appId: String(app._id),
      licenseId: String(license._id),
      ip: parsed.ip,
      version: parsed.version,
    });
    return json({
      valid,
      productId,
      app: { id: productId, name: app.name, version: String(app.version ?? "") },
      license: summary,
      versionAllowed: versionAllowed(license.versionLimit, parsed.version),
      devices: activations.map(activationView),
    });
  } catch (error) {
    console.error("[licensing/api status]", error);
    await logLicenseApiCall({ action: "status", ok: false, code: "server_error", status: 500 });
    return fail("server_error", "The licensing server could not complete this request.", 500);
  }
}

export async function handleLicenseAction(
  request: Request,
  action: "activate" | "validate" | "deactivate" | "transfer"
): Promise<NextResponse> {
  try {
    const parsed = await readLicenseRequest(request, action);
    if (parsed instanceof NextResponse) return parsed;

    const rawDeviceId =
      typeof parsed.body.deviceId === "string" || typeof parsed.body.deviceId === "number"
        ? String(parsed.body.deviceId)
        : "";
    const deviceId = cleanDeviceId(rawDeviceId);
    if (!deviceId || rawDeviceId.trim().length > LICENSE_LIMITS.deviceId) {
      const response = fail(
        "invalid_request",
        `Send a deviceId that is 1 to ${LICENSE_LIMITS.deviceId} characters long.`,
        400
      );
      await logLicenseApiCall({
        action,
        ok: false,
        code: "invalid_request",
        status: 400,
        ip: parsed.ip,
        version: parsed.version,
      });
      return response;
    }

    const rawFrom =
      typeof parsed.body.fromDeviceId === "string" || typeof parsed.body.fromDeviceId === "number"
        ? String(parsed.body.fromDeviceId)
        : "";
    const fromDeviceId = cleanDeviceId(rawFrom);
    if (action === "transfer") {
      if (!fromDeviceId || rawFrom.trim().length > LICENSE_LIMITS.deviceId) {
        const response = fail(
          "invalid_request",
          "Send the old device id in fromDeviceId.",
          400
        );
        await logLicenseApiCall({
          action,
          ok: false,
          code: "invalid_request",
          status: 400,
          ip: parsed.ip,
          version: parsed.version,
        });
        return response;
      }
      if (fromDeviceId === deviceId) {
        const response = fail(
          "invalid_request",
          "The old device and the new device must be different.",
          400
        );
        await logLicenseApiCall({
          action,
          ok: false,
          code: "invalid_request",
          status: 400,
          deviceId,
          ip: parsed.ip,
          version: parsed.version,
        });
        return response;
      }
    }

    const target = await resolveLicense(parsed.appKey, parsed.keyNormalized, action, parsed.ip);
    if (target instanceof NextResponse) return target;

    const { app, license, now } = target;
    const ctx: ActionContext = {
      action,
      ip: parsed.ip,
      version: parsed.version,
      appId: String(app._id),
      licenseId: String(license._id),
      deviceId,
    };
    const blockedVersion = await versionFailure(license, ctx);
    if (blockedVersion) return blockedVersion;

    if (action === "activate") {
      return await runActivate(
        app,
        license,
        { deviceId, deviceName: cleanDeviceName(parsed.body.deviceName) },
        now,
        ctx
      );
    }
    if (action === "validate") {
      return await runValidate(app, license, deviceId, now, ctx);
    }
    if (action === "transfer") {
      return await runTransfer(
        app,
        license,
        {
          fromDeviceId,
          toDeviceId: deviceId,
          deviceName: cleanDeviceName(parsed.body.deviceName),
        },
        now,
        ctx
      );
    }
    return await runDeactivate(app, license, deviceId, now, ctx);
  } catch (error) {
    console.error("[licensing/api]", error);
    await logLicenseApiCall({ action, ok: false, code: "server_error", status: 500 });
    return fail("server_error", "The licensing server could not complete this request.", 500);
  }
}
