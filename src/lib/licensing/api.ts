import { NextResponse } from "next/server";
import { dbConnect } from "../mongodb.ts";
import { overLimit } from "../rate-limit.ts";
import { License, LicenseApp, type LicenseDoc } from "./models.ts";
import {
  activationView,
  hashAppKey,
  publicLicenseSummary,
  readJsonBody,
} from "./server.ts";
import { normalizeLicenseKey } from "./keys.ts";
import { issueOfflineGrant } from "./offline.ts";
import {
  LICENSE_LIMITS,
  activateDevice,
  cleanDeviceId,
  cleanDeviceName,
  deactivateDevice,
  validateDevice,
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

type AppLike = { _id: unknown; name: string; keyHash: string };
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
  const offline = await issueOfflineGrant({
    appKeyHash: app.keyHash,
    license: doc,
    deviceId,
    now,
  }).catch((error) => {
    console.error("[licensing/api offline]", error);
    return null;
  });
  return json({
    valid: true,
    license: publicLicenseSummary(app.name, doc, activations, now),
    activation: activation ? activationView(activation) : null,
    ...(offline ? { offline } : {}),
  });
}

function actionFailure(outcome: LicenseActionFailure): NextResponse {
  const status =
    outcome.code === "license_revoked" ||
    outcome.code === "license_expired" ||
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
};

/** Shared checks for every public licensing call: rate limit, body size, app key, JSON body and license key shape. */
async function readLicenseRequest(request: Request): Promise<LicenseRequest | NextResponse> {
  const ip = clientIp(request);
  if (overLimit(`licensing:ip:${ip}`, RATE_LIMIT_PER_MINUTE, 60_000)) {
    return fail(
      "rate_limited",
      "Too many license checks. Try again in a minute.",
      429,
      {},
      { "Retry-After": "60" }
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return fail("invalid_request", "The request body is too large.", 413);
  }

  const appKey = (request.headers.get("x-app-key") ?? "").trim();
  if (!appKey) {
    return fail("invalid_app_key", "Send your app key in the X-App-Key header.", 401);
  }

  const body = await readJsonBody(request);
  if (!body) return fail("invalid_request", "Send a JSON object.", 400);

  const rawLicenseKey = typeof body.licenseKey === "string" ? body.licenseKey : "";
  const keyNormalized = normalizeLicenseKey(rawLicenseKey);
  if (keyNormalized.length < 8 || keyNormalized.length > 80) {
    return fail("invalid_request", "Send a valid licenseKey.", 400);
  }

  return { body, appKey, keyNormalized };
}

type LicenseTarget = { app: AppLike; license: LicenseDocLike; now: Date };

async function resolveLicense(
  appKey: string,
  keyNormalized: string
): Promise<LicenseTarget | NextResponse> {
  await dbConnect();
  const app = await LicenseApp.findOne({ keyHash: hashAppKey(appKey) }).lean();
  if (!app) return fail("invalid_app_key", "The app key is not valid.", 401);

  const now = new Date();
  const license = await License.findOne({
    appId: String(app._id),
    keyNormalized,
  }).lean();
  if (!license) return fail("license_not_found", "No license key matches this app.", 404);

  return { app, license, now };
}

async function runActivate(
  app: AppLike,
  license: LicenseDocLike,
  input: { deviceId: string; deviceName: string },
  now: Date
): Promise<NextResponse> {
  let current = license;
  const appId = String(app._id);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const outcome = activateDevice(current, input, now);
    if (!outcome.ok) return actionFailure(outcome);

    let updated: LicenseDocLike | null;
    if (outcome.reused) {
      updated = await License.findOneAndUpdate(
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
      ).lean();
    } else {
      updated = await License.findOneAndUpdate(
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
      ).lean();
    }

    if (updated) return successJson(app, updated, input.deviceId, now);

    const fresh = await License.findOne({ _id: current._id, appId }).lean();
    if (!fresh) return fail("license_not_found", "No license key matches this app.", 404);
    current = fresh;
  }

  return fail("server_error", "Could not update the license. Try again.", 500);
}

async function runValidate(
  app: AppLike,
  license: LicenseDocLike,
  deviceId: string,
  now: Date
): Promise<NextResponse> {
  let current = license;
  const appId = String(app._id);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const outcome = validateDevice(current, deviceId, now);
    if (!outcome.ok) return actionFailure(outcome);

    const updated = await License.findOneAndUpdate(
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
    ).lean();

    if (updated) return successJson(app, updated, deviceId, now);

    const fresh = await License.findOne({ _id: current._id, appId }).lean();
    if (!fresh) return fail("license_not_found", "No license key matches this app.", 404);
    current = fresh;
  }

  return fail("server_error", "Could not update the license. Try again.", 500);
}

async function runDeactivate(
  app: AppLike,
  license: LicenseDocLike,
  deviceId: string,
  now: Date
): Promise<NextResponse> {
  const result = deactivateDevice(license, deviceId);
  if (!result.removed) {
    return fail(
      "device_not_activated",
      "This device is not active for this license.",
      403
    );
  }

  const updated = await License.findOneAndUpdate(
    { _id: license._id, appId: String(app._id) },
    { $pull: { activations: { deviceId } } },
    { new: true }
  ).lean();
  if (!updated) return fail("license_not_found", "No license key matches this app.", 404);

  return json({
    ok: true,
    deactivated: true,
    deviceId,
    license: publicLicenseSummary(app.name, updated, updated.activations ?? [], now),
  });
}

export async function handleLicenseStatus(request: Request): Promise<NextResponse> {
  try {
    const parsed = await readLicenseRequest(request);
    if (parsed instanceof NextResponse) return parsed;

    const target = await resolveLicense(parsed.appKey, parsed.keyNormalized);
    if (target instanceof NextResponse) return target;

    const { app, license, now } = target;
    const activations = license.activations ?? [];
    const summary = publicLicenseSummary(app.name, license, activations, now);
    return json({
      valid: summary.status === "active",
      app: { name: app.name },
      license: summary,
      devices: activations.map(activationView),
    });
  } catch (error) {
    console.error("[licensing/api status]", error);
    return fail("server_error", "The licensing server could not complete this request.", 500);
  }
}

export async function handleLicenseAction(
  request: Request,
  action: "activate" | "validate" | "deactivate"
): Promise<NextResponse> {
  try {
    const parsed = await readLicenseRequest(request);
    if (parsed instanceof NextResponse) return parsed;

    const rawDeviceId =
      typeof parsed.body.deviceId === "string" || typeof parsed.body.deviceId === "number"
        ? String(parsed.body.deviceId)
        : "";
    const deviceId = cleanDeviceId(rawDeviceId);
    if (!deviceId || rawDeviceId.trim().length > LICENSE_LIMITS.deviceId) {
      return fail(
        "invalid_request",
        `Send a deviceId that is 1 to ${LICENSE_LIMITS.deviceId} characters long.`,
        400
      );
    }

    const target = await resolveLicense(parsed.appKey, parsed.keyNormalized);
    if (target instanceof NextResponse) return target;

    const { app, license, now } = target;
    if (action === "activate") {
      return await runActivate(
        app,
        license,
        { deviceId, deviceName: cleanDeviceName(parsed.body.deviceName) },
        now
      );
    }
    if (action === "validate") {
      return await runValidate(app, license, deviceId, now);
    }
    return await runDeactivate(app, license, deviceId, now);
  } catch (error) {
    console.error("[licensing/api]", error);
    return fail("server_error", "The licensing server could not complete this request.", 500);
  }
}
