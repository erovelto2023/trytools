/**
 * TryTools Marketplace — pure shared logic.
 *
 * This file has no database, framework or browser imports, so it can be used
 * by server code, client components and unit tests (node --experimental-strip-types).
 */

/* ------------------------------------------------------------------ */
/* Catalogue constants                                                 */
/* ------------------------------------------------------------------ */

export const PRODUCT_TYPES = [
  { id: "ebook", label: "Ebook", delivery: "PDF, EPUB or MOBI files" },
  { id: "course", label: "Course", delivery: "Course access or an external course link" },
  { id: "template", label: "Template", delivery: "ZIP, PDF, DOCX or XLSX files" },
  { id: "software", label: "Software", delivery: "ZIP, installer or license" },
  { id: "graphics", label: "Graphics", delivery: "PNG, JPG, SVG or PSD files" },
  { id: "audio", label: "Audio", delivery: "MP3 or WAV files" },
  { id: "video", label: "Video", delivery: "MP4 file or streaming link" },
  { id: "spreadsheet", label: "Spreadsheet", delivery: "XLSX or CSV files" },
  { id: "printable", label: "Printable", delivery: "PDF or image files to print" },
  { id: "membership", label: "Membership", delivery: "Membership access details" },
  { id: "bundle", label: "Bundle", delivery: "Several products in one purchase" },
  { id: "other", label: "Other digital product", delivery: "Downloadable files" },
] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number]["id"];
export const PRODUCT_TYPE_IDS = PRODUCT_TYPES.map((entry) => entry.id) as [ProductType, ...ProductType[]];

export function isProductType(value: unknown): value is ProductType {
  return typeof value === "string" && PRODUCT_TYPES.some((entry) => entry.id === value);
}

export function productTypeLabel(type: string): string {
  return PRODUCT_TYPES.find((entry) => entry.id === type)?.label ?? "Digital product";
}

export const PRODUCT_STATUSES = [
  { id: "draft", label: "Draft" },
  { id: "published", label: "Published" },
  { id: "scheduled", label: "Scheduled" },
  { id: "archived", label: "Archived" },
] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]["id"];
export const PRODUCT_STATUS_IDS = PRODUCT_STATUSES.map((entry) => entry.id) as [ProductStatus, ...ProductStatus[]];
export function isProductStatus(value: unknown): value is ProductStatus {
  return typeof value === "string" && PRODUCT_STATUSES.some((entry) => entry.id === value);
}

export const ORDER_STATUSES = [
  { id: "pending", label: "Pending" },
  { id: "awaiting_payment", label: "Awaiting payment" },
  { id: "paid", label: "Paid" },
  { id: "processing", label: "Processing" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" },
  { id: "refunded", label: "Refunded" },
  { id: "partially_refunded", label: "Partially refunded" },
  { id: "cancelled", label: "Cancelled" },
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number]["id"];
export function orderStatusLabel(status: string): string {
  return ORDER_STATUSES.find((entry) => entry.id === status)?.label ?? status;
}

export const PAYMENT_STATUSES = ["unpaid", "awaiting", "paid", "failed", "refunded", "partially_refunded", "not_required"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const FULFILLMENT_STATUSES = ["unfulfilled", "fulfilled", "revoked"] as const;
export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number];

export const PAYMENT_PROVIDERS = [
  { id: "free", label: "Free" },
  { id: "stripe", label: "Stripe" },
  { id: "scale", label: "ScalePay" },
  { id: "test", label: "Test payment" },
  { id: "external", label: "External checkout" },
  { id: "admin", label: "Added by admin" },
] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number]["id"];
export function paymentProviderLabel(id: string): string {
  return PAYMENT_PROVIDERS.find((entry) => entry.id === id)?.label ?? id;
}

export const COUPON_TYPES = [
  { id: "percent", label: "Percentage discount" },
  { id: "fixed", label: "Fixed amount discount" },
] as const;
export type CouponType = (typeof COUPON_TYPES)[number]["id"];

export const COUPON_SCOPES = [
  { id: "all", label: "Whole order" },
  { id: "products", label: "Selected products" },
  { id: "categories", label: "Selected categories" },
] as const;
export type CouponScope = (typeof COUPON_SCOPES)[number]["id"];

export const PRODUCT_TYPE_OPTIONS = PRODUCT_TYPES.map((entry) => ({ id: entry.id, label: entry.label }));
export const ORDER_STATUS_OPTIONS = ORDER_STATUSES.map((entry) => ({ id: entry.id, label: entry.label }));
export const SORT_OPTIONS = [
  { id: "relevance", label: "Most relevant" },
  { id: "popular", label: "Most popular" },
  { id: "newest", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "rating", label: "Highest rated" },
  { id: "featured", label: "Featured first" },
] as const;
export type SortId = (typeof SORT_OPTIONS)[number]["id"];
export function isSortId(value: unknown): value is SortId {
  return typeof value === "string" && SORT_OPTIONS.some((entry) => entry.id === value);
}

export const PRICE_RANGES = [
  { id: "free", label: "Free", minCents: 0, maxCents: 0 },
  { id: "under10", label: "Under $10", minCents: 1, maxCents: 999 },
  { id: "10-25", label: "$10 – $25", minCents: 1000, maxCents: 2500 },
  { id: "25-50", label: "$25 – $50", minCents: 2501, maxCents: 5000 },
  { id: "50plus", label: "$50 and over", minCents: 5001, maxCents: null },
] as const;
export type PriceRangeId = (typeof PRICE_RANGES)[number]["id"];
export function isPriceRangeId(value: unknown): value is PriceRangeId {
  return typeof value === "string" && PRICE_RANGES.some((entry) => entry.id === value);
}

export const FEATURE_FILTERS = [
  { id: "downloadable", label: "Downloadable files" },
  { id: "lifetime", label: "Lifetime access" },
  { id: "bundled", label: "Bundle" },
] as const;
export type FeatureFilterId = (typeof FEATURE_FILTERS)[number]["id"];

export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR"] as const;

export const MAX_PRODUCT_IMAGE_BYTES = 6 * 1024 * 1024;
export const MAX_PRODUCT_FILE_BYTES = 200 * 1024 * 1024;

/** Default starter categories. The database holds the live list; this is only the first-run seed. */
export const STARTER_CATEGORIES: { name: string; slug: string; description: string; icon: string }[] = [
  { name: "Ebooks & Digital Books", slug: "ebooks", description: "Read-to-learn guides, handbooks and digital books for every goal.", icon: "book-open" },
  { name: "Online Courses", slug: "courses", description: "Step-by-step video courses with lessons you can follow at your pace.", icon: "graduation-cap" },
  { name: "Guides & Workbooks", slug: "guides", description: "Practical workbooks and printable guides with templates to fill in.", icon: "compass" },
  { name: "Templates & Documents", slug: "templates", description: "Ready-made documents, resumes, contracts and page templates.", icon: "layout-template" },
  { name: "Graphics & Design Assets", slug: "graphics", description: "Illustrations, icons, mockups and social media graphics.", icon: "palette" },
  { name: "Software & Applications", slug: "software", description: "Desktop apps, browser tools and license keys.", icon: "app-window" },
  { name: "Business Resources", slug: "business", description: "Plans, pitch decks, checklists and systems for small business.", icon: "briefcase" },
  { name: "Marketing & Advertising", slug: "marketing", description: "Campaign kits, ad templates, funnels and copywriting packs.", icon: "megaphone" },
  { name: "Video & Audio", slug: "video-audio", description: "Stock clips, music, sound effects and video overlays.", icon: "film" },
  { name: "Printables", slug: "printables", description: "Planners, trackers, games and pages made to print at home.", icon: "printer" },
  { name: "Games & Activities", slug: "games", description: "Digital games, activity books and screen-free family fun.", icon: "gamepad-2" },
  { name: "AI & Prompt Packs", slug: "ai-prompts", description: "Prompt libraries and AI workflows for creators and teams.", icon: "sparkles" },
  { name: "Planners & Organizers", slug: "planners", description: "Daily, weekly and project planners for digital or paper use.", icon: "calendar-days" },
  { name: "Data & Spreadsheets", slug: "spreadsheets", description: "Trackers, dashboards and spreadsheets that do the math for you.", icon: "table-2" },
  { name: "Scripts & Development", slug: "developer", description: "Code snippets, scripts, boilerplates and developer tools.", icon: "code" },
  { name: "Bundles & Collections", slug: "bundles", description: "Several products grouped together at a lower price.", icon: "package" },
];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** Builds a free slug from a title. `taken` holds slugs already in use. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const root = slugify(base) || "item";
  const used = new Set(taken);
  if (!used.has(root)) return root;
  for (let n = 2; n < 1000; n += 1) {
    const next = `${root}-${n}`;
    if (!used.has(next)) return next;
  }
  return `${root}-${Date.now()}`;
}

/** Splits text such as "a, b, c" or lines into clean unique values. */
export function parseList(value: string, max = 40, maxLength = 60): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of value.split(/[,\n]/)) {
    const clean = part.trim().replace(/\s+/g, " ").slice(0, maxLength);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

/** Reads a price typed by a person ("27", "27.50", "$27.50") into integer cents. Returns null if invalid. */
export function parsePriceToCents(value: unknown): number | null {
  const raw = String(value ?? "").trim().replace(/[$,\s]/g, "");
  if (!raw) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
  const cents = Math.round(Number(raw) * 100);
  if (!Number.isFinite(cents) || cents < 0 || cents > 100_000_000) return null;
  return cents;
}

export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (Math.round(cents) / 100).toFixed(2);
}

export function formatMoney(cents: number, currency = "USD"): string {
  const amount = (Number.isFinite(cents) ? cents : 0) / 100;
  const code = /^[A-Z]{3}$/.test(currency) ? currency : "USD";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

/** The price a customer pays today. A sale price only counts when it is lower than the regular price. */
export function effectivePriceCents(priceCents: number, salePriceCents: number | null | undefined): number {
  const regular = Math.max(0, Math.round(Number(priceCents) || 0));
  if (salePriceCents === null || salePriceCents === undefined) return regular;
  const sale = Math.max(0, Math.round(Number(salePriceCents) || 0));
  return sale < regular ? sale : regular;
}

export function discountPercent(priceCents: number, salePriceCents: number | null | undefined): number {
  const regular = Math.max(0, Math.round(Number(priceCents) || 0));
  const final = effectivePriceCents(regular, salePriceCents);
  if (regular <= 0 || final >= regular) return 0;
  return Math.round(((regular - final) / regular) * 100);
}

/* ------------------------------------------------------------------ */
/* Coupons and totals                                                  */
/* ------------------------------------------------------------------ */

export type CouponRule = {
  type: CouponType;
  value: number; // percent (1–100) for "percent", cents for "fixed"
  appliesTo: CouponScope;
  productIds: string[];
  categoryIds: string[];
  minOrderCents: number;
};

export type PricedLine = {
  productId: string;
  categoryIds: string[];
  unitPriceCents: number;
  quantity: number;
};

/** Discount in cents for a coupon over the given lines. Never more than the eligible amount. */
export function couponDiscountCents(rule: CouponRule, lines: PricedLine[], subtotalCents: number): number {
  if (!lines.length) return 0;
  if (rule.minOrderCents > 0 && subtotalCents < rule.minOrderCents) return 0;
  const eligible = lines.filter((line) => {
    if (rule.appliesTo === "products") return rule.productIds.includes(line.productId);
    if (rule.appliesTo === "categories") return line.categoryIds.some((id) => rule.categoryIds.includes(id));
    return true;
  });
  const eligibleTotal = eligible.reduce((sum, line) => sum + Math.max(0, line.unitPriceCents) * Math.max(1, line.quantity), 0);
  if (eligibleTotal <= 0) return 0;
  let raw = 0;
  if (rule.type === "percent") raw = Math.round((eligibleTotal * clampNumber(rule.value, 0, 100)) / 100);
  else raw = Math.max(0, Math.round(rule.value));
  return Math.max(0, Math.min(eligibleTotal, raw, subtotalCents));
}

export type OrderTotalsInput = {
  lines: PricedLine[];
  discountCents?: number;
  taxRatePercent?: number;
  taxEnabled?: boolean;
};

export type OrderTotals = {
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
};

export function calculateTotals({ lines, discountCents = 0, taxRatePercent = 0, taxEnabled = false }: OrderTotalsInput): OrderTotals {
  const subtotalCents = lines.reduce((sum, line) => sum + Math.max(0, Math.round(line.unitPriceCents)) * Math.max(1, Math.round(line.quantity)), 0);
  const discount = Math.max(0, Math.min(subtotalCents, Math.round(discountCents)));
  const taxable = subtotalCents - discount;
  const taxCents = taxEnabled ? Math.round((taxable * clampNumber(taxRatePercent, 0, 50)) / 100) : 0;
  return { subtotalCents, discountCents: discount, taxCents, totalCents: taxable + taxCents };
}

/* ------------------------------------------------------------------ */
/* HTML sanitising (sales pages, product descriptions, rich text)      */
/* ------------------------------------------------------------------ */

const ALLOWED_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "del", "h2", "h3", "h4", "ul", "ol", "li",
  "blockquote", "a", "code", "pre", "hr", "img", "table", "thead", "tbody", "tr", "th", "td", "span", "div",
]);
const VOID_TAGS = new Set(["br", "hr", "img"]);
const ALLOWED_ATTRS: Record<string, string[]> = {
  a: ["href", "title"],
  img: ["src", "alt", "title"],
  td: ["colspan", "rowspan"],
  th: ["colspan", "rowspan"],
};

const NAMED_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", colon: ":", tab: "\t", newline: "\n" };

export function escapeHtml(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16) || 0))
    .replace(/&#(\d+);?/g, (_, dec) => String.fromCodePoint(Number(dec) || 0))
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[String(name).toLowerCase()] ?? match);
}

/** True when a link target is safe for an href: http(s), mailto, a site-relative path or an anchor. */
export function safeHref(raw: string): string {
  const decoded = decodeEntities(raw).replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!decoded || decoded.length > 2000) return "";
  if (/^(https?:\/\/|mailto:)/i.test(decoded)) return decoded;
  if (/^\/(?!\/)/.test(decoded) || /^#[\w-]*$/.test(decoded)) return decoded;
  return "";
}

/** True when an image source is safe: an http(s) URL or a site-relative path. */
export function safeImageSrc(raw: string): string {
  const decoded = decodeEntities(raw).replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!decoded || decoded.length > 2000) return "";
  if (/^https?:\/\//i.test(decoded)) return decoded;
  if (/^\/(?!\/)/.test(decoded)) return decoded;
  return "";
}

function sanitizeAttrs(tag: string, attrText: string): string {
  const allowed = ALLOWED_ATTRS[tag] ?? [];
  if (!allowed.length) return "";
  let out = "";
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(attrText))) {
    const name = match[1].toLowerCase();
    if (!allowed.includes(name)) continue;
    const rawValue = match[2] ?? match[3] ?? match[4] ?? "";
    if (name === "href") {
      const href = safeHref(rawValue);
      if (href) out += ` href="${escapeHtml(href)}" rel="noopener noreferrer nofollow"`;
    } else if (name === "src") {
      const src = safeImageSrc(rawValue);
      if (src) out += ` src="${escapeHtml(src)}"`;
    } else if (name === "colspan" || name === "rowspan") {
      const n = Math.max(1, Math.min(20, Math.floor(Number(rawValue)) || 1));
      out += ` ${name}="${n}"`;
    } else {
      out += ` ${name}="${escapeHtml(decodeEntities(rawValue).slice(0, 300))}"`;
    }
  }
  return out;
}

/**
 * Cleans admin-authored rich text. Only simple formatting tags and safe link or
 * image targets survive. Scripts, styles, iframes, forms and event handlers are removed.
 */
export function sanitizeHtml(input: string): string {
  let html = String(input ?? "").slice(0, 200_000);
  /* Drop the content of script-like elements first. */
  html = html.replace(/<\s*(script|style|iframe|object|embed|template|noscript|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
  html = html.replace(/<\s*(script|style|iframe|object|embed|template|noscript|svg|math)\b[^>]*\/?>/gi, "");
  /* Comments never carry content we want. */
  html = html.replace(/<!--[\s\S]*?-->/g, "");

  let out = "";
  let index = 0;
  const tagRe = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html))) {
    out += escapeHtml(html.slice(index, match.index));
    index = tagRe.lastIndex;
    const closing = match[1] === "/";
    const tag = match[2].toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) continue;
    if (closing) {
      if (!VOID_TAGS.has(tag)) out += `</${tag}>`;
      continue;
    }
    const attrs = sanitizeAttrs(tag, match[3] ?? "");
    out += VOID_TAGS.has(tag) ? `<${tag}${attrs}>` : `<${tag}${attrs}>`;
  }
  out += escapeHtml(html.slice(index));
  return out;
}

/** Plain text from rich HTML, for excerpts, search and meta descriptions. */
export function htmlToText(html: string): string {
  return decodeEntities(
    String(html ?? "")
      .replace(/<\s*(br|\/p|\/li|\/h[1-6]|\/div)\b[^>]*>/gi, " ")
      .replace(/<[^>]*>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------------------------------------------------ */
/* Search helpers                                                      */
/* ------------------------------------------------------------------ */

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const cur = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = cur[j];
  }
  return prev[b.length];
}

/** True when every word in the query is close to a word in the text (one or two typos allowed). */
export function fuzzyMatches(query: string, text: string): boolean {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return false;
  const tokens = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!tokens.length) return false;
  return tokens.every((token) => {
    const limit = token.length >= 6 ? 2 : token.length >= 4 ? 1 : 0;
    return words.some((word) => {
      if (word.startsWith(token)) return true;
      if (limit === 0) return false;
      if (Math.abs(word.length - token.length) > limit) return false;
      return levenshtein(token, word) <= limit;
    });
  });
}

export type CatalogFilters = {
  q: string;
  category: string;
  type: string;
  price: string;
  rating: string;
  vendor: string;
  feature: string;
  flag: string; // "", "new", "bestseller", "featured"
  sort: SortId;
  page: number;
};

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

/** Reads catalog filters from URL search params. */
export function parseCatalogFilters(params: Record<string, string | string[] | undefined>): CatalogFilters {
  const sortRaw = firstValue(params.sort);
  const pageRaw = Math.floor(Number(firstValue(params.page)));
  return {
    q: firstValue(params.q).trim().slice(0, 100),
    category: slugify(firstValue(params.category)).slice(0, 80),
    type: isProductType(firstValue(params.type)) ? firstValue(params.type) : "",
    price: isPriceRangeId(firstValue(params.price)) ? firstValue(params.price) : "",
    rating: /^[1-5]$/.test(firstValue(params.rating)) ? firstValue(params.rating) : "",
    vendor: firstValue(params.vendor).trim().slice(0, 80),
    feature: FEATURE_FILTERS.some((entry) => entry.id === firstValue(params.feature)) ? firstValue(params.feature) : "",
    flag: ["new", "bestseller", "featured"].includes(firstValue(params.flag)) ? firstValue(params.flag) : "",
    sort: isSortId(sortRaw) ? sortRaw : "relevance",
    page: Number.isFinite(pageRaw) && pageRaw > 1 ? Math.min(Math.floor(pageRaw), 500) : 1,
  };
}

/** Builds a marketplace URL with the filters that differ from the defaults. */
export function catalogUrl(basePath: string, filters: Partial<CatalogFilters>): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.type) params.set("type", filters.type);
  if (filters.price) params.set("price", filters.price);
  if (filters.rating) params.set("rating", filters.rating);
  if (filters.vendor) params.set("vendor", filters.vendor);
  if (filters.feature) params.set("feature", filters.feature);
  if (filters.flag) params.set("flag", filters.flag);
  if (filters.sort && filters.sort !== "relevance") params.set("sort", filters.sort);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const input = String(text ?? "").replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== "") rows.push(row);
  }
  return rows;
}

export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: Record<string, unknown>[]): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) lines.push(headers.map((header) => csvCell(row[header])).join(","));
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Sales page sections                                                 */
/* ------------------------------------------------------------------ */

export const SALES_SECTION_TYPES = [
  { id: "hero", label: "Hero image and headline" },
  { id: "intro", label: "Product introduction" },
  { id: "benefits", label: "Product benefits" },
  { id: "included", label: "What's included" },
  { id: "previews", label: "Product previews" },
  { id: "features", label: "Features and specifications" },
  { id: "audience", label: "Who the product is for" },
  { id: "testimonials", label: "Testimonials" },
  { id: "faq", label: "Frequently asked questions" },
  { id: "pricing", label: "Pricing and special offers" },
  { id: "guarantee", label: "Guarantee information" },
  { id: "cta", label: "Purchase button" },
] as const;
export type SalesSectionType = (typeof SALES_SECTION_TYPES)[number]["id"];
export function isSalesSectionType(value: unknown): value is SalesSectionType {
  return typeof value === "string" && SALES_SECTION_TYPES.some((entry) => entry.id === value);
}

export const SECTION_BACKGROUNDS = [
  { id: "default", label: "Default" },
  { id: "navy", label: "Midnight navy" },
  { id: "aurora", label: "Blue–purple glow" },
  { id: "soft", label: "Soft panel" },
  { id: "gold", label: "Premium gold" },
] as const;
export type SectionBackground = (typeof SECTION_BACKGROUNDS)[number]["id"];

export type SalesSectionItem = { title: string; text: string };

export type SalesSection = {
  id: string;
  type: SalesSectionType;
  eyebrow: string;
  heading: string;
  subheading: string;
  body: string;
  image: string;
  videoUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  background: SectionBackground;
  items: SalesSectionItem[];
};

function sectionId(): string {
  return `s${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function createSalesSection(type: SalesSectionType): SalesSection {
  const base: SalesSection = {
    id: sectionId(),
    type,
    eyebrow: "",
    heading: "",
    subheading: "",
    body: "",
    image: "",
    videoUrl: "",
    ctaLabel: "",
    ctaUrl: "",
    background: "default",
    items: [],
  };
  switch (type) {
    case "hero":
      return { ...base, eyebrow: "Featured product", ctaLabel: "Buy now", background: "aurora" };
    case "intro":
      return { ...base, heading: "About this product" };
    case "benefits":
      return { ...base, heading: "Why you will love it", items: [{ title: "Benefit one", text: "Say what changes for the buyer." }, { title: "Benefit two", text: "Add a second clear outcome." }] };
    case "included":
      return { ...base, heading: "What's included", items: [{ title: "Item one", text: "A file, lesson or template in the box." }] };
    case "previews":
      return { ...base, heading: "Take a look inside" };
    case "features":
      return { ...base, heading: "Features and specifications", items: [{ title: "Format", text: "File types and sizes." }] };
    case "audience":
      return { ...base, heading: "Who it is for", items: [{ title: "Creators", text: "Why this helps them." }] };
    case "testimonials":
      return { ...base, heading: "What customers say", items: [{ title: "Customer name", text: "A short quote from a real buyer." }] };
    case "faq":
      return { ...base, heading: "Questions and answers", items: [{ title: "Is this a one-time payment?", text: "Yes. Pay once and keep access." }] };
    case "pricing":
      return { ...base, heading: "Simple pricing", subheading: "One payment. Instant access." };
    case "guarantee":
      return { ...base, heading: "Our guarantee", body: "Tell buyers how you handle refunds and support." };
    case "cta":
      return { ...base, heading: "Ready to get started?", ctaLabel: "Get instant access", background: "aurora" };
    default:
      return base;
  }
}

/** A sensible sales page built from the product details, used until the admin saves a custom layout. */
export function defaultSalesSections(input: {
  title: string;
  shortDescription: string;
  description: string;
  image: string;
  gallery?: string[];
  typeLabel: string;
  externalUrl?: string;
}): SalesSection[] {
  const hero = createSalesSection("hero");
  hero.heading = input.title;
  hero.subheading = input.shortDescription;
  hero.image = input.image;
  hero.body = "";
  const intro = createSalesSection("intro");
  intro.body = input.description;
  const what = createSalesSection("included");
  what.items = [
    { title: `${input.typeLabel} download`, text: "Instant access after checkout, with your files in My Purchases." },
    { title: "Lifetime updates", text: "Any new version of the product is free for existing buyers." },
  ];
  const cta = createSalesSection("cta");
  cta.body = "Secure checkout. Your download links appear as soon as payment is confirmed.";
  const sections: SalesSection[] = [hero, intro];
  if (input.gallery && input.gallery.length > 1) {
    const previews = createSalesSection("previews");
    previews.items = input.gallery.slice(0, 6).map((src, index) => ({ title: `Preview ${index + 1}`, text: src }));
    sections.push(previews);
  }
  sections.push(what, cta);
  return sections;
}

/* ------------------------------------------------------------------ */
/* Sales page templates & section sanitising                           */
/* ------------------------------------------------------------------ */

/** Cleans an admin-built sales section list before it is saved. */
export function sanitizeSalesSections(value: unknown): SalesSection[] {
  if (!Array.isArray(value)) return [];
  const out: SalesSection[] = [];
  for (const raw of value.slice(0, 40)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    if (!isSalesSectionType(item.type)) continue;
    const type = item.type;
    const background = SECTION_BACKGROUNDS.some((entry) => entry.id === item.background) ? (item.background as SectionBackground) : "default";
    const items: SalesSectionItem[] = Array.isArray(item.items)
      ? item.items
          .slice(0, 30)
          .map((entry) => {
            const row = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
            return {
              title: String(row.title ?? "").slice(0, 240),
              text: type === "previews" || type === "testimonials" ? String(row.text ?? "").slice(0, 1200) : sanitizeHtml(String(row.text ?? "")).slice(0, 8000),
            };
          })
          .filter((entry) => entry.title || entry.text)
      : [];
    const section: SalesSection = {
      id: String(item.id ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || sectionId(),
      type,
      eyebrow: String(item.eyebrow ?? "").slice(0, 120),
      heading: String(item.heading ?? "").slice(0, 240),
      subheading: String(item.subheading ?? "").slice(0, 600),
      body: sanitizeHtml(String(item.body ?? "")).slice(0, 40_000),
      image: safeImageSrc(String(item.image ?? "")),
      videoUrl: /^https?:\/\//i.test(String(item.videoUrl ?? "").trim()) ? String(item.videoUrl).trim().slice(0, 600) : "",
      ctaLabel: String(item.ctaLabel ?? "").slice(0, 60),
      ctaUrl: safeHref(String(item.ctaUrl ?? "")) || (/^https?:\/\//i.test(String(item.ctaUrl ?? "").trim()) ? String(item.ctaUrl).trim().slice(0, 600) : ""),
      background,
      items,
    };
    out.push(section);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/** ISO string from a date input value, or null. */
export function parseDateTimeInput(value: unknown): string {
  if (!value) return "";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
}

export function daysAgoIso(days: number, from = Date.now()): string {
  return new Date(from - days * 24 * 60 * 60 * 1000).toISOString();
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export const ORDER_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeOrderNumber(now = new Date()): string {
  const year = now.getUTCFullYear();
  let suffix = "";
  for (let i = 0; i < 6; i += 1) suffix += ORDER_NUMBER_ALPHABET[Math.floor(Math.random() * ORDER_NUMBER_ALPHABET.length)];
  return `TT-${year}-${suffix}`;
}

/** Human readable file size, e.g. "2.4 MB". */
export function formatBytes(bytes: number): string {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
