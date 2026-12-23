/** Page types where a floating affiliate card can appear. Client-safe: no database imports. */
export const AFFILIATE_PAGE_TYPES = [
  "home",
  "tools",
  "tool",
  "blog",
  "post",
  "landing",
  "games",
  "planner",
] as const;

export type AffiliatePageType = (typeof AFFILIATE_PAGE_TYPES)[number];

/** The fields a footer banner needs. */
export type BannerAffiliate = {
  id: string;
  name: string;
  bannerImageUrl: string;
  ctaText: string;
};

/** The fields a floating card needs. A PublicAffiliate fits this shape. */
export type AffiliateOffer = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  ctaText: string;
};

export const AFFILIATE_PAGE_LABELS: Record<AffiliatePageType, string> = {
  home: "Home page",
  tools: "Tools list",
  tool: "Tool pages",
  blog: "Blog list",
  post: "Blog posts",
  landing: "Landing pages",
  games: "Games",
  planner: "Planner pages",
};

export function isAffiliatePageType(value: unknown): value is AffiliatePageType {
  return typeof value === "string" && (AFFILIATE_PAGE_TYPES as readonly string[]).includes(value);
}

/** Keeps only known page types, in the standard order, with no duplicates. */
export function sanitizeAffiliatePages(value: unknown): AffiliatePageType[] {
  if (!Array.isArray(value)) return [];
  return AFFILIATE_PAGE_TYPES.filter((page) => value.includes(page));
}

/** Old records only had a placement. Floating cards on tool pages map to "tool". */
export function legacyAffiliatePages(placement: unknown): AffiliatePageType[] {
  return placement === "floating" || placement === "both" ? ["tool"] : [];
}

/** The page types for an affiliate, including records saved before page types existed. */
export function affiliatePagesFor(doc: { pages?: unknown; placement?: unknown }): AffiliatePageType[] {
  if (Array.isArray(doc.pages)) return sanitizeAffiliatePages(doc.pages);
  return legacyAffiliatePages(doc.placement);
}

/**
 * Picks the next banner in turn. Each page request moves the cursor one step,
 * so a full page load shows the next banner in the list.
 */
export function nextBannerIndex(
  count: number,
  holder?: { __ttBannerCursor?: number }
): number {
  if (!Number.isFinite(count) || count <= 0) return 0;
  const total = Math.floor(count);
  const store = holder ?? (globalThis as unknown as { __ttBannerCursor?: number });
  const raw = store.__ttBannerCursor;
  const cursor = typeof raw === "number" && Number.isFinite(raw) ? Math.floor(raw) : 0;
  const index = ((cursor % total) + total) % total;
  store.__ttBannerCursor = (index + 1) % total;
  return index;
}
