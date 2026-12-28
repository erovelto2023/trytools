/**
 * Pure data helpers for the Social Media Content Machine tool.
 * Nothing here touches React or the browser, so the same code runs in the
 * page and in Node tests. Content data lives in ./data.ts.
 */

import type { SmcPost } from "./data";

export const SMC_WORKSPACE_KEY = "trytools-social-content-machine-v1";

/* ------------------------------------------------------------------ */
/* Brand kit                                                           */
/* ------------------------------------------------------------------ */

export type BrandKit = {
  businessName: string;
  offer: string;
  audience: string;
  link: string;
  hashtags: string;
};

export function emptyBrandKit(): BrandKit {
  return { businessName: "", offer: "", audience: "", link: "", hashtags: "" };
}

export type BrandField = {
  key: keyof BrandKit;
  label: string;
  placeholder: string;
  hint?: string;
  max: number;
};

export const BRAND_KIT_FIELDS: readonly BrandField[] = [
  {
    key: "businessName",
    label: "Business name",
    placeholder: "River Bakery",
    hint: "Used in the preview below and in your copied brand kit.",
    max: 120,
  },
  {
    key: "offer",
    label: "Product or service",
    placeholder: "Sourdough bread boxes",
    hint: "Replaces [PRODUCT/SERVICE] in posts that use it.",
    max: 200,
  },
  {
    key: "audience",
    label: "Ideal customer",
    placeholder: "Local families and cafés",
    hint: "Used in the preview below and in your copied brand kit.",
    max: 200,
  },
  {
    key: "link",
    label: "Link to use in posts",
    placeholder: "https://example.com/order",
    hint: "Replaces [LINK] in posts that use it. Use one clear page that works on a phone.",
    max: 300,
  },
  {
    key: "hashtags",
    label: "Your hashtags (optional)",
    placeholder: "#riverbakery #leedsbread",
    hint: "Added to every post that has hashtags. Separate them with spaces or commas.",
    max: 200,
  },
];

export function brandKitIsEmpty(brand: BrandKit): boolean {
  return BRAND_KIT_FIELDS.every((field) => brand[field.key].trim().length === 0);
}

export function brandKitToText(brand: BrandKit): string {
  return BRAND_KIT_FIELDS.map(
    (field) => `${field.label}: ${brand[field.key].trim() || field.placeholder}`
  ).join("\n");
}

/* ------------------------------------------------------------------ */
/* Post fields and brand tokens                                        */
/* ------------------------------------------------------------------ */

export type PostFieldKey = "hook" | "caption" | "visual" | "video" | "alt" | "cta" | "hashtags";

export const POST_FIELD_KEYS: readonly PostFieldKey[] = [
  "hook",
  "caption",
  "visual",
  "video",
  "alt",
  "cta",
  "hashtags",
];

export type PostFields = Record<PostFieldKey, string>;
export type PostEdit = Partial<PostFields>;

/** Swaps bracketed tokens for the brand kit values. Blank values keep the token. */
export function applyBrandTokens(text: string, brand: BrandKit): string {
  let output = text;
  const replacements: [RegExp, string][] = [
    [/\[BUSINESS NAME\]/gi, brand.businessName.trim()],
    [/\[PRODUCT\/SERVICE\]/gi, brand.offer.trim()],
    [/\[OFFER\]/gi, brand.offer.trim()],
    [/\[AUDIENCE\]/gi, brand.audience.trim()],
    [/\[LINK\]/gi, brand.link.trim()],
  ];
  for (const [pattern, value] of replacements) {
    if (value) output = output.replace(pattern, () => value);
  }
  return output;
}

export function normalizeHashtags(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`));
}

/** Keeps the post hashtags, then adds brand hashtags that are not already there. */
export function mergeHashtags(base: string, brand: BrandKit): string {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const tag of [...normalizeHashtags(base), ...normalizeHashtags(brand.hashtags)]) {
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags.join(" ");
}

/** Original post text with brand tokens applied and brand hashtags added. */
export function originalFields(post: SmcPost, brand: BrandKit): PostFields {
  return {
    hook: applyBrandTokens(post.hook, brand),
    caption: applyBrandTokens(post.caption, brand),
    visual: applyBrandTokens(post.visual, brand),
    video: applyBrandTokens(post.video, brand),
    alt: applyBrandTokens(post.alt, brand),
    cta: applyBrandTokens(post.cta, brand),
    hashtags: mergeHashtags(applyBrandTokens(post.hashtags, brand), brand),
  };
}

/** The text for one post: brand-ready original plus any saved edits. */
export function effectiveFields(post: SmcPost, workspace: Pick<SmcWorkspace, "brand" | "edits">): PostFields {
  const base = originalFields(post, workspace.brand);
  const edit = workspace.edits[String(post.day)];
  if (!edit) return base;
  return { ...base, ...edit };
}

export function hasPostEdit(workspace: SmcWorkspace, day: number): boolean {
  return Boolean(workspace.edits[String(day)]);
}

/** Saves one field edit. A value equal to the brand-ready original removes the edit. */
export function setPostEdit(
  workspace: SmcWorkspace,
  post: SmcPost,
  key: PostFieldKey,
  value: string
): SmcWorkspace {
  const dayKey = String(post.day);
  const base = originalFields(post, workspace.brand);
  const next: PostEdit = { ...(workspace.edits[dayKey] ?? {}) };
  if (value === base[key]) delete next[key];
  else next[key] = value;
  const edits = { ...workspace.edits };
  if (Object.keys(next).length === 0) delete edits[dayKey];
  else edits[dayKey] = next;
  return { ...workspace, edits };
}

/** Replaces the hook for one post with a hook from the hook library. */
export function applyHookToPost(workspace: SmcWorkspace, post: SmcPost, hook: string): SmcWorkspace {
  return setPostEdit(workspace, post, "hook", hook.trim());
}

export function resetPostEdit(workspace: SmcWorkspace, day: number): SmcWorkspace {
  const edits = { ...workspace.edits };
  delete edits[String(day)];
  return { ...workspace, edits };
}

/* ------------------------------------------------------------------ */
/* Dates                                                              */
/* ------------------------------------------------------------------ */

export function localTodayIso(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day
  );
}

function isoToUtc(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** The calendar date for a plan day, counted from the chosen Day 1 start date. */
export function postDateIso(startDate: string, day: number): string {
  const base = isIsoDate(startDate) ? startDate : "2026-01-01";
  const safeDay = Number.isFinite(day) && day >= 1 ? Math.floor(day) : 1;
  const date = new Date(isoToUtc(base) + (safeDay - 1) * 86_400_000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function formatPostDate(iso: string): string {
  const safe = isIsoDate(iso) ? iso : "2026-01-01";
  const date = new Date(isoToUtc(safe));
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/* ------------------------------------------------------------------ */
/* Filtering                                                           */
/* ------------------------------------------------------------------ */

export type SmcView = "all" | "favorites" | "posted" | "unposted";

export type SmcFilters = {
  query: string;
  theme: string;
  pillar: string;
  format: string;
  platform: string;
  postType: string;
  view: SmcView;
};

export function emptySmcFilters(): SmcFilters {
  return { query: "", theme: "all", pillar: "all", format: "all", platform: "all", postType: "all", view: "all" };
}

/** Brand and edits are optional: when given, search also matches brand text and your edits. */
export type SmcFilterWorkspace = Pick<SmcWorkspace, "favorites" | "posted"> &
  Partial<Pick<SmcWorkspace, "brand" | "edits">>;

export function filterSmcPosts(
  posts: readonly SmcPost[],
  filters: SmcFilters,
  workspace: SmcFilterWorkspace
): SmcPost[] {
  const words = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const favorites = new Set(workspace.favorites);
  const posted = new Set(workspace.posted);
  const useEffective = workspace.brand !== undefined && workspace.edits !== undefined;
  const searchText = (post: SmcPost): string => {
    const base = `${post.day} ${post.theme} ${post.pillar} ${post.postType} ${post.format} ${post.platform}`;
    if (useEffective && workspace.brand && workspace.edits) {
      const fields = effectiveFields(post, { brand: workspace.brand, edits: workspace.edits });
      return `${base} ${fields.hook} ${fields.caption} ${fields.cta} ${fields.hashtags}`.toLowerCase();
    }
    return `${base} ${post.hook} ${post.caption} ${post.cta} ${post.hashtags}`.toLowerCase();
  };
  return posts.filter((post) => {
    if (filters.theme !== "all" && post.theme !== filters.theme) return false;
    if (filters.pillar !== "all" && post.pillar !== filters.pillar) return false;
    if (filters.format !== "all" && post.format !== filters.format) return false;
    if (filters.platform !== "all" && post.platform !== filters.platform) return false;
    if (filters.postType !== "all" && post.postType !== filters.postType) return false;
    if (filters.view === "favorites" && !favorites.has(post.day)) return false;
    if (filters.view === "posted" && !posted.has(post.day)) return false;
    if (filters.view === "unposted" && posted.has(post.day)) return false;
    if (words.length > 0) {
      const haystack = searchText(post);
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
}

export function uniquePostValues(posts: readonly SmcPost[], key: keyof SmcPost): string[] {
  const values = new Set<string>();
  for (const post of posts) {
    const value = post[key];
    if (typeof value === "string" && value) values.add(value);
  }
  return [...values].sort((a, b) => a.localeCompare(b));
}

/* ------------------------------------------------------------------ */
/* Post text, checks and export                                        */
/* ------------------------------------------------------------------ */

export function postToText(post: SmcPost, fields: PostFields, dateIso: string): string {
  return [
    `Day ${post.day} — ${formatPostDate(dateIso)}`,
    `Theme: ${post.theme} · Content pillar: ${post.pillar}`,
    `Post type: ${post.postType} · Format: ${post.format} · Suggested platform: ${post.platform}`,
    "",
    `Hook: ${fields.hook}`,
    "",
    `Caption:`,
    fields.caption,
    "",
    `Call to action: ${fields.cta}`,
    `Hashtags: ${fields.hashtags}`,
    "",
    `Visual brief: ${fields.visual}`,
    "",
    `Short video script: ${fields.video}`,
    "",
    `Alt text: ${fields.alt}`,
    "",
    "Check every fact and claim before you publish. Add a real example from your business.",
  ].join("\n");
}

export type PostCheck = { placeholders: string[]; risky: string[] };

const RISKY_PATTERN =
  /#1\b|\b100\s*%|\b(?:guaranteed?|number one|world[- ]class|risk[- ]free|cures?|miracle|proven|instantly?|never fails?|always works?|limited time|act now|cheapest|fastest|leading|best)\b/gi;

/** Flags leftover [TOKENS] and risky claim words for a human to check before publishing. */
export function checkPostText(text: string): PostCheck {
  const placeholders = [...new Set(text.match(/\[[A-Z][A-Z0-9 /&-]*\]/g) ?? [])];
  const risky = [...new Set((text.match(RISKY_PATTERN) ?? []).map((value) => value.toLowerCase()))];
  return { placeholders, risky };
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Full 365-day plan with chosen dates, brand tokens, saved edits and status. */
export function buildPlanCsv(posts: readonly SmcPost[], workspace: SmcWorkspace): string {
  const header = [
    "Day",
    "Date",
    "Month theme",
    "Content pillar",
    "Post type",
    "Primary format",
    "Suggested platform",
    "Hook / headline",
    "Caption",
    "Visual brief",
    "Short video script",
    "Alt text",
    "CTA",
    "Hashtags",
    "Status",
    "Customized",
  ];
  const favorites = new Set(workspace.favorites);
  const posted = new Set(workspace.posted);
  const rows = posts.map((post) => {
    const fields = effectiveFields(post, workspace);
    const status = posted.has(post.day) ? "Posted" : favorites.has(post.day) ? "Favorite" : "Planned";
    return [
      post.day,
      postDateIso(workspace.startDate, post.day),
      post.theme,
      post.pillar,
      post.postType,
      post.format,
      post.platform,
      fields.hook,
      fields.caption,
      fields.visual,
      fields.video,
      fields.alt,
      fields.cta,
      fields.hashtags,
      status,
      hasPostEdit(workspace, post.day) ? "Yes" : "No",
    ]
      .map(csvField)
      .join(",");
  });
  return [header.join(","), ...rows].join("\n");
}

/* ------------------------------------------------------------------ */
/* 28-day launch plan                                                  */
/* ------------------------------------------------------------------ */

export type LaunchDay = {
  day: number;
  week: number;
  weekTitle: string;
  title: string;
  guidance: string;
};

export const SMC_LAUNCH_DAYS: readonly LaunchDay[] = [
  { day: 1, week: 1, weekTitle: "Foundation", title: "Define your customer and three content pillars", guidance: "Write one customer type and pick three content pillars that fit them." },
  { day: 2, week: 1, weekTitle: "Foundation", title: "Add your business details to Brand kit", guidance: "Add your business name, offer, audience, link and hashtags. Captions then replace placeholders for you." },
  { day: 3, week: 1, weekTitle: "Foundation", title: "Choose four posts for this week", guidance: "Open the 365-day planner and star four posts you can customize this week." },
  { day: 4, week: 1, weekTitle: "Foundation", title: "Customize a post with a real example", guidance: "Replace generic lines with one true example, price or detail from your business." },
  { day: 5, week: 1, weekTitle: "Foundation", title: "Create one original visual", guidance: "Use a prompt from the Visual prompts tab, then design your own graphic in your editor." },
  { day: 6, week: 1, weekTitle: "Foundation", title: "Publish and respond to comments", guidance: "Publish on one platform and reply to every relevant comment or question." },
  { day: 7, week: 1, weekTitle: "Foundation", title: "Track saves, replies, clicks and inquiries", guidance: "Write down the numbers you can see. Do not invent numbers you cannot measure." },
  { day: 8, week: 2, weekTitle: "Education", title: "Pick two teaching posts", guidance: "Filter the planner by a post type such as How-to or Quick tip. Pick two posts." },
  { day: 9, week: 2, weekTitle: "Education", title: "Rewrite one post in your own words", guidance: "Keep one clear lesson. Add one step your customer can try today." },
  { day: 10, week: 2, weekTitle: "Education", title: "Make a simple how-to graphic", guidance: "Use one idea per slide or section. Use large, readable text and high contrast." },
  { day: 11, week: 2, weekTitle: "Education", title: "Record a 20-second how-to clip", guidance: "Use the short video script. Show one concrete example on screen." },
  { day: 12, week: 2, weekTitle: "Education", title: "Publish and reply to questions", guidance: "Publish your video or image natively. Answer questions with useful details." },
  { day: 13, week: 2, weekTitle: "Education", title: "Note saves, replies, clicks and questions", guidance: "Mark the day as posted in the planner and write down what you saw." },
  { day: 14, week: 2, weekTitle: "Education", title: "Review and choose next week's topic", guidance: "Keep what got saves, replies or clicks. Drop what got no response." },
  { day: 15, week: 3, weekTitle: "Conversation", title: "Choose two question posts", guidance: "Look for Question prompt or FAQ posts. Pick two your audience can answer." },
  { day: 16, week: 3, weekTitle: "Conversation", title: "Add your honest opinion", guidance: "Add one sentence that explains your view and why you hold it." },
  { day: 17, week: 3, weekTitle: "Conversation", title: "Design a poll or question graphic", guidance: "Use a visual prompt. Ask one clear question and keep the options short." },
  { day: 18, week: 3, weekTitle: "Conversation", title: "Record a 20-second talking clip", guidance: "Answer a real customer question on camera. Keep one takeaway." },
  { day: 19, week: 3, weekTitle: "Conversation", title: "Publish and ask one question", guidance: "End with one specific question, not a generic request for engagement." },
  { day: 20, week: 3, weekTitle: "Conversation", title: "Track replies and message requests", guidance: "Count real conversations, not only likes." },
  { day: 21, week: 3, weekTitle: "Conversation", title: "Pick a topic for week four", guidance: "Use the best reply to plan a helpful offer post." },
  { day: 22, week: 4, weekTitle: "Offer and review", title: "Pick a soft offer post", guidance: "Look for Soft offer or Offer Education posts. Pick one that answers a clear customer need." },
  { day: 23, week: 4, weekTitle: "Offer and review", title: "Make the next step clear", guidance: "Say what the offer is, who it is for and how to take the next step." },
  { day: 24, week: 4, weekTitle: "Offer and review", title: "Check every claim and price", guidance: "Remove claims you cannot prove. Confirm the link works and the price is current." },
  { day: 25, week: 4, weekTitle: "Offer and review", title: "Publish and answer objections", guidance: "Reply to concerns with facts. Do not promise results you cannot guarantee." },
  { day: 26, week: 4, weekTitle: "Offer and review", title: "Count clicks and inquiries", guidance: "Use your link or message count. Write the number down." },
  { day: 27, week: 4, weekTitle: "Offer and review", title: "Review your 28-day results", guidance: "Compare saves, replies, clicks and inquiries with week one. Choose three posts to repeat." },
  { day: 28, week: 4, weekTitle: "Offer and review", title: "Plan the next 28 days", guidance: "Pick four posts a week from the planner. Keep the routine: customize, create, publish, review." },
];

export function launchProgress(launch: Readonly<Record<string, boolean>>): { done: number; total: number } {
  const total = SMC_LAUNCH_DAYS.length;
  const done = SMC_LAUNCH_DAYS.filter((item) => launch[String(item.day)] === true).length;
  return { done, total };
}

export function toggleLaunchDay(
  launch: Readonly<Record<string, boolean>>,
  day: number
): Record<string, boolean> {
  const next: Record<string, boolean> = { ...launch };
  if (!SMC_LAUNCH_DAYS.some((item) => item.day === day)) return next;
  const key = String(day);
  if (next[key]) delete next[key];
  else next[key] = true;
  return next;
}

export function launchToText(launch: Readonly<Record<string, boolean>>): string {
  const lines: string[] = ["28-day social content launch plan", ""];
  let week = 0;
  for (const item of SMC_LAUNCH_DAYS) {
    if (item.week !== week) {
      week = item.week;
      lines.push(`Week ${item.week}: ${item.weekTitle}`);
    }
    lines.push(`[${launch[String(item.day)] === true ? "x" : " "}] Day ${String(item.day).padStart(2, "0")} — ${item.title}`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Saved workspace                                                     */
/* ------------------------------------------------------------------ */

export type SmcWorkspace = {
  brand: BrandKit;
  edits: Record<string, PostEdit>;
  favorites: number[];
  posted: number[];
  launch: Record<string, boolean>;
  startDate: string;
  selectedDay: number;
};

export const SMC_POST_COUNT = 365;

export function emptySmcWorkspace(today: string = localTodayIso()): SmcWorkspace {
  return {
    brand: emptyBrandKit(),
    edits: {},
    favorites: [],
    posted: [],
    launch: {},
    startDate: isIsoDate(today) ? today : "2026-01-01",
    selectedDay: 1,
  };
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export const POST_FIELD_MAX: Record<PostFieldKey, number> = {
  hook: 300,
  caption: 4000,
  visual: 2000,
  video: 2000,
  alt: 1000,
  cta: 300,
  hashtags: 400,
};

function validDay(value: unknown): number | null {
  const day = Number(value);
  return Number.isInteger(day) && day >= 1 && day <= SMC_POST_COUNT ? day : null;
}

/** Reads a saved workspace and drops bad or unknown data. */
export function parseSmcWorkspace(raw: string | null, today: string = localTodayIso()): SmcWorkspace {
  const base = emptySmcWorkspace(today);
  if (!raw) return base;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return base;
  }
  const data = asRecord(parsed);

  const brandSource = asRecord(data.brand);
  const brand = emptyBrandKit();
  for (const field of BRAND_KIT_FIELDS) {
    brand[field.key] = String(brandSource[field.key] ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, field.max);
  }

  const edits: Record<string, PostEdit> = {};
  for (const [key, rawEdit] of Object.entries(asRecord(data.edits))) {
    const day = validDay(key);
    if (day === null) continue;
    const source = asRecord(rawEdit);
    const edit: PostEdit = {};
    for (const field of POST_FIELD_KEYS) {
      if (typeof source[field] !== "string") continue;
      edit[field] = String(source[field]).slice(0, POST_FIELD_MAX[field]);
    }
    if (Object.keys(edit).length > 0) edits[String(day)] = edit;
  }

  const parseDays = (value: unknown): number[] => {
    if (!Array.isArray(value)) return [];
    const days: number[] = [];
    for (const item of value) {
      const day = validDay(item);
      if (day !== null && !days.includes(day)) days.push(day);
    }
    return days.sort((a, b) => a - b);
  };

  const launch: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(asRecord(data.launch))) {
    const day = Number(key);
    if (Number.isInteger(day) && day >= 1 && day <= SMC_LAUNCH_DAYS.length && value === true) {
      launch[String(day)] = true;
    }
  }

  const rawStart = cleanText(data.startDate, 10);
  const selectedDay = validDay(data.selectedDay) ?? 1;

  return {
    brand,
    edits,
    favorites: parseDays(data.favorites),
    posted: parseDays(data.posted),
    launch,
    startDate: isIsoDate(rawStart) ? rawStart : base.startDate,
    selectedDay,
  };
}

/* ------------------------------------------------------------------ */
/* Workspace actions                                                   */
/* ------------------------------------------------------------------ */

export function toggleFavorite(workspace: SmcWorkspace, day: number): SmcWorkspace {
  const valid = validDay(day);
  if (valid === null) return workspace;
  const favorites = workspace.favorites.includes(valid)
    ? workspace.favorites.filter((item) => item !== valid)
    : [...workspace.favorites, valid].sort((a, b) => a - b);
  return { ...workspace, favorites };
}

export function togglePosted(workspace: SmcWorkspace, day: number): SmcWorkspace {
  const valid = validDay(day);
  if (valid === null) return workspace;
  const posted = workspace.posted.includes(valid)
    ? workspace.posted.filter((item) => item !== valid)
    : [...workspace.posted, valid].sort((a, b) => a - b);
  return { ...workspace, posted };
}

export function selectDay(workspace: SmcWorkspace, day: number): SmcWorkspace {
  const valid = validDay(day);
  if (valid === null || valid === workspace.selectedDay) return workspace;
  return { ...workspace, selectedDay: valid };
}

export function setStartDate(workspace: SmcWorkspace, value: string): SmcWorkspace {
  if (!isIsoDate(value)) return workspace;
  return { ...workspace, startDate: value };
}

export function setBrandField(workspace: SmcWorkspace, key: keyof BrandKit, value: string): SmcWorkspace {
  const field = BRAND_KIT_FIELDS.find((entry) => entry.key === key);
  const next = value.slice(0, field?.max ?? 200);
  return { ...workspace, brand: { ...workspace.brand, [key]: next } };
}
