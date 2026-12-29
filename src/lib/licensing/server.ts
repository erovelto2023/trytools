import { createHash, randomBytes, randomInt } from "node:crypto";
import { User } from "../models.ts";
import { License, LicenseApp, type LicenseAppDoc, type LicenseDoc } from "./models.ts";
import { APP_KEY_PREFIX, generateLicenseKey, normalizeLicenseKey } from "./keys.ts";
import {
  LICENSE_LIMITS,
  cleanDeviceId,
  licenseState,
  parseLicensePatch,
  type LicenseActivationData,
  type LicenseSource,
  type LicenseSubscriptionData,
} from "./rules.ts";
import type { LicenseActivationView, LicenseAppView, LicenseView } from "./types.ts";

type AppDocLike = LicenseAppDoc & { _id: unknown };
type LicenseDocLike = LicenseDoc & { _id: unknown };
type CountPair = { licenseCount: number; activationCount: number };

export function hashAppKey(rawKey: string): string {
  return createHash("sha256").update(rawKey, "utf8").digest("hex");
}

export function newAppKey(): { key: string; hash: string; hint: string } {
  const key = `${APP_KEY_PREFIX}${randomBytes(24).toString("base64url")}`;
  return {
    key,
    hash: hashAppKey(key),
    hint: `${key.slice(0, 12)}…${key.slice(-4)}`,
  };
}

export function newProductId(): string {
  return `prd_${randomBytes(5).toString("hex")}`;
}

/** Gives a legacy app record a stable public product id. */
export async function ensureAppProductId(app: { _id: unknown; productId?: string }): Promise<string> {
  if (typeof app.productId === "string" && app.productId) return app.productId;
  const productId = newProductId();
  await LicenseApp.updateOne(
    { _id: app._id, $or: [{ productId: { $exists: false } }, { productId: "" }] },
    { $set: { productId } }
  ).exec();
  app.productId = productId;
  return productId;
}

function generateLicenseKeys(prefix: string, quantity: number): string[] {
  const keys: string[] = [];
  for (let index = 0; index < quantity; index += 1) {
    keys.push(generateLicenseKey(prefix, (max) => randomInt(max)));
  }
  return keys;
}

function isoOrNull(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isoRequired(value: Date | string | null | undefined): string {
  return isoOrNull(value) ?? new Date(0).toISOString();
}

export function activationView(activation: LicenseActivationData): LicenseActivationView {
  return {
    deviceId: activation.deviceId,
    deviceName: activation.deviceName ?? "",
    activatedAt: isoRequired(activation.activatedAt),
    lastSeenAt: isoRequired(activation.lastSeenAt),
  };
}

export function appView(
  doc: AppDocLike,
  counts: CountPair = { licenseCount: 0, activationCount: 0 }
): LicenseAppView {
  return {
    id: String(doc._id),
    productId: doc.productId ?? "",
    name: doc.name,
    description: doc.description ?? "",
    version: doc.version ?? "1.0.0",
    keyPrefix: doc.keyPrefix,
    defaultMaxDevices: doc.defaultMaxDevices ?? 1,
    keyHint: doc.keyHint ?? "",
    keyCreatedAt: isoRequired(doc.keyCreatedAt ?? doc.createdAt),
    marketplaceProductId: doc.marketplaceProductId ?? "",
    features: Array.isArray(doc.features)
      ? doc.features.map((item) => ({
          key: String(item.key ?? ""),
          name: String(item.name ?? item.key ?? ""),
          description: String(item.description ?? ""),
        }))
      : [],
    licenseCount: counts.licenseCount,
    activationCount: counts.activationCount,
    createdAt: isoRequired(doc.createdAt),
    updatedAt: isoRequired(doc.updatedAt),
  };
}

export function licenseView(doc: LicenseDocLike, now: Date = new Date()): LicenseView {
  const activations = (doc.activations ?? []).map(activationView);
  const subscription = doc.subscription && typeof doc.subscription === "object"
    ? {
        status:
          doc.subscription.status === "canceled" || doc.subscription.status === "past_due"
            ? doc.subscription.status
            : ("active" as const),
        interval: doc.subscription.interval === "year" ? ("year" as const) : ("month" as const),
        priceCents: Number(doc.subscription.priceCents) || 0,
        currency: String(doc.subscription.currency ?? "USD"),
        renewsAt: isoOrNull(doc.subscription.renewsAt),
      }
    : null;

  return {
    id: String(doc._id),
    appId: doc.appId,
    key: doc.key,
    plan: doc.plan ?? "Standard",
    customerName: doc.customerName ?? "",
    customerEmail: doc.customerEmail ?? "",
    maxDevices: doc.maxDevices ?? 1,
    expiresAt: isoOrNull(doc.expiresAt),
    status: licenseState(doc, now),
    notes: doc.notes ?? "",
    activations,
    activationsUsed: activations.length,
    lastValidatedAt: isoOrNull(doc.lastValidatedAt),
    buyerUserId: doc.buyerUserId ?? "",
    orderId: doc.orderId ?? "",
    orderNumber: doc.orderNumber ?? "",
    source: doc.source ?? "manual",
    isTrial: Boolean(doc.isTrial),
    trialConvertedAt: isoOrNull(doc.trialConvertedAt),
    versionLimit: String(doc.versionLimit ?? ""),
    features: Array.isArray(doc.features) ? doc.features.map(String) : [],
    subscription,
    createdAt: isoRequired(doc.createdAt),
    updatedAt: isoRequired(doc.updatedAt),
  };
}

export function publicLicenseSummary(
  appName: string,
  doc: LicenseDocLike,
  activations: LicenseActivationData[],
  now: Date,
  extra: { features?: string[]; versionLimit?: string; trial?: boolean } = {}
): {
  app: string;
  key: string;
  plan: string;
  customerName: string;
  expiresAt: string | null;
  activationsUsed: number;
  activationsLimit: number;
  status: "active" | "revoked" | "suspended" | "expired";
  features: string[];
  versionLimit: string;
  trial: boolean;
} {
  return {
    app: appName,
    key: doc.key,
    plan: doc.plan ?? "Standard",
    customerName: doc.customerName ?? "",
    expiresAt: isoOrNull(doc.expiresAt),
    activationsUsed: activations.length,
    activationsLimit: doc.maxDevices ?? 1,
    status: licenseState(doc, now),
    features: Array.isArray(extra.features) ? extra.features : [],
    versionLimit: String(extra.versionLimit ?? ""),
    trial: Boolean(extra.trial),
  };
}

export async function countsForApps(appIds: string[]): Promise<Map<string, CountPair>> {
  const map = new Map<string, CountPair>();
  if (appIds.length === 0) return map;

  const rows = await License.aggregate<{
    _id: string;
    licenseCount: number;
    activationCount: number;
  }>([
    { $match: { appId: { $in: appIds } } },
    {
      $group: {
        _id: "$appId",
        licenseCount: { $sum: 1 },
        activationCount: { $sum: { $size: { $ifNull: ["$activations", []] } } },
      },
    },
  ]);

  for (const row of rows) {
    map.set(row._id, {
      licenseCount: row.licenseCount,
      activationCount: row.activationCount,
    });
  }
  return map;
}

export async function appViewWithCounts(doc: AppDocLike): Promise<LicenseAppView> {
  const id = String(doc._id);
  const counts = await countsForApps([id]);
  return appView(doc, counts.get(id) ?? { licenseCount: 0, activationCount: 0 });
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Reads the `deviceId` query value used when a device is removed from a license. */
export function deviceIdFromQuery(request: Request): string {
  const raw = new URL(request.url).searchParams.get("deviceId") ?? "";
  const deviceId = cleanDeviceId(raw);
  return deviceId && raw.trim().length <= LICENSE_LIMITS.deviceId ? deviceId : "";
}

/** Removes one device from the license that matches the filter. */
export async function pullDevice(
  filter: Record<string, unknown>,
  deviceId: string
): Promise<{ license: LicenseView; removed: boolean } | null> {
  const current = await License.findOne(filter).lean();
  if (!current) return null;

  const removed = (current.activations ?? []).some((activation) => activation.deviceId === deviceId);
  const updated = await License.findOneAndUpdate(
    filter,
    { $pull: { activations: { deviceId } } },
    { new: true }
  ).lean();
  if (!updated) return null;

  return { license: licenseView(updated), removed };
}

type NewLicenseFields = {
  userId: string;
  appId: string;
  plan: string;
  customerName: string;
  customerEmail: string;
  maxDevices: number;
  expiresAt: Date | null;
  notes: string;
  /** Resolved from customerEmail when left undefined. */
  buyerUserId?: string;
  orderId?: string;
  orderNumber?: string;
  source?: LicenseSource;
  isTrial?: boolean;
  versionLimit?: string;
  features?: string[];
  subscription?: LicenseSubscriptionData | null;
};

/** Makes `quantity` unique license keys for an app and stores them. Returns null if keys cannot be made unique. */
export async function insertLicenseKeys(
  prefix: string,
  quantity: number,
  fields: NewLicenseFields
): Promise<LicenseDocLike[] | null> {
  let buyerUserId = fields.buyerUserId;
  if (buyerUserId === undefined) {
    buyerUserId = "";
    const email = fields.customerEmail.trim().toLowerCase();
    if (email) {
      const buyer = await User.findOne({ email }).select("_id").lean();
      if (buyer?._id) buyerUserId = String(buyer._id);
    }
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const keys = generateLicenseKeys(prefix, quantity);
    const normalized = keys.map((key) => normalizeLicenseKey(key));
    if (await License.exists({ keyNormalized: { $in: normalized } })) continue;

    const docs = keys.map((key, index) => ({
      userId: fields.userId,
      buyerUserId,
      orderId: fields.orderId ?? "",
      orderNumber: fields.orderNumber ?? "",
      source: fields.source ?? "manual",
      appId: fields.appId,
      key,
      keyNormalized: normalized[index],
      plan: fields.plan,
      customerName: fields.customerName,
      customerEmail: fields.customerEmail,
      maxDevices: fields.maxDevices,
      expiresAt: fields.expiresAt,
      status: "active" as const,
      notes: fields.notes,
      activations: [],
      revokedAt: null,
      suspendedAt: null,
      lastValidatedAt: null,
      isTrial: Boolean(fields.isTrial),
      trialConvertedAt: null,
      versionLimit: fields.versionLimit ?? "",
      features: Array.isArray(fields.features) ? fields.features : [],
      subscription: fields.subscription ?? null,
    }));

    try {
      const created = await License.insertMany(docs);
      return created as unknown as LicenseDocLike[];
    } catch (error) {
      if ((error as { code?: number }).code === 11000) continue;
      throw error;
    }
  }
  return null;
}

type LicensePatchResult =
  | { ok: true; license: LicenseView }
  | { ok: false; status: number; error: string };

/** Applies validated license edits to the first license that matches the filter. */
export async function patchLicense(
  filter: Record<string, unknown>,
  body: Record<string, unknown>
): Promise<LicensePatchResult> {
  const parsed = parseLicensePatch(body);
  if (!parsed.ok) return { ok: false, status: 400, error: parsed.message };

  const current = await License.findOne(filter).lean();
  if (!current) return { ok: false, status: 404, error: "License not found." };

  const activeDevices = current.activations?.length ?? 0;
  if (parsed.value.maxDevices !== undefined && parsed.value.maxDevices < activeDevices) {
    return {
      ok: false,
      status: 400,
      error: `This license has ${activeDevices} active ${
        activeDevices === 1 ? "device" : "devices"
      }. Remove devices before lowering the limit to ${parsed.value.maxDevices}.`,
    };
  }

  const { convertTrial, ...stored } = parsed.value;
  const updates: Record<string, unknown> = { ...stored };
  if (convertTrial) {
    if (!current.isTrial) {
      return { ok: false, status: 400, error: "This license is not a trial." };
    }
    if (!current.trialConvertedAt) updates.trialConvertedAt = new Date();
  }
  if (parsed.value.status !== undefined) {
    updates.revokedAt = parsed.value.status === "revoked" ? new Date() : null;
    updates.suspendedAt = parsed.value.status === "suspended" ? new Date() : null;
  }
  if (parsed.value.features !== undefined) {
    const app = await LicenseApp.findById(current.appId).select("features").lean();
    const allowed = new Set(
      Array.isArray(app?.features) ? app!.features.map((item) => String(item.key ?? "")) : []
    );
    updates.features = parsed.value.features.filter((key) => allowed.has(key));
  }
  if (parsed.value.customerEmail !== undefined) {
    const email = parsed.value.customerEmail;
    if (email) {
      const buyer = await User.findOne({ email }).select("_id").lean();
      updates.buyerUserId = buyer?._id
        ? String(buyer._id)
        : current.orderId
          ? current.buyerUserId ?? ""
          : "";
    } else {
      updates.buyerUserId = current.orderId ? current.buyerUserId ?? "" : "";
    }
  }

  const updated = await License.findOneAndUpdate(filter, { $set: updates }, { new: true }).lean();
  if (!updated) return { ok: false, status: 404, error: "License not found." };
  return { ok: true, license: licenseView(updated) };
}
