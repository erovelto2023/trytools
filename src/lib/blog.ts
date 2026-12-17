import { safeDb, dbConnect } from "./mongodb";
import { Affiliate, Post, PostStat } from "./models";
import { clampPreviewParagraphs } from "./blog-preview";
import { sanitizeEngagements, type PostEngagement } from "./engagement";
import {
  clampPostLayout,
  clampReaderPlan,
  dayKey,
  daysAgoKey,
  filterPosts,
  relatedPosts,
  sanitizeConnectedSlugs,
  sanitizeFaqs,
  sanitizeKeyPoints,
  sanitizeSeriesOrder,
  type PostAccessFilter,
  type PostFaq,
  type PostLayout,
  type ReaderPlan,
} from "./blog-query";

export type PostSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  author: string;
  tags: string[];
  views: number;
  membersOnly: boolean;
  minPlan: ReaderPlan;
  createdAt: string;
  updatedAt: string;
};

export type PostDetail = PostSummary & {
  content: string;
  previewParagraphs: number;
  affiliateId: string | null;
  toolSlugs: string[];
  layout: PostLayout;
  sponsor: string;
  videoUrl: string;
  engagements: PostEngagement[];
  keyPoints: string[];
  faqs: PostFaq[];
  series: string;
  seriesOrder: number;
  connectedSlugs: string[];
  authorBio: string;
};

/** A live post with its body. Used on the server for search and related lists only. */
export type PostRecord = PostSummary & { content: string };

type RawPost = {
  _id: unknown;
  title: string;
  slug: string;
  excerpt?: string;
  coverImage?: string;
  author?: string;
  tags?: string[];
  views?: number;
  membersOnly?: boolean;
  minPlan?: string | null;
  layout?: string | null;
  sponsor?: string;
  videoUrl?: string;
  engagements?: unknown;
  keyPoints?: unknown;
  faqs?: unknown;
  series?: string;
  seriesOrder?: number;
  connectedSlugs?: unknown;
  authorBio?: string;
  toolSlugs?: string[];
  createdAt?: Date;
  updatedAt?: Date;
};

/** Posts a visitor can see now: published, and not waiting for a later date. */
function liveFilter(now = new Date()) {
  return {
    published: true,
    $or: [{ scheduledAt: null }, { scheduledAt: { $lte: now } }],
  };
}

function toSummary(doc: RawPost): PostSummary {
  return {
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    excerpt: doc.excerpt ?? "",
    coverImage: doc.coverImage ?? "",
    author: doc.author ?? "TryTools Team",
    tags: doc.tags ?? [],
    views: doc.views ?? 0,
    membersOnly: Boolean(doc.membersOnly),
    minPlan: clampReaderPlan(doc.minPlan),
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

function toDetail(doc: RawPost & {
  content?: string;
  previewParagraphs?: number;
  affiliateId?: string | null;
  toolSlugs?: string[];
}): PostDetail {
  return {
    ...toSummary(doc),
    content: doc.content ?? "",
    previewParagraphs: clampPreviewParagraphs(doc.previewParagraphs),
    affiliateId: doc.affiliateId ?? null,
    toolSlugs: Array.isArray(doc.toolSlugs) ? doc.toolSlugs : [],
    layout: clampPostLayout(doc.layout),
    sponsor: doc.sponsor ?? "",
    videoUrl: doc.videoUrl ?? "",
    engagements: sanitizeEngagements(doc.engagements),
    keyPoints: sanitizeKeyPoints(doc.keyPoints),
    faqs: sanitizeFaqs(doc.faqs),
    series: doc.series ?? "",
    seriesOrder: sanitizeSeriesOrder(doc.seriesOrder),
    connectedSlugs: sanitizeConnectedSlugs(doc.connectedSlugs, doc.slug),
    authorBio: doc.authorBio ?? "",
  };
}

export async function getPublishedPosts(limit = 24, skip = 0): Promise<PostSummary[]> {
  return safeDb(async () => {
    const docs = await Post.find(liveFilter())
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("-content")
      .lean();
    return docs.map(toSummary);
  }, []);
}

/** How many posts are live now, for the page controls. */
export async function countPublishedPosts(): Promise<number> {
  return safeDb(async () => Post.countDocuments(liveFilter()), 0);
}

/** Every live post with its body, newest first. The site has few posts, so one read is enough. */
export async function getAllLivePosts(): Promise<PostRecord[]> {
  return safeDb(async () => {
    const docs = await Post.find(liveFilter()).sort({ createdAt: -1 }).limit(1000).lean();
    return docs.map((doc) => ({ ...toSummary(doc), content: doc.content ?? "" }));
  }, []);
}

export type BlogQuery = {
  q?: string;
  tag?: string;
  access?: PostAccessFilter;
  page?: number;
  pageSize?: number;
};

export type BlogResult = {
  posts: PostSummary[];
  total: number;
  liveTotal: number;
  membersTotal: number;
  page: number;
  pageCount: number;
};

/** The blog list with search, tag and plan filters, split into pages. */
export async function queryPublishedPosts(query: BlogQuery = {}): Promise<BlogResult> {
  const pageSize = Math.max(1, query.pageSize ?? 9);
  const fallback: BlogResult = {
    posts: [],
    total: 0,
    liveTotal: 0,
    membersTotal: 0,
    page: 1,
    pageCount: 1,
  };

  return safeDb(async () => {
    const docs = await Post.find(liveFilter()).sort({ createdAt: -1 }).limit(1000).lean();
    const all = docs.map((doc) => ({ ...toSummary(doc), content: doc.content ?? "" }));
    const filtered = filterPosts(all, { q: query.q, tag: query.tag, access: query.access });
    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    const wanted = Number.isFinite(query.page) ? Math.floor(query.page ?? 1) : 1;
    const page = Math.min(Math.max(1, wanted), pageCount);
    const posts = filtered
      .slice((page - 1) * pageSize, page * pageSize)
      .map(({ content: _content, ...summary }) => summary);

    return {
      posts,
      total: filtered.length,
      liveTotal: all.length,
      membersTotal: all.filter((post) => post.membersOnly).length,
      page,
      pageCount,
    };
  }, fallback);
}

export async function getPostBySlug(slug: string): Promise<PostDetail | null> {
  return safeDb(async () => {
    const doc = await Post.findOne({ slug, ...liveFilter() }).lean();
    return doc ? toDetail(doc) : null;
  }, null);
}

/** Reads any post by its private preview token, including drafts and future posts. */
export async function getPostByPreviewToken(token: string): Promise<PostDetail | null> {
  const clean = token.trim();
  if (!clean) return null;
  return safeDb(async () => {
    const doc = await Post.findOne({ previewToken: clean }).lean();
    return doc ? toDetail(doc) : null;
  }, null);
}

/** Related posts, ranked by the tags they share with this post. */
export async function getRelatedPosts(
  post: { slug: string; tags: string[] },
  limit = 3
): Promise<PostSummary[]> {
  return safeDb(async () => {
    const docs = await Post.find({ ...liveFilter(), slug: { $ne: post.slug } })
      .sort({ createdAt: -1 })
      .limit(60)
      .select("-content")
      .lean();
    return relatedPosts(post, docs.map(toSummary), limit);
  }, []);
}

/** Live posts in one series, in part order. */
export async function getSeriesPosts(series: string, excludeSlug = ""): Promise<PostSummary[]> {
  const clean = series.trim();
  if (!clean) return [];
  return safeDb(async () => {
    const query: Record<string, unknown> = { ...liveFilter(), series: clean };
    if (excludeSlug) query.slug = { $ne: excludeSlug };
    const docs = await Post.find(query)
      .sort({ seriesOrder: 1, createdAt: 1 })
      .select("-content")
      .limit(50)
      .lean();
    return docs.map(toSummary);
  }, []);
}

/** The live post just before and just after this one, by publish date. */
export async function getAdjacentPosts(
  slug: string
): Promise<{ prev: PostSummary | null; next: PostSummary | null }> {
  return safeDb(async () => {
    const docs = await Post.find(liveFilter()).sort({ createdAt: -1 }).select("-content").limit(500).lean();
    const posts = docs.map(toSummary);
    const index = posts.findIndex((post) => post.slug === slug);
    if (index === -1) return { prev: null, next: null };
    return { next: posts[index - 1] ?? null, prev: posts[index + 1] ?? null };
  }, { prev: null, next: null });
}

export type NetworkPost = PostSummary & {
  toolSlugs: string[];
  series: string;
  seriesOrder: number;
  connectedSlugs: string[];
};

/** Every live post with the fields the blog network needs. */
export async function getNetworkPosts(): Promise<NetworkPost[]> {
  return safeDb(async () => {
    const docs = await Post.find(liveFilter()).sort({ createdAt: -1 }).limit(1000).select("-content").lean();
    return docs.map((doc) => ({
      ...toSummary(doc),
      toolSlugs: Array.isArray(doc.toolSlugs) ? doc.toolSlugs : [],
      series: doc.series ?? "",
      seriesOrder: sanitizeSeriesOrder(doc.seriesOrder),
      connectedSlugs: sanitizeConnectedSlugs(doc.connectedSlugs, doc.slug),
    }));
  }, []);
}

/** Live posts for a list of saved slugs, in the same order. */
export async function getLivePostsBySlugs(slugs: string[]): Promise<PostSummary[]> {
  const clean = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];
  if (clean.length === 0) return [];
  return safeDb(async () => {
    const docs = await Post.find({ ...liveFilter(), slug: { $in: clean } }).select("-content").lean();
    const bySlug = new Map(docs.map((doc) => [doc.slug, toSummary(doc)]));
    return clean.map((slug) => bySlug.get(slug)).filter((post): post is PostSummary => Boolean(post));
  }, []);
}

/** Published posts that link to this tool, newest first. */
export async function getPostsForTool(toolSlug: string, limit = 3): Promise<PostSummary[]> {
  return safeDb(async () => {
    const docs = await Post.find({ ...liveFilter(), toolSlugs: toolSlug })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select("-content")
      .lean();
    return docs.map(toSummary);
  }, []);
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

/** Counts one full read of a post: the reader could see the whole article. */
export async function recordPostRead(slug: string, signedIn: boolean): Promise<void> {
  try {
    await dbConnect();
    const day = dayKey();
    await Promise.all([
      Post.updateOne({ slug, ...liveFilter() }, { $inc: { views: 1 } }),
      PostStat.updateOne(
        { slug, day },
        { $inc: { reads: 1, ...(signedIn ? { signedInReads: 1 } : {}) } },
        { upsert: true, setDefaultsOnInsert: true }
      ),
    ]);
  } catch {
    // Stats are best-effort; never break the page for them.
  }
}

/** Counts one view of a locked post by a reader who could not open it. */
export async function recordLockedView(slug: string): Promise<void> {
  try {
    await dbConnect();
    await PostStat.updateOne(
      { slug, day: dayKey() },
      { $inc: { lockedViews: 1 } },
      { upsert: true, setDefaultsOnInsert: true }
    );
  } catch {
    // Stats are best-effort; never break the page for them.
  }
}

export type SlugStats = {
  reads: number;
  signedInReads: number;
  guestReads: number;
  lockedViews: number;
};

export type DayStats = SlugStats & { day: string };

export type PostStats = {
  days: number;
  total: SlugStats;
  daily: DayStats[];
  bySlug: Record<string, SlugStats>;
};

function emptyStats(days: number): PostStats {
  return {
    days,
    total: { reads: 0, signedInReads: 0, guestReads: 0, lockedViews: 0 },
    daily: [],
    bySlug: {},
  };
}

function addStat(target: SlugStats, add: { reads?: number; signedInReads?: number; lockedViews?: number }) {
  target.reads += add.reads ?? 0;
  target.signedInReads += add.signedInReads ?? 0;
  target.lockedViews += add.lockedViews ?? 0;
  target.guestReads = target.reads - target.signedInReads;
}

/** Reads and locked views for the last number of days, in total, by day and by post. */
export async function getPostStats(days = 30): Promise<PostStats> {
  const since = daysAgoKey(Math.max(1, days) - 1);
  return safeDb(async () => {
    const rows = await PostStat.find({ day: { $gte: since } }).lean();
    const result = emptyStats(days);
    const byDay = new Map<string, SlugStats>();
    const bySlug: Record<string, SlugStats> = {};

    for (const row of rows) {
      addStat(result.total, row);
      addStat(bySlug[row.slug] ?? (bySlug[row.slug] = { reads: 0, signedInReads: 0, guestReads: 0, lockedViews: 0 }), row);
      addStat(byDay.get(row.day) ?? (byDay.set(row.day, { reads: 0, signedInReads: 0, guestReads: 0, lockedViews: 0 }), byDay.get(row.day)!), row);
    }

    const today = dayKey();
    const daily: DayStats[] = [];
    for (let offset = Math.max(1, days) - 1; offset >= 0; offset -= 1) {
      const day = daysAgoKey(offset);
      const hit = byDay.get(day) ?? { reads: 0, signedInReads: 0, guestReads: 0, lockedViews: 0 };
      daily.push({ day, ...hit });
    }
    // Keep the compiler honest: today is used as the last bucket.
    if (daily.length && daily[daily.length - 1].day !== today) {
      daily[daily.length - 1] = { day: today, ...(byDay.get(today) ?? { reads: 0, signedInReads: 0, guestReads: 0, lockedViews: 0 }) };
    }

    result.daily = daily;
    result.bySlug = bySlug;
    return result;
  }, emptyStats(days));
}
