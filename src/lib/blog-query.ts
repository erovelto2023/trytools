/**
 * Pure blog helpers: access rules, tag slugs, search, related posts and tool
 * links. This file has no database or React imports, so tests can load it.
 */

export const READER_PLANS = ["free", "pro", "premium"] as const;
export type ReaderPlan = (typeof READER_PLANS)[number];

export const POST_LAYOUTS = [
  {
    id: "classic",
    label: "Classic",
    summary: "Centered column with a cover image. Best for most articles.",
  },
  {
    id: "feature",
    label: "Feature",
    summary: "Big cover hero with the title on top. Best for news and launches.",
  },
  {
    id: "guide",
    label: "Guide",
    summary: "Sticky contents sidebar and a wide header. Best for tutorials and long guides.",
  },
  {
    id: "review",
    label: "Review",
    summary: "Cover beside the title with a warm tone. Best for reviews and comparisons.",
  },
  {
    id: "advertorial",
    label: "Advertorial",
    summary:
      "Centered header with an Advertorial strip and a sticky offer sidebar. Best for sponsored and partner posts.",
  },
  {
    id: "brief",
    label: "Brief",
    summary: "Short narrow column with no cover. Best for quick tips and notes.",
  },
] as const;

export type PostLayout = (typeof POST_LAYOUTS)[number]["id"];

/** Turns any stored layout into a known one. Unknown values are "classic". */
export function clampPostLayout(value: unknown): PostLayout {
  return POST_LAYOUTS.some((layout) => layout.id === value) ? (value as PostLayout) : "classic";
}

export type Reader = { signedIn: boolean; plan: ReaderPlan; role?: string | null };
export type LockablePost = { membersOnly: boolean; minPlan?: string | null };

/** Turns any stored value into a known plan name. Unknown values are "free". */
export function clampReaderPlan(value: unknown): ReaderPlan {
  return value === "pro" || value === "premium" ? value : "free";
}

export function planRank(plan: ReaderPlan): number {
  return READER_PLANS.indexOf(plan);
}

/**
 * True when this reader may see the full post. A signed-in reader needs a plan
 * at least as high as the post's minimum plan. Admins can read every post.
 */
export function canReadPost(post: LockablePost, reader: Reader | null): boolean {
  if (!post.membersOnly) return true;
  if (!reader || !reader.signedIn) return false;
  if (reader.role === "admin") return true;
  return planRank(reader.plan) >= planRank(clampReaderPlan(post.minPlan));
}

/** The short badge text for a locked post, such as "Pro members". */
export function lockLabel(post: LockablePost): string {
  const plan = clampReaderPlan(post.minPlan);
  if (plan === "premium") return "Premium members";
  if (plan === "pro") return "Pro members";
  return "Members only";
}

/** A URL-safe form of a tag, such as "eating-habits". */
export function normalizeTag(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** All tags used by the posts, with the most used first. */
export function collectTags(
  posts: { tags: string[] }[]
): { slug: string; tag: string; count: number }[] {
  const map = new Map<string, { slug: string; tag: string; count: number }>();
  for (const post of posts) {
    for (const raw of post.tags) {
      const tag = raw.trim();
      const slug = normalizeTag(tag);
      if (!tag || !slug) continue;
      const hit = map.get(slug);
      if (hit) hit.count += 1;
      else map.set(slug, { slug, tag, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export type PostAccessFilter = "all" | "free" | "members";
export type FilterablePost = {
  title: string;
  excerpt: string;
  tags: string[];
  content?: string;
  membersOnly?: boolean;
};

/**
 * Filters posts by a tag slug, a plan filter and a text query. The query must
 * match every word in the title, excerpt, tags or body. The body of a locked
 * post is never searched.
 */
export function filterPosts<T extends FilterablePost>(
  posts: T[],
  options: { q?: string; tag?: string; access?: PostAccessFilter } = {}
): T[] {
  const words = (options.q ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const tagSlug = options.tag ? normalizeTag(options.tag) : "";
  const access = options.access ?? "all";

  return posts.filter((post) => {
    if (tagSlug && !post.tags.some((tag) => normalizeTag(tag) === tagSlug)) return false;
    if (access === "members" && !post.membersOnly) return false;
    if (access === "free" && post.membersOnly) return false;
    if (!words.length) return true;

    const body = post.membersOnly ? "" : (post.content ?? "");
    const haystack = `${post.title} ${post.excerpt} ${post.tags.join(" ")} ${body}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

/**
 * Picks related posts. Posts that share more tags come first. Posts with no
 * shared tag come last, newest first, so the list is always full when possible.
 */
export function relatedPosts<T extends { slug: string; tags: string[]; createdAt: string }>(
  current: { slug: string; tags: string[] },
  candidates: T[],
  limit = 3
): T[] {
  const currentTags = new Set(current.tags.map(normalizeTag).filter(Boolean));
  return candidates
    .filter((item) => item.slug !== current.slug)
    .map((item, index) => {
      const shared = new Set(
        item.tags.map(normalizeTag).filter((tag) => currentTags.has(tag))
      ).size;
      return { item, shared, index };
    })
    .sort(
      (a, b) =>
        b.shared - a.shared ||
        (b.item.createdAt ?? "").localeCompare(a.item.createdAt ?? "") ||
        a.index - b.index
    )
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.item);
}

/** Finds tool links such as [counter](/tools/word-counter) in Markdown text. */
export function extractToolSlugs(markdown: string): string[] {
  const found = new Set<string>();
  const pattern = /\/tools\/([a-z0-9][a-z0-9-]*)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(markdown))) found.add(match[1]);
  return [...found];
}

/** Joins chosen tool slugs with the ones linked in the post text. */
export function mergeToolSlugs(selected: string[], content: string): string[] {
  const result: string[] = [];
  for (const slug of [...selected, ...extractToolSlugs(content)]) {
    const clean = slug.trim().toLowerCase();
    if (clean && !result.includes(clean)) result.push(clean);
  }
  return result;
}

/** Reads a scheduled time from a form or API value. Bad or empty values give null. */
export function parseScheduledAt(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

export type PostFaq = { question: string; answer: string };

/** Short points that sit under the post title. */
export function sanitizeKeyPoints(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    const text = typeof item === "string" ? item.trim().slice(0, 200) : "";
    if (text) out.push(text);
    if (out.length >= 6) break;
  }
  return out;
}

/** Common questions and answers for the FAQ block and FAQ search data. */
export function sanitizeFaqs(raw: unknown): PostFaq[] {
  if (!Array.isArray(raw)) return [];
  const out: PostFaq[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as { question?: unknown; answer?: unknown };
    const question = typeof row.question === "string" ? row.question.trim().slice(0, 200) : "";
    const answer = typeof row.answer === "string" ? row.answer.trim().slice(0, 1000) : "";
    if (question && answer) out.push({ question, answer });
    if (out.length >= 10) break;
  }
  return out;
}

/** Slugs of posts connected through the blog network. */
export function sanitizeConnectedSlugs(raw: unknown, selfSlug = ""): string[] {
  if (!Array.isArray(raw)) return [];
  const self = selfSlug.trim().toLowerCase();
  const out: string[] = [];
  for (const item of raw) {
    const slug = typeof item === "string" ? item.trim().toLowerCase() : "";
    if (!slug || slug === self || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug) || out.includes(slug)) continue;
    out.push(slug);
    if (out.length >= 24) break;
  }
  return out;
}

/** Reads a part number in a series. Bad values become 0. */
export function sanitizeSeriesOrder(value: unknown): number {
  const num = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(num)) return 0;
  return Math.min(999, Math.max(0, Math.trunc(num)));
}

/** URL-safe form of an author name, for /blog/author/<slug>. */
export function authorSlug(name: string): string {
  return normalizeTag(name);
}

/** The UTC day as YYYY-MM-DD, used to group daily post stats. */
export function dayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** The UTC day a number of days before today, as YYYY-MM-DD. */
export function daysAgoKey(days: number, now: Date = new Date()): string {
  const date = new Date(now.getTime());
  date.setUTCDate(date.getUTCDate() - days);
  return dayKey(date);
}
