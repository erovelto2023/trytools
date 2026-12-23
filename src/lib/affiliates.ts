import { safeDb } from "./mongodb";
import { Affiliate } from "./models";
import { affiliatePagesFor, type AffiliatePageType, type BannerAffiliate } from "./affiliate-pages";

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
