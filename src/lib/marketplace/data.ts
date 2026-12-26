import { Types } from "mongoose";
import { dbConnect } from "@/lib/mongodb";
import {
  MarketplaceAuditLog,
  MarketplaceCategory,
  MarketplaceProduct,
  MarketplaceProductFile,
  MarketplaceSalesTemplate,
  MarketplaceSearchLog,
  MarketplaceSettings,
  type MarketplaceCategoryDoc,
  type MarketplaceProductDoc,
  type MarketplaceSettingsDoc,
} from "./models";
import {
  CURRENCIES,
  PRODUCT_TYPES,
  PRICE_RANGES,
  STARTER_CATEGORIES,
  createSalesSection,
  defaultSalesSections,
  effectivePriceCents,
  escapeHtml,
  fuzzyMatches,
  isProductStatus,
  isProductType,
  parseCsv,
  parseList,
  parsePriceToCents,
  productTypeLabel,
  safeHref,
  safeImageSrc,
  sanitizeHtml,
  sanitizeSalesSections,
  slugify,
  toCsv,
  uniqueSlug,
  type CatalogFilters,
  type SalesSection,
} from "./core";
import { parseScaleCode } from "./scale-code";
import type {
  AdminProduct,
  AdminProductSummary,
  CategoryView,
  ProductDetail,
  ProductFileView,
  PublicProduct,
  SalesTemplateView,
  SettingsView,
} from "./types";

/* ------------------------------------------------------------------ */
/* Small shared helpers                                                */
/* ------------------------------------------------------------------ */

export const NEW_ARRIVAL_DAYS = 45;
export const CATALOG_PAGE_SIZE = 24;

type Lean = Record<string, any>;

export function isOid(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
}

export function toObjectId(value: unknown): Types.ObjectId | null {
  return isOid(value) ? new Types.ObjectId(value) : null;
}

function iso(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Filter for products that are live on the storefront right now. */
export function liveProductFilter(now = new Date()): Lean {
  return {
    deletedAt: null,
    visibility: "public",
    $or: [{ status: "published" }, { status: "scheduled", publishedAt: { $lte: now } }],
  };
}

/** True when the product is set up to sell through the owner's ScalePay hosted checkout. */
export function scaleReady(doc: Lean): boolean {
  return isHttpUrl(String(doc?.scaleCheckoutUrl ?? "").trim()) && Boolean(String(doc?.scaleCampaignId ?? doc?.scaleProductId ?? "").trim());
}

/** True when buyers leave TryTools to pay (external sales page or ScalePay checkout). */
export function isExternalCheckout(doc: Lean): boolean {
  return scaleReady(doc) || doc?.salesMode === "external";
}

/** The page buyers are sent to for external or ScalePay checkout. */
export function checkoutUrlFor(doc: Lean): string {
  return scaleReady(doc) ? String(doc.scaleCheckoutUrl ?? "").trim() : String(doc.externalUrl ?? "");
}

/** Embed IDs for the inline ScalePay checkout (needs all three IDs from the checkout link or embed code). */
function scaleEmbedIds(doc: Lean): { campaignId: string; flowId: string; cardId: string } | null {
  const campaignId = String(doc?.scaleCampaignId ?? "").trim();
  const flowId = String(doc?.scaleFlowId ?? "").trim();
  const cardId = String(doc?.scaleCardId ?? "").trim();
  return campaignId && flowId && cardId ? { campaignId, flowId, cardId } : null;
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

function settingsDefaults(): SettingsView & Record<string, unknown> {
  return {
    storeName: "TryTools Marketplace",
    tagline: "Discover. Download. Create. Grow.",
    currency: "USD",
    supportEmail: "",
    taxEnabled: false,
    taxRatePercent: 0,
    defaultDownloadLimit: 0,
    defaultAccessDays: 0,
    revokeOnRefund: true,
    allowGuestCheckout: true,
    externalCheckoutNote: "",
    bannerEnabled: false,
    bannerTitle: "",
    bannerText: "",
    bannerLink: "",
    bannerLabel: "Explore",
  };
}

export function settingsView(doc: Lean): SettingsView {
  const base = settingsDefaults();
  return {
    storeName: String(doc.storeName ?? base.storeName).slice(0, 120),
    tagline: String(doc.tagline ?? base.tagline).slice(0, 200),
    currency: CURRENCIES.includes(doc.currency) ? doc.currency : "USD",
    supportEmail: String(doc.supportEmail ?? "").slice(0, 200),
    taxEnabled: Boolean(doc.taxEnabled),
    taxRatePercent: Number(doc.taxRatePercent) || 0,
    defaultDownloadLimit: Number(doc.defaultDownloadLimit) || 0,
    defaultAccessDays: Number(doc.defaultAccessDays) || 0,
    revokeOnRefund: doc.revokeOnRefund !== false,
    allowGuestCheckout: doc.allowGuestCheckout !== false,
    externalCheckoutNote: String(doc.externalCheckoutNote ?? "").slice(0, 400),
    bannerEnabled: Boolean(doc.bannerEnabled),
    bannerTitle: String(doc.bannerTitle ?? "").slice(0, 160),
    bannerText: String(doc.bannerText ?? "").slice(0, 400),
    bannerLink: String(doc.bannerLink ?? "").slice(0, 600),
    bannerLabel: String(doc.bannerLabel ?? "Explore").slice(0, 40),
  };
}

/** Creates the settings document and starter categories once. Safe to call on every request. */
export async function ensureMarketplaceDefaults(): Promise<void> {
  await dbConnect();
  const existing = await MarketplaceSettings.findOne({ key: "default" }).lean();
  if (!existing) {
    try {
      await MarketplaceSettings.create({ key: "default" });
    } catch {
      /* race between two first requests: fine */
    }
  }
  const count = await MarketplaceCategory.estimatedDocumentCount();
  if (count === 0) {
    try {
      await MarketplaceCategory.insertMany(
        STARTER_CATEGORIES.map((cat, index) => ({
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          icon: cat.icon,
          order: index,
          parentId: null,
        }))
      );
    } catch {
      /* race: fine */
    }
  }
}

export async function getSettings(): Promise<SettingsView> {
  await dbConnect();
  let doc = await MarketplaceSettings.findOne({ key: "default" }).lean();
  if (!doc) {
    try {
      doc = (await MarketplaceSettings.create({ key: "default" })).toObject();
    } catch {
      doc = await MarketplaceSettings.findOne({ key: "default" }).lean();
    }
  }
  return settingsView(doc ?? {});
}

export async function getRawSettings(): Promise<Lean> {
  await dbConnect();
  const doc = await MarketplaceSettings.findOne({ key: "default" }).lean();
  return doc ?? settingsDefaults();
}

export async function saveSettings(raw: Lean): Promise<{ ok: boolean; error?: string; settings?: SettingsView }> {
  await dbConnect();
  const current = settingsView(await getRawSettings());
  const next: Lean = { ...current };
  if (raw.storeName !== undefined) {
    const value = String(raw.storeName).trim();
    if (value.length < 2 || value.length > 120) return { ok: false, error: "Store name must be 2 to 120 characters." };
    next.storeName = value;
  }
  if (raw.tagline !== undefined) next.tagline = String(raw.tagline).trim().slice(0, 200);
  if (raw.currency !== undefined) next.currency = CURRENCIES.includes(raw.currency) ? raw.currency : current.currency;
  if (raw.supportEmail !== undefined) {
    const value = String(raw.supportEmail).trim();
    if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { ok: false, error: "Support email is not valid." };
    next.supportEmail = value;
  }
  if (raw.taxEnabled !== undefined) next.taxEnabled = Boolean(raw.taxEnabled);
  if (raw.taxRatePercent !== undefined) {
    const rate = Number(raw.taxRatePercent);
    if (!Number.isFinite(rate) || rate < 0 || rate > 50) return { ok: false, error: "Tax rate must be between 0 and 50 percent." };
    next.taxRatePercent = round2(rate);
  }
  if (raw.defaultDownloadLimit !== undefined) {
    const n = Math.floor(Number(raw.defaultDownloadLimit));
    if (!Number.isFinite(n) || n < 0 || n > 100000) return { ok: false, error: "Default download limit must be 0 or more." };
    next.defaultDownloadLimit = n;
  }
  if (raw.defaultAccessDays !== undefined) {
    const n = Math.floor(Number(raw.defaultAccessDays));
    if (!Number.isFinite(n) || n < 0 || n > 36500) return { ok: false, error: "Default access days must be 0 or more." };
    next.defaultAccessDays = n;
  }
  if (raw.revokeOnRefund !== undefined) next.revokeOnRefund = Boolean(raw.revokeOnRefund);
  if (raw.allowGuestCheckout !== undefined) next.allowGuestCheckout = Boolean(raw.allowGuestCheckout);
  if (raw.externalCheckoutNote !== undefined) next.externalCheckoutNote = String(raw.externalCheckoutNote).trim().slice(0, 400);
  if (raw.bannerEnabled !== undefined) next.bannerEnabled = Boolean(raw.bannerEnabled);
  if (raw.bannerTitle !== undefined) next.bannerTitle = String(raw.bannerTitle).trim().slice(0, 160);
  if (raw.bannerText !== undefined) next.bannerText = String(raw.bannerText).trim().slice(0, 400);
  if (raw.bannerLink !== undefined) {
    const value = String(raw.bannerLink).trim();
    if (value && !safeHref(value) && !/^https?:\/\//i.test(value)) return { ok: false, error: "Banner link must be a full URL or a site path." };
    next.bannerLink = value;
  }
  if (raw.bannerLabel !== undefined) next.bannerLabel = String(raw.bannerLabel).trim().slice(0, 40) || "Explore";
  const { key: _key, ...fields } = next as Lean;
  void _key;
  const doc = await MarketplaceSettings.findOneAndUpdate({ key: "default" }, { $set: fields }, { new: true, upsert: true }).lean();
  return { ok: true, settings: settingsView(doc ?? fields) };
}

export function defaultSettingsView(): SettingsView {
  return settingsView({});
}

/* ------------------------------------------------------------------ */
/* Audit log                                                           */
/* ------------------------------------------------------------------ */

export async function logAudit(adminEmail: string, action: string, entity: string, entityId: string, note = ""): Promise<void> {
  try {
    await MarketplaceAuditLog.create({
      adminEmail: String(adminEmail || "").slice(0, 200),
      action: String(action).slice(0, 60),
      entity: entity.slice(0, 40),
      entityId: String(entityId || "").slice(0, 80),
      note: String(note || "").slice(0, 500),
    });
  } catch {
    /* auditing must never break the action */
  }
}

export async function listAuditLogs(limit = 30): Promise<{ adminEmail: string; action: string; entity: string; entityId: string; note: string; createdAt: string }[]> {
  await dbConnect();
  const rows = await MarketplaceAuditLog.find({}).sort({ createdAt: -1 }).limit(limit).lean();
  return rows.map((row: Lean) => ({
    adminEmail: String(row.adminEmail ?? ""),
    action: String(row.action ?? ""),
    entity: String(row.entity ?? ""),
    entityId: String(row.entityId ?? ""),
    note: String(row.note ?? ""),
    createdAt: iso(row.createdAt),
  }));
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export async function listCategoryViews(): Promise<CategoryView[]> {
  await dbConnect();
  const cats = await MarketplaceCategory.find({}).sort({ order: 1, name: 1 }).lean();
  const counts = await MarketplaceProduct.aggregate<{ _id: Types.ObjectId; n: number }>([
    { $match: liveProductFilter() },
    { $unwind: "$categoryIds" },
    { $group: { _id: "$categoryIds", n: { $sum: 1 } } },
  ]);
  const countMap = new Map<string, number>(counts.map((row) => [String(row._id), row.n]));
  const flat: CategoryView[] = cats.map((cat: Lean) => ({
    id: String(cat._id),
    name: String(cat.name ?? ""),
    slug: String(cat.slug ?? ""),
    description: String(cat.description ?? ""),
    image: String(cat.image ?? ""),
    icon: String(cat.icon ?? ""),
    parentId: cat.parentId ? String(cat.parentId) : null,
    order: Number(cat.order) || 0,
    featured: Boolean(cat.featured),
    seoTitle: String(cat.seoTitle ?? ""),
    seoDescription: String(cat.seoDescription ?? ""),
    productCount: countMap.get(String(cat._id)) ?? 0,
    children: [],
  }));
  return buildCategoryTree(flat);
}

/** Turns a flat category list into roots with nested children. */
export function buildCategoryTree(flat: CategoryView[]): CategoryView[] {
  const byId = new Map<string, CategoryView>();
  for (const cat of flat) byId.set(cat.id, { ...cat, children: [] });
  const roots: CategoryView[] = [];
  for (const cat of byId.values()) {
    if (cat.parentId && byId.has(cat.parentId)) byId.get(cat.parentId)!.children.push(cat);
    else roots.push(cat);
  }
  return roots;
}

/** Flat list in display order (parent followed by its children). */
export function flattenCategoryTree(tree: CategoryView[]): CategoryView[] {
  const out: CategoryView[] = [];
  const walk = (nodes: CategoryView[], depth: number, parentId: string | null) => {
    for (const node of nodes) {
      out.push({ ...node, parentId, order: depth });
      walk(node.children, depth + 1, node.id);
    }
  };
  walk(tree, 0, null);
  return out;
}

/** Category + all descendant ids, looked up by slug. */
export async function getCategoryWithDescendants(slug: string): Promise<{ category: CategoryView; ids: string[] } | null> {
  const tree = await listCategoryViews();
  const wanted = slugify(slug);
  let found: CategoryView | null = null;
  const search = (nodes: CategoryView[]) => {
    for (const node of nodes) {
      if (node.slug === wanted) found = node;
      if (!found) search(node.children);
    }
  };
  search(tree);
  if (!found) return null;
  const ids: string[] = [];
  const collect = (node: CategoryView) => {
    ids.push(node.id);
    node.children.forEach(collect);
  };
  collect(found);
  return { category: found, ids };
}

export async function saveCategory(raw: Lean, id?: string): Promise<{ ok: boolean; error?: string; id?: string }> {
  await dbConnect();
  const existing = id ? ((await MarketplaceCategory.findById(id).lean()) as Lean | null) : null;
  if (id && !existing) return { ok: false, error: "Category not found." };
  const name = String(raw.name ?? existing?.name ?? "").trim();
  if (name.length < 2 || name.length > 120) return { ok: false, error: "Category name must be 2 to 120 characters." };
  const taken = await MarketplaceCategory.find({ _id: { $ne: id ?? null } }).select("slug").lean();
  const wantedSlug = slugify(String(raw.slug ?? "") || name);
  const slug = uniqueSlug(wantedSlug || name, taken.map((c: Lean) => String(c.slug)));
  let parentId: Types.ObjectId | null = existing?.parentId ?? null;
  if (raw.parentId !== undefined) {
    if (!raw.parentId) parentId = null;
    else {
      const next = toObjectId(raw.parentId);
      if (!next) return { ok: false, error: "Parent category is not valid." };
      if (id && String(next) === id) return { ok: false, error: "A category cannot be its own parent." };
      const parent = await MarketplaceCategory.findById(next).lean();
      if (!parent) return { ok: false, error: "Parent category does not exist." };
      /* Prevent cycles: walk up from the new parent. */
      let cursor: Lean | null = parent as Lean;
      let guard = 0;
      while (cursor && guard < 20) {
        if (id && String(cursor.parentId ?? "") === id) return { ok: false, error: "A category cannot be moved under its own subcategory." };
        cursor = cursor.parentId ? ((await MarketplaceCategory.findById(cursor.parentId).lean()) as Lean | null) : null;
        guard += 1;
      }
      parentId = next;
    }
  }
  let order = Number(existing?.order ?? NaN);
  if (!existing) {
    const last = await MarketplaceCategory.find(parentId ? { parentId } : { parentId: null }).sort({ order: -1 }).limit(1).lean();
    order = last.length ? (Number(last[0].order) || 0) + 1 : 0;
  }
  if (raw.order !== undefined && Number.isFinite(Number(raw.order))) order = Math.floor(Number(raw.order));
  const fields = {
    name,
    slug,
    description: String(raw.description ?? existing?.description ?? "").trim().slice(0, 1000),
    image: raw.image !== undefined ? safeImageSrc(String(raw.image)) : String(existing?.image ?? ""),
    icon: String(raw.icon ?? existing?.icon ?? "").trim().toLowerCase().slice(0, 40),
    parentId,
    order,
    featured: raw.featured !== undefined ? Boolean(raw.featured) : Boolean(existing?.featured),
    seoTitle: String(raw.seoTitle ?? existing?.seoTitle ?? "").trim().slice(0, 180),
    seoDescription: String(raw.seoDescription ?? existing?.seoDescription ?? "").trim().slice(0, 320),
  };
  if (existing) {
    await MarketplaceCategory.updateOne({ _id: id }, { $set: fields });
    return { ok: true, id };
  }
  const created = await MarketplaceCategory.create(fields);
  return { ok: true, id: String(created._id) };
}

export async function deleteCategory(id: string): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Category not found." };
  const existing = (await MarketplaceCategory.findById(oid).lean()) as Lean | null;
  if (!existing) return { ok: false, error: "Category not found." };
  const parentId = existing.parentId ?? null;
  await MarketplaceCategory.updateMany({ parentId: oid }, { $set: { parentId } });
  await MarketplaceProduct.updateMany({ categoryIds: oid }, { $pull: { categoryIds: oid } });
  await MarketplaceProduct.updateMany({ primaryCategoryId: oid }, { $set: { primaryCategoryId: parentId } });
  await MarketplaceCategory.deleteOne({ _id: oid });
  return { ok: true };
}

export async function reorderCategory(id: string, direction: "up" | "down"): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Category not found." };
  const current = (await MarketplaceCategory.findById(oid).lean()) as Lean | null;
  if (!current) return { ok: false, error: "Category not found." };
  const siblings = (await MarketplaceCategory.find({ parentId: current.parentId ?? null }).sort({ order: 1, name: 1 }).lean()) as Lean[];
  const index = siblings.findIndex((row) => String(row._id) === id);
  if (index < 0) return { ok: false, error: "Category not found." };
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= siblings.length) return { ok: true };
  const a = siblings[index];
  const b = siblings[swapWith];
  const aOrder = Number(a.order) || 0;
  const bOrder = Number(b.order) || 0;
  await MarketplaceCategory.updateOne({ _id: a._id }, { $set: { order: aOrder === bOrder ? (direction === "up" ? aOrder - 1 : aOrder + 1) : bOrder } });
  await MarketplaceCategory.updateOne({ _id: b._id }, { $set: { order: aOrder === bOrder ? aOrder : aOrder } });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Product serialisation                                               */
/* ------------------------------------------------------------------ */

function categoryMapFrom(tree: CategoryView[]): Map<string, CategoryView> {
  const map = new Map<string, CategoryView>();
  const walk = (nodes: CategoryView[]) => {
    for (const node of nodes) {
      map.set(node.id, node);
      walk(node.children);
    }
  };
  walk(tree);
  return map;
}

export function toPublicProduct(doc: Lean, catMap: Map<string, CategoryView>, now = Date.now()): PublicProduct {
  const categoryIds: string[] = (doc.categoryIds ?? []).map((id: unknown) => String(id));
  const cats = categoryIds.map((id) => catMap.get(id)).filter(Boolean) as CategoryView[];
  const primaryId = doc.primaryCategoryId ? String(doc.primaryCategoryId) : categoryIds[0];
  const primary = primaryId ? catMap.get(primaryId) : cats[0];
  const priceCents = Math.max(0, Math.round(Number(doc.priceCents) || 0));
  const salePriceCents = doc.salePriceCents === null || doc.salePriceCents === undefined ? null : Math.max(0, Math.round(Number(doc.salePriceCents)));
  const finalPriceCents = effectivePriceCents(priceCents, salePriceCents);
  const publishedMs = doc.publishedAt ? new Date(doc.publishedAt).getTime() : 0;
  return {
    id: String(doc._id),
    title: String(doc.title ?? ""),
    slug: String(doc.slug ?? ""),
    shortDescription: String(doc.shortDescription ?? ""),
    image: String(doc.mainImage ?? ""),
    categoryNames: cats.map((cat) => cat.name),
    categorySlugs: cats.map((cat) => cat.slug),
    primaryCategorySlug: primary?.slug ?? "",
    type: String(doc.productType ?? "other"),
    typeLabel: productTypeLabel(String(doc.productType ?? "other")),
    priceCents,
    salePriceCents,
    finalPriceCents,
    currency: String(doc.currency ?? "USD"),
    featured: Boolean(doc.featured),
    bestseller: Boolean(doc.bestseller) || Number(doc.salesCount) >= 10,
    isNew: publishedMs > 0 && now - publishedMs <= NEW_ARRIVAL_DAYS * 24 * 60 * 60 * 1000,
    rating: Math.round((Number(doc.ratingAvg) || 0) * 10) / 10,
    ratingCount: Number(doc.ratingCount) || 0,
    vendor: String(doc.vendor ?? "TryTools"),
    free: finalPriceCents === 0,
    salesMode: isExternalCheckout(doc) ? "external" : "internal",
    createdAt: iso(doc.createdAt),
  };
}

function fileView(row: Lean): ProductFileView {
  return {
    id: String(row._id),
    filename: String(row.filename ?? "file"),
    mimeType: String(row.mimeType ?? "application/octet-stream"),
    size: Number(row.size) || 0,
    version: String(row.version ?? "1.0"),
    downloadable: row.downloadable !== false,
    createdAt: iso(row.createdAt),
  };
}

async function filesForProducts(ids: Types.ObjectId[]): Promise<Map<string, ProductFileView[]>> {
  const map = new Map<string, ProductFileView[]>();
  if (!ids.length) return map;
  const rows = (await MarketplaceProductFile.find({ productId: { $in: ids } }).sort({ createdAt: 1 }).lean()) as Lean[];
  for (const row of rows) {
    const key = String(row.productId);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(fileView(row));
  }
  return map;
}

/* ------------------------------------------------------------------ */
/* Public catalogue queries                                            */
/* ------------------------------------------------------------------ */

export type PublicListResult = {
  items: PublicProduct[];
  total: number;
  page: number;
  pageCount: number;
  vendors: string[];
  fuzzy: boolean;
};

function buildTokenFilters(q: string, catMap: Map<string, CategoryView>): { filters: Lean[]; scoreExprs: Lean[]; reList: { re: RegExp }[] } {
  const tokens = q.toLowerCase().split(/\s+/).map((t) => t.trim()).filter(Boolean).slice(0, 6);
  const filters: Lean[] = [];
  const scoreExprs: Lean[] = [];
  const reList: { re: RegExp }[] = [];
  let allTypes: string[] = [];
  for (const token of tokens) {
    const re = new RegExp(escapeRegex(token), "i");
    reList.push({ re });
    const matchedCats = [...catMap.values()].filter((cat) => re.test(cat.name) || re.test(cat.slug.replace(/-/g, " "))).map((cat) => new Types.ObjectId(cat.id));
    const types = PRODUCT_TYPES.filter((entry) => entry.id.includes(token) || entry.label.toLowerCase().includes(token)).map((entry) => entry.id);
    allTypes = allTypes.concat(types);
    filters.push({
      $or: [
        { title: re },
        { shortDescription: re },
        { description: re },
        { tags: re },
        { keywords: re },
        { vendor: re },
        { productType: re },
        { sku: re },
        ...(matchedCats.length ? [{ categoryIds: { $in: matchedCats } }] : []),
      ],
    });
    scoreExprs.push({
      $add: [
        { $cond: [{ $regexMatch: { input: { $ifNull: ["$title", ""] }, regex: re } }, 6, 0] },
        { $cond: [{ $regexMatch: { input: { $ifNull: ["$shortDescription", ""] }, regex: re } }, 2, 0] },
        { $cond: [{ $regexMatch: { input: { $ifNull: ["$description", ""] }, regex: re } }, 1, 0] },
        {
          $cond: [
            {
              $anyElementTrue: {
                $map: { input: { $ifNull: ["$tags", []] }, as: "t", in: { $regexMatch: { input: "$$t", regex: re } } },
              },
            },
            3,
            0,
          ],
        },
        {
          $cond: [
            {
              $anyElementTrue: {
                $map: { input: { $ifNull: ["$keywords", []] }, as: "t", in: { $regexMatch: { input: "$$t", regex: re } } },
              },
            },
            3,
            0,
          ],
        },
        ...(matchedCats.length
          ? [{ $cond: [{ $gt: [{ $size: { $setIntersection: [{ $ifNull: ["$categoryIds", []] }, matchedCats] } }, 0] }, 2, 0] }]
          : []),
      ],
    });
  }
  void allTypes;
  return { filters, scoreExprs, reList };
}

function sortStage(sort: string, hasQuery: boolean): Lean {
  switch (sort) {
    case "popular":
      return { salesCount: -1, viewCount: -1, ratingAvg: -1, _id: 1 };
    case "newest":
      return { publishedAt: -1, createdAt: -1, _id: 1 };
    case "price-asc":
      return { finalPriceCents: 1, createdAt: -1, _id: 1 };
    case "price-desc":
      return { finalPriceCents: -1, createdAt: -1, _id: 1 };
    case "rating":
      return { ratingAvg: -1, ratingCount: -1, _id: 1 };
    case "featured":
      return { featured: -1, salesCount: -1, _id: 1 };
    case "relevance":
      return hasQuery ? { score: -1, salesCount: -1, _id: 1 } : { featured: -1, salesCount: -1, _id: 1 };
    default:
      return { featured: -1, salesCount: -1, _id: 1 };
  }
}

async function queryPublicProducts(
  filters: CatalogFilters,
  opts: { limit: number; skip?: number; catMap: Map<string, CategoryView>; overrideIds?: Types.ObjectId[] | null; ignoreQuery?: boolean }
): Promise<{ items: PublicProduct[]; total: number }> {
  const now = new Date();
  const matchParts: Lean[] = [liveProductFilter(now)];
  const addFields: Lean = {
    finalPriceCents: {
      $cond: [
        { $and: [{ $ne: ["$salePriceCents", null] }, { $lt: ["$salePriceCents", "$priceCents"] }] },
        "$salePriceCents",
        "$priceCents",
      ],
    },
  };
  const postMatch: Lean[] = [];
  const q = opts.ignoreQuery ? "" : filters.q;

  if (q) {
    const { filters: tokenFilters, scoreExprs } = buildTokenFilters(q, opts.catMap);
    matchParts.push(...tokenFilters);
    addFields.score = scoreExprs.length ? { $add: scoreExprs } : 0;
  }
  if (opts.overrideIds) {
    matchParts.push({ _id: { $in: opts.overrideIds } });
  }
  if (filters.category && !opts.overrideIds) {
    const wanted = filters.category;
    const cat = [...opts.catMap.values()].find((entry) => entry.slug === wanted);
    if (!cat) return { items: [], total: 0 };
    const ids = collectIds(cat, opts.catMap);
    matchParts.push({ categoryIds: { $in: ids.map((id) => new Types.ObjectId(id)) } });
  }
  if (filters.type) matchParts.push({ productType: filters.type });
  if (filters.vendor) matchParts.push({ vendor: { $regex: `^${escapeRegex(filters.vendor)}$`, $options: "i" } });
  if (filters.flag === "new") {
    const cutoff = new Date(now.getTime() - NEW_ARRIVAL_DAYS * 24 * 60 * 60 * 1000);
    matchParts.push({ publishedAt: { $gte: cutoff } });
  }
  if (filters.flag === "bestseller") matchParts.push({ bestseller: true });
  if (filters.flag === "featured") matchParts.push({ featured: true });
  if (filters.feature === "bundled") matchParts.push({ productType: "bundle" });
  if (filters.feature === "lifetime") matchParts.push({ accessDays: 0 });
  if (filters.feature === "downloadable") {
    const ids = (await MarketplaceProductFile.distinct("productId")) as Types.ObjectId[];
    matchParts.push({ _id: { $in: ids } });
  }
  if (filters.price) {
    const range = PRICE_RANGES.find((entry) => entry.id === filters.price);
    if (range) {
      const bound: Lean = {};
      if (range.maxCents === 0) bound.$eq = 0;
      else {
        if (range.minCents > 0) bound.$gte = range.minCents;
        if (range.maxCents !== null) bound.$lte = range.maxCents;
      }
      postMatch.push({ finalPriceCents: bound });
    }
  }
  if (filters.rating) {
    const min = Math.max(1, Math.min(5, Number(filters.rating) || 0));
    postMatch.push({ ratingAvg: { $gte: min } });
  }

  const hasQuery = Boolean(q);
  const pipeline: Lean[] = [
    { $match: { $and: matchParts } },
    { $addFields: addFields },
    ...postMatch.map((match) => ({ $match: match })),
    { $sort: sortStage(filters.sort, hasQuery) },
    {
      $facet: {
        items: [{ $skip: opts.skip ?? 0 }, { $limit: opts.limit }],
        total: [{ $count: "n" }],
      },
    },
  ];
  const rows = (await MarketplaceProduct.aggregate(pipeline as never[])) as unknown as { items: Lean[]; total: { n: number }[] }[];
  const first = rows[0] ?? { items: [], total: [] };
  return {
    items: first.items.map((doc) => toPublicProduct(doc, opts.catMap, now.getTime())),
    total: first.total[0]?.n ?? 0,
  };
}

function collectIds(cat: CategoryView, catMap: Map<string, CategoryView>): string[] {
  const ids: string[] = [cat.id];
  for (const entry of catMap.values()) {
    if (entry.parentId === cat.id) ids.push(...collectIds(entry, catMap));
  }
  return ids;
}

/** Main storefront catalog query with filters, search, typo fallback and pagination. */
export async function listPublicProducts(filters: CatalogFilters, opts: { limit?: number } = {}): Promise<PublicListResult> {
  await dbConnect();
  const [tree, vendorsRaw] = await Promise.all([
    listCategoryViews(),
    MarketplaceProduct.distinct("vendor", liveProductFilter()),
  ]);
  const catMap = categoryMapFrom(tree);
  const limit = opts.limit ?? CATALOG_PAGE_SIZE;
  const page = Math.max(1, filters.page);
  const vendors = (vendorsRaw as string[]).filter(Boolean).sort((a, b) => a.localeCompare(b));
  let result = await queryPublicProducts(filters, { limit, skip: (page - 1) * limit, catMap });
  let fuzzy = false;
  let total = result.total;
  let items = result.items;

  if (filters.q && total === 0) {
    /* Typo-tolerant fallback: scan a bounded candidate set for close word matches. */
    const candidates = (await MarketplaceProduct.find(liveProductFilter()).select("title tags keywords vendor sku").limit(600).lean()) as Lean[];
    const candidateCats = [...catMap.values()].filter((cat) => fuzzyMatches(filters.q, cat.name)).map((cat) => new Types.ObjectId(cat.id));
    const matchedIds: Types.ObjectId[] = [];
    for (const doc of candidates) {
      const haystack = [doc.title, ...(doc.tags ?? []), ...(doc.keywords ?? []), doc.vendor, doc.sku].filter(Boolean).join(" ");
      if (fuzzyMatches(filters.q, haystack) || ((doc.categoryIds ?? []) as Types.ObjectId[]).some((id) => candidateCats.some((c) => String(c) === String(id)))) {
        matchedIds.push(doc._id as Types.ObjectId);
      }
    }
    if (matchedIds.length) {
      const retry = await queryPublicProducts({ ...filters, sort: filters.sort === "relevance" ? "popular" : filters.sort, page: 1 }, { limit, skip: 0, catMap, overrideIds: matchedIds, ignoreQuery: true });
      items = retry.items;
      total = retry.total;
      fuzzy = true;
    } else if (page > 1) {
      /* fall through: empty page */
    }
  }
  return {
    items,
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / limit)),
    vendors,
    fuzzy,
  };
}

/** Storefront homepage data: every shelf is read live from the database. */
export async function getHomeSections(): Promise<{
  tree: CategoryView[];
  featuredCategories: CategoryView[];
  featured: PublicProduct[];
  popular: PublicProduct[];
  newArrivals: PublicProduct[];
  bestsellers: PublicProduct[];
  free: PublicProduct[];
  bundles: PublicProduct[];
  recommended: PublicProduct[];
}> {
  await dbConnect();
  const tree = await listCategoryViews();
  const featuredCategories = tree.slice().sort((a, b) => Number(b.featured) - Number(a.featured) || b.productCount - a.productCount).slice(0, 8);
  const base = (): CatalogFilters => ({ q: "", category: "", type: "", price: "", rating: "", vendor: "", feature: "", flag: "", sort: "popular", page: 1 });
  const [featured, popular, newArrivals, bestsellers, free, bundles, recommended] = await Promise.all([
    listPublicProducts({ ...base(), flag: "featured", sort: "featured" }, { limit: 4 }),
    listPublicProducts({ ...base(), sort: "popular" }, { limit: 8 }),
    listPublicProducts({ ...base(), flag: "new", sort: "newest" }, { limit: 8 }),
    listPublicProducts({ ...base(), flag: "bestseller", sort: "popular" }, { limit: 8 }),
    listPublicProducts({ ...base(), price: "free", sort: "popular" }, { limit: 8 }),
    listPublicProducts({ ...base(), type: "bundle", sort: "popular" }, { limit: 4 }),
    listPublicProducts({ ...base(), sort: "rating" }, { limit: 8 }),
  ]);
  return {
    tree,
    featuredCategories,
    featured: featured.items,
    popular: popular.items,
    newArrivals: newArrivals.items,
    bestsellers: bestsellers.items,
    free: free.items,
    bundles: bundles.items,
    recommended: recommended.items,
  };
}

/** One product for the public product page, or null when it is not live. */
export async function getPublicProduct(slug: string, opts: { countView?: boolean } = {}): Promise<ProductDetail | null> {
  await dbConnect();
  const clean = slugify(slug);
  if (!clean) return null;
  const now = new Date();
  const doc = (await MarketplaceProduct.findOne({ ...liveProductFilter(now), slug: clean }).lean()) as Lean | null;
  if (!doc) return null;
  if (opts.countView !== false) {
    MarketplaceProduct.updateOne({ _id: doc._id }, { $inc: { viewCount: 1 } }).catch(() => {});
  }
  const tree = await listCategoryViews();
  const catMap = categoryMapFrom(tree);
  const pub = toPublicProduct(doc, catMap, now.getTime());
  const files = await filesForProducts([doc._id as Types.ObjectId]);
  const bundleIds: Types.ObjectId[] = (doc.bundleProductIds ?? []) as Types.ObjectId[];
  let bundleItems: ProductDetail["bundleItems"] = [];
  if (bundleIds.length) {
    const rows = (await MarketplaceProduct.find({ _id: { $in: bundleIds }, deletedAt: null }).lean()) as Lean[];
    const order = new Map(bundleIds.map((id, index) => [String(id), index]));
    bundleItems = rows
      .map((row) => {
        const p = toPublicProduct(row, catMap, now.getTime());
        return { id: p.id, title: p.title, slug: p.slug, image: p.image, finalPriceCents: p.finalPriceCents };
      })
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }
  const savedSections = sanitizeSalesSections(doc.salesSections);
  const salesSections: SalesSection[] = savedSections.length
    ? savedSections
    : defaultSalesSections({
        title: pub.title,
        shortDescription: pub.shortDescription,
        description: String(doc.description ?? ""),
        image: pub.image,
        gallery: (doc.gallery ?? []) as string[],
        typeLabel: pub.typeLabel,
        externalUrl: checkoutUrlFor(doc),
      });
  return {
    ...pub,
    description: String(doc.description ?? ""),
    gallery: ((doc.gallery ?? []) as string[]).filter((src) => safeImageSrc(String(src))),
    previewImages: ((doc.previewImages ?? []) as string[]).filter((src) => safeImageSrc(String(src))),
    tags: (doc.tags ?? []) as string[],
    keywords: (doc.keywords ?? []) as string[],
    sku: String(doc.sku ?? ""),
    salesSections,
    externalUrl: checkoutUrlFor(doc),
    externalDeliveryUrl: String(doc.externalDeliveryUrl ?? ""),
    scalePay: scaleReady(doc),
    scaleDisplay: scaleReady(doc) && doc.scaleDisplay === "embed" && scaleEmbedIds(doc) ? "embed" : "button",
    scaleEmbed: scaleReady(doc) && doc.scaleDisplay === "embed" ? scaleEmbedIds(doc) : null,
    downloadLimit: Number(doc.downloadLimit) || 0,
    accessDays: Number(doc.accessDays) || 0,
    files: files.get(pub.id) ?? [],
    bundleItems,
    seoTitle: String(doc.seoTitle ?? ""),
    seoDescription: String(doc.seoDescription ?? ""),
    updatedAt: iso(doc.updatedAt),
    publishedAt: iso(doc.publishedAt),
  };
}

/** Related products: same category first, then other popular picks. */
export async function getRelatedProducts(product: { id: string; categorySlugs?: string[] }, limit = 4): Promise<PublicProduct[]> {
  await dbConnect();
  const tree = await listCategoryViews();
  const catMap = categoryMapFrom(tree);
  const productOid = toObjectId(product.id);
  const now = new Date();
  const live = liveProductFilter(now);
  const out: PublicProduct[] = [];
  const seen = new Set<string>([product.id]);
  const wantedSlugs = new Set(product.categorySlugs ?? []);
  const catIds = [...catMap.values()].filter((cat) => wantedSlugs.has(cat.slug)).map((cat) => new Types.ObjectId(cat.id));
  if (catIds.length) {
    const rows = (await MarketplaceProduct.find({ ...live, _id: { $ne: productOid }, categoryIds: { $in: catIds } }).sort({ salesCount: -1, ratingAvg: -1 }).limit(limit).lean()) as Lean[];
    for (const row of rows) {
      const id = String(row._id);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(toPublicProduct(row, catMap, now.getTime()));
    }
  }
  if (out.length < limit) {
    const rows = (await MarketplaceProduct.find({ ...live, _id: { $nin: [...seen].map((id) => new Types.ObjectId(id)) } }).sort({ salesCount: -1, ratingAvg: -1 }).limit(limit - out.length).lean()) as Lean[];
    for (const row of rows) out.push(toPublicProduct(row, catMap, now.getTime()));
  }
  return out.slice(0, limit);
}

/** Products by id, for cart, wishlist and account pages. */
export async function getPublicProductsByIds(ids: string[]): Promise<PublicProduct[]> {
  await dbConnect();
  const oids = ids.map((id) => toObjectId(id)).filter(Boolean) as Types.ObjectId[];
  if (!oids.length) return [];
  const tree = await listCategoryViews();
  const catMap = categoryMapFrom(tree);
  const now = new Date();
  const rows = (await MarketplaceProduct.find({ ...liveProductFilter(now), _id: { $in: oids } }).lean()) as Lean[];
  const byId = new Map(rows.map((row) => [String(row._id), toPublicProduct(row, catMap, now.getTime())]));
  return ids.map((id) => byId.get(id)).filter(Boolean) as PublicProduct[];
}

/* ------------------------------------------------------------------ */
/* Search suggestions & logs                                           */
/* ------------------------------------------------------------------ */

export async function searchSuggestions(q: string): Promise<{ products: { title: string; slug: string; image: string; priceCents: number; currency: string }[]; categories: { name: string; slug: string }[] }> {
  await dbConnect();
  const clean = q.trim().slice(0, 60);
  if (clean.length < 2) return { products: [], categories: [] };
  const re = new RegExp(escapeRegex(clean), "i");
  const [products, cats] = await Promise.all([
    MarketplaceProduct.find({ ...liveProductFilter(), $or: [{ title: re }, { tags: re }, { keywords: re }] })
      .sort({ salesCount: -1 })
      .limit(6)
      .select("title slug mainImage priceCents salePriceCents currency")
      .lean(),
    MarketplaceCategory.find({ $or: [{ name: re }, { slug: re }] }).limit(4).select("name slug").lean(),
  ]);
  return {
    products: (products as Lean[]).map((row) => ({
      title: String(row.title ?? ""),
      slug: String(row.slug ?? ""),
      image: String(row.mainImage ?? ""),
      priceCents: effectivePriceCents(Number(row.priceCents) || 0, row.salePriceCents),
      currency: String(row.currency ?? "USD"),
    })),
    categories: (cats as Lean[]).map((row) => ({ name: String(row.name ?? ""), slug: String(row.slug ?? "") })),
  };
}

export async function recordSearch(query: string, results: number): Promise<void> {
  try {
    const clean = String(query ?? "").trim().toLowerCase().slice(0, 100);
    if (clean.length < 2) return;
    await MarketplaceSearchLog.create({ query: clean, results: Math.max(0, Math.floor(results)) });
  } catch {
    /* logging is best-effort */
  }
}

export async function popularSearches(limit = 8): Promise<{ query: string; count: number }[]> {
  await dbConnect();
  const rows = await MarketplaceSearchLog.aggregate<{ _id: string; count: number }>([
    { $group: { _id: "$query", count: { $sum: 1 }, withResults: { $sum: { $cond: [{ $gt: ["$results", 0] }, 1, 0] } } } },
    { $match: { withResults: { $gt: 0 } } },
    { $sort: { count: -1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => ({ query: String(row._id), count: row.count }));
}

/* ------------------------------------------------------------------ */
/* Admin product queries                                               */
/* ------------------------------------------------------------------ */

function adminSummary(doc: Lean, catMap: Map<string, CategoryView>, fileCount: number): AdminProductSummary {
  const priceCents = Math.max(0, Math.round(Number(doc.priceCents) || 0));
  const salePriceCents = doc.salePriceCents === null || doc.salePriceCents === undefined ? null : Math.max(0, Math.round(Number(doc.salePriceCents)));
  return {
    id: String(doc._id),
    title: String(doc.title ?? ""),
    slug: String(doc.slug ?? ""),
    status: String(doc.status ?? "draft"),
    productType: String(doc.productType ?? "other"),
    typeLabel: productTypeLabel(String(doc.productType ?? "other")),
    priceCents,
    salePriceCents,
    finalPriceCents: effectivePriceCents(priceCents, salePriceCents),
    currency: String(doc.currency ?? "USD"),
    image: String(doc.mainImage ?? ""),
    featured: Boolean(doc.featured),
    bestseller: Boolean(doc.bestseller),
    vendor: String(doc.vendor ?? ""),
    categoryNames: ((doc.categoryIds ?? []) as unknown[]).map((id) => catMap.get(String(id))?.name).filter(Boolean) as string[],
    sku: String(doc.sku ?? ""),
    salesCount: Number(doc.salesCount) || 0,
    viewCount: Number(doc.viewCount) || 0,
    fileCount,
    updatedAt: iso(doc.updatedAt),
    publishedAt: iso(doc.publishedAt),
  };
}

export async function listAdminProducts(opts: { q?: string; status?: string; type?: string; categoryId?: string; page?: number; limit?: number }): Promise<{ items: AdminProductSummary[]; total: number; page: number; pageCount: number }> {
  await dbConnect();
  const filter: Lean = { deletedAt: null };
  const q = String(opts.q ?? "").trim().slice(0, 80);
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: re }, { slug: re }, { sku: re }, { vendor: re }, { tags: re }];
  }
  if (opts.status && isProductStatus(opts.status)) filter.status = opts.status;
  if (opts.type && isProductType(opts.type)) filter.productType = opts.type;
  const catOid = toObjectId(opts.categoryId);
  if (catOid) filter.categoryIds = catOid;
  const limit = Math.min(200, Math.max(1, opts.limit ?? 50));
  const page = Math.max(1, opts.page ?? 1);
  const [rows, total, tree] = await Promise.all([
    MarketplaceProduct.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    MarketplaceProduct.countDocuments(filter),
    listCategoryViews(),
  ]);
  const catMap = categoryMapFrom(tree);
  const oids = (rows as Lean[]).map((row) => row._id as Types.ObjectId);
  const counts = oids.length
    ? await MarketplaceProductFile.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { productId: { $in: oids } } }, { $group: { _id: "$productId", n: { $sum: 1 } } }])
    : [];
  const countMap = new Map(counts.map((row) => [String(row._id), row.n]));
  return {
    items: (rows as Lean[]).map((row) => adminSummary(row, catMap, countMap.get(String(row._id)) ?? 0)),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getAdminProduct(id: string): Promise<AdminProduct | null> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return null;
  const doc = (await MarketplaceProduct.findOne({ _id: oid, deletedAt: null }).lean()) as Lean | null;
  if (!doc) return null;
  const files = await filesForProducts([oid]);
  return {
    id: String(doc._id),
    title: String(doc.title ?? ""),
    slug: String(doc.slug ?? ""),
    shortDescription: String(doc.shortDescription ?? ""),
    description: String(doc.description ?? ""),
    mainImage: String(doc.mainImage ?? ""),
    gallery: (doc.gallery ?? []) as string[],
    previewImages: (doc.previewImages ?? []) as string[],
    categoryIds: ((doc.categoryIds ?? []) as unknown[]).map(String),
    primaryCategoryId: doc.primaryCategoryId ? String(doc.primaryCategoryId) : "",
    tags: (doc.tags ?? []) as string[],
    keywords: (doc.keywords ?? []) as string[],
    productType: String(doc.productType ?? "ebook"),
    sku: String(doc.sku ?? ""),
    priceCents: Number(doc.priceCents) || 0,
    salePriceCents: doc.salePriceCents === null || doc.salePriceCents === undefined ? null : Number(doc.salePriceCents),
    currency: String(doc.currency ?? "USD"),
    featured: Boolean(doc.featured),
    bestseller: Boolean(doc.bestseller),
    visibility: doc.visibility === "restricted" ? "restricted" : "public",
    status: String(doc.status ?? "draft"),
    publishedAt: iso(doc.publishedAt),
    vendor: String(doc.vendor ?? "TryTools"),
    salesMode: doc.salesMode === "external" ? "external" : "internal",
    externalUrl: String(doc.externalUrl ?? ""),
    externalDeliveryUrl: String(doc.externalDeliveryUrl ?? ""),
    scaleProductId: String(doc.scaleProductId ?? ""),
    scaleCheckoutUrl: String(doc.scaleCheckoutUrl ?? ""),
    scaleCampaignId: String(doc.scaleCampaignId ?? ""),
    scaleFlowId: String(doc.scaleFlowId ?? ""),
    scaleCardId: String(doc.scaleCardId ?? ""),
    scaleDisplay: doc.scaleDisplay === "embed" ? "embed" : "button",
    scaleNote: String(doc.scaleNote ?? ""),
    downloadLimit: Number(doc.downloadLimit) || 0,
    accessDays: Number(doc.accessDays) || 0,
    bundleProductIds: ((doc.bundleProductIds ?? []) as unknown[]).map(String),
    salesSections: sanitizeSalesSections(doc.salesSections),
    seoTitle: String(doc.seoTitle ?? ""),
    seoDescription: String(doc.seoDescription ?? ""),
    ratingAvg: Number(doc.ratingAvg) || 0,
    ratingCount: Number(doc.ratingCount) || 0,
    salesCount: Number(doc.salesCount) || 0,
    viewCount: Number(doc.viewCount) || 0,
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
    files: files.get(String(doc._id)) ?? [],
  };
}

/** Products that can be picked as bundle items (id, title, price) for the editor. */
export async function bundleCandidateOptions(excludeId?: string): Promise<{ id: string; title: string; productType: string; finalPriceCents: number }[]> {
  await dbConnect();
  const exclude = toObjectId(excludeId);
  const rows = (await MarketplaceProduct.find({ deletedAt: null, productType: { $ne: "bundle" }, ...(exclude ? { _id: { $ne: exclude } } : {}) })
    .sort({ title: 1 })
    .limit(500)
    .select("title productType priceCents salePriceCents")
    .lean()) as Lean[];
  return rows.map((row) => ({
    id: String(row._id),
    title: String(row.title ?? ""),
    productType: String(row.productType ?? "other"),
    finalPriceCents: effectivePriceCents(Number(row.priceCents) || 0, row.salePriceCents),
  }));
}

/* ------------------------------------------------------------------ */
/* Admin product validation & writes                                   */
/* ------------------------------------------------------------------ */

export type ProductFields = {
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  mainImage: string;
  gallery: string[];
  previewImages: string[];
  categoryIds: Types.ObjectId[];
  primaryCategoryId: Types.ObjectId | null;
  tags: string[];
  keywords: string[];
  productType: string;
  sku: string;
  priceCents: number;
  salePriceCents: number | null;
  currency: string;
  featured: boolean;
  bestseller: boolean;
  visibility: "public" | "restricted";
  status: "draft" | "published" | "scheduled" | "archived";
  publishedAt: Date | null;
  vendor: string;
  salesMode: "internal" | "external";
  externalUrl: string;
  externalDeliveryUrl: string;
  scaleProductId: string;
  scaleCheckoutUrl: string;
  scaleCampaignId: string;
  scaleFlowId: string;
  scaleCardId: string;
  scaleDisplay: "button" | "embed";
  scaleNote: string;
  downloadLimit: number;
  accessDays: number;
  bundleProductIds: Types.ObjectId[];
  salesSections: SalesSection[];
  seoTitle: string;
  seoDescription: string;
};

function cleanImageList(value: unknown, max = 24): string[] {
  const raw = Array.isArray(value) ? value : typeof value === "string" ? value.split(/[\n,]/) : [];
  const out: string[] = [];
  for (const entry of raw) {
    const src = safeImageSrc(String(entry ?? "").trim());
    if (src && !out.includes(src)) out.push(src);
    if (out.length >= max) break;
  }
  return out;
}

function cleanList(value: unknown, max = 24): string[] {
  if (Array.isArray(value)) return parseList(value.map((v) => String(v ?? "")).join(","), max, 50);
  return parseList(String(value ?? ""), max, 50);
}

function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** Validates and normalises product input from the admin editor or CSV import. */
export async function buildProductFields(
  raw: Lean,
  ctx: { id?: string; existing?: Lean | null } = {}
): Promise<{ ok: true; fields: ProductFields } | { ok: false; error: string }> {
  await dbConnect();
  const existing = ctx.existing ?? null;
  const title = String(raw.title ?? existing?.title ?? "").trim().slice(0, 200);
  if (title.length < 2) return { ok: false, error: "Product name must be at least 2 characters." };

  const rawSlug = slugify(String(raw.slug ?? "") || title);
  const siblingRows = await MarketplaceProduct.find({
    deletedAt: null,
    slug: new RegExp(`^${escapeRegex(rawSlug || "x")}`),
    ...(ctx.id ? { _id: { $ne: new Types.ObjectId(ctx.id) } } : {}),
  })
    .select("slug")
    .lean();
  const slug = uniqueSlug(rawSlug || title, (siblingRows as Lean[]).map((row) => String(row.slug)));

  const shortDescription = String(raw.shortDescription ?? existing?.shortDescription ?? "").trim().slice(0, 320);
  const description = sanitizeHtml(String(raw.description ?? existing?.description ?? "")).slice(0, 150_000);
  const mainImage = raw.mainImage !== undefined ? safeImageSrc(String(raw.mainImage ?? "")) : String(existing?.mainImage ?? "");
  const gallery = raw.gallery !== undefined ? cleanImageList(raw.gallery) : ((existing?.gallery ?? []) as string[]);
  const previewImages = raw.previewImages !== undefined ? cleanImageList(raw.previewImages) : ((existing?.previewImages ?? []) as string[]);

  const allCats = (await MarketplaceCategory.find({}).select("_id").lean()) as Lean[];
  const validCatIds = new Set(allCats.map((row) => String(row._id)));
  let categoryIds: string[] = raw.categoryIds !== undefined ? (Array.isArray(raw.categoryIds) ? raw.categoryIds.map(String) : []) : ((existing?.categoryIds ?? []) as unknown[]).map(String);
  categoryIds = [...new Set(categoryIds.filter((id) => validCatIds.has(id)))].slice(0, 8);
  let primaryCategoryId = raw.primaryCategoryId !== undefined ? String(raw.primaryCategoryId ?? "") : existing?.primaryCategoryId ? String(existing.primaryCategoryId) : "";
  if (!categoryIds.includes(primaryCategoryId)) primaryCategoryId = categoryIds[0] ?? "";

  const tags = raw.tags !== undefined ? cleanList(raw.tags, 24) : ((existing?.tags ?? []) as string[]);
  const keywords = raw.keywords !== undefined ? cleanList(raw.keywords, 24) : ((existing?.keywords ?? []) as string[]);

  const productType = raw.productType !== undefined ? String(raw.productType) : String(existing?.productType ?? "ebook");
  if (!isProductType(productType)) return { ok: false, error: "Choose a valid product type." };

  const sku = String(raw.sku ?? existing?.sku ?? "").trim().slice(0, 80);

  let priceCents: number | null;
  if (raw.priceCents !== undefined) {
    const n = Number(raw.priceCents);
    priceCents = Number.isFinite(n) && n >= 0 && n <= 100_000_000 ? Math.round(n) : null;
  } else if (raw.price !== undefined) {
    priceCents = parsePriceToCents(raw.price);
  } else {
    priceCents = Number(existing?.priceCents) || 0;
  }
  if (priceCents === null) return { ok: false, error: "Regular price is not valid. Use a number like 27 or 27.50." };
  if (priceCents > 5_000_000) return { ok: false, error: "Regular price is too high." };

  let salePriceCents: number | null = null;
  if (raw.salePriceCents !== undefined || raw.salePrice !== undefined) {
    const source = raw.salePriceCents !== undefined ? raw.salePriceCents : raw.salePrice;
    if (source === null || source === undefined || source === "") salePriceCents = null;
    else {
      const cents = raw.salePriceCents !== undefined ? Number(source) : parsePriceToCents(source);
      if (cents === null || !Number.isFinite(cents) || cents < 0) return { ok: false, error: "Sale price is not valid. Leave it empty for no sale." };
      salePriceCents = Math.round(cents);
      if (salePriceCents >= priceCents) salePriceCents = null;
    }
  } else if (existing?.salePriceCents !== null && existing?.salePriceCents !== undefined) {
    salePriceCents = Number(existing.salePriceCents);
  }

  const currencyRaw = String(raw.currency ?? existing?.currency ?? "USD").toUpperCase();
  const currency = CURRENCIES.includes(currencyRaw as (typeof CURRENCIES)[number]) ? currencyRaw : "USD";

  const featured = raw.featured !== undefined ? Boolean(raw.featured) : Boolean(existing?.featured);
  const bestseller = raw.bestseller !== undefined ? Boolean(raw.bestseller) : Boolean(existing?.bestseller);
  const visibility = raw.visibility === "restricted" ? "restricted" : raw.visibility === "public" ? "public" : (existing?.visibility === "restricted" ? "restricted" : "public");
  const status = raw.status !== undefined ? String(raw.status) : String(existing?.status ?? "draft");
  if (!isProductStatus(status)) return { ok: false, error: "Choose a valid product status." };

  let publishedAt: Date | null = existing?.publishedAt ?? null;
  if (raw.publishedAt !== undefined) {
    if (!raw.publishedAt) publishedAt = null;
    else {
      const date = new Date(String(raw.publishedAt));
      if (Number.isNaN(date.getTime())) return { ok: false, error: "Publication date is not valid." };
      publishedAt = date;
    }
  }
  if (status === "published" && !publishedAt) publishedAt = new Date();
  if (status === "scheduled") {
    if (!publishedAt) return { ok: false, error: "Choose a publication date for a scheduled product." };
    if (publishedAt.getTime() <= Date.now()) publishedAt = new Date(Date.now() + 60 * 1000);
  }
  if (status === "draft" && raw.publishedAt === "") publishedAt = null;

  const vendor = String(raw.vendor ?? existing?.vendor ?? "TryTools").trim().slice(0, 120) || "TryTools";

  /* ScalePay checkout: accept the ScalePay checkout link, embed code or iframe code; the ScalePay product ID is optional. */
  const scaleProductId = raw.scaleProductId !== undefined ? String(raw.scaleProductId ?? "").trim().slice(0, 200) : String(existing?.scaleProductId ?? "");
  let scaleCheckoutUrl = String(existing?.scaleCheckoutUrl ?? "").trim();
  let scaleCampaignId = String(existing?.scaleCampaignId ?? "").trim();
  let scaleFlowId = String(existing?.scaleFlowId ?? "").trim();
  let scaleCardId = String(existing?.scaleCardId ?? "").trim();
  if (raw.scaleCheckoutUrl !== undefined) {
    const pasted = String(raw.scaleCheckoutUrl ?? "").trim();
    if (!pasted) {
      scaleCheckoutUrl = "";
      scaleCampaignId = "";
      scaleFlowId = "";
      scaleCardId = "";
    } else {
      const parsed = parseScaleCode(pasted);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      scaleCheckoutUrl = parsed.code.checkoutUrl.slice(0, 600);
      scaleCampaignId = parsed.code.campaignId;
      scaleFlowId = parsed.code.flowId;
      scaleCardId = parsed.code.cardId;
    }
  }
  if (scaleCheckoutUrl && !isHttpUrl(scaleCheckoutUrl)) return { ok: false, error: "ScalePay checkout link must be a full URL that starts with https://" };
  if (scaleProductId && !scaleCheckoutUrl) return { ok: false, error: "Add the ScalePay checkout link or embed code for this product, or clear the ScalePay product ID." };
  const scaleDisplay: "button" | "embed" = raw.scaleDisplay === "embed" ? "embed" : raw.scaleDisplay === "button" ? "button" : (existing?.scaleDisplay === "embed" ? "embed" : "button");
  if (scaleCheckoutUrl && scaleDisplay === "embed" && !(scaleCampaignId && scaleFlowId && scaleCardId)) {
    return { ok: false, error: "Embedded ScalePay checkout needs the campaign, flow and card IDs. Paste the ScalePay embed code, or choose the button option." };
  }
  const scaleOn = Boolean(scaleCheckoutUrl && (scaleProductId || scaleCampaignId));
  const scaleNote = String(raw.scaleNote ?? existing?.scaleNote ?? "").trim().slice(0, 300);

  const salesMode: "internal" | "external" = raw.salesMode === "external" ? "external" : raw.salesMode === "internal" ? "internal" : (existing?.salesMode === "external" ? "external" : "internal");
  let externalUrl = String(raw.externalUrl ?? existing?.externalUrl ?? "").trim().slice(0, 600);
  if (salesMode === "external") {
    if (!isHttpUrl(externalUrl)) {
      /* A ScalePay product does not need a separate external sales URL. */
      if (!scaleOn) return { ok: false, error: "External sales page needs a full URL that starts with https://" };
      externalUrl = "";
    }
  } else if (externalUrl && !isHttpUrl(externalUrl)) externalUrl = "";
  let externalDeliveryUrl = String(raw.externalDeliveryUrl ?? existing?.externalDeliveryUrl ?? "").trim().slice(0, 600);
  if (externalDeliveryUrl && !isHttpUrl(externalDeliveryUrl)) return { ok: false, error: "External delivery link must be a full URL that starts with https://" };

  let downloadLimit = existing ? Number(existing.downloadLimit) || 0 : 0;
  let accessDays = existing ? Number(existing.accessDays) || 0 : 0;
  if (raw.downloadLimit !== undefined) {
    const n = Math.floor(Number(raw.downloadLimit));
    if (!Number.isFinite(n) || n < 0 || n > 100000) return { ok: false, error: "Download limit must be 0 (unlimited) or more." };
    downloadLimit = n;
  }
  if (raw.accessDays !== undefined) {
    const n = Math.floor(Number(raw.accessDays));
    if (!Number.isFinite(n) || n < 0 || n > 36500) return { ok: false, error: "Access days must be 0 (lifetime) or more." };
    accessDays = n;
  }

  let bundleProductIds: Types.ObjectId[] = [];
  if (productType === "bundle") {
    const rawIds = Array.isArray(raw.bundleProductIds) ? raw.bundleProductIds.map(String) : ((existing?.bundleProductIds ?? []) as unknown[]).map(String);
    const oids = [...new Set(rawIds)].map((id) => toObjectId(id)).filter(Boolean) as Types.ObjectId[];
    if (ctx.id) bundleProductIds = oids.filter((id) => String(id) !== ctx.id);
    else bundleProductIds = oids;
    if (bundleProductIds.length) {
      const found = (await MarketplaceProduct.find({ _id: { $in: bundleProductIds }, deletedAt: null }).select("_id").lean()) as Lean[];
      const ok = new Set(found.map((row) => String(row._id)));
      bundleProductIds = bundleProductIds.filter((id) => ok.has(String(id)));
    }
    if (!bundleProductIds.length) return { ok: false, error: "Add at least one product to this bundle." };
  }

  let salesSections: SalesSection[] = existing ? sanitizeSalesSections(existing.salesSections) : [];
  if (raw.salesSections !== undefined) salesSections = sanitizeSalesSections(raw.salesSections);

  const seoTitle = String(raw.seoTitle ?? existing?.seoTitle ?? "").trim().slice(0, 180);
  const seoDescription = String(raw.seoDescription ?? existing?.seoDescription ?? "").trim().slice(0, 320);

  return {
    ok: true,
    fields: {
      title,
      slug,
      shortDescription,
      description,
      mainImage,
      gallery,
      previewImages,
      categoryIds: categoryIds.map((id) => new Types.ObjectId(id)),
      primaryCategoryId: primaryCategoryId ? new Types.ObjectId(primaryCategoryId) : null,
      tags,
      keywords,
      productType,
      sku,
      priceCents,
      salePriceCents,
      currency,
      featured,
      bestseller,
      visibility,
      status,
      publishedAt,
      vendor,
      salesMode,
      externalUrl,
      externalDeliveryUrl,
      scaleProductId,
      scaleCheckoutUrl,
      scaleCampaignId,
      scaleFlowId,
      scaleCardId,
      scaleDisplay,
      scaleNote,
      downloadLimit,
      accessDays,
      bundleProductIds,
      salesSections,
      seoTitle,
      seoDescription,
    },
  };
}

export async function createProduct(raw: Lean): Promise<{ ok: boolean; error?: string; id?: string; slug?: string }> {
  await dbConnect();
  const built = await buildProductFields(raw, {});
  if (!built.ok) return { ok: false, error: built.error };
  const doc = await MarketplaceProduct.create(built.fields);
  return { ok: true, id: String(doc._id), slug: built.fields.slug };
}

export async function updateProduct(id: string, raw: Lean): Promise<{ ok: boolean; error?: string; id?: string; slug?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Product not found." };
  const existing = (await MarketplaceProduct.findOne({ _id: oid, deletedAt: null }).lean()) as Lean | null;
  if (!existing) return { ok: false, error: "Product not found." };
  const built = await buildProductFields(raw, { id, existing });
  if (!built.ok) return { ok: false, error: built.error };
  await MarketplaceProduct.updateOne({ _id: oid }, { $set: built.fields });
  return { ok: true, id, slug: built.fields.slug };
}

export async function duplicateProduct(id: string): Promise<{ ok: boolean; error?: string; id?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Product not found." };
  const doc = (await MarketplaceProduct.findOne({ _id: oid, deletedAt: null }).lean()) as Lean | null;
  if (!doc) return { ok: false, error: "Product not found." };
  const copies = (await MarketplaceProduct.find({ slug: new RegExp(`^${escapeRegex(String(doc.slug))}-copy`) }).select("slug").lean()) as Lean[];
  const slug = uniqueSlug(`${doc.slug}-copy`, copies.map((row) => String(row.slug)));
  const title = `${String(doc.title).slice(0, 190)} (copy)`;
  const sections = sanitizeSalesSections(doc.salesSections).map((section) => ({ ...section, id: `s${Math.random().toString(36).slice(2, 10)}` }));
  const copy = {
    ...doc,
    _id: undefined,
    __v: undefined,
    title,
    slug,
    status: "draft",
    publishedAt: null,
    featured: false,
    bestseller: false,
    ratingAvg: 0,
    ratingCount: 0,
    salesCount: 0,
    viewCount: 0,
    deletedAt: null,
    salesSections: sections,
    createdAt: undefined,
    updatedAt: undefined,
  };
  delete copy._id;
  delete copy.__v;
  delete copy.createdAt;
  delete copy.updatedAt;
  const created = await MarketplaceProduct.create(copy);
  return { ok: true, id: String(created._id) };
}

export async function archiveProduct(id: string): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Product not found." };
  const res = await MarketplaceProduct.updateOne({ _id: oid, deletedAt: null }, { $set: { status: "archived" } });
  return res.matchedCount ? { ok: true } : { ok: false, error: "Product not found." };
}

/** Soft-deletes a product. Orders keep their snapshot of the purchase. */
export async function softDeleteProduct(id: string): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Product not found." };
  const res = await MarketplaceProduct.updateOne({ _id: oid, deletedAt: null }, { $set: { deletedAt: new Date(), status: "archived" } });
  return res.matchedCount ? { ok: true } : { ok: false, error: "Product not found." };
}

export async function bulkUpdateProducts(ids: string[], action: string): Promise<{ ok: boolean; error?: string; changed: number }> {
  await dbConnect();
  const oids = ids.map((id) => toObjectId(id)).filter(Boolean) as Types.ObjectId[];
  if (!oids.length) return { ok: false, error: "Select at least one product.", changed: 0 };
  const filter: Lean = { _id: { $in: oids }, deletedAt: null };
  let changed = 0;
  switch (action) {
    case "publish": {
      const r1 = await MarketplaceProduct.updateMany({ ...filter, publishedAt: null }, { $set: { publishedAt: new Date() } });
      const r2 = await MarketplaceProduct.updateMany(filter, { $set: { status: "published" } });
      changed = r2.modifiedCount + r1.modifiedCount;
      break;
    }
    case "draft":
      changed = (await MarketplaceProduct.updateMany(filter, { $set: { status: "draft" } })).modifiedCount;
      break;
    case "archive":
      changed = (await MarketplaceProduct.updateMany(filter, { $set: { status: "archived" } })).modifiedCount;
      break;
    case "feature":
      changed = (await MarketplaceProduct.updateMany(filter, { $set: { featured: true } })).modifiedCount;
      break;
    case "unfeature":
      changed = (await MarketplaceProduct.updateMany(filter, { $set: { featured: false } })).modifiedCount;
      break;
    case "delete":
      changed = (await MarketplaceProduct.updateMany(filter, { $set: { deletedAt: new Date(), status: "archived" } })).modifiedCount;
      break;
    default:
      return { ok: false, error: "Unknown bulk action.", changed: 0 };
  }
  return { ok: true, changed };
}

/* ------------------------------------------------------------------ */
/* CSV export and import                                               */
/* ------------------------------------------------------------------ */

const CSV_HEADERS = [
  "id",
  "title",
  "slug",
  "short_description",
  "status",
  "type",
  "sku",
  "price",
  "sale_price",
  "currency",
  "categories",
  "tags",
  "keywords",
  "vendor",
  "featured",
  "bestseller",
  "sales_mode",
  "external_url",
  "scale_product_id",
  "scale_checkout_url",
  "download_limit",
  "access_days",
  "seo_title",
  "seo_description",
];

export async function exportProductsCsv(): Promise<string> {
  await dbConnect();
  const docs = (await MarketplaceProduct.find({ deletedAt: null }).sort({ updatedAt: -1 }).lean()) as Lean[];
  const cats = (await MarketplaceCategory.find({}).select("_id slug").lean()) as Lean[];
  const catSlug = new Map(cats.map((row) => [String(row._id), String(row.slug)]));
  const rows = docs.map((doc) => ({
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    short_description: doc.shortDescription,
    status: doc.status,
    type: doc.productType,
    sku: doc.sku,
    price: (Number(doc.priceCents) / 100).toFixed(2),
    sale_price: doc.salePriceCents === null || doc.salePriceCents === undefined ? "" : (Number(doc.salePriceCents) / 100).toFixed(2),
    currency: doc.currency,
    categories: ((doc.categoryIds ?? []) as unknown[]).map((id) => catSlug.get(String(id))).filter(Boolean).join(";"),
    tags: ((doc.tags ?? []) as string[]).join(";"),
    keywords: ((doc.keywords ?? []) as string[]).join(";"),
    vendor: doc.vendor,
    featured: doc.featured ? "yes" : "no",
    bestseller: doc.bestseller ? "yes" : "no",
    sales_mode: doc.salesMode,
    external_url: doc.externalUrl,
    scale_product_id: doc.scaleProductId ?? "",
    scale_checkout_url: doc.scaleCheckoutUrl ?? "",
    download_limit: doc.downloadLimit,
    access_days: doc.accessDays,
    seo_title: doc.seoTitle,
    seo_description: doc.seoDescription,
  }));
  return toCsv(CSV_HEADERS, rows);
}

/** Imports products from CSV. Rows match existing products by id, slug or SKU. */
export async function importProductsCsv(text: string): Promise<{ ok: boolean; error?: string; created: number; updated: number; skipped: number; errors: string[] }> {
  await dbConnect();
  const rows = parseCsv(text);
  if (rows.length < 2) return { ok: false, error: "CSV has no product rows. Add a header row and at least one product row.", created: 0, updated: 0, skipped: 0, errors: [] };
  const header = rows[0].map((cell) => cell.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = (row: string[], name: string): string | undefined => {
    const index = header.indexOf(name);
    return index >= 0 ? (row[index] ?? "").trim() : undefined;
  };
  if (!header.includes("title") && !header.includes("id")) {
    return { ok: false, error: "CSV needs a 'title' column (use the exported file as a template).", created: 0, updated: 0, skipped: 0, errors: [] };
  }
  const allCats = (await MarketplaceCategory.find({}).select("_id slug").lean()) as Lean[];
  const catBySlug = new Map<string, string>(allCats.map((row) => [String(row.slug).toLowerCase(), String(row._id)]));
  const yes = (value: string | undefined): boolean | undefined => {
    if (value === undefined || value === "") return undefined;
    return /^(1|yes|true|y)$/i.test(value.trim());
  };
  let created = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.every((cell) => !cell.trim())) continue;
    const line = i + 1;
    try {
      const id = col(row, "id") ?? "";
      let existing: Lean | null = null;
      if (isOid(id)) existing = (await MarketplaceProduct.findOne({ _id: new Types.ObjectId(id), deletedAt: null }).lean()) as Lean | null;
      if (!existing) {
        const slug = slugify(col(row, "slug") ?? "");
        const sku = col(row, "sku") ?? "";
        if (slug) existing = (await MarketplaceProduct.findOne({ slug, deletedAt: null }).lean()) as Lean | null;
        if (!existing && sku) existing = (await MarketplaceProduct.findOne({ sku, deletedAt: null }).lean()) as Lean | null;
      }
      const raw: Lean = {};
      if (existing) {
        const setIf = (key: string, value: string | undefined) => {
          if (value !== undefined) raw[key] = value;
        };
        setIf("title", col(row, "title"));
        setIf("slug", col(row, "slug"));
        setIf("shortDescription", col(row, "short_description"));
        setIf("status", col(row, "status"));
        setIf("productType", col(row, "type"));
        setIf("sku", col(row, "sku"));
        setIf("price", col(row, "price"));
        if (col(row, "sale_price") !== undefined) raw.salePrice = col(row, "sale_price");
        setIf("currency", col(row, "currency"));
        if (col(row, "categories") !== undefined) {
          raw.categoryIds = (col(row, "categories") ?? "").split(";").map((s) => catBySlug.get(s.trim().toLowerCase())).filter(Boolean);
        }
        if (col(row, "tags") !== undefined) raw.tags = col(row, "tags");
        if (col(row, "keywords") !== undefined) raw.keywords = col(row, "keywords");
        setIf("vendor", col(row, "vendor"));
        if (col(row, "featured") !== undefined) raw.featured = yes(col(row, "featured"));
        if (col(row, "bestseller") !== undefined) raw.bestseller = yes(col(row, "bestseller"));
        setIf("salesMode", col(row, "sales_mode"));
        setIf("externalUrl", col(row, "external_url"));
        setIf("scaleProductId", col(row, "scale_product_id"));
        setIf("scaleCheckoutUrl", col(row, "scale_checkout_url"));
        setIf("downloadLimit", col(row, "download_limit"));
        setIf("accessDays", col(row, "access_days"));
        setIf("seoTitle", col(row, "seo_title"));
        setIf("seoDescription", col(row, "seo_description"));
        const built = await buildProductFields(raw, { id: String(existing._id), existing });
        if (!built.ok) {
          errors.push(`Row ${line}: ${built.error}`);
          skipped += 1;
          continue;
        }
        await MarketplaceProduct.updateOne({ _id: existing._id }, { $set: built.fields });
        updated += 1;
      } else {
        raw.title = col(row, "title") ?? "";
        raw.slug = col(row, "slug") ?? "";
        raw.shortDescription = col(row, "short_description") ?? "";
        raw.status = col(row, "status") ?? "draft";
        raw.productType = col(row, "type") ?? "ebook";
        raw.sku = col(row, "sku") ?? "";
        raw.price = col(row, "price") ?? "0";
        raw.salePrice = col(row, "sale_price") ?? "";
        raw.currency = col(row, "currency") ?? "USD";
        raw.categoryIds = (col(row, "categories") ?? "").split(";").map((s) => catBySlug.get(s.trim().toLowerCase())).filter(Boolean);
        raw.tags = col(row, "tags") ?? "";
        raw.keywords = col(row, "keywords") ?? "";
        raw.vendor = col(row, "vendor") ?? "TryTools";
        raw.featured = yes(col(row, "featured")) ?? false;
        raw.bestseller = yes(col(row, "bestseller")) ?? false;
        raw.salesMode = col(row, "sales_mode") ?? "internal";
        raw.externalUrl = col(row, "external_url") ?? "";
        raw.scaleProductId = col(row, "scale_product_id") ?? "";
        raw.scaleCheckoutUrl = col(row, "scale_checkout_url") ?? "";
        raw.downloadLimit = col(row, "download_limit") ?? 0;
        raw.accessDays = col(row, "access_days") ?? 0;
        raw.seoTitle = col(row, "seo_title") ?? "";
        raw.seoDescription = col(row, "seo_description") ?? "";
        if (!String(raw.title).trim()) {
          errors.push(`Row ${line}: title is empty.`);
          skipped += 1;
          continue;
        }
        const built = await buildProductFields(raw, {});
        if (!built.ok) {
          errors.push(`Row ${line}: ${built.error}`);
          skipped += 1;
          continue;
        }
        await MarketplaceProduct.create(built.fields);
        created += 1;
      }
    } catch (error) {
      errors.push(`Row ${line}: ${error instanceof Error ? error.message : "could not save"}`);
      skipped += 1;
    }
  }
  return { ok: true, created, updated, skipped, errors: errors.slice(0, 20) };
}

/* ------------------------------------------------------------------ */
/* Sales page templates                                                */
/* ------------------------------------------------------------------ */

export async function listSalesTemplates(): Promise<SalesTemplateView[]> {
  await dbConnect();
  const rows = (await MarketplaceSalesTemplate.find({}).sort({ updatedAt: -1 }).limit(100).lean()) as Lean[];
  return rows.map((row) => ({
    id: String(row._id),
    name: String(row.name ?? ""),
    sections: sanitizeSalesSections(row.sections),
    updatedAt: iso(row.updatedAt),
  }));
}

export async function saveSalesTemplate(raw: Lean): Promise<{ ok: boolean; error?: string; template?: SalesTemplateView }> {
  await dbConnect();
  const name = String(raw.name ?? "").trim().slice(0, 120);
  if (name.length < 2) return { ok: false, error: "Template name must be at least 2 characters." };
  const sections = sanitizeSalesSections(raw.sections);
  if (!sections.length) return { ok: false, error: "Add at least one section before saving a template." };
  const id = toObjectId(raw.id);
  let doc: Lean | null = null;
  if (id) doc = (await MarketplaceSalesTemplate.findByIdAndUpdate(id, { $set: { name, sections } }, { new: true }).lean()) as Lean | null;
  if (!doc) doc = (await MarketplaceSalesTemplate.create({ name, sections })).toObject();
  return {
    ok: true,
    template: { id: String(doc!._id), name: String(doc!.name), sections, updatedAt: iso(doc!.updatedAt) },
  };
}

export async function deleteSalesTemplate(id: string): Promise<{ ok: boolean; error?: string }> {
  await dbConnect();
  const oid = toObjectId(id);
  if (!oid) return { ok: false, error: "Template not found." };
  const res = await MarketplaceSalesTemplate.deleteOne({ _id: oid });
  return res.deletedCount ? { ok: true } : { ok: false, error: "Template not found." };
}

/** Blueprint of a new product for the editor (not saved until the admin saves). */
export function newProductDefaults(settings: SettingsView, categories: CategoryView[]): AdminProduct {
  const stamp = new Date().toISOString();
  return {
    id: "",
    title: "",
    slug: "",
    shortDescription: "",
    description: "",
    mainImage: "",
    gallery: [],
    previewImages: [],
    categoryIds: [],
    primaryCategoryId: "",
    tags: [],
    keywords: [],
    productType: "ebook",
    sku: "",
    priceCents: 0,
    salePriceCents: null,
    currency: settings.currency,
    featured: false,
    bestseller: false,
    visibility: "public",
    status: "draft",
    publishedAt: "",
    vendor: "TryTools",
    salesMode: "internal",
    externalUrl: "",
    externalDeliveryUrl: "",
    scaleProductId: "",
    scaleCheckoutUrl: "",
    scaleCampaignId: "",
    scaleFlowId: "",
    scaleCardId: "",
    scaleDisplay: "button",
    scaleNote: "",
    downloadLimit: settings.defaultDownloadLimit,
    accessDays: settings.defaultAccessDays,
    bundleProductIds: [],
    salesSections: [],
    seoTitle: "",
    seoDescription: "",
    ratingAvg: 0,
    ratingCount: 0,
    salesCount: 0,
    viewCount: 0,
    createdAt: stamp,
    updatedAt: stamp,
    files: [],
  };
}

/** Default sales sections for the editor "Start from default layout" button. */
export function defaultSectionsForEditor(product: Pick<AdminProduct, "title" | "shortDescription" | "description" | "mainImage" | "gallery" | "productType" | "externalUrl">): SalesSection[] {
  const sections = defaultSalesSections({
    title: product.title || "Your product",
    shortDescription: product.shortDescription,
    description: product.description,
    image: product.mainImage,
    gallery: product.gallery,
    typeLabel: productTypeLabel(product.productType),
    externalUrl: product.externalUrl,
  });
  return sections.map((section) => ({ ...section, id: `s${Math.random().toString(36).slice(2, 10)}` }));
}

void createSalesSection;
void escapeHtml;
