import { License, LicenseApp, type LicenseDoc } from "./models.ts";
import { LICENSE_LIMITS, licenseState } from "./rules.ts";
import { insertLicenseKeys, licenseView } from "./server.ts";
import type { BuyerLicenseView } from "./types.ts";
import { MarketplaceProduct } from "../marketplace/models.ts";
import { effectivePriceCents } from "../marketplace/core.ts";

type Lean = Record<string, any>;

type LicenseAppLean = {
  _id: unknown;
  name: string;
  keyPrefix: string;
  defaultMaxDevices: number;
  userId: string;
  marketplaceProductId: string;
};

type OrderForLicenses = {
  _id?: unknown;
  id?: string;
  orderNumber?: string;
  userId?: string;
  email?: string;
  name?: string;
  totalCents?: number;
  items?: Array<{ productId?: unknown; quantity?: number }>;
};

function orderIdOf(order: OrderForLicenses): string {
  return String(order._id ?? order.id ?? "");
}

function sourceFor(order: OrderForLicenses): "purchase" | "free" {
  return (Number(order.totalCents) || 0) === 0 ? "free" : "purchase";
}

/**
 * Creates the license keys for a paid order. Each marketplace product that is
 * linked to a license app issues one key per unit bought. Idempotent.
 */
export async function ensureLicensesForOrder(order: OrderForLicenses): Promise<number> {
  const orderId = orderIdOf(order);
  if (!orderId) return 0;

  const itemQuantities = new Map<string, number>();
  for (const item of order.items ?? []) {
    const productId = String(item.productId ?? "");
    if (!productId) continue;
    const quantity = Math.max(1, Math.trunc(Number(item.quantity) || 1));
    itemQuantities.set(productId, (itemQuantities.get(productId) ?? 0) + quantity);
  }
  if (itemQuantities.size === 0) return 0;

  const productIds = [...itemQuantities.keys()];
  const apps = (await LicenseApp.find({
    marketplaceProductId: { $in: productIds },
  }).lean()) as unknown as LicenseAppLean[];
  if (apps.length === 0) return 0;

  const products = (await MarketplaceProduct.find({ _id: { $in: productIds } })
    .select("_id accessDays")
    .lean()) as unknown as Lean[];
  const productById = new Map(products.map((product) => [String(product._id), product]));

  const email = String(order.email ?? "").trim().toLowerCase();
  const orderNumber = String(order.orderNumber ?? "");
  const now = new Date();
  let createdCount = 0;

  for (const app of apps) {
    const appId = String(app._id);
    const productId = String(app.marketplaceProductId);
    const quantity = Math.min(100, Math.max(1, itemQuantities.get(productId) ?? 1));
    const existing = await License.countDocuments({ appId, orderId });
    const missing = quantity - existing;
    if (missing <= 0) continue;

    const product = productById.get(productId);
    const accessDays = Number(product?.accessDays) || 0;
    const expiresAt =
      accessDays > 0 ? new Date(now.getTime() + accessDays * 24 * 60 * 60 * 1000) : null;
    const totalForApp = await License.countDocuments({ appId });
    const allowed = Math.min(
      missing,
      Math.max(0, LICENSE_LIMITS.maxLicensesPerApp - totalForApp)
    );
    if (allowed <= 0) continue;

    const created = await insertLicenseKeys(app.keyPrefix, allowed, {
      userId: String(app.userId),
      buyerUserId: order.userId ? String(order.userId) : undefined,
      orderId,
      orderNumber,
      source: sourceFor(order),
      appId,
      plan: "Standard",
      customerName: String(order.name ?? "").trim().slice(0, 100),
      customerEmail: email.slice(0, 200),
      maxDevices: app.defaultMaxDevices || 1,
      expiresAt,
      notes: orderNumber ? `Order ${orderNumber}`.slice(0, 500) : "",
    });
    if (created) createdCount += created.length;
  }

  return createdCount;
}

export async function revokeLicensesForOrder(orderId: string): Promise<number> {
  if (!orderId) return 0;
  const res = await License.updateMany(
    { orderId, status: { $in: ["active", "suspended"] } },
    { $set: { status: "revoked", revokedAt: new Date(), suspendedAt: null } }
  );
  return res.modifiedCount;
}

export async function restoreLicensesForOrder(orderId: string): Promise<number> {
  if (!orderId) return 0;
  const res = await License.updateMany(
    { orderId, status: "revoked" },
    { $set: { status: "active", revokedAt: null, suspendedAt: null } }
  );
  return res.modifiedCount;
}

type OrderLicenseSummary = {
  id: string;
  appId: string;
  appName: string;
  key: string;
  plan: string;
  status: "active" | "revoked" | "suspended" | "expired";
  expiresAt: string | null;
  maxDevices: number;
};

export async function listOrderLicenses(
  orderId: string,
  now: Date = new Date()
): Promise<OrderLicenseSummary[]> {
  if (!orderId) return [];
  const docs = (await License.find({ orderId }).sort({ createdAt: 1 }).lean()) as unknown as Array<
    LicenseDoc & { _id: unknown }
  >;
  if (docs.length === 0) return [];
  const appIds = [...new Set(docs.map((doc) => doc.appId))];
  const apps = (await LicenseApp.find({ _id: { $in: appIds } })
    .select("_id name")
    .lean()) as unknown as Array<{ _id: unknown; name: string }>;
  const appNames = new Map(apps.map((app) => [String(app._id), app.name]));
  return docs.map((doc) => ({
    id: String(doc._id),
    appId: doc.appId,
    appName: appNames.get(doc.appId) ?? "Software",
    key: doc.key,
    plan: doc.plan ?? "Standard",
    status: licenseState(doc, now),
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
    maxDevices: doc.maxDevices ?? 1,
  }));
}

function buyerFilter(userId: string, email: string): Record<string, unknown> {
  const or: Array<Record<string, unknown>> = [];
  if (userId) or.push({ buyerUserId: userId });
  const cleanEmail = String(email ?? "").trim().toLowerCase();
  if (cleanEmail) or.push({ customerEmail: cleanEmail });
  return or.length ? { $or: or } : { _id: { $exists: false } };
}

export async function listBuyerLicenses(
  userId: string,
  email: string,
  now: Date = new Date()
): Promise<BuyerLicenseView[]> {
  const docs = (await License.find(buyerFilter(userId, email))
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()) as unknown as Array<LicenseDoc & { _id: unknown }>;
  if (docs.length === 0) return [];

  const appIds = [...new Set(docs.map((doc) => doc.appId))];
  const apps = (await LicenseApp.find({ _id: { $in: appIds } }).lean()) as unknown as Array<
    LicenseDoc & {
      _id: unknown;
      name: string;
      version: string;
      description: string;
      marketplaceProductId: string;
    }
  >;
  const appById = new Map(apps.map((app) => [String(app._id), app]));
  const productIds = apps.map((app) => app.marketplaceProductId).filter(Boolean);
  const products = (await MarketplaceProduct.find({ _id: { $in: productIds } })
    .select("_id title slug priceCents salePriceCents currency accessDays status productType deletedAt")
    .lean()) as unknown as Lean[];
  const productById = new Map(products.map((product) => [String(product._id), product]));

  return docs.map((doc) => {
    const view = licenseView(doc, now);
    const app = appById.get(doc.appId);
    const product = app?.marketplaceProductId ? productById.get(app.marketplaceProductId) : undefined;
    const days = Number(product?.accessDays) || 0;
    const canRenew =
      Boolean(product) &&
      view.status !== "revoked" &&
      view.status !== "suspended" &&
      Boolean(view.expiresAt) &&
      !product!.deletedAt &&
      product!.status === "published" &&
      product!.productType !== "bundle" &&
      days > 0;
    return {
      ...view,
      appName: app?.name ?? "Software",
      appVersion: app?.version ?? "1.0.0",
      appDescription: app?.description ?? "",
      productTitle: String(product?.title ?? ""),
      productSlug: String(product?.slug ?? ""),
      renewal: canRenew
        ? {
            priceCents: effectivePriceCents(Number(product!.priceCents) || 0, product!.salePriceCents),
            currency: String(product!.currency ?? "USD"),
            days,
          }
        : null,
    };
  });
}

export async function countBuyerLicenses(userId: string, email: string): Promise<number> {
  return License.countDocuments(buyerFilter(userId, email));
}
