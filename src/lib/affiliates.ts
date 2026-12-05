import { safeDb } from "./mongodb";
import { Affiliate } from "./models";

export type PublicAffiliate = {
  id: string;
  name: string;
  url: string;
  description: string;
  imageUrl: string;
  ctaText: string;
};

export async function getFloatingAffiliates(): Promise<PublicAffiliate[]> {
  return safeDb(async () => {
    const docs = await Affiliate.find({
      active: true,
      placement: { $in: ["floating", "both"] },
    })
      .sort({ priority: -1, createdAt: -1 })
      .limit(6)
      .lean();

    return docs.map((doc) => ({
      id: String(doc._id),
      name: doc.name,
      url: doc.url,
      description: doc.description ?? "",
      imageUrl: doc.imageUrl ?? "",
      ctaText: doc.ctaText ?? "Learn more",
    }));
  }, []);
}
