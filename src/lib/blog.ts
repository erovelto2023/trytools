import { safeDb, dbConnect } from "./mongodb";
import { Affiliate, Post } from "./models";

export type PostSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  author: string;
  tags: string[];
  views: number;
  createdAt: string;
};

export type PostDetail = PostSummary & {
  content: string;
  affiliateId: string | null;
  updatedAt: string;
};

function toSummary(doc: {
  _id: unknown;
  title: string;
  slug: string;
  excerpt?: string;
  coverImage?: string;
  author?: string;
  tags?: string[];
  views?: number;
  createdAt?: Date;
}) {
  return {
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    excerpt: doc.excerpt ?? "",
    coverImage: doc.coverImage ?? "",
    author: doc.author ?? "TryTools Team",
    tags: doc.tags ?? [],
    views: doc.views ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

export async function getPublishedPosts(limit = 24, skip = 0): Promise<PostSummary[]> {
  return safeDb(async () => {
    const docs = await Post.find({ published: true })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("-content")
      .lean();
    return docs.map(toSummary);
  }, []);
}

/** How many posts are published, for the page controls. */
export async function countPublishedPosts(): Promise<number> {
  return safeDb(async () => Post.countDocuments({ published: true }), 0);
}

export async function getPostBySlug(slug: string): Promise<PostDetail | null> {
  return safeDb(async () => {
    const doc = await Post.findOne({ slug, published: true }).lean();
    if (!doc) return null;
    return {
      ...toSummary(doc),
      content: doc.content ?? "",
      affiliateId: doc.affiliateId ?? null,
      updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
    };
  }, null);
}

export async function getInlineAffiliate(id?: string | null) {
  if (!id) return null;
  return safeDb(async () => {
    const doc = await Affiliate.findById(id).lean();
    if (!doc || !doc.active) return null;
    return {
      id: String(doc._id),
      name: doc.name,
      url: doc.url,
      description: doc.description ?? "",
      imageUrl: doc.imageUrl ?? "",
      ctaText: doc.ctaText ?? "Learn more",
    };
  }, null);
}

export async function registerPostView(slug: string): Promise<void> {
  try {
    await dbConnect();
    await Post.updateOne({ slug, published: true }, { $inc: { views: 1 } });
  } catch {
    // View counts are best-effort; never break the page for them.
  }
}
