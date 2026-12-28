import test from "node:test";
import assert from "node:assert/strict";
import {
  SMC_CUSTOMIZATION_NOTE,
  SMC_HOOKS,
  SMC_POSTS,
  SMC_VISUAL_PROMPTS,
} from "../src/lib/smc/data.ts";
import {
  BRAND_KIT_FIELDS,
  POST_FIELD_KEYS,
  SMC_LAUNCH_DAYS,
  SMC_POST_COUNT,
  applyBrandTokens,
  applyHookToPost,
  brandKitIsEmpty,
  brandKitToText,
  buildPlanCsv,
  checkPostText,
  effectiveFields,
  emptyBrandKit,
  emptySmcFilters,
  emptySmcWorkspace,
  filterSmcPosts,
  formatPostDate,
  hasPostEdit,
  launchProgress,
  launchToText,
  mergeHashtags,
  originalFields,
  parseSmcWorkspace,
  postDateIso,
  postToText,
  resetPostEdit,
  selectDay,
  setBrandField,
  setPostEdit,
  setStartDate,
  toggleFavorite,
  toggleLaunchDay,
  togglePosted,
  uniquePostValues,
} from "../src/lib/smc/engine.ts";

const TODAY = "2026-12-28";

test("content data has 365 complete posts, 155 hooks and 50 visual prompts", () => {
  assert.equal(SMC_POSTS.length, 365);
  assert.equal(SMC_POST_COUNT, 365);
  assert.deepEqual(
    SMC_POSTS.map((post) => post.day),
    Array.from({ length: 365 }, (_, i) => i + 1)
  );
  for (const post of SMC_POSTS) {
    for (const field of ["theme", "pillar", "postType", "format", "platform", "hook", "caption", "visual", "video", "alt", "cta", "hashtags"]) {
      assert.ok(String(post[field]).trim().length > 0, `Day ${post.day} is missing ${field}`);
    }
    assert.match(post.hashtags, /^#/);
  }
  assert.equal(new Set(SMC_POSTS.map((post) => post.caption)).size, 365);
  assert.equal(SMC_HOOKS.length, 155);
  assert.ok(SMC_HOOKS.every((hook) => hook.length > 10 && !/^\d+\./.test(hook)));
  assert.equal(SMC_VISUAL_PROMPTS.length, 50);
  assert.ok(SMC_VISUAL_PROMPTS.every((prompt) => prompt.length > 40));
  assert.match(SMC_CUSTOMIZATION_NOTE, /Verify claims/);
  assert.equal(new Set(SMC_POSTS.map((post) => post.theme)).size, 12);
  assert.equal(new Set(SMC_POSTS.map((post) => post.format)).size, 6);
  assert.equal(new Set(SMC_POSTS.map((post) => post.platform)).size, 7);
});

test("brand kit replaces tokens, adds hashtags and keeps blanks as tokens", () => {
  const empty = emptyBrandKit();
  assert.equal(brandKitIsEmpty(empty), true);
  assert.equal(BRAND_KIT_FIELDS.length, 5);
  assert.deepEqual(
    BRAND_KIT_FIELDS.map((field) => field.key),
    ["businessName", "offer", "audience", "link", "hashtags"]
  );

  const brand = {
    businessName: "River Bakery",
    offer: "Sourdough boxes",
    audience: "local families",
    link: "https://example.com/order",
    hashtags: "riverbakery, #Leeds, #riverbakery",
  };
  assert.equal(brandKitIsEmpty(brand), false);
  assert.match(brandKitToText(brand), /Business name: River Bakery/);
  assert.match(brandKitToText(empty), /Business name: River Bakery/);

  assert.equal(
    applyBrandTokens("Try [PRODUCT/SERVICE] and [offer] for [AUDIENCE]. Book: [LINK]. [BUSINESS NAME]", brand),
    "Try Sourdough boxes and Sourdough boxes for local families. Book: https://example.com/order. River Bakery"
  );
  assert.equal(applyBrandTokens("Try [PRODUCT/SERVICE] today.", empty), "Try [PRODUCT/SERVICE] today.");
  assert.equal(applyBrandTokens("Price is $5 (no token).", brand), "Price is $5 (no token).");
  assert.equal(applyBrandTokens("[LINK]", { ...brand, link: "$& special" }), "$& special");

  assert.equal(mergeHashtags("#SmallBiz #Food", brand), "#SmallBiz #Food #riverbakery #Leeds");
  assert.equal(mergeHashtags("", brand), "#riverbakery #Leeds");
  assert.equal(mergeHashtags("#Food", empty), "#Food");

  const post = { ...SMC_POSTS[0], hook: "A [PRODUCT/SERVICE] for [AUDIENCE]", hashtags: "#Bakery" };
  const fields = originalFields(post, brand);
  assert.equal(fields.hook, "A Sourdough boxes for local families");
  assert.equal(fields.hashtags, "#Bakery #riverbakery #Leeds");
  assert.deepEqual(Object.keys(fields), [...POST_FIELD_KEYS]);
});

test("post edits override brand text, save per field and reset cleanly", () => {
  const post = SMC_POSTS[0];
  let workspace = emptySmcWorkspace(TODAY);
  workspace = { ...workspace, brand: { ...workspace.brand, businessName: "River Bakery", hashtags: "#bread" } };

  assert.deepEqual(effectiveFields(post, workspace), originalFields(post, workspace.brand));
  assert.equal(hasPostEdit(workspace, post.day), false);

  workspace = setPostEdit(workspace, post, "caption", "My own caption with a real example.");
  assert.equal(hasPostEdit(workspace, post.day), true);
  assert.deepEqual(Object.keys(workspace.edits), [String(post.day)]);
  assert.equal(effectiveFields(post, workspace).caption, "My own caption with a real example.");
  assert.match(effectiveFields(post, workspace).hook, new RegExp(post.hook.slice(0, 15).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  workspace = { ...workspace, brand: { ...workspace.brand, businessName: "New Name" } };
  assert.equal(effectiveFields(post, workspace).caption, "My own caption with a real example.");
  assert.equal(effectiveFields(post, workspace).hashtags, originalFields(post, workspace.brand).hashtags);

  workspace = setPostEdit(workspace, post, "hook", "A brand new hook");
  assert.equal(effectiveFields(post, workspace).hook, "A brand new hook");
  workspace = applyHookToPost(workspace, post, SMC_HOOKS[4]);
  assert.equal(workspace.edits[String(post.day)].hook, SMC_HOOKS[4]);

  workspace = setPostEdit(workspace, post, "caption", originalFields(post, workspace.brand).caption);
  assert.equal(workspace.edits[String(post.day)].caption, undefined);
  assert.equal(workspace.edits[String(post.day)].hook, SMC_HOOKS[4]);

  workspace = resetPostEdit(workspace, post.day);
  assert.equal(hasPostEdit(workspace, post.day), false);
  assert.deepEqual(workspace.edits, {});
  assert.deepEqual(resetPostEdit(workspace, 999).edits, {});
});

test("dates count from the chosen Day 1 start date", () => {
  assert.equal(postDateIso("2026-12-28", 1), "2026-12-28");
  assert.equal(postDateIso("2026-12-30", 3), "2027-01-01");
  assert.equal(postDateIso("2028-02-28", 2), "2028-02-29");
  assert.equal(postDateIso("2028-02-28", 365), "2029-02-26");
  assert.equal(postDateIso("not-a-date", 1), "2026-01-01");
  assert.equal(postDateIso("2026-12-28", 0), "2026-12-28");
  assert.match(formatPostDate("2027-01-01"), /Fri, Jan 1, 2027/);
  assert.match(formatPostDate("bad"), /Jan 1, 2026/);
});

test("filters combine search, fields, views and statuses", () => {
  assert.equal(filterSmcPosts(SMC_POSTS, emptySmcFilters(), { favorites: [], posted: [] }).length, 365);

  const videos = filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), format: "Short video" }, { favorites: [], posted: [] });
  assert.equal(videos.length, 104);
  assert.ok(videos.every((post) => post.format === "Short video"));

  const theme = SMC_POSTS[0].theme;
  const themed = filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), theme }, { favorites: [], posted: [] });
  assert.ok(themed.length > 0 && themed.every((post) => post.theme === theme));

  const query = filterSmcPosts(
    SMC_POSTS,
    { ...emptySmcFilters(), query: "  WEEKLY   routine " },
    { favorites: [], posted: [] }
  );
  assert.ok(query.length > 0);
  assert.ok(query.every((post) => /weekly/i.test(`${post.hook} ${post.caption} ${post.pillar} ${post.theme}`) || /routine/i.test(`${post.hook} ${post.caption} ${post.pillar} ${post.theme}`)));

  const byHook = filterSmcPosts(
    SMC_POSTS,
    { ...emptySmcFilters(), query: "describe your ideal customer" },
    { favorites: [], posted: [] }
  );
  assert.ok(byHook.some((post) => post.day === 1));
  assert.ok(filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), query: "no-such-phrase-xyz" }, { favorites: [], posted: [] }).length === 0);

  const statuses = { favorites: [2, 4], posted: [4, 6] };
  assert.deepEqual(
    filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), view: "favorites" }, statuses).map((post) => post.day),
    [2, 4]
  );
  assert.deepEqual(
    filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), view: "posted" }, statuses).map((post) => post.day),
    [4, 6]
  );
  const unposted = filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), view: "unposted" }, statuses);
  assert.equal(unposted.length, 363);
  assert.equal(unposted.some((post) => post.day === 4 || post.day === 6), false);
  assert.equal(
    filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), view: "favorites", platform: "TikTok" }, { favorites: [1], posted: [] }).length,
    0
  );

  const withWorkspace = {
    favorites: [],
    posted: [],
    brand: { ...emptyBrandKit(), offer: "Sourdough boxes", link: "https://example.com/order" },
    edits: { "1": { caption: "My own caption about rye loaves." } },
  };
  assert.deepEqual(
    filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), query: "rye loaves" }, withWorkspace).map((post) => post.day),
    [1]
  );
  const brandMatches = filterSmcPosts(SMC_POSTS, { ...emptySmcFilters(), query: "sourdough boxes" }, withWorkspace);
  assert.ok(brandMatches.length > 0 && brandMatches.some((post) => post.caption.includes("[PRODUCT/SERVICE]")));

  assert.deepEqual(uniquePostValues(SMC_POSTS, "format"), [
    "Carousel",
    "Educational graphic",
    "Short video",
    "Single image",
    "Story/Poll",
    "Text post",
  ]);
});

test("caption checks flag placeholders and risky claim words", () => {
  const flagged = checkPostText("Our [PRODUCT/SERVICE] is 100% guaranteed and #1. Visit [LINK]. [VERIFY] price.");
  assert.deepEqual(flagged.placeholders, ["[PRODUCT/SERVICE]", "[LINK]", "[VERIFY]"]);
  assert.ok(flagged.risky.includes("100%"));
  assert.ok(flagged.risky.includes("guaranteed"));
  assert.ok(flagged.risky.includes("#1"));

  const clean = checkPostText("Fresh bread is ready on Friday. Reserve a loaf on our page.");
  assert.deepEqual(clean, { placeholders: [], risky: [] });
  assert.deepEqual(checkPostText("An important lesson from our best mistake.").risky, ["best"]);
  assert.deepEqual(checkPostText("A [lower] token and a $5 price.").placeholders, []);
});

test("post text and CSV export use dates, brand tokens, edits and statuses", () => {
  let workspace = emptySmcWorkspace(TODAY);
  workspace = { ...workspace, brand: { ...workspace.brand, businessName: "River Bakery", hashtags: "#bread" } };
  const post = SMC_POSTS[0];
  const fields = effectiveFields(post, workspace);
  const date = postDateIso(workspace.startDate, post.day);
  const text = postToText(post, fields, date);
  assert.match(text, /^Day 1 — /);
  assert.match(text, /River Bakery|Theme: Clarity & Positioning/);
  assert.match(text, /Hook: /);
  assert.match(text, /Caption:/);
  assert.match(text, /#bread/);
  assert.match(text, /Check every fact and claim before you publish/);

  workspace = setPostEdit(workspace, post, "caption", 'Fresh, "warm" bread on Friday');
  workspace = toggleFavorite(workspace, 2);
  workspace = togglePosted(workspace, 3);
  const csv = buildPlanCsv(SMC_POSTS, workspace);
  const lines = csv.split("\n");
  assert.equal(lines.length, 366);
  assert.equal(
    lines[0],
    "Day,Date,Month theme,Content pillar,Post type,Primary format,Suggested platform,Hook / headline,Caption,Visual brief,Short video script,Alt text,CTA,Hashtags,Status,Customized"
  );
  assert.match(csv, /^1,2026-12-28,Clarity & Positioning,/m);
  assert.match(csv, /,"Fresh, ""warm"" bread on Friday",/);
  assert.match(csv, /#bread,Planned,Yes/);

  const withNewline = buildPlanCsv(SMC_POSTS, setPostEdit(workspace, post, "caption", "Line one\nLine two"));
  assert.match(withNewline, /,"Line one\nLine two",/);
  assert.match(lines[2], /^2,2026-12-29,.*,Favorite,No$/);
  assert.match(lines[3], /^3,2026-12-30,.*,Posted,No$/);
  assert.match(buildPlanCsv(SMC_POSTS, emptySmcWorkspace(TODAY)).split("\n")[1], /^1,2026-12-28,.*,Planned,No$/);
});

test("28-day launch plan has four weeks of seven unique days", () => {
  assert.equal(SMC_LAUNCH_DAYS.length, 28);
  assert.deepEqual(
    SMC_LAUNCH_DAYS.map((day) => day.day),
    Array.from({ length: 28 }, (_, i) => i + 1)
  );
  for (const week of [1, 2, 3, 4]) {
    assert.equal(SMC_LAUNCH_DAYS.filter((day) => day.week === week).length, 7);
  }
  assert.ok(SMC_LAUNCH_DAYS.every((day) => day.title.length > 8 && day.guidance.length > 15 && day.weekTitle.length > 3));
  assert.equal(new Set(SMC_LAUNCH_DAYS.map((day) => day.title)).size, 28);

  assert.deepEqual(launchProgress({}), { done: 0, total: 28 });
  assert.deepEqual(toggleLaunchDay({}, 1), { "1": true });
  assert.deepEqual(toggleLaunchDay({ "1": true }, 1), {});
  assert.deepEqual(toggleLaunchDay({}, 99), {});
  assert.deepEqual(launchProgress({ "1": true, "28": true, "99": true }), { done: 2, total: 28 });
  const text = launchToText({ "1": true });
  assert.match(text, /^28-day social content launch plan/);
  assert.match(text, /Week 1: Foundation/);
  assert.match(text, /\[x\] Day 01/);
  assert.match(text, /\[ \] Day 02/);
  assert.match(text, /Week 4: Offer and review/);
  assert.equal(text.split("\n").filter((line) => line.startsWith("[")).length, 28);
});

test("workspace parsing drops bad data and actions keep values in range", () => {
  assert.deepEqual(parseSmcWorkspace(null, TODAY), emptySmcWorkspace(TODAY));
  assert.deepEqual(parseSmcWorkspace("not json", TODAY), emptySmcWorkspace(TODAY));
  assert.equal(emptySmcWorkspace(TODAY).startDate, TODAY);
  assert.equal(emptySmcWorkspace("bad").startDate, "2026-01-01");

  const parsed = parseSmcWorkspace(
    JSON.stringify({
      brand: { businessName: "  River   Bakery  ", offer: "x".repeat(400), hashtags: "#bread", extra: "drop" },
      edits: {
        "1": { caption: "My caption", hook: 42, bogus: "drop" },
        "0": { caption: "drop" },
        "366": { caption: "drop" },
        "abc": { caption: "drop" },
        "2": { caption: "" },
      },
      favorites: [5, 1, 5, 0, 366, "3", "x"],
      posted: [2, "2", -1],
      launch: { "1": true, "28": true, "29": true, "0": true, "2": false },
      startDate: "2027-03-01",
      selectedDay: 500,
      unknown: true,
    }),
    TODAY
  );
  assert.equal(parsed.brand.businessName, "River Bakery");
  assert.equal(parsed.brand.offer.length, 200);
  assert.equal("extra" in parsed.brand, false);
  assert.deepEqual(parsed.edits, { "1": { caption: "My caption" }, "2": { caption: "" } });
  assert.deepEqual(parsed.favorites, [1, 3, 5]);
  assert.deepEqual(parsed.posted, [2]);
  assert.deepEqual(parsed.launch, { "1": true, "28": true });
  assert.equal(parsed.startDate, "2027-03-01");
  assert.equal(parsed.selectedDay, 1);

  const invalidStart = parseSmcWorkspace(JSON.stringify({ startDate: "hello", selectedDay: 12 }), TODAY);
  assert.equal(invalidStart.startDate, TODAY);
  assert.equal(invalidStart.selectedDay, 12);

  const roundTrip = parseSmcWorkspace(JSON.stringify(parsed), TODAY);
  assert.deepEqual(roundTrip, parsed);

  let workspace = emptySmcWorkspace(TODAY);
  workspace = toggleFavorite(workspace, 4);
  workspace = toggleFavorite(workspace, 1);
  assert.deepEqual(workspace.favorites, [1, 4]);
  workspace = toggleFavorite(workspace, 4);
  assert.deepEqual(workspace.favorites, [1]);
  assert.equal(toggleFavorite(workspace, 0).favorites.length, 1);
  workspace = togglePosted(workspace, 7);
  assert.deepEqual(workspace.posted, [7]);
  workspace = togglePosted(workspace, 7);
  assert.deepEqual(workspace.posted, []);
  workspace = selectDay(workspace, 999);
  assert.equal(workspace.selectedDay, 1);
  workspace = selectDay(workspace, 0);
  assert.equal(workspace.selectedDay, 1);
  workspace = selectDay(workspace, 45);
  assert.equal(workspace.selectedDay, 45);
  workspace = setStartDate(workspace, "not-a-date");
  assert.equal(workspace.startDate, TODAY);
  workspace = setStartDate(workspace, "2027-01-04");
  assert.equal(workspace.startDate, "2027-01-04");
  workspace = setBrandField(workspace, "businessName", "y".repeat(300));
  assert.equal(workspace.brand.businessName.length, 120);
});
