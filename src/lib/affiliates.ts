import { dbConnect, safeDb } from "./mongodb";
import { Affiliate } from "./models";
import { affiliatePagesFor, type AffiliatePageType, type BannerAffiliate } from "./affiliate-pages";
import { slugify } from "./markdown";

export type PublicAffiliate = {
  id: string;
  name: string;
  url: string;
  description: string;
  imageUrl: string;
  ctaText: string;
};

/** Affiliates that show a floating card on this page type, highest priority first. */
export async function getFloatingAffiliates(
  page: AffiliatePageType = "tool"
): Promise<PublicAffiliate[]> {
  return safeDb(async () => {
    const docs = await Affiliate.find({ active: true })
      .sort({ priority: -1, createdAt: -1 })
      .limit(60)
      .lean();

    return docs
      .filter((doc) => affiliatePagesFor(doc).includes(page))
      .slice(0, 6)
      .map((doc) => ({
        id: String(doc._id),
        name: doc.name,
        url: doc.url,
        description: doc.description ?? "",
        imageUrl: doc.imageUrl ?? "",
        ctaText: doc.ctaText ?? "Learn more",
      }));
  }, []);
}

export type PublicDeal = {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  updatedAt: string;
};

/* A slug that is unique among affiliates. Used when a partner product is saved. */
export async function uniqueAffiliateSlug(name: string, excludeId?: string): Promise<string> {
  await dbConnect();
  const base = slugify(name) || `deal-${Date.now().toString(36)}`;
  let candidate = base;
  let counter = 2;
  for (;;) {
    const clash = await Affiliate.findOne({ slug: candidate }).select("_id").lean();
    if (!clash || (excludeId && String(clash._id) === excludeId)) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

type DealSource = {
  _id: unknown;
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  ctaText?: string;
  updatedAt?: Date;
  createdAt?: Date;
};

function toPublicDeal(doc: DealSource): PublicDeal {
  return {
    id: String(doc._id),
    slug: doc.slug || slugify(doc.name),
    name: doc.name,
    description: doc.description ?? "",
    imageUrl: doc.imageUrl ?? "",
    ctaText: doc.ctaText ?? "Learn more",
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

/** A public deal page needs a real description. Short ones get a noindex page. */
export function isDealIndexable(deal: { description?: string }): boolean {
  return String(deal.description ?? "").trim().length >= 40;
}

/** Active affiliates for the public /deals pages, highest priority first. */
export async function getActiveDeals(): Promise<PublicDeal[]> {
  return safeDb(async () => {
    const docs = await Affiliate.find({ active: true })
      .sort({ priority: -1, createdAt: -1 })
      .limit(500)
      .lean();
    return docs.map((doc) => toPublicDeal(doc as unknown as DealSource));
  }, []);
}

/** One active affiliate by its public slug. */
export async function getActiveDealBySlug(slug: string): Promise<PublicDeal | null> {
  return safeDb(async () => {
    const doc = await Affiliate.findOne({ active: true, slug }).lean();
    if (doc) return toPublicDeal(doc as unknown as DealSource);
    /* Old records without a saved slug still resolve by their name. */
    const docs = await Affiliate.find({ active: true, slug: { $in: ["", null] } }).lean();
    const match = docs.find((item) => slugify(item.name) === slug);
    return match ? toPublicDeal(match as unknown as DealSource) : null;
  }, null as PublicDeal | null);
}

/** Active affiliates that have a banner image, highest priority first. */
export async function getBannerAffiliates(): Promise<BannerAffiliate[]> {
  return safeDb(async () => {
    const docs = await Affiliate.find({ active: true })
      .sort({ priority: -1, createdAt: -1 })
      .limit(100)
      .lean();

    return docs
      .map((doc) => ({
        id: String(doc._id),
        name: doc.name,
        bannerImageUrl: (doc.bannerImageUrl ?? "").trim(),
        ctaText: doc.ctaText ?? "Learn more",
      }))
      .filter((item) => item.bannerImageUrl.length > 0);
  }, []);
}
