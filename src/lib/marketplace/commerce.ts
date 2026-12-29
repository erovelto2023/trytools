import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { Types } from "mongoose";
import type { Readable } from "node:stream";
import { dbConnect } from "@/lib/mongodb";
import { getCurrentUser, isValidEmail } from "@/lib/auth";
import { User } from "@/lib/models";
import {
  MarketplaceAccess,
  MarketplaceCart,
  MarketplaceCoupon,
  MarketplaceCouponRedemption,
  MarketplaceDownloadLog,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceProductFile,
  MarketplaceReview,
  MarketplaceTransaction,
  MarketplaceWishlist,
  type MarketplaceAccessDoc,
  type MarketplaceCouponDoc,
  type MarketplaceOrderDoc,
} from "./models";
import {
  calculateTotals,
  couponDiscountCents,
  effectivePriceCents,
  formatMoney,
  makeOrderNumber,
  orderStatusLabel,
  sanitizeHtml,
  type PricedLine,
} from "./core";
import { checkoutUrlFor, getSettings, isExternalCheckout, liveProductFilter, scaleReady, toObjectId } from "./data";
import { alertScaleFailure, alertScaleRefund, alertScaleSale, siteOrigin } from "./alerts";
import { sendMarketplaceEmail } from "./email";
import {
  ensureLicensesForOrder,
  listOrderLicenses,
  restoreLicensesForOrder,
  revokeLicensesForOrder,
} from "@/lib/licensing/fulfillment";
import { License, LicenseApp } from "@/lib/licensing/models";
import { deleteStoredFile, openStoredFileStream } from "./files";
import type {
  AccessView,
  CartLine,
  CartView,
  CouponView,
  DownloadLinkView,
  OrderView,
  PublicReview,
  AdminReview,
} from "./types";

type Lean = Record<string, any>;

export const VISITOR_COOKIE = "tt_m_visitor";
const VISITOR_COOKIE_DAYS = 180;
const DOWNLOAD_TTL_MS = 10 * 60 * 1000;
const SIGNIN_REQUIRED = "Sign in to continue.";

/* ------------------------------------------------------------------ */
/* Origin, money, misc helpers                                         */
/* ------------------------------------------------------------------ */

export { siteOrigin };

function iso(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function isoOrNull(value: unknown): string | null {
  return value ? iso(value) : null;
}

function newToken(bytes = 16): string {
  return randomBytes(bytes).toString("hex");
}

function money(cents: number, currency: string): string {
  return formatMoney(cents, currency || "USD");
}

function isoDateOnly(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/* ------------------------------------------------------------------ */
/* Visitor token + owner resolution                                    */
/* ------------------------------------------------------------------ */

export async function getVisitorToken(): Promise<string> {
  const store = await cookies();
  return store.get(VISITOR_COOKIE)?.value ?? "";
}

/** Reads the guest token cookie; creates it when missing. Only call from Route Handlers or Server Actions. */
export async function ensureVisitorToken(): Promise<string> {
  const store = await cookies();
  const existing = store.get(VISITOR_COOKIE)?.value;
  if (existing && /^[a-f0-9]{16,64}$/.test(existing)) return existing;
  const token = newToken(16);
  store.set(VISITOR_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * VISITOR_COOKIE_DAYS,
  });
  return token;
}

type Owner = { userId: string; visitorToken: string };

async function resolveOwner(create: boolean): Promise<Owner> {
  const user = await getCurrentUser();
  if (user) return { userId: user.id, visitorToken: await getVisitorToken() };
  const visitorToken = create ? await ensureVisitorToken() : await getVisitorToken();
  return { userId: "", visitorToken };
}

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

function cartKeyFilter(owner: Owner): Lean {
  return owner.userId ? { userId: owner.userId } : { visitorToken: owner.visitorToken };
}

/**
 * Finds the cart for the current buyer. A signed-in buyer also inherits the
 * guest cart from this browser (items and coupon are merged, guest cart removed).
 */
async function loadCartDoc(owner: Owner, create: boolean): Promise<Lean | null> {
  await dbConnect();
  let doc = (await MarketplaceCart.findOne(cartKeyFilter(owner)).lean()) as Lean | null;
  if (owner.userId && owner.visitorToken) {
    const guest = (await MarketplaceCart.findOne({ visitorToken: owner.visitorToken, userId: "" }).lean()) as Lean | null;
    if (guest) {
      if (!doc) {
        await MarketplaceCart.updateOne({ _id: guest._id }, { $set: { userId: owner.userId } });
        doc = { ...guest, userId: owner.userId };
      } else {
        const existingIds = new Set(((doc.items ?? []) as Lean[]).map((item) => String(item.productId)));
        const merged = [...((doc.items ?? []) as Lean[])];
        for (const item of (guest.items ?? []) as Lean[]) {
          if (!existingIds.has(String(item.productId))) {
            merged.push(item);
            existingIds.add(String(item.productId));
          }
        }
        const couponCode = doc.couponCode || guest.couponCode || "";
        await MarketplaceCart.updateOne({ _id: doc._id }, { $set: { items: merged, couponCode } });
        await MarketplaceCart.deleteOne({ _id: guest._id });
        doc = { ...doc, items: merged, couponCode };
      }
    }
  }
  if (!doc && create) {
    try {
      const created = await MarketplaceCart.create({
        ...(owner.userId ? { userId: owner.userId } : { visitorToken: owner.visitorToken }),
        items: [],
        couponCode: "",
      });
      doc = created.toObject() as Lean;
    } catch {
      doc = (await MarketplaceCart.findOne(cartKeyFilter(owner)).lean()) as Lean | null;
    }
  }
  return doc;
}

/** Cart contents with live product data, coupon discount and totals. Never trusts stored prices. */
export async function getCartView(): Promise<CartView> {
  const owner = await resolveOwner(false);
  const settings = await getSettings();
  const empty: CartView = {
    lines: [],
    count: 0,
    subtotalCents: 0,
    discountCents: 0,
    taxCents: 0,
    totalCents: 0,
    currency: settings.currency,
    coupon: null,
    couponError: "",
    taxEnabled: settings.taxEnabled,
    taxRatePercent: settings.taxRatePercent,
    hasExternalOnly: false,
    hasUnavailable: false,
  };
  if (!owner.userId && !owner.visitorToken) return empty;
  const cart = await loadCartDoc(owner, false);
  if (!cart || !((cart.items ?? []) as Lean[]).length) return empty;

  const items = (cart.items ?? []) as Lean[];
  const ids = items.map((item) => toObjectId(String(item.productId))).filter(Boolean) as Types.ObjectId[];
  const docs = (await MarketplaceProduct.find({ _id: { $in: ids }, deletedAt: null }).lean()) as Lean[];
  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
  const now = Date.now();
  const live = liveProductFilter(new Date());

  const lines: CartLine[] = [];
  const priced: PricedLine[] = [];
  let hasExternalOnly = false;
  let hasUnavailable = false;

  for (const item of items) {
    const doc = byId.get(String(item.productId));
    if (!doc) {
      hasUnavailable = true;
      continue;
    }
    const isLive = doc.visibility === "public" && (doc.status === "published" || (doc.status === "scheduled" && doc.publishedAt && new Date(doc.publishedAt).getTime() <= now)) && !doc.deletedAt;
    const priceCents = Math.max(0, Math.round(Number(doc.priceCents) || 0));
    const finalCents = effectivePriceCents(priceCents, doc.salePriceCents);
    const external = isExternalCheckout(doc);
    if (!isLive) hasUnavailable = true;
    if (external) hasExternalOnly = true;
    const line: CartLine = {
      productId: String(doc._id),
      title: String(doc.title ?? ""),
      slug: String(doc.slug ?? ""),
      image: String(doc.mainImage ?? ""),
      typeLabel: String(doc.productType ?? "other"),
      unitPriceCents: finalCents,
      regularPriceCents: priceCents,
      quantity: 1,
      free: finalCents === 0,
      salesMode: external ? "external" : "internal",
      available: isLive && !external,
    };
    lines.push(line);
    if (line.available) {
      priced.push({ productId: line.productId, categoryIds: ((doc.categoryIds ?? []) as unknown[]).map(String), unitPriceCents: finalCents, quantity: 1 });
    }
  }

  void live;
  const subtotalCents = priced.reduce((sum, line) => sum + line.unitPriceCents, 0);
  let discountCents = 0;
  let coupon: CartView["coupon"] = null;
  let couponError = "";
  const couponCode = String(cart.couponCode ?? "").toUpperCase();
  if (couponCode && priced.length) {
    const user = await getCurrentUser();
    const result = await validateCoupon(couponCode, priced, { userId: user?.id ?? "", email: user?.email ?? "" });
    if (result.ok && result.discountCents > 0) {
      discountCents = result.discountCents;
      coupon = { code: couponCode, discountCents, label: result.label };
    } else {
      couponError = result.error || "This coupon no longer applies to your cart.";
    }
  }
  const totals = calculateTotals({ lines: priced, discountCents, taxEnabled: settings.taxEnabled, taxRatePercent: settings.taxRatePercent });
  return {
    lines,
    count: lines.length,
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    taxCents: totals.taxCents,
    totalCents: totals.totalCents,
    currency: settings.currency,
    coupon,
    couponError,
    taxEnabled: settings.taxEnabled,
    taxRatePercent: settings.taxRatePercent,
    hasExternalOnly,
    hasUnavailable,
  };
}

/** Cart item count for the header badge. Never throws. */
export async function getCartCount(): Promise<number> {
  try {
    const owner = await resolveOwner(false);
    if (!owner.userId && !owner.visitorToken) return 0;
    const cart = await loadCartDoc(owner, false);
    return cart ? ((cart.items ?? []) as Lean[]).length : 0;
  } catch {
    return 0;
  }
}

export type CartActionResult = { ok: boolean; error?: string; cart?: CartView; count?: number; externalUrl?: string; messages?: string[] };

export async function mutateCart(action: string, payload: Lean = {}): Promise<CartActionResult> {
  const owner = await resolveOwner(true);
  await dbConnect();
  const doc = await loadCartDoc(owner, true);
  if (!doc) return { ok: false, error: "Could not load your cart. Try again." };
  const items = [...((doc.items ?? []) as Lean[])];

  if (action === "add") {
    const productId = toObjectId(payload.productId);
    if (!productId) return { ok: false, error: "Product not found." };
    const product = (await MarketplaceProduct.findOne({ _id: productId, ...liveProductFilter() }).lean()) as Lean | null;
    if (!product) return { ok: false, error: "This product is not available." };
    if (isExternalCheckout(product)) {
      return { ok: false, error: scaleReady(product) ? "This product is sold on ScalePay. Use the ScalePay button on the product page." : "This product uses external checkout.", externalUrl: checkoutUrlFor(product) };
    }
    if (!items.some((item) => String(item.productId) === String(productId))) {
      if (items.length >= 50) return { ok: false, error: "Your cart is full. Remove an item first." };
      items.push({ productId, quantity: 1, addedAt: new Date() });
      await MarketplaceCart.updateOne({ _id: doc._id }, { $set: { items } });
    }
    return { ok: true, cart: await getCartView(), count: items.length };
  }

  if (action === "remove") {
    const productId = String(payload.productId ?? "");
    const next = items.filter((item) => String(item.productId) !== productId);
    await MarketplaceCart.updateOne({ _id: doc._id }, { $set: { items: next } });
    return { ok: true, cart: await getCartView(), count: next.length };
  }

  if (action === "clear") {
    await MarketplaceCart.updateOne({ _id: doc._id }, { $set: { items: [], couponCode: "" } });
    return { ok: true, cart: await getCartView(), count: 0 };
  }

  if (action === "applyCoupon") {
    const code = String(payload.code ?? "").trim().toUpperCase().slice(0, 40);
    if (!code) return { ok: false, error: "Enter a coupon code.", cart: await getCartView() };
    if (!items.length) return { ok: false, error: "Add a product before you apply a coupon.", cart: await getCartView() };
    const productIds = items.map((item) => toObjectId(String(item.productId))).filter(Boolean) as Types.ObjectId[];
    const productDocs = (await MarketplaceProduct.find({ _id: { $in: productIds }, ...liveProductFilter() }).lean()) as Lean[];
    const user = await getCurrentUser();
    const priced: PricedLine[] = productDocs
      .filter((p) => !isExternalCheckout(p))
      .map((p) => ({
        productId: String(p._id),
        categoryIds: ((p.categoryIds ?? []) as unknown[]).map(String),
        unitPriceCents: effectivePriceCents(Number(p.priceCents) || 0, p.salePriceCents),
        quantity: 1,
      }));
    const result = await validateCoupon(code, priced, { userId: user?.id ?? "", email: user?.email ?? "" });
    if (!result.ok) return { ok: false, error: result.error || "This coupon is not valid.", cart: await getCartView() };
    await MarketplaceCart.updateOne({ _id: doc._id }, { $set: { couponCode: code } });
    return { ok: true, cart: await getCartView(), count: items.length, messages: [`Coupon ${code} applied: ${result.label}.`] };
  }

  if (action === "removeCoupon") {
    await MarketplaceCart.updateOne({ _id: doc._id }, { $set: { couponCode: "" } });
    return { ok: true, cart: await getCartView(), count: items.length };
  }

  return { ok: false, error: "Unknown cart action." };
}

/* ------------------------------------------------------------------ */
/* Wishlist                                                            */
/* ------------------------------------------------------------------ */

async function loadWishlistIds(owner: Owner): Promise<string[]> {
  await dbConnect();
  let doc = (await MarketplaceWishlist.findOne(cartKeyFilter(owner)).lean()) as Lean | null;
  if (owner.userId && owner.visitorToken) {
    const guest = (await MarketplaceWishlist.findOne({ visitorToken: owner.visitorToken, userId: "" }).lean()) as Lean | null;
    if (guest) {
      if (!doc) {
        await MarketplaceWishlist.updateOne({ _id: guest._id }, { $set: { userId: owner.userId } });
        doc = { ...guest, userId: owner.userId };
      } else {
        const merged = [...new Set([...((doc.productIds ?? []) as unknown[]).map(String), ...((guest.productIds ?? []) as unknown[]).map(String)])]
          .map((id) => toObjectId(id))
          .filter(Boolean) as Types.ObjectId[];
        await MarketplaceWishlist.updateOne({ _id: doc._id }, { $set: { productIds: merged } });
        await MarketplaceWishlist.deleteOne({ _id: guest._id });
        doc = { ...doc, productIds: merged };
      }
    }
  }
  return doc ? ((doc.productIds ?? []) as unknown[]).map(String) : [];
}

export async function getWishlistIds(): Promise<string[]> {
  try {
    const owner = await resolveOwner(false);
    if (!owner.userId && !owner.visitorToken) return [];
    return await loadWishlistIds(owner);
  } catch {
    return [];
  }
}

export async function toggleWishlist(productId: string): Promise<{ ok: boolean; error?: string; saved?: boolean; ids?: string[] }> {
  const oid = toObjectId(productId);
  if (!oid) return { ok: false, error: "Product not found." };
  const owner = await resolveOwner(true);
  await dbConnect();
  const product = await MarketplaceProduct.findOne({ _id: oid, ...liveProductFilter() }).select("_id").lean();
  if (!product) return { ok: false, error: "Product not found." };
  const filter = cartKeyFilter(owner);
  let doc = (await MarketplaceWishlist.findOne(filter).lean()) as Lean | null;
  if (!doc) {
    try {
      const created = await MarketplaceWishlist.create({ ...filter, productIds: [] });
      doc = created.toObject() as Lean;
    } catch {
      doc = (await MarketplaceWishlist.findOne(filter).lean()) as Lean | null;
    }
  }
  if (!doc) return { ok: false, error: "Could not update your wishlist." };
  const current = ((doc.productIds ?? []) as unknown[]).map(String);
  const saved = !current.includes(productId);
  const next = saved ? [...current, productId] : current.filter((id) => id !== productId);
  await MarketplaceWishlist.updateOne({ _id: doc._id }, { $set: { productIds: next.map((id) => new Types.ObjectId(id)) } });
  return { ok: true, saved, ids: next };
}

/* ------------------------------------------------------------------ */
/* Coupons                                                             */
/* ------------------------------------------------------------------ */

export function couponView(doc: Lean): CouponView {
  return {
    id: String(doc._id),
    code: String(doc.code ?? ""),
    type: doc.type === "fixed" ? "fixed" : "percent",
    value: Number(doc.value) || 0,
    appliesTo: doc.appliesTo === "products" ? "products" : doc.appliesTo === "categories" ? "categories" : "all",
    productIds: ((doc.productIds ?? []) as unknown[]).map(String),
    categoryIds: ((doc.categoryIds ?? []) as unknown[]).map(String),
    startsAt: iso(doc.startsAt),
    endsAt: iso(doc.endsAt),
    usageLimit: Number(doc.usageLimit) || 0,
    perCustomerLimit: Number(doc.perCustomerLimit) || 0,
    minOrderCents: Number(doc.minOrderCents) || 0,
    active: doc.active !== false,
    usedCount: Number(doc.usedCount) || 0,
    description: String(doc.description ?? ""),
  };
}

export function couponLabel(rule: { type: string; value: number }, currency = "USD"): string {
  if (rule.type === "percent") return `${Math.round(rule.value)}% off`;
  return `${formatMoney(Math.round(rule.value), currency)} off`;
}

export type CouponValidation = { ok: boolean; error?: string; coupon?: Lean; discountCents: number; label: string };

export async function validateCoupon(code: string, lines: PricedLine[], ctx: { userId?: string; email?: string }): Promise<CouponValidation> {
  await dbConnect();
  const clean = String(code ?? "").trim().toUpperCase();
  if (!clean) return { ok: false, error: "Enter a coupon code.", discountCents: 0, label: "" };
  const coupon = (await MarketplaceCoupon.findOne({ code: clean }).lean()) as Lean | null;
  if (!coupon) return { ok: false, error: "This coupon code does not exist.", discountCents: 0, label: "" };
  const now = Date.now();
  if (coupon.active === false) return { ok: false, error: "This coupon is no longer active.", discountCents: 0, label: "" };
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) return { ok: false, error: "This coupon is not active yet.", discountCents: 0, label: "" };
  if (coupon.endsAt && new Date(coupon.endsAt).getTime() < now) return { ok: false, error: "This coupon has expired.", discountCents: 0, label: "" };
  if (Number(coupon.usageLimit) > 0 && Number(coupon.usedCount) >= Number(coupon.usageLimit)) {
    return { ok: false, error: "This coupon has reached its usage limit.", discountCents: 0, label: "" };
  }
  if (Number(coupon.perCustomerLimit) > 0) {
    const who: Lean[] = [];
    if (ctx.userId) who.push({ userId: ctx.userId });
    if (ctx.email) who.push({ email: ctx.email.toLowerCase() });
    if (who.length) {
      const used = await MarketplaceCouponRedemption.countDocuments({ couponId: coupon._id, $or: who });
      if (used >= Number(coupon.perCustomerLimit)) return { ok: false, error: "You have already used this coupon.", discountCents: 0, label: "" };
    }
  }
  const subtotal = lines.reduce((sum, line) => sum + line.unitPriceCents * Math.max(1, line.quantity), 0);
  if (Number(coupon.minOrderCents) > 0 && subtotal < Number(coupon.minOrderCents)) {
    return { ok: false, error: `This coupon needs a minimum order of ${formatMoney(Number(coupon.minOrderCents))}.`, discountCents: 0, label: "" };
  }
  const discountCents = couponDiscountCents(
    {
      type: coupon.type === "fixed" ? "fixed" : "percent",
      value: Number(coupon.value) || 0,
      appliesTo: coupon.appliesTo === "products" ? "products" : coupon.appliesTo === "categories" ? "categories" : "all",
      productIds: ((coupon.productIds ?? []) as unknown[]).map(String),
      categoryIds: ((coupon.categoryIds ?? []) as unknown[]).map(String),
      minOrderCents: Number(coupon.minOrderCents) || 0,
    },
    lines,
    subtotal
  );
  if (discountCents <= 0) return { ok: false, error: "This coupon does not apply to the items in your cart.", discountCents: 0, label: "" };
  return { ok: true, coupon, discountCents, label: couponLabel({ type: coupon.type, value: Number(coupon.value) || 0 }) };
}

export async function listCoupons(): Promise<CouponView[]> {
  await dbConnect();
  const rows = (await MarketplaceCoupon.find({}).sort({ createdAt: -1 }).limit(300).lean()) as Lean[];
  return rows.map(couponView);
}

export async function saveCoupon(raw: Lean, id?: string): Promise<{ ok: boolean; error?: string; id?: string }> {
  await dbConnect();
  const existing = id && toObjectId(id) ? ((await MarketplaceCoupon.findById(id).lean()) as Lean | null) : null;
  if (id && !existing) return { ok: false, error: "Coupon not found." };
  const code = String(raw.code ?? existing?.code ?? "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 40);
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) return { ok: false, error: "Coupon code must be 2 to 40 letters, numbers, dashes or underscores." };
  const clash = await MarketplaceCoupon.findOne({ code, ...(id ? { _id: { $ne: new Types.ObjectId(id) } } : {}) }).select("_id").lean();
  if (clash) return { ok: false, error: "Another coupon already uses this code." };
  const type = raw.type === "fixed" ? "fixed" : "percent";
  let value = Number(raw.value);
  if (!Number.isFinite(value) || value <= 0) return { ok: false, error: "Discount value must be more than zero." };
  if (type === "percent") {
    if (value > 100) return { ok: false, error: "Percentage discount cannot be more than 100." };
    value = Math.round(value * 100) / 100;
  } else {
    value = Math.round(value);
    if (value > 100_000_000) return { ok: false, error: "Fixed discount is too large." };
  }
  const appliesTo = raw.appliesTo === "products" ? "products" : raw.appliesTo === "categories" ? "categories" : "all";
  const productIds = appliesTo === "products" && Array.isArray(raw.productIds) ? raw.productIds.map((v: unknown) => toObjectId(v)).filter(Boolean) : [];
  const categoryIds = appliesTo === "categories" && Array.isArray(raw.categoryIds) ? raw.categoryIds.map((v: unknown) => toObjectId(v)).filter(Boolean) : [];
  if (appliesTo === "products" && !productIds.length) return { ok: false, error: "Select at least one product for this coupon." };
  if (appliesTo === "categories" && !categoryIds.length) return { ok: false, error: "Select at least one category for this coupon." };
  const limitNum = (value: unknown, fallback: number, max: number): number => {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.min(n, max);
  };
  const minOrderCents = limitNum(raw.minOrderCents, Number(existing?.minOrderCents) || 0, 100_000_000);
  let startsAt: Date | null = existing?.startsAt ?? null;
  let endsAt: Date | null = existing?.endsAt ?? null;
  if (raw.startsAt !== undefined) startsAt = raw.startsAt ? new Date(String(raw.startsAt)) : null;
  if (raw.endsAt !== undefined) endsAt = raw.endsAt ? new Date(String(raw.endsAt)) : null;
  if (startsAt && Number.isNaN(startsAt.getTime())) return { ok: false, error: "Start date is not valid." };
  if (endsAt && Number.isNaN(endsAt.getTime())) return { ok: false, error: "End date is not valid." };
  if (startsAt && endsAt && endsAt.getTime() <= startsAt.getTime()) return { ok: false, error: "End date must be after the start date." };
  const fields = {
    code,
    type,
    value,
    appliesTo,
    productIds,
    categoryIds,
    startsAt,
    endsAt,
    usageLimit: limitNum(raw.usageLimit, Number(existing?.usageLimit) || 0, 1_000_000),
    perCustomerLimit: limitNum(raw.perCustomerLimit, Number(existing?.perCustomerLimit) || 0, 10_000),
    minOrderCents,
    active: raw.active !== undefined ? Boolean(raw.active) : existing ? existing.active !== false : true,
    description: String(raw.description ?? existing?.description ?? "").trim().slice(0, 200),
  };
  if (existing) {
    await MarketplaceCoupon.updateOne({ _id: existing._id }, { $set: fields });
    return { ok: true, id: String(existing._id) };
  }
  const created = await MarketplaceCoupon.create(fields);
  return { ok: true, id: String(created._id) };
}

export async function deleteCoupon(id: string): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Coupon not found." };
  const res = await MarketplaceCoupon.deleteOne({ _id: oid });
  return res.deletedCount ? { ok: true } : { ok: false, error: "Coupon not found." };
}

/* ------------------------------------------------------------------ */
/* Order serialisation                                                 */
/* ------------------------------------------------------------------ */

export function orderView(doc: Lean): OrderView {
  return {
    id: String(doc._id),
    orderNumber: String(doc.orderNumber ?? ""),
    userId: String(doc.userId ?? ""),
    email: String(doc.email ?? ""),
    name: String(doc.name ?? ""),
    items: ((doc.items ?? []) as Lean[]).map((item) => ({
      productId: String(item.productId),
      title: String(item.title ?? ""),
      slug: String(item.slug ?? ""),
      image: String(item.image ?? ""),
      productType: String(item.productType ?? "other"),
      unitPriceCents: Number(item.unitPriceCents) || 0,
      quantity: Math.max(1, Number(item.quantity) || 1),
    })),
    subtotalCents: Number(doc.subtotalCents) || 0,
    discountCents: Number(doc.discountCents) || 0,
    taxCents: Number(doc.taxCents) || 0,
    totalCents: Number(doc.totalCents) || 0,
    refundedCents: Number(doc.refundedCents) || 0,
    currency: String(doc.currency ?? "USD"),
    couponCode: String(doc.couponCode ?? ""),
    provider: String(doc.provider ?? ""),
    paymentStatus: String(doc.paymentStatus ?? "unpaid"),
    orderStatus: String(doc.orderStatus ?? "pending"),
    fulfillmentStatus: String(doc.fulfillmentStatus ?? "unfulfilled"),
    paymentRef: String(doc.paymentRef ?? ""),
    transactionRef: String(doc.transactionRef ?? ""),
    notes: String(doc.notes ?? ""),
    scaleNote: String(doc.scaleNote ?? ""),
    statusHistory: ((doc.statusHistory ?? []) as Lean[]).map((entry) => ({ status: String(entry.status ?? ""), at: iso(entry.at), note: String(entry.note ?? "") })),
    paidAt: iso(doc.paidAt),
    refundedAt: iso(doc.refundedAt),
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
  };
}

/* ------------------------------------------------------------------ */
/* Order creation                                                      */
/* ------------------------------------------------------------------ */

export type CreateOrderResult = { ok: boolean; error?: string; order?: OrderView; accessToken?: string; paid?: boolean };

/** Creates an unpaid order from the buyer's cart using live prices from the database. */
export async function createOrderFromCart(input: { email: string; name: string; notes?: string; provider: "stripe" | "test" }): Promise<CreateOrderResult> {
  await dbConnect();
  const settings = await getSettings();
  const user = await getCurrentUser();
  const email = (user?.email || String(input.email ?? "")).trim().toLowerCase();
  const name = (String(input.name ?? "").trim() || user?.name || "").slice(0, 120);
  if (!user && !settings.allowGuestCheckout) return { ok: false, error: "Please sign in to check out." };
  if (!email || !isValidEmail(email)) return { ok: false, error: "Enter a valid email address for your receipt and downloads." };
  if (name.length < 2) return { ok: false, error: "Enter your name." };

  const owner = await resolveOwner(false);
  if (!owner.userId && !owner.visitorToken) return { ok: false, error: "Your cart is empty." };
  const cart = await loadCartDoc({ userId: user?.id ?? "", visitorToken: owner.visitorToken }, false);
  if (!cart || !((cart.items ?? []) as Lean[]).length) return { ok: false, error: "Your cart is empty." };

  const items = (cart.items ?? []) as Lean[];
  const ids = items.map((item) => toObjectId(String(item.productId))).filter(Boolean) as Types.ObjectId[];
  const products = (await MarketplaceProduct.find({ _id: { $in: ids }, ...liveProductFilter() }).lean()) as Lean[];
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const orderItems: Lean[] = [];
  const priced: PricedLine[] = [];
  for (const item of items) {
    const p = byId.get(String(item.productId));
    if (!p || isExternalCheckout(p)) return { ok: false, error: "Some items in your cart are no longer available. Review your cart and try again." };
    if (p.productType === "bundle" && !(p.bundleProductIds ?? []).length) return { ok: false, error: `"${p.title}" is not available right now.` };
    const unitPriceCents = effectivePriceCents(Number(p.priceCents) || 0, p.salePriceCents);
    const categoryIds = ((p.categoryIds ?? []) as unknown[]).map(String);
    priced.push({ productId: String(p._id), categoryIds, unitPriceCents, quantity: 1 });
    orderItems.push({
      productId: p._id,
      title: String(p.title ?? ""),
      slug: String(p.slug ?? ""),
      image: String(p.mainImage ?? ""),
      productType: String(p.productType ?? "other"),
      unitPriceCents,
      quantity: 1,
      categoryIds,
      bundleProductIds: (p.bundleProductIds ?? []) as Types.ObjectId[],
    });
  }
  if (!orderItems.length) return { ok: false, error: "Your cart is empty." };

  let discountCents = 0;
  let coupon: Lean | null = null;
  const couponCode = String(cart.couponCode ?? "").toUpperCase();
  if (couponCode) {
    const result = await validateCoupon(couponCode, priced, { userId: user?.id ?? "", email });
    if (result.ok && result.coupon) {
      coupon = result.coupon;
      discountCents = result.discountCents;
    }
  }
  const totals = calculateTotals({ lines: priced, discountCents, taxEnabled: settings.taxEnabled, taxRatePercent: settings.taxRatePercent });

  /* Unique order number: retry when a random suffix collides. */
  let orderNumber = "";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = makeOrderNumber();
    const exists = await MarketplaceOrder.exists({ orderNumber: candidate });
    if (!exists) {
      orderNumber = candidate;
      break;
    }
  }
  if (!orderNumber) orderNumber = `TT-${Date.now().toString(36).toUpperCase()}`;

  const accessToken = newToken(24);
  const created = await MarketplaceOrder.create({
    orderNumber,
    userId: user?.id ?? "",
    email,
    name,
    items: orderItems,
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    taxCents: totals.taxCents,
    totalCents: totals.totalCents,
    refundedCents: 0,
    currency: settings.currency,
    couponId: coupon ? coupon._id : null,
    couponCode: coupon ? couponCode : "",
    provider: input.provider,
    paymentStatus: totals.totalCents === 0 ? "unpaid" : "awaiting",
    orderStatus: "pending",
    fulfillmentStatus: "unfulfilled",
    paymentRef: "",
    transactionRef: "",
    accessToken,
    cartToken: owner.visitorToken || "",
    notes: String(input.notes ?? "").trim().slice(0, 2000),
    statusHistory: [{ status: "pending", at: new Date(), note: "Order created" }],
    paidAt: null,
    refundedAt: null,
  });

  if (totals.totalCents === 0) {
    const done = await fulfillOrder(String(created._id), { provider: "free", reference: `free_${String(created._id).slice(-8)}`, amountCents: 0, note: "Free order, no payment needed" });
    if (!done.ok) return { ok: false, error: done.error || "Could not complete the free order." };
    const fresh = (await MarketplaceOrder.findById(created._id).lean()) as Lean | null;
    return { ok: true, order: orderView(fresh ?? created.toObject()), accessToken, paid: true };
  }
  return { ok: true, order: orderView(created.toObject() as Lean), accessToken, paid: false };
}

export type RenewalCheckoutResult = {
  ok: boolean;
  error?: string;
  paid?: boolean;
  orderNumber?: string;
  redirect?: string;
  expiresAt?: string;
};

/** Starts a renewal purchase for one license key owned by the signed-in buyer. */
export async function createLicenseRenewal(input: {
  licenseId: string;
  provider: string;
  origin: string;
}): Promise<RenewalCheckoutResult> {
  await dbConnect();
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: SIGNIN_REQUIRED };
  const provider = String(input.provider ?? "");
  if (provider !== "test" && provider !== "stripe") return { ok: false, error: "Choose a payment method." };

  const licenseOid = toObjectId(input.licenseId);
  if (!licenseOid) return { ok: false, error: "License not found." };
  const email = user.email.trim().toLowerCase();
  const license = await License.findOne({
    _id: licenseOid,
    $or: [{ buyerUserId: user.id }, { customerEmail: email }],
  }).lean();
  if (!license) return { ok: false, error: "License not found." };
  if (license.status === "revoked") return { ok: false, error: "This license is revoked and cannot be renewed." };
  if (!license.expiresAt) return { ok: false, error: "This license has no expiry date, so it cannot be renewed." };

  const app = await LicenseApp.findById(license.appId).lean();
  if (!app?.marketplaceProductId) return { ok: false, error: "Renewal is not set up for this license." };
  const settings = await getSettings();
  const product = (await MarketplaceProduct.findOne({
    _id: toObjectId(app.marketplaceProductId),
    ...liveProductFilter(),
  }).lean()) as Lean | null;
  if (!product) return { ok: false, error: "The product for this license is not available for renewal." };
  const days = Math.max(0, Math.trunc(Number(product.accessDays) || 0));
  if (days <= 0) return { ok: false, error: "This license has no expiry date, so it cannot be renewed." };

  if (provider === "test" && !testPaymentsEnabled()) {
    return { ok: false, error: "Test payments are disabled. Use Stripe checkout or contact the store owner." };
  }
  if (provider === "stripe" && !stripeConfigured()) {
    return { ok: false, error: "Card payments are not set up yet. Add STRIPE_SECRET_KEY to enable Stripe checkout." };
  }

  const unitPriceCents = effectivePriceCents(Number(product.priceCents) || 0, product.salePriceCents);
  const categoryIds = ((product.categoryIds ?? []) as unknown[]).map(String);
  const priced: PricedLine[] = [{ productId: String(product._id), categoryIds, unitPriceCents, quantity: 1 }];
  const totals = calculateTotals({ lines: priced, discountCents: 0, taxEnabled: settings.taxEnabled, taxRatePercent: settings.taxRatePercent });
  const currency = String(product.currency ?? settings.currency ?? "USD");
  const appName = String(app.name ?? "Software");
  const daysLabel = `${days} ${days === 1 ? "day" : "days"}`;
  const orderNumber = await nextOrderNumber();

  const created = await MarketplaceOrder.create({
    orderNumber,
    userId: user.id,
    email,
    name: String(user.name ?? "").trim().slice(0, 120) || email,
    items: [
      {
        productId: product._id,
        title: `License renewal: ${appName} (${daysLabel})`.slice(0, 200),
        slug: String(product.slug ?? ""),
        image: String(product.mainImage ?? ""),
        productType: "renewal",
        unitPriceCents,
        quantity: 1,
        categoryIds,
        bundleProductIds: [],
      },
    ],
    renewal: {
      licenseId: String(license._id),
      appId: String(app._id),
      appName,
      days,
      previousExpiresAt: license.expiresAt ?? null,
      newExpiresAt: null,
    },
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    taxCents: totals.taxCents,
    totalCents: totals.totalCents,
    refundedCents: 0,
    currency,
    couponId: null,
    couponCode: "",
    provider,
    paymentStatus: totals.totalCents === 0 ? "unpaid" : "awaiting",
    orderStatus: "pending",
    fulfillmentStatus: "unfulfilled",
    paymentRef: "",
    transactionRef: "",
    accessToken: newToken(24),
    cartToken: "",
    notes: `License renewal for ${appName} (${daysLabel}).`,
    scaleNote: "",
    statusHistory: [{ status: "pending", at: new Date(), note: "Renewal order created" }],
    paidAt: null,
    refundedAt: null,
  });

  const doneResult = async (): Promise<RenewalCheckoutResult> => {
    const fresh = (await MarketplaceOrder.findById(created._id).lean()) as Lean | null;
    const expiresAt = fresh?.renewal?.newExpiresAt ? iso(fresh.renewal.newExpiresAt) : "";
    if (!expiresAt) return { ok: false, error: "The renewal could not be applied. Please contact support." };
    return { ok: true, paid: true, orderNumber, expiresAt };
  };

  if (totals.totalCents === 0) {
    const done = await fulfillOrder(String(created._id), {
      provider: "free",
      reference: `free_renewal_${String(created._id).slice(-8)}`,
      amountCents: 0,
      note: "Free renewal, no payment needed",
    });
    if (!done.ok) return { ok: false, error: done.error || "Could not complete the renewal." };
    return doneResult();
  }

  if (provider === "test") {
    const done = await fulfillOrder(String(created._id), {
      provider: "test",
      reference: `test_renewal_${String(created._id).slice(-10)}_${Date.now().toString(36)}`,
      amountCents: totals.totalCents,
      note: "Test payment (no real money moved)",
    });
    if (!done.ok) return { ok: false, error: done.error || "Test payment could not be completed." };
    return doneResult();
  }

  const rawOrder = (await MarketplaceOrder.findById(created._id).lean()) as Lean | null;
  if (!rawOrder) return { ok: false, error: "Order not found." };
  const session = await createStripeCheckoutSession(rawOrder, input.origin);
  if (!session.ok || !session.url) {
    await MarketplaceOrder.updateOne(
      { _id: rawOrder._id },
      {
        $set: { orderStatus: "failed", paymentStatus: "failed" },
        $push: {
          statusHistory: {
            status: "failed",
            at: new Date(),
            note: `Stripe session could not be created: ${(session.error || "unknown error").slice(0, 300)}`,
          },
        },
      }
    );
    return { ok: false, error: session.error || "Could not start Stripe checkout. Please try again." };
  }
  await MarketplaceOrder.updateOne({ _id: rawOrder._id }, { $set: { paymentRef: session.sessionId || "" } });
  return { ok: true, paid: false, orderNumber, redirect: session.url };
}

/* ------------------------------------------------------------------ */
/* Fulfilment                                                          */
/* ------------------------------------------------------------------ */

function pushHistory(order: Lean, status: string, note: string): Lean[] {
  const history = [...((order.statusHistory ?? []) as Lean[])];
  history.push({ status, at: new Date(), note });
  return history;
}

async function recordTransaction(input: { orderId: Types.ObjectId; orderNumber: string; provider: string; type: "charge" | "refund" | "webhook" | "test"; amountCents: number; currency: string; reference: string; status?: string; idempotencyKey: string; message?: string }): Promise<boolean> {
  try {
    const res = await MarketplaceTransaction.updateOne(
      { idempotencyKey: input.idempotencyKey },
      {
        $setOnInsert: {
          orderId: input.orderId,
          orderNumber: input.orderNumber,
          provider: input.provider,
          type: input.type,
          amountCents: input.amountCents,
          currency: input.currency,
          reference: input.reference.slice(0, 300),
          status: input.status || "succeeded",
          idempotencyKey: input.idempotencyKey.slice(0, 300),
          message: (input.message || "").slice(0, 1000),
        },
      },
      { upsert: true }
    );
    return res.upsertedCount > 0;
  } catch {
    return false;
  }
}

/** Extends the license expiry once for a paid renewal order. Idempotent. */
async function extendLicenseForRenewal(order: Lean): Promise<boolean> {
  const renewal = (order.renewal ?? null) as Lean | null;
  if (!renewal?.licenseId || renewal.newExpiresAt) return false;
  const licenseOid = toObjectId(String(renewal.licenseId));
  const days = Math.max(0, Math.trunc(Number(renewal.days) || 0));
  if (!licenseOid || days <= 0) return false;
  const license = (await License.findById(licenseOid).lean()) as unknown as Lean | null;
  if (!license || license.status === "revoked") return false;

  const now = new Date();
  const current = license.expiresAt ? new Date(license.expiresAt) : null;
  const base = current && current.getTime() > now.getTime() ? current : now;
  const newExpiresAt = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  const claimed = await MarketplaceOrder.findOneAndUpdate(
    { _id: order._id, "renewal.newExpiresAt": null },
    {
      $set: { "renewal.previousExpiresAt": license.expiresAt ?? null, "renewal.newExpiresAt": newExpiresAt },
      $push: {
        statusHistory: {
          status: "renewed",
          at: now,
          note: `License extended by ${days} ${days === 1 ? "day" : "days"} to ${isoDateOnly(newExpiresAt)}`,
        },
      },
    },
    { new: true }
  ).lean();
  if (!claimed) return false;
  const updates: Record<string, unknown> = { expiresAt: newExpiresAt };
  const subscription = (license.subscription ?? null) as Lean | null;
  if (subscription && subscription.status === "active") {
    updates["subscription.renewsAt"] = newExpiresAt;
  }
  await License.updateOne(
    { _id: licenseOid, status: { $in: ["active", "suspended"] } },
    { $set: updates }
  );
  return true;
}

/** Creates (or repairs) the access records for a paid order. Idempotent. */
async function grantAccessForOrder(order: Lean, source: "purchase" | "free" | "grant" = "purchase"): Promise<number> {
  /* A renewal order extends its license key and grants no product access or new keys. */
  if (order.renewal) {
    await extendLicenseForRenewal(order);
    return 0;
  }
  const orderId = order._id as Types.ObjectId;
  const orderNumber = String(order.orderNumber ?? "");
  const items = (order.items ?? []) as Lean[];
  const productIds = items.map((item) => item.productId as Types.ObjectId);
  const products = (await MarketplaceProduct.find({ _id: { $in: productIds } }).lean()) as Lean[];
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const directIds = new Set(items.map((item) => String(item.productId)));
  const now = new Date();
  let granted = 0;

  const upsertAccess = async (product: Lean | undefined, productId: Types.ObjectId, title: string, kind: "purchase" | "bundle" | "free" | "grant") => {
    const accessDays = product ? Number(product.accessDays) || 0 : 0;
    const expiresAt = accessDays > 0 ? new Date(now.getTime() + accessDays * 24 * 60 * 60 * 1000) : null;
    const res = await MarketplaceAccess.updateOne(
      { orderId, productId },
      {
        $setOnInsert: {
          orderId,
          orderNumber,
          userId: String(order.userId ?? ""),
          email: String(order.email ?? "").toLowerCase(),
          productId,
          productTitle: product ? String(product.title ?? title) : title,
          source: kind,
          grantedAt: now,
          expiresAt,
          revokedAt: null,
          downloadLimit: product ? Number(product.downloadLimit) || 0 : 0,
          downloadsUsed: 0,
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount > 0) granted += 1;
  };

  for (const item of items) {
    const product = byId.get(String(item.productId));
    await upsertAccess(product, item.productId as Types.ObjectId, String(item.title ?? ""), product && product.productType === "bundle" ? "purchase" : source);
    /* Bundles grant each included product too, unless the bundle already includes it directly. */
    if (product && product.productType === "bundle") {
      const included = (product.bundleProductIds ?? []) as Types.ObjectId[];
      if (included.length) {
        const bundledDocs = (await MarketplaceProduct.find({ _id: { $in: included } }).lean()) as Lean[];
        const bundledById = new Map(bundledDocs.map((p) => [String(p._id), p]));
        for (const bundledId of included) {
          if (directIds.has(String(bundledId))) continue;
          const bundled = bundledById.get(String(bundledId));
          await upsertAccess(bundled, bundledId, String(bundled?.title ?? "Included product"), "bundle");
        }
      }
    }
  }

  /* Software purchases also issue license keys for linked license apps. */
  await ensureLicensesForOrder(order as unknown as Record<string, any>).catch((error) => {
    console.error("[licensing/order fulfillment]", error);
  });

  return granted;
}

async function sendReceipt(order: Lean): Promise<void> {
  const settings = await getSettings();
  const origin = siteOrigin();
  const items = (order.items ?? []) as Lean[];
  const lines = items.map((item) => `- ${item.title}: ${money(Number(item.unitPriceCents) || 0, order.currency)}`).join("\n");
  const confirmUrl = `${origin}/marketplace/order-confirmation?order=${encodeURIComponent(String(order.orderNumber))}&token=${encodeURIComponent(String(order.accessToken ?? ""))}`;
  const licenses = await listOrderLicenses(String(order._id)).catch(() => []);
  const text = [
    `Hi ${order.name || "there"},`,
    "",
    `Thank you for your order at ${settings.storeName}. Your payment is confirmed and your products are ready.`,
    "",
    `Order: ${order.orderNumber}`,
    "Items:",
    lines,
    order.scaleNote ? `What you get: ${order.scaleNote}` : "",
    order.discountCents ? `Discount${order.couponCode ? ` (${order.couponCode})` : ""}: -${money(Number(order.discountCents), order.currency)}` : "",
    order.taxCents ? `Tax: ${money(Number(order.taxCents), order.currency)}` : "",
    `Total paid: ${money(Number(order.totalCents), order.currency)}`,
    "",
    ...(order.renewal
      ? [
          "License renewal:",
          `- ${String(order.renewal.appName || "Software")}: extended by ${Number(order.renewal.days) || 0} ${Number(order.renewal.days) === 1 ? "day" : "days"}.`,
          order.renewal.newExpiresAt
            ? `New expiry: ${isoDateOnly(order.renewal.newExpiresAt)}`
            : "The renewal could not be applied. Contact support.",
          `Manage your licenses and devices: ${origin}/account/licenses`,
          "",
        ]
      : []),
    ...(licenses.length
      ? [
          "License keys:",
          ...licenses
            .filter((item) => item.status !== "revoked")
            .map((item) => `- ${item.appName}: ${item.key}`),
          "Enter your key in the software to register it.",
          `Manage your licenses and devices: ${origin}/account/licenses`,
          "",
        ]
      : []),
    `View your order and download your files: ${confirmUrl}`,
    `Your purchases are always in your account: ${origin}/account/purchases`,
    "",
    settings.supportEmail ? `Questions? Reply to ${settings.supportEmail}.` : "Questions? Just reply to this email.",
  ]
    .filter((line) => line !== "")
    .join("\n");
  await sendMarketplaceEmail({ kind: "receipt", to: String(order.email ?? ""), subject: `Your ${settings.storeName} receipt — ${order.orderNumber}`, text, orderId: String(order._id) });
}

export type FulfilResult = { ok: boolean; error?: string; already?: boolean; order?: OrderView };

/**
 * Marks an order as paid and delivers access. Call only after a trusted
 * server-side confirmation (verified webhook, test payment in dev, or admin).
 */
export async function fulfillOrder(orderId: string, opts: { provider: string; reference: string; amountCents: number; note?: string }): Promise<FulfilResult> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const existing = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!existing) return { ok: false, error: "Order not found." };

  const totalCents = Number(existing.totalCents) || 0;
  if (opts.amountCents !== totalCents) {
    await recordTransaction({
      orderId: oid,
      orderNumber: String(existing.orderNumber),
      provider: opts.provider,
      type: "webhook",
      amountCents: Math.round(Number(opts.amountCents) || 0),
      currency: String(existing.currency ?? "USD"),
      reference: opts.reference,
      status: "amount_mismatch",
      idempotencyKey: `mismatch:${opts.provider}:${opts.reference}`,
      message: `Expected ${totalCents} but got ${opts.amountCents}`,
    });
    return { ok: false, error: "Payment amount does not match the order total." };
  }

  const now = new Date();
  const free = totalCents === 0;
  const claimed = await MarketplaceOrder.findOneAndUpdate(
    { _id: oid, fulfillmentStatus: { $ne: "fulfilled" } },
    {
      $set: {
        paymentStatus: free ? "not_required" : "paid",
        orderStatus: "completed",
        fulfillmentStatus: "fulfilled",
        paidAt: now,
        transactionRef: opts.reference.slice(0, 300),
        provider: opts.provider === "free" || opts.provider === "test" ? existing.provider || opts.provider : opts.provider,
      },
      $push: {
        statusHistory: { status: "paid", at: now, note: opts.note || `Payment confirmed via ${opts.provider}` },
      },
    },
    { new: true }
  ).lean();
  if (!claimed) {
    const current = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
    return { ok: true, already: true, order: current ? orderView(current) : undefined };
  }

  await recordTransaction({
    orderId: oid,
    orderNumber: String(claimed.orderNumber),
    provider: opts.provider,
    type: "charge",
    amountCents: totalCents,
    currency: String(claimed.currency ?? "USD"),
    reference: opts.reference,
    status: "succeeded",
    idempotencyKey: `charge:${opts.provider}:${opts.reference}`,
    message: opts.note || "",
  });

  const granted = await grantAccessForOrder(claimed, free ? "free" : "purchase");
  const finalOrder = claimed.renewal
    ? (((await MarketplaceOrder.findById(oid).lean()) as Lean | null) ?? claimed)
    : claimed;

  /* Sales counters (claimed once because only one caller wins the status update). */
  const productIds = ((claimed.items ?? []) as Lean[]).map((item) => item.productId as Types.ObjectId).filter(Boolean);
  if (productIds.length) await MarketplaceProduct.updateMany({ _id: { $in: productIds } }, { $inc: { salesCount: 1 } });

  if (claimed.couponId) {
    await MarketplaceCoupon.updateOne({ _id: claimed.couponId }, { $inc: { usedCount: 1 } });
    await MarketplaceCouponRedemption.updateOne(
      { orderId: oid },
      {
        $setOnInsert: {
          couponId: claimed.couponId,
          couponCode: String(claimed.couponCode ?? ""),
          orderId: oid,
          userId: String(claimed.userId ?? ""),
          email: String(claimed.email ?? "").toLowerCase(),
          amountCents: Number(claimed.discountCents) || 0,
        },
      },
      { upsert: true }
    );
  }

  /* Empty the buyer's cart after a successful purchase. */
  await MarketplaceCart.deleteMany({ ...(claimed.userId ? { userId: String(claimed.userId) } : { visitorToken: String(claimed.cartToken || "__none__") }) });

  void granted;
  await sendReceipt(finalOrder).catch(() => {});
  return { ok: true, order: orderView(finalOrder) };
}

/** Re-creates any missing access records for a paid order (admin repair). */
export async function syncOrderAccess(orderId: string): Promise<{ ok: boolean; error?: string; granted?: number }> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return { ok: false, error: "Order not found." };
  if (!order.paidAt) return { ok: false, error: "This order is not paid yet." };
  if (order.fulfillmentStatus === "revoked") return { ok: false, error: "Access for this order is revoked. Restore access first." };
  const granted = await grantAccessForOrder(order, Number(order.totalCents) === 0 ? "free" : "purchase");
  return { ok: true, granted };
}

export async function markOrderFailed(orderId: string, note: string): Promise<void> {
  const oid = toObjectId(orderId);
  if (!oid) return;
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order || order.paidAt) return;
  await MarketplaceOrder.updateOne(
    { _id: oid, paidAt: null },
    { $set: { paymentStatus: "failed", orderStatus: "failed" }, $push: { statusHistory: { status: "failed", at: new Date(), note: note.slice(0, 400) } } }
  );
  if (order.email) {
    const settings = await getSettings();
    await sendMarketplaceEmail({
      kind: "payment_failed",
      to: String(order.email),
      subject: `Payment failed for order ${order.orderNumber}`,
      text: `We could not confirm the payment for order ${order.orderNumber} (${money(Number(order.totalCents), String(order.currency))}). No money was taken for this attempt. You can try again from your cart: ${siteOrigin()}/marketplace/cart`,
      orderId: String(order._id),
    }).catch(() => {});
    void settings;
  }
}

/* ------------------------------------------------------------------ */
/* Admin order actions                                                 */
/* ------------------------------------------------------------------ */

export async function recordManualPayment(orderId: string, adminEmail: string, note = ""): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return { ok: false, error: "Order not found." };
  if (order.fulfillmentStatus === "fulfilled" && order.paidAt) return { ok: false, error: "This order is already paid and fulfilled." };
  if (order.orderStatus === "cancelled") return { ok: false, error: "This order is cancelled. Create a new order instead." };
  const result = await fulfillOrder(orderId, {
    provider: "admin",
    reference: `manual-${newToken(6)}`,
    amountCents: Number(order.totalCents) || 0,
    note: `Payment recorded by admin ${adminEmail}${note ? `: ${note}` : ""}`,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

export async function cancelOrder(orderId: string, adminEmail: string, note = ""): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return { ok: false, error: "Order not found." };
  if (order.paidAt) return { ok: false, error: "Paid orders cannot be cancelled. Use a refund instead." };
  if (order.orderStatus === "cancelled") return { ok: true };
  await MarketplaceOrder.updateOne(
    { _id: oid },
    {
      $set: { orderStatus: "cancelled", paymentStatus: order.paymentStatus === "awaiting" ? "failed" : order.paymentStatus },
      $push: { statusHistory: { status: "cancelled", at: new Date(), note: `Cancelled by ${adminEmail}${note ? `: ${note}` : ""}` } },
    }
  );
  return { ok: true };
}

export async function revokeOrderAccess(orderId: string, actor: string, note = ""): Promise<{ ok: boolean; error?: string; revoked?: number }> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return { ok: false, error: "Order not found." };
  const res = await MarketplaceAccess.updateMany({ orderId: oid, revokedAt: null }, { $set: { revokedAt: new Date() } });
  await revokeLicensesForOrder(String(oid)).catch(() => {});
  await MarketplaceOrder.updateOne(
    { _id: oid },
    {
      $set: { fulfillmentStatus: "revoked" },
      $push: { statusHistory: { status: "access_revoked", at: new Date(), note: `Access revoked by ${actor}${note ? `: ${note}` : ""}` } },
    }
  );
  return { ok: true, revoked: res.modifiedCount };
}

export async function restoreOrderAccess(orderId: string, actor: string, note = ""): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return { ok: false, error: "Order not found." };
  if (!order.paidAt) return { ok: false, error: "This order is not paid. Record the payment first." };
  await MarketplaceAccess.updateMany({ orderId: oid }, { $set: { revokedAt: null } });
  await grantAccessForOrder(order, Number(order.totalCents) === 0 ? "free" : "purchase");
  await restoreLicensesForOrder(String(oid)).catch(() => {});
  await MarketplaceOrder.updateOne(
    { _id: oid },
    {
      $set: { fulfillmentStatus: "fulfilled" },
      $push: { statusHistory: { status: "access_restored", at: new Date(), note: `Access restored by ${actor}${note ? `: ${note}` : ""}` } },
    }
  );
  return { ok: true };
}

/**
 * Refunds an order (full by default). Stripe orders are refunded through the
 * Stripe API unless `manual` is set (for refunds issued in the Stripe dashboard).
 */
export async function refundOrder(orderId: string, opts: { amountCents?: number; note?: string; manual?: boolean; adminEmail: string }): Promise<{ ok: boolean; error?: string; order?: OrderView }> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return { ok: false, error: "Order not found." };
  if (!order.paidAt && order.paymentStatus !== "paid" && order.paymentStatus !== "partially_refunded") return { ok: false, error: "Only paid orders can be refunded." };
  const totalCents = Number(order.totalCents) || 0;
  const already = Number(order.refundedCents) || 0;
  const remaining = Math.max(0, totalCents - already);
  if (remaining <= 0) return { ok: false, error: "This order is already fully refunded." };
  let amount = opts.amountCents === undefined ? remaining : Math.round(Number(opts.amountCents));
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Refund amount must be more than zero." };
  if (amount > remaining) amount = remaining;

  const provider = String(order.provider ?? "");
  let refundRef = `manual-${newToken(6)}`;
  let refundNote = `Refund recorded by ${opts.adminEmail}${opts.note ? `: ${opts.note}` : ""}`;
  if (provider === "stripe" && !opts.manual) {
    const stripe = await stripeRefund(order, amount);
    if (!stripe.ok) return { ok: false, error: stripe.error };
    refundRef = stripe.refundId || refundRef;
    refundNote = `Stripe refund ${refundRef} by ${opts.adminEmail}${opts.note ? `: ${opts.note}` : ""}`;
  } else if (provider === "stripe" && opts.manual) {
    refundRef = `stripe-manual-${newToken(6)}`;
    refundNote = `Refund already issued in Stripe, recorded by ${opts.adminEmail}${opts.note ? `: ${opts.note}` : ""}`;
  }

  const refundedCents = already + amount;
  const full = refundedCents >= totalCents;
  const settings = await getSettings();
  const now = new Date();
  const update: Lean = {
    $set: {
      refundedCents,
      paymentStatus: full ? "refunded" : "partially_refunded",
      orderStatus: full ? "refunded" : "partially_refunded",
      refundedAt: now,
    },
    $push: { statusHistory: { status: full ? "refunded" : "partially_refunded", at: now, note: refundNote } },
  };
  if (full && settings.revokeOnRefund) {
    update.$set.fulfillmentStatus = "revoked";
    await MarketplaceAccess.updateMany({ orderId: oid, revokedAt: null }, { $set: { revokedAt: now } });
    await revokeLicensesForOrder(String(oid)).catch(() => {});
  }
  const updated = (await MarketplaceOrder.findOneAndUpdate({ _id: oid }, update, { new: true }).lean()) as Lean | null;

  await recordTransaction({
    orderId: oid,
    orderNumber: String(order.orderNumber),
    provider: provider || "manual",
    type: "refund",
    amountCents: amount,
    currency: String(order.currency ?? "USD"),
    reference: refundRef,
    status: "succeeded",
    idempotencyKey: `refund:${refundRef}`,
    message: refundNote,
  });

  if (order.email) {
    await sendMarketplaceEmail({
      kind: "refund",
      to: String(order.email),
      subject: `Refund issued for order ${order.orderNumber}`,
      text: `We refunded ${money(amount, String(order.currency))} for order ${order.orderNumber}${full ? "" : " (partial refund)"}. The money returns to your original payment method.${full && settings.revokeOnRefund ? " Download access for this order has been closed." : ""}`,
      orderId: String(order._id),
    }).catch(() => {});
  }
  return { ok: true, order: updated ? orderView(updated) : undefined };
}

export async function resendReceipt(orderId: string): Promise<{ ok: boolean; error?: string; status?: string }> {
  await dbConnect();
  const oid = toObjectId(orderId);
  if (!oid) return { ok: false, error: "Order not found." };
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return { ok: false, error: "Order not found." };
  if (!order.email) return { ok: false, error: "This order has no email address." };
  await sendReceipt(order);
  const settings = await getSettings();
  void settings;
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* ScalePay (hosted checkout on the owner's ScalePay account)          */
/* ------------------------------------------------------------------ */

export type ScalePurchaseInput = {
  rawType: string;
  productId: string; // marketplace product id (already matched by ScalePay product ID)
  email: string;
  name?: string;
  reference: string; // ScalePay order reference, stored as the order paymentRef
  amountCents?: number | null;
};

export type ScaleResult = { ok: boolean; status: "fulfilled" | "refunded" | "duplicate" | "ignored" | "error"; message: string; orderNumber?: string; orderId?: string };

async function nextOrderNumber(): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = makeOrderNumber();
    const taken = await MarketplaceOrder.exists({ orderNumber: candidate });
    if (!taken) return candidate;
  }
  return `TT-${Date.now().toString(36).toUpperCase()}`;
}

/** Creates and fulfils a marketplace order from a verified ScalePay sale event. Idempotent. */
async function fulfilScalePurchaseCore(input: ScalePurchaseInput): Promise<ScaleResult> {
  await dbConnect();
  const email = String(input.email ?? "").trim().toLowerCase().slice(0, 254);
  if (!email || !isValidEmail(email)) return { ok: false, status: "error", message: "The ScalePay event did not include a valid buyer email." };
  const productOid = toObjectId(input.productId);
  if (!productOid) return { ok: false, status: "error", message: "Product not found." };
  const reference = String(input.reference ?? "").trim().slice(0, 280);
  if (!reference) return { ok: false, status: "error", message: "The ScalePay event has no order reference." };

  const product = (await MarketplaceProduct.findOne({ _id: productOid, deletedAt: null }).lean()) as Lean | null;
  if (!product) return { ok: false, status: "error", message: "The product for this ScalePay sale no longer exists." };

  /* Already handled (paid, refunded, revoked): never grant twice, never re-grant. */
  const existing = (await MarketplaceOrder.findOne({ provider: "scale", paymentRef: reference }).lean()) as Lean | null;
  if (existing && existing.paidAt) {
    return { ok: true, status: "duplicate", message: `ScalePay order ${reference} was already processed as ${String(existing.orderNumber ?? "")}.`, orderNumber: String(existing.orderNumber ?? "") };
  }

  let orderId = existing ? String(existing._id) : "";
  if (!orderId) {
    const settings = await getSettings();
    const user = (await User.findOne({ email }).select("_id name").lean()) as Lean | null;
    const name = String(input.name ?? "").trim().slice(0, 120) || String(user?.name ?? "").trim().slice(0, 120) || "Customer";
    const unitPriceCents = effectivePriceCents(Number(product.priceCents) || 0, product.salePriceCents);
    const categoryIds = ((product.categoryIds ?? []) as unknown[]).map(String);
    try {
      const created = await MarketplaceOrder.create({
        orderNumber: await nextOrderNumber(),
        userId: user ? String(user._id) : "",
        email,
        name,
        items: [
          {
            productId: product._id,
            title: String(product.title ?? ""),
            slug: String(product.slug ?? ""),
            image: String(product.mainImage ?? ""),
            productType: String(product.productType ?? "other"),
            unitPriceCents,
            quantity: 1,
            categoryIds,
            bundleProductIds: (product.bundleProductIds ?? []) as Types.ObjectId[],
          },
        ],
        subtotalCents: unitPriceCents,
        discountCents: 0,
        taxCents: 0,
        totalCents: unitPriceCents,
        refundedCents: 0,
        currency: String(product.currency ?? settings.currency ?? "USD"),
        couponId: null,
        couponCode: "",
        provider: "scale",
        paymentStatus: "unpaid",
        orderStatus: "pending",
        fulfillmentStatus: "unfulfilled",
        paymentRef: reference,
        transactionRef: "",
        accessToken: newToken(24),
        cartToken: "",
        notes: `Paid on ScalePay (${input.rawType || "order"}). ScalePay reference: ${reference}`.slice(0, 2000),
        scaleNote: String(product.scaleNote ?? "").trim().slice(0, 300),
        statusHistory: [{ status: "pending", at: new Date(), note: `Created from ScalePay event "${input.rawType || "order"}"` }],
        paidAt: null,
        refundedAt: null,
      });
      orderId = String(created._id);
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        const race = (await MarketplaceOrder.findOne({ provider: "scale", paymentRef: reference }).lean()) as Lean | null;
        if (!race) return { ok: false, status: "error", message: "Could not record the ScalePay order. Try again." };
        if (race.paidAt) return { ok: true, status: "duplicate", message: `ScalePay order ${reference} was already processed as ${String(race.orderNumber ?? "")}.`, orderNumber: String(race.orderNumber ?? "") };
        orderId = String(race._id);
      } else {
        throw error;
      }
    }
  }

  const pending = (await MarketplaceOrder.findById(orderId).lean()) as Lean | null;
  if (!pending) return { ok: false, status: "error", message: "Order not found." };
  if (pending.paymentStatus === "refunded" || pending.orderStatus === "refunded") return { ok: false, status: "error", message: "This order is already refunded." };

  const notes = [`Payment confirmed by the signed ScalePay "${input.rawType || "order"}" event (reference ${reference}).`];
  const reported = typeof input.amountCents === "number" && Number.isFinite(input.amountCents) ? Math.round(input.amountCents) : null;
  if (reported !== null && reported !== (Number(pending.totalCents) || 0)) {
    notes.push(`ScalePay reported ${formatMoney(reported, String(pending.currency ?? "USD"))}; catalog price is ${formatMoney(Number(pending.totalCents) || 0, String(pending.currency ?? "USD"))}. Check the price in ScalePay.`);
  }
  const done = await fulfillOrder(orderId, { provider: "scale", reference, amountCents: Number(pending.totalCents) || 0, note: notes.join(" ") });
  if (!done.ok) return { ok: false, status: "error", message: done.error || "Could not fulfil the order." };
  return {
    ok: true,
    status: done.already ? "duplicate" : "fulfilled",
    message: done.already ? `Order ${String(pending.orderNumber ?? "")} was already fulfilled.` : `Order ${String(pending.orderNumber ?? "")} paid via ScalePay and access granted.`,
    orderNumber: String(pending.orderNumber ?? ""),
    orderId,
  };
}

function scaleError(error: unknown, fallback: string): ScaleResult {
  return { ok: false, status: "error", message: error instanceof Error ? error.message.slice(0, 200) : fallback };
}

/** Emails the store owner about a ScalePay sale or refund result. Never throws into the webhook. */
async function notifyScaleOwner(
  kind: "sale" | "refund",
  result: ScaleResult,
  input: { rawType: string; email?: string; reference: string; name?: string }
): Promise<void> {
  try {
    if (result.status === "error") {
      await alertScaleFailure(result.message, { rawType: input.rawType, email: input.email, reference: input.reference });
      return;
    }
    if (result.status !== "fulfilled" && result.status !== "refunded") return;
    const order = result.orderId ? ((await MarketplaceOrder.findById(result.orderId).lean()) as Lean | null) : null;
    const base = {
      orderId: result.orderId || "",
      orderNumber: result.orderNumber || "",
      buyerEmail: String(order?.email ?? input.email ?? ""),
      productTitle: String(((order?.items ?? []) as Lean[])[0]?.title ?? ""),
      currency: String(order?.currency ?? "USD"),
      reference: input.reference,
      rawType: input.rawType,
    };
    if (kind === "sale") {
      await alertScaleSale({ ...base, buyerName: String(order?.name ?? input.name ?? ""), amountCents: Number(order?.totalCents) || 0 });
    } else {
      await alertScaleRefund({ ...base, amountCents: Number(order?.refundedCents ?? order?.totalCents) || 0, accessRevoked: order?.fulfillmentStatus === "revoked" });
    }
  } catch {
    /* Owner emails are best effort: a mail problem must not fail the ScalePay webhook. */
  }
}

/**
 * Fulfils a ScalePay sale and emails the store owner about each sale and each
 * failure. Repeated deliveries return "duplicate" and send no email; access is
 * never granted twice or re-granted after a refund.
 */
export async function fulfilScalePurchase(input: ScalePurchaseInput): Promise<ScaleResult> {
  const result = await fulfilScalePurchaseCore(input).catch((error) => scaleError(error, "Unexpected error while fulfilling this ScalePay sale."));
  await notifyScaleOwner("sale", result, input);
  return result;
}

export type ScaleRefundInput = { reference: string; productId?: string; email?: string; rawType: string; note?: string };

/** Refunds a marketplace order from a verified ScalePay refund event. Idempotent. */
async function refundScaleOrderByReferenceCore(input: ScaleRefundInput): Promise<ScaleResult> {
  await dbConnect();
  const reference = String(input.reference ?? "").trim().slice(0, 280);
  let order: Lean | null = null;
  if (reference) {
    order = (await MarketplaceOrder.findOne({ provider: "scale", $or: [{ paymentRef: reference }, { transactionRef: reference }] }).lean()) as Lean | null;
  }
  const productOid = toObjectId(input.productId);
  if (!order && input.email && productOid) {
    order = (await MarketplaceOrder.findOne({
      provider: "scale",
      email: input.email.trim().toLowerCase(),
      "items.productId": productOid,
      paidAt: { $ne: null },
    })
      .sort({ paidAt: -1 })
      .lean()) as Lean | null;
  }
  if (!order) return { ok: false, status: "ignored", message: "No marketplace order matches this ScalePay refund." };
  const orderNumber = String(order.orderNumber ?? "");
  if (order.paymentStatus === "refunded" || order.orderStatus === "refunded") {
    return { ok: true, status: "duplicate", message: `Order ${orderNumber} is already refunded.`, orderNumber };
  }
  const res = await refundOrder(String(order._id), {
    manual: true,
    note: `Refunded on ScalePay (${input.rawType || "refund"}${input.note ? `: ${input.note}` : ""})`,
    adminEmail: "ScalePay webhook",
  });
  if (!res.ok) return { ok: false, status: "error", message: res.error || "Could not refund the order." };
  return { ok: true, status: "refunded", message: `Order ${orderNumber} was refunded from the ScalePay event. Access is revoked.`, orderNumber, orderId: String(order._id) };
}

/** Refunds a ScalePay order and emails the store owner about each refund and failure. */
export async function refundScaleOrderByReference(input: ScaleRefundInput): Promise<ScaleResult> {
  const result = await refundScaleOrderByReferenceCore(input).catch((error) => scaleError(error, "Unexpected error while refunding this ScalePay order."));
  await notifyScaleOwner("refund", result, input);
  return result;
}

/* ------------------------------------------------------------------ */
/* Stripe                                                              */
/* ------------------------------------------------------------------ */

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.trim());
}

export function stripeWebhookConfigured(): boolean {
  return Boolean(process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_WEBHOOK_SECRET.trim());
}

/** The development test payment option. Never enabled in production unless MARKETPLACE_TEST_PAYMENTS=1. */
export function testPaymentsEnabled(): boolean {
  if (process.env.MARKETPLACE_TEST_PAYMENTS === "1") return true;
  if (process.env.MARKETPLACE_TEST_PAYMENTS === "0") return false;
  return process.env.NODE_ENV !== "production";
}

async function stripeRequest(path: string, params: URLSearchParams, method = "POST"): Promise<{ ok: boolean; data?: Lean; error?: string }> {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return { ok: false, error: "Stripe is not configured." };
  try {
    const res = await fetch(`https://api.stripe.com/v1/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Stripe-Version": "2024-06-20",
      },
      body: method === "GET" ? undefined : params.toString(),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as Lean;
    if (!res.ok) return { ok: false, error: String(data?.error?.message || `Stripe request failed (${res.status})`).slice(0, 300) };
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message.slice(0, 200) : "Stripe request failed" };
  }
}

export async function createStripeCheckoutSession(order: Lean, origin: string): Promise<{ ok: boolean; url?: string; sessionId?: string; error?: string }> {
  const currency = String(order.currency ?? "USD").toLowerCase();
  const confirmUrl = `${origin}/marketplace/order-confirmation?order=${encodeURIComponent(String(order.orderNumber))}&token=${encodeURIComponent(String(order.accessToken ?? ""))}`;
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", confirmUrl);
  params.set("cancel_url", `${origin}/marketplace/cart?cancelled=1`);
  if (order.email) params.set("customer_email", String(order.email));
  params.set("client_reference_id", String(order._id));
  params.set("metadata[orderId]", String(order._id));
  params.set("metadata[orderNumber]", String(order.orderNumber));
  params.set("payment_intent_data[metadata][orderId]", String(order._id));
  params.set("payment_intent_data[metadata][orderNumber]", String(order.orderNumber));
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", currency);
  params.set("line_items[0][price_data][unit_amount]", String(Math.round(Number(order.totalCents) || 0)));
  params.set("line_items[0][price_data][product_data][name]", `Order ${order.orderNumber}`);
  const items = ((order.items ?? []) as Lean[]).slice(0, 5).map((item) => String(item.title ?? "")).join(", ");
  if (items) params.set("line_items[0][price_data][product_data][description]", items.slice(0, 200));
  const res = await stripeRequest("checkout/sessions", params);
  if (!res.ok || !res.data?.url) return { ok: false, error: res.error || "Stripe did not return a checkout URL." };
  return { ok: true, url: String(res.data.url), sessionId: String(res.data.id ?? "") };
}

/** Verifies a Stripe webhook signature and returns the parsed event, or null. */
export function verifyStripeSignature(rawBody: string, signatureHeader: string | null, secret = process.env.STRIPE_WEBHOOK_SECRET || ""): Lean | null {
  if (!secret || !signatureHeader) return null;
  const parts = signatureHeader.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2) ?? "";
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || !signatures.length) return null;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return null;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
  const match = signatures.some((sig) => safeEqualHex(sig, expected));
  if (!match) return null;
  try {
    return JSON.parse(rawBody) as Lean;
  } catch {
    return null;
  }
}

export function signStripePayload(rawBody: string, secret: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const sig = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
  return `t=${timestamp},v1=${sig}`;
}

async function stripeRefund(order: Lean, amountCents: number): Promise<{ ok: boolean; refundId?: string; error?: string }> {
  if (!stripeConfigured()) return { ok: false, error: "Stripe is not configured. Use manual refund after refunding in Stripe." };
  const params = new URLSearchParams();
  params.set("amount", String(amountCents));
  const paymentIntent = String(order.transactionRef || "");
  if (!paymentIntent.startsWith("pi_")) return { ok: false, error: "Stripe payment reference is missing. Refund in Stripe and record it as a manual refund." };
  params.set("payment_intent", paymentIntent);
  params.set("metadata[orderId]", String(order._id));
  params.set("metadata[orderNumber]", String(order.orderNumber));
  const res = await stripeRequest("refunds", params);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, refundId: String(res.data?.id ?? "") };
}

/** Handles a verified Stripe event. Returns handled=false for event types we do not act on. */
export async function handleStripeEvent(event: Lean): Promise<{ ok: boolean; handled: boolean; note?: string }> {
  await dbConnect();
  const eventId = String(event?.id ?? "");
  const type = String(event?.type ?? "");
  const object = (event?.data?.object ?? {}) as Lean;
  if (!eventId || !type) return { ok: false, handled: false, note: "Malformed event" };

  /* Idempotency: the same event id is only processed once. */
  const seen = await MarketplaceTransaction.findOne({ idempotencyKey: `webhook:${eventId}` }).lean();
  if (seen) return { ok: true, handled: true, note: "Duplicate event ignored" };

  const orderIdFrom = (): string => String(object?.metadata?.orderId || object?.client_reference_id || "");
  let handled = true;
  let note = "";

  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
    const orderId = orderIdFrom();
    const oid = toObjectId(orderId);
    const paid = type === "checkout.session.async_payment_succeeded" || object.payment_status === "paid" || object.payment_status === "no_payment_required";
    if (!oid) {
      handled = false;
      note = "No order on session";
    } else if (paid) {
      const result = await fulfillOrder(orderId, {
        provider: "stripe",
        reference: String(object.payment_intent || object.id || ""),
        amountCents: Math.round(Number(object.amount_total) || 0),
        note: `Stripe ${type} (${eventId})`,
      });
      note = result.ok ? "Order fulfilled" : result.error || "Fulfilment failed";
      if (!result.ok) handled = false;
    } else {
      await MarketplaceOrder.updateOne({ _id: oid }, { $set: { paymentStatus: "awaiting", paymentRef: String(object.id ?? "") } });
      note = "Payment pending (delayed method)";
    }
  } else if (type === "checkout.session.expired" || type === "checkout.session.async_payment_failed" || type === "payment_intent.payment_failed") {
    const orderId = orderIdFrom();
    if (toObjectId(orderId)) {
      await markOrderFailed(orderId, `Stripe ${type} (${eventId})`);
      note = "Order marked failed";
    } else {
      handled = false;
    }
  } else if (type === "charge.refunded") {
    const orderId = orderIdFrom();
    const oid = toObjectId(orderId);
    if (oid) {
      const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
      if (order) {
        const refunded = Math.round(Number(object.amount_refunded) || 0);
        const totalCents = Number(order.totalCents) || 0;
        const full = refunded >= totalCents;
        const settings = await getSettings();
        const now = new Date();
        const update: Lean = {
          $set: { refundedCents: Math.min(totalCents, refunded), paymentStatus: full ? "refunded" : "partially_refunded", orderStatus: full ? "refunded" : "partially_refunded", refundedAt: now },
          $push: { statusHistory: { status: full ? "refunded" : "partially_refunded", at: now, note: `Stripe charge.refunded (${eventId})` } },
        };
        if (full && settings.revokeOnRefund) {
          update.$set.fulfillmentStatus = "revoked";
          await MarketplaceAccess.updateMany({ orderId: oid, revokedAt: null }, { $set: { revokedAt: now } });
        }
        await MarketplaceOrder.updateOne({ _id: oid }, update);
        note = "Refund recorded";
      }
    } else {
      handled = false;
    }
  } else {
    handled = false;
  }

  await recordTransaction({
    orderId: toObjectId(orderIdFrom()) ?? new Types.ObjectId(),
    orderNumber: String(object?.metadata?.orderNumber ?? ""),
    provider: "stripe",
    type: "webhook",
    amountCents: Math.round(Number(object?.amount_total ?? object?.amount_refunded ?? 0) || 0),
    currency: String(object?.currency ?? "usd").toUpperCase().slice(0, 3),
    reference: String(object?.id ?? ""),
    status: handled ? "processed" : "ignored",
    idempotencyKey: `webhook:${eventId}`,
    message: `${type}: ${note}`.slice(0, 900),
  });
  return { ok: handled, handled, note };
}

/* ------------------------------------------------------------------ */
/* Order reads                                                         */
/* ------------------------------------------------------------------ */

export async function listOrdersForCustomer(userId: string, email: string): Promise<OrderView[]> {
  await dbConnect();
  const or: Lean[] = [{ userId }];
  if (email) or.push({ email: email.toLowerCase() });
  const rows = (await MarketplaceOrder.find({ $or: or }).sort({ createdAt: -1 }).limit(200).lean()) as Lean[];
  return rows.map(orderView);
}

export async function getOrderByNumberForViewer(orderNumber: string, token: string): Promise<{ order: OrderView; accessToken: string; isOwner: boolean } | null> {
  await dbConnect();
  const clean = String(orderNumber ?? "").trim().slice(0, 40);
  if (!clean) return null;
  const order = (await MarketplaceOrder.findOne({ orderNumber: clean }).lean()) as Lean | null;
  if (!order) return null;
  const user = await getCurrentUser();
  const ownerByUser = Boolean(user && (user.id === order.userId || user.role === "admin"));
  const ownerByEmail = Boolean(user && user.email && user.email.toLowerCase() === String(order.email ?? "").toLowerCase());
  const ownerByToken = Boolean(token && order.accessToken && safeEqualHex(String(token), String(order.accessToken)));
  if (!ownerByUser && !ownerByEmail && !ownerByToken) return null;
  return { order: orderView(order), accessToken: String(order.accessToken ?? ""), isOwner: ownerByUser || ownerByEmail || ownerByToken };
}

export async function getOrderAdmin(id: string): Promise<{ order: OrderView; accesses: AccessView[]; transactions: { id: string; type: string; provider: string; amountCents: number; currency: string; reference: string; status: string; message: string; createdAt: string }[] } | null> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return null;
  const order = (await MarketplaceOrder.findById(oid).lean()) as Lean | null;
  if (!order) return null;
  const [accesses, txRows] = await Promise.all([
    getAccessViews({ orderId: oid }),
    MarketplaceTransaction.find({ orderId: oid }).sort({ createdAt: -1 }).limit(50).lean() as Promise<Lean[]>,
  ]);
  return {
    order: orderView(order),
    accesses,
    transactions: txRows.map((row) => ({
      id: String(row._id),
      type: String(row.type ?? ""),
      provider: String(row.provider ?? ""),
      amountCents: Number(row.amountCents) || 0,
      currency: String(row.currency ?? "USD"),
      reference: String(row.reference ?? ""),
      status: String(row.status ?? ""),
      message: String(row.message ?? ""),
      createdAt: iso(row.createdAt),
    })),
  };
}

export async function listAdminOrders(opts: { q?: string; status?: string; provider?: string; page?: number; limit?: number }): Promise<{ items: OrderView[]; total: number; page: number; pageCount: number }> {
  await dbConnect();
  const filter: Lean = {};
  const q = String(opts.q ?? "").trim().slice(0, 80);
  if (q) {
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ orderNumber: re }, { email: re }, { name: re }, { transactionRef: re }, { couponCode: re }];
  }
  const status = String(opts.status ?? "");
  if (status === "pending") filter.orderStatus = { $in: ["pending", "awaiting_payment"] };
  else if (status === "paid") filter.orderStatus = { $in: ["paid", "processing", "completed"] };
  else if (status === "refunded") filter.orderStatus = { $in: ["refunded", "partially_refunded"] };
  else if (status) filter.orderStatus = status;
  if (opts.provider) filter.provider = opts.provider;
  const limit = Math.min(100, Math.max(1, opts.limit ?? 25));
  const page = Math.max(1, opts.page ?? 1);
  const [rows, total] = await Promise.all([
    MarketplaceOrder.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    MarketplaceOrder.countDocuments(filter),
  ]);
  return { items: (rows as Lean[]).map(orderView), total, page, pageCount: Math.max(1, Math.ceil(total / limit)) };
}

/* ------------------------------------------------------------------ */
/* Access + signed downloads                                           */
/* ------------------------------------------------------------------ */

function downloadSecret(): string {
  return process.env.MARKETPLACE_DOWNLOAD_SECRET || process.env.JWT_SECRET || "trytools-marketplace-dev-download-secret";
}

export function signDownloadUrl(fileId: string, accessId: string, ttlMs = DOWNLOAD_TTL_MS): { url: string; expiresInMinutes: number } {
  const exp = Math.floor((Date.now() + ttlMs) / 1000);
  const sig = createHmac("sha256", downloadSecret()).update(`${fileId}:${accessId}:${exp}`).digest("base64url");
  return {
    url: `/api/marketplace/download/${fileId}?access=${accessId}&exp=${exp}&sig=${sig}`,
    expiresInMinutes: Math.round(ttlMs / 60000),
  };
}

function accessIsActive(access: Lean, now = Date.now()): boolean {
  if (access.revokedAt) return false;
  if (access.expiresAt && new Date(access.expiresAt).getTime() <= now) return false;
  const limit = Number(access.downloadLimit) || 0;
  if (limit > 0 && (Number(access.downloadsUsed) || 0) >= limit) return false;
  return true;
}

/** Builds customer-facing access cards with fresh signed download URLs (only for active access). */
export async function getAccessViews(filter: { orderId?: Types.ObjectId; userId?: string; email?: string }): Promise<AccessView[]> {
  await dbConnect();
  let query: Lean = {};
  if (filter.orderId) query = { orderId: filter.orderId };
  else {
    const or: Lean[] = [];
    if (filter.userId) or.push({ userId: filter.userId });
    if (filter.email) or.push({ email: filter.email.toLowerCase() });
    if (!or.length) return [];
    query = { $or: or };
  }
  const accesses = (await MarketplaceAccess.find(query).sort({ createdAt: -1 }).limit(300).lean()) as Lean[];
  if (!accesses.length) return [];
  const productIds = [...new Set(accesses.map((a) => String(a.productId)))].map((id) => new Types.ObjectId(id));
  const orderIds = [...new Set(accesses.map((a) => String(a.orderId)))].map((id) => new Types.ObjectId(id));
  const [products, files, scaleOrders] = await Promise.all([
    MarketplaceProduct.find({ _id: { $in: productIds } }).select("title slug mainImage productType externalDeliveryUrl deletedAt").lean() as Promise<Lean[]>,
    MarketplaceProductFile.find({ productId: { $in: productIds }, downloadable: true }).sort({ createdAt: 1 }).lean() as Promise<Lean[]>,
    MarketplaceOrder.find({ _id: { $in: orderIds }, provider: "scale", scaleNote: { $ne: "" } }).select("items.productId scaleNote").lean() as Promise<Lean[]>,
  ]);
  /* "What you get" note for ScalePay orders, keyed by order + product. */
  const scaleNotes = new Map<string, string>();
  for (const order of scaleOrders) {
    for (const item of (order.items ?? []) as Lean[]) scaleNotes.set(`${String(order._id)}:${String(item.productId)}`, String(order.scaleNote));
  }
  const productMap = new Map(products.map((p) => [String(p._id), p]));
  const filesByProduct = new Map<string, Lean[]>();
  for (const file of files) {
    const key = String(file.productId);
    if (!filesByProduct.has(key)) filesByProduct.set(key, []);
    filesByProduct.get(key)!.push(file);
  }
  const now = Date.now();
  return accesses.map((access) => {
    const product = productMap.get(String(access.productId));
    const active = accessIsActive(access, now);
    const productFiles = filesByProduct.get(String(access.productId)) ?? [];
    const downloads: DownloadLinkView[] = active
      ? productFiles.map((file) => {
          const signed = signDownloadUrl(String(file._id), String(access._id));
          return {
            fileId: String(file._id),
            filename: String(file.filename ?? "file"),
            size: Number(file.size) || 0,
            version: String(file.version ?? "1.0"),
            mimeType: String(file.mimeType ?? "application/octet-stream"),
            url: signed.url,
            expiresInMinutes: signed.expiresInMinutes,
          };
        })
      : [];
    const deleted = Boolean(product?.deletedAt);
    return {
      id: String(access._id),
      orderId: String(access.orderId),
      orderNumber: String(access.orderNumber ?? ""),
      productId: String(access.productId),
      productTitle: String(product?.title ?? access.productTitle ?? "Product"),
      productSlug: String(product?.slug ?? ""),
      productImage: String(product?.mainImage ?? ""),
      productType: String(product?.productType ?? "other"),
      source: String(access.source ?? "purchase"),
      grantedAt: iso(access.grantedAt || access.createdAt),
      expiresAt: isoOrNull(access.expiresAt) ?? "",
      revokedAt: isoOrNull(access.revokedAt) ?? "",
      downloadLimit: Number(access.downloadLimit) || 0,
      downloadsUsed: Number(access.downloadsUsed) || 0,
      active,
      downloads,
      scaleNote: scaleNotes.get(`${String(access.orderId)}:${String(access.productId)}`) ?? "",
      externalDeliveryUrl: active && product && !deleted ? String(product.externalDeliveryUrl ?? "") : "",
      notes: access.revokedAt ? "Access was revoked for this order." : !active && access.expiresAt && new Date(access.expiresAt).getTime() <= now ? "Access period has ended." : !active && Number(access.downloadLimit) > 0 && Number(access.downloadsUsed) >= Number(access.downloadLimit) ? "Download limit reached." : "",
    };
  });
}

export async function getAccessForUser(userId: string, email: string): Promise<AccessView[]> {
  return getAccessViews({ userId, email });
}

export type DownloadResolution =
  | { ok: true; stream: Readable; filename: string; mimeType: string; size: number }
  | { ok: false; status: number; error: string };

/** Validates a signed download request, enforces access rules and logs the download. */
export async function resolveDownload(params: { fileId: string; accessId: string; exp: string; sig: string; ip?: string; userAgent?: string }): Promise<DownloadResolution> {
  await dbConnect();
  const fileOid = toObjectId(params.fileId);
  const accessOid = toObjectId(params.accessId);
  const exp = Math.floor(Number(params.exp));
  if (!fileOid || !accessOid || !Number.isFinite(exp) || !params.sig) return { ok: false, status: 400, error: "Download link is not valid." };
  const expected = createHmac("sha256", downloadSecret()).update(`${params.fileId}:${params.accessId}:${exp}`).digest("base64url");
  if (!safeEqualHex(params.sig, expected)) return { ok: false, status: 403, error: "Download link is not valid." };
  if (exp * 1000 < Date.now()) return { ok: false, status: 410, error: "This download link has expired. Open My Purchases to get a new link." };

  const access = (await MarketplaceAccess.findById(accessOid).lean()) as Lean | null;
  if (!access) return { ok: false, status: 404, error: "Purchase access was not found." };
  if (access.revokedAt) return { ok: false, status: 403, error: "Access to this file was revoked." };
  if (access.expiresAt && new Date(access.expiresAt).getTime() <= Date.now()) return { ok: false, status: 403, error: "Your access period for this product has ended." };
  const limit = Number(access.downloadLimit) || 0;
  if (limit > 0 && (Number(access.downloadsUsed) || 0) >= limit) return { ok: false, status: 429, error: "You have reached the download limit for this product." };

  const file = (await MarketplaceProductFile.findOne({ _id: fileOid, productId: access.productId, downloadable: true }).lean()) as Lean | null;
  if (!file) return { ok: false, status: 404, error: "File not found." };

  /* Atomically consume one download credit before streaming. */
  const consumed = await MarketplaceAccess.findOneAndUpdate(
    {
      _id: accessOid,
      revokedAt: null,
      $and: [
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
        ...(limit > 0 ? [{ $expr: { $lt: [{ $ifNull: ["$downloadsUsed", 0] }, limit] } }] : []),
      ],
    },
    { $inc: { downloadsUsed: 1 } },
    { new: true }
  ).lean();
  if (!consumed) return { ok: false, status: 429, error: "You have reached the download limit for this product." };

  await MarketplaceDownloadLog.create({
    accessId: accessOid,
    fileId: fileOid,
    productId: access.productId,
    userId: String(access.userId ?? ""),
    ip: String(params.ip ?? "").slice(0, 80),
    userAgent: String(params.userAgent ?? "").slice(0, 300),
  }).catch(() => {});

  try {
    const stream = await openStoredFileStream(file.gridId);
    return { ok: true, stream, filename: String(file.filename ?? "download"), mimeType: String(file.mimeType ?? "application/octet-stream"), size: Number(file.size) || 0 };
  } catch {
    /* Give the credit back when storage cannot serve the file. */
    await MarketplaceAccess.updateOne({ _id: accessOid }, { $inc: { downloadsUsed: -1 } }).catch(() => {});
    return { ok: false, status: 500, error: "The file is not available right now." };
  }
}

/** True when the current buyer already owns active access to a product. */
export async function viewerOwnsProduct(productId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  return userOwnsProduct(user.id, user.email, productId);
}

export async function userOwnsProduct(userId: string, email: string, productId: string): Promise<boolean> {
  const oid = toObjectId(productId);
  if (!oid) return false;
  await dbConnect();
  const or: Lean[] = [{ userId }];
  if (email) or.push({ email: email.toLowerCase() });
  const access = await MarketplaceAccess.findOne({
    productId: oid,
    $or: or,
    revokedAt: null,
    $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }],
  }).select("_id").lean();
  return Boolean(access);
}

/** Access ids owned by the user for a set of products (used to show "Purchased" on cards). */
export async function getOwnedProductIds(userId: string, email: string): Promise<string[]> {
  await dbConnect();
  const or: Lean[] = [{ userId }];
  if (email) or.push({ email: email.toLowerCase() });
  const rows = (await MarketplaceAccess.find({ $or: or, revokedAt: null, $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }] })
    .select("productId")
    .limit(1000)
    .lean()) as Lean[];
  return [...new Set(rows.map((row) => String(row.productId)))];
}

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

function reviewView(doc: Lean): PublicReview {
  return {
    id: String(doc._id),
    productId: String(doc.productId),
    name: String(doc.name ?? "Verified buyer"),
    rating: Math.max(1, Math.min(5, Number(doc.rating) || 5)),
    title: String(doc.title ?? ""),
    body: String(doc.body ?? ""),
    images: ((doc.images ?? []) as string[]).slice(0, 4),
    verifiedPurchase: doc.verifiedPurchase !== false,
    adminResponse: String(doc.adminResponse ?? ""),
    createdAt: iso(doc.createdAt),
  };
}

export async function listApprovedReviews(productId: string, limit = 40): Promise<PublicReview[]> {
  const oid = toObjectId(productId);
  if (!oid) return [];
  await dbConnect();
  const rows = (await MarketplaceReview.find({ productId: oid, status: "approved" }).sort({ createdAt: -1 }).limit(limit).lean()) as Lean[];
  return rows.map(reviewView);
}

export type ReviewEligibility = { eligible: boolean; reason: "ok" | "signin" | "not_purchased" | "already"; message: string; existing?: PublicReview };

export async function reviewEligibility(productId: string): Promise<ReviewEligibility> {
  const user = await getCurrentUser();
  if (!user) return { eligible: false, reason: "signin", message: "Sign in with the account you used to buy this product to write a review." };
  const oid = toObjectId(productId);
  if (!oid) return { eligible: false, reason: "not_purchased", message: "Product not found." };
  await dbConnect();
  const or: Lean[] = [{ userId: user.id }];
  if (user.email) or.push({ email: user.email.toLowerCase() });
  const access = await MarketplaceAccess.findOne({
    productId: oid,
    $or: or,
    revokedAt: null,
    $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }],
  })
    .sort({ createdAt: -1 })
    .lean();
  if (!access) return { eligible: false, reason: "not_purchased", message: "Only verified buyers can review this product." };
  const existing = (await MarketplaceReview.findOne({ productId: oid, userId: user.id }).lean()) as Lean | null;
  if (existing) return { eligible: false, reason: "already", message: existing.status === "pending" ? "Your review is waiting for approval." : "You have already reviewed this product.", existing: reviewView(existing) };
  return { eligible: true, reason: "ok", message: "" };
}

export async function submitReview(input: { productId: string; rating: number; title?: string; body: string; images?: string[] }): Promise<{ ok: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in to write a review." };
  const check = await reviewEligibility(input.productId);
  if (!check.eligible) return { ok: false, error: check.message };
  const rating = Math.floor(Number(input.rating));
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return { ok: false, error: "Choose a star rating from 1 to 5." };
  const title = String(input.title ?? "").trim().slice(0, 120);
  const body = sanitizeHtml(String(input.body ?? "")).replace(/<[^>]*>/g, "").trim().slice(0, 4000);
  if (body.length < 10) return { ok: false, error: "Write at least 10 characters about the product." };
  const images = (Array.isArray(input.images) ? input.images : []).map((src) => String(src ?? "")).filter((src) => /^(\/|https?:\/\/)/i.test(src)).slice(0, 4);
  const oid = toObjectId(input.productId)!;
  await dbConnect();
  const or: Lean[] = [{ userId: user.id }];
  if (user.email) or.push({ email: user.email.toLowerCase() });
  const access = await MarketplaceAccess.findOne({ productId: oid, $or: or, revokedAt: null }).sort({ createdAt: -1 }).lean();
  await MarketplaceReview.create({
    productId: oid,
    userId: user.id,
    orderId: access?.orderId ?? null,
    name: (user.name || "Verified buyer").slice(0, 80),
    email: user.email.toLowerCase(),
    rating,
    title,
    body,
    images,
    status: "pending",
    verifiedPurchase: true,
    adminResponse: "",
  });
  return { ok: true };
}

export async function listAdminReviews(status = ""): Promise<AdminReview[]> {
  await dbConnect();
  const filter: Lean = {};
  if (["pending", "approved", "hidden", "rejected"].includes(status)) filter.status = status;
  const rows = (await MarketplaceReview.find(filter).sort({ createdAt: -1 }).limit(200).lean()) as Lean[];
  const productIds = [...new Set(rows.map((row) => String(row.productId)))].map((id) => new Types.ObjectId(id));
  const products = (await MarketplaceProduct.find({ _id: { $in: productIds } }).select("title slug").lean()) as Lean[];
  const map = new Map(products.map((p) => [String(p._id), p]));
  return rows.map((row) => ({
    ...reviewView(row),
    email: String(row.email ?? ""),
    status: String(row.status ?? "pending"),
    productTitle: String(map.get(String(row.productId))?.title ?? "Product"),
    productSlug: String(map.get(String(row.productId))?.slug ?? ""),
  }));
}

export async function recomputeProductRating(productId: string): Promise<void> {
  const oid = toObjectId(productId);
  if (!oid) return;
  const rows = (await MarketplaceReview.find({ productId: oid, status: "approved" }).select("rating").lean()) as Lean[];
  const count = rows.length;
  const avg = count ? Math.round((rows.reduce((sum, row) => sum + (Number(row.rating) || 0), 0) / count) * 100) / 100 : 0;
  await MarketplaceProduct.updateOne({ _id: oid }, { $set: { ratingAvg: avg, ratingCount: count } });
}

export async function moderateReview(id: string, raw: Lean, adminEmail: string): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Review not found." };
  const review = (await MarketplaceReview.findById(oid).lean()) as Lean | null;
  if (!review) return { ok: false, error: "Review not found." };
  const action = String(raw.action ?? "");
  if (action === "delete") {
    await MarketplaceReview.deleteOne({ _id: oid });
    await recomputeProductRating(String(review.productId));
    return { ok: true };
  }
  const update: Lean = {};
  if (action === "approve") update.status = "approved";
  else if (action === "hide") update.status = "hidden";
  else if (action === "reject") update.status = "rejected";
  else if (action === "pending") update.status = "pending";
  else if (action === "respond") {
    update.adminResponse = sanitizeHtml(String(raw.response ?? "")).replace(/<[^>]*>/g, "").trim().slice(0, 2000);
  } else {
    return { ok: false, error: "Unknown review action." };
  }
  await MarketplaceReview.updateOne({ _id: oid }, { $set: update });
  if (update.status !== undefined) await recomputeProductRating(String(review.productId));
  void adminEmail;
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Customers                                                           */
/* ------------------------------------------------------------------ */

export async function listAdminCustomers(q = ""): Promise<{ email: string; name: string; userId: string; orders: number; paidOrders: number; totalSpentCents: number; lastOrderAt: string; createdAt: string }[]> {
  await dbConnect();
  const match: Lean = { email: { $ne: "" } };
  const clean = String(q ?? "").trim().slice(0, 80);
  if (clean) {
    const re = new RegExp(clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    match.$or = [{ email: re }, { name: re }];
  }
  const rows = await MarketplaceOrder.aggregate([
    { $match: match },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: "$email",
        name: { $last: "$name" },
        userId: { $last: { $cond: [{ $ne: ["$userId", ""] }, "$userId", "$$REMOVE"] } },
        orders: { $sum: 1 },
        paidOrders: { $sum: { $cond: [{ $ne: ["$paidAt", null] }, 1, 0] } },
        totalSpentCents: { $sum: { $cond: [{ $ne: ["$paidAt", null] }, { $max: [0, { $subtract: ["$totalCents", { $ifNull: ["$refundedCents", 0] }] }] }, 0] } },
        lastOrderAt: { $max: "$createdAt" },
        createdAt: { $min: "$createdAt" },
      },
    },
    { $sort: { lastOrderAt: -1 } },
    { $limit: 300 },
  ]);
  return rows.map((row: Lean) => ({
    email: String(row._id ?? ""),
    name: String(row.name ?? ""),
    userId: String(row.userId ?? ""),
    orders: Number(row.orders) || 0,
    paidOrders: Number(row.paidOrders) || 0,
    totalSpentCents: Number(row.totalSpentCents) || 0,
    lastOrderAt: iso(row.lastOrderAt),
    createdAt: iso(row.createdAt),
  }));
}

export async function sendCustomerEmail(to: string, subject: string, text: string, kind: "coupon" | "product_announcement" | "support" | "admin_note" = "admin_note"): Promise<{ ok: boolean; error?: string; status?: string }> {
  if (!isValidEmail(String(to ?? ""))) return { ok: false, error: "Email address is not valid." };
  const cleanSubject = String(subject ?? "").trim().slice(0, 200);
  const cleanText = String(text ?? "").trim().slice(0, 10_000);
  if (!cleanSubject) return { ok: false, error: "Subject is required." };
  if (cleanText.length < 5) return { ok: false, error: "Message is too short." };
  const result = await sendMarketplaceEmail({ kind, to: to.toLowerCase(), subject: cleanSubject, text: cleanText });
  if (result.status === "failed") return { ok: false, error: result.error || "Email could not be sent." };
  return { ok: true, status: result.status };
}

/* ------------------------------------------------------------------ */
/* Product files metadata (used by admin routes)                       */
/* ------------------------------------------------------------------ */

export async function recordProductFile(input: { productId: string; filename: string; mimeType: string; size: number; gridId: unknown; version?: string }): Promise<{ ok: boolean; error?: string; id?: string }> {
  await dbConnect();
  const oid = toObjectId(input.productId);
  if (!oid) return { ok: false, error: "Product not found." };
  const product = await MarketplaceProduct.findOne({ _id: oid, deletedAt: null }).select("_id").lean();
  if (!product) return { ok: false, error: "Product not found." };
  const created = await MarketplaceProductFile.create({
    productId: oid,
    filename: input.filename,
    mimeType: input.mimeType || "application/octet-stream",
    size: Math.max(0, Math.round(input.size)),
    gridId: input.gridId,
    version: String(input.version ?? "1.0").slice(0, 30) || "1.0",
    downloadable: true,
  });
  return { ok: true, id: String(created._id) };
}

export async function updateProductFile(fileId: string, raw: Lean): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(fileId);
  if (!oid) return { ok: false, error: "File not found." };
  const update: Lean = {};
  if (raw.version !== undefined) update.version = String(raw.version).trim().slice(0, 30) || "1.0";
  if (raw.downloadable !== undefined) update.downloadable = Boolean(raw.downloadable);
  if (raw.filename !== undefined) {
    const name = String(raw.filename).trim().slice(0, 240);
    if (name.length < 1) return { ok: false, error: "File name cannot be empty." };
    update.filename = name;
  }
  const res = await MarketplaceProductFile.updateOne({ _id: oid }, { $set: update });
  return res.matchedCount ? { ok: true } : { ok: false, error: "File not found." };
}

/** Deletes a file record and its private GridFS blob. Existing download grants for it stop working. */
export async function deleteProductFile(fileId: string): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(fileId);
  if (!oid) return { ok: false, error: "File not found." };
  const file = (await MarketplaceProductFile.findById(oid).lean()) as Lean | null;
  if (!file) return { ok: false, error: "File not found." };
  await MarketplaceProductFile.deleteOne({ _id: oid });
  await deleteStoredFile(file.gridId);
  await MarketplaceDownloadLog.deleteMany({ fileId: oid });
  return { ok: true };
}

/* Keep unused import referenced so type-only helpers stay available. */
void ORDER_STATUS_LABELS;
function ORDER_STATUS_LABELS(status: string): string {
  return orderStatusLabel(status);
}
void SIGNIN_REQUIRED;
void (null as unknown as MarketplaceOrderDoc);
void (null as unknown as MarketplaceCouponDoc);
void (null as unknown as MarketplaceAccessDoc);
