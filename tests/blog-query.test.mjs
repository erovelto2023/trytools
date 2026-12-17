/**
 * Checks for blog access rules, tags, search, related posts and tool links.
 * Runs straight from the TypeScript source with `npm run test:blog-query`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  canReadPost,
  clampPostLayout,
  clampReaderPlan,
  collectTags,
  dayKey,
  daysAgoKey,
  extractToolSlugs,
  filterPosts,
  lockLabel,
  mergeToolSlugs,
  normalizeTag,
  parseScheduledAt,
  POST_LAYOUTS,
  relatedPosts,
} from "../src/lib/blog-query.ts";

const guest = null;
const freeMember = { signedIn: true, plan: "free" };
const proMember = { signedIn: true, plan: "pro" };
const premiumMember = { signedIn: true, plan: "premium" };
const admin = { signedIn: true, plan: "free", role: "admin" };

test("open posts are readable by everyone", () => {
  assert.equal(canReadPost({ membersOnly: false }, guest), true);
  assert.equal(canReadPost({ membersOnly: false }, freeMember), true);
});

test("members-only posts need a signed-in reader with the right plan", () => {
  const freePost = { membersOnly: true, minPlan: "free" };
  assert.equal(canReadPost(freePost, guest), false);
  assert.equal(canReadPost(freePost, freeMember), true);
  assert.equal(canReadPost(freePost, proMember), true);

  const proPost = { membersOnly: true, minPlan: "pro" };
  assert.equal(canReadPost(proPost, guest), false);
  assert.equal(canReadPost(proPost, freeMember), false);
  assert.equal(canReadPost(proPost, proMember), true);
  assert.equal(canReadPost(proPost, premiumMember), true);

  const premiumPost = { membersOnly: true, minPlan: "premium" };
  assert.equal(canReadPost(premiumPost, proMember), false);
  assert.equal(canReadPost(premiumPost, premiumMember), true);
});

test("admins can read every post", () => {
  assert.equal(canReadPost({ membersOnly: true, minPlan: "premium" }, admin), true);
});

test("a missing or odd plan falls back to free", () => {
  assert.equal(clampReaderPlan(undefined), "free");
  assert.equal(clampReaderPlan("gold"), "free");
  assert.equal(clampReaderPlan("pro"), "pro");
  assert.equal(lockLabel({ membersOnly: true, minPlan: "free" }), "Members only");
  assert.equal(lockLabel({ membersOnly: true, minPlan: "pro" }), "Pro members");
  assert.equal(lockLabel({ membersOnly: true, minPlan: "premium" }), "Premium members");
});

test("post layouts accept only the six known designs", () => {
  assert.equal(POST_LAYOUTS.length, 6);
  assert.deepEqual(
    POST_LAYOUTS.map((layout) => layout.id),
    ["classic", "feature", "guide", "review", "advertorial", "brief"]
  );
  for (const layout of POST_LAYOUTS) {
    assert.equal(clampPostLayout(layout.id), layout.id);
    assert.ok(layout.label.length > 0);
    assert.ok(layout.summary.length > 0);
  }
  assert.equal(clampPostLayout(undefined), "classic");
  assert.equal(clampPostLayout("grid"), "classic");
});

test("tags become URL-safe slugs and are counted", () => {
  assert.equal(normalizeTag(" Eating Habits! "), "eating-habits");
  assert.equal(normalizeTag("---"), "");
  const tags = collectTags([
    { tags: ["Images", "How To"] },
    { tags: ["images", "PDF"] },
    { tags: ["", "  "] },
  ]);
  assert.deepEqual(
    tags.map((tag) => [tag.slug, tag.count]),
    [
      ["images", 2],
      ["how-to", 1],
      ["pdf", 1],
    ]
  );
});

const POSTS = [
  {
    slug: "a",
    title: "Compress images",
    excerpt: "Smaller photos",
    tags: ["Images", "How to"],
    content: "Use the image compressor now.",
    membersOnly: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    slug: "b",
    title: "PDF secrets",
    excerpt: "Members only guide",
    tags: ["PDF", "How to"],
    content: "secretword inside",
    membersOnly: true,
    createdAt: "2026-02-01T00:00:00.000Z",
  },
  {
    slug: "c",
    title: "PDF basics",
    excerpt: "Free PDF guide",
    tags: ["PDF"],
    content: "Simple pages.",
    membersOnly: false,
    createdAt: "2026-03-01T00:00:00.000Z",
  },
];

test("search matches words in the title, excerpt, tags and open body", () => {
  assert.deepEqual(filterPosts(POSTS, { q: "compressor" }).map((post) => post.slug), ["a"]);
  assert.deepEqual(filterPosts(POSTS, { q: "pdf guide" }).map((post) => post.slug), ["b", "c"]);
});

test("search does not look inside the body of a locked post", () => {
  assert.deepEqual(filterPosts(POSTS, { q: "secretword" }).map((post) => post.slug), []);
});

test("tag and access filters narrow the list", () => {
  assert.deepEqual(filterPosts(POSTS, { tag: "how-to" }).map((post) => post.slug), ["a", "b"]);
  assert.deepEqual(filterPosts(POSTS, { access: "members" }).map((post) => post.slug), ["b"]);
  assert.deepEqual(filterPosts(POSTS, { access: "free" }).map((post) => post.slug), ["a", "c"]);
  assert.equal(filterPosts(POSTS).length, 3);
});

test("related posts prefer shared tags, then newer posts", () => {
  const related = relatedPosts({ slug: "a", tags: ["Images", "How to"] }, POSTS, 3);
  assert.deepEqual(related.map((post) => post.slug), ["b", "c"]);
  const limited = relatedPosts({ slug: "c", tags: ["PDF"] }, POSTS, 1);
  assert.deepEqual(limited.map((post) => post.slug), ["b"]);
});

test("tool links in the text are found and merged with chosen tools", () => {
  const text = "Try [the counter](/tools/word-counter) and https://trytools.cloud/tools/json-formatter.";
  assert.deepEqual(extractToolSlugs(text), ["word-counter", "json-formatter"]);
  assert.deepEqual(mergeToolSlugs(["JSON-Formatter", "word-counter"], text), [
    "json-formatter",
    "word-counter",
  ]);
});

test("scheduled post times are read safely", () => {
  assert.equal(parseScheduledAt(""), null);
  assert.equal(parseScheduledAt("not a date"), null);
  assert.equal(parseScheduledAt(null), null);
  const date = parseScheduledAt("2026-12-20T09:30:00.000Z");
  assert.ok(date instanceof Date);
  assert.equal(date.toISOString(), "2026-12-20T09:30:00.000Z");
});

test("daily stats keys use UTC dates", () => {
  const now = new Date("2026-12-17T23:30:00.000Z");
  assert.equal(dayKey(now), "2026-12-17");
  assert.equal(daysAgoKey(1, now), "2026-12-16");
  assert.equal(daysAgoKey(0, now), "2026-12-17");
});
