import test from "node:test";
import assert from "node:assert/strict";
import {
  BRAND_BRIEF_FIELDS,
  BRAND_INTAKE_QUESTIONS,
  CHECKLISTS,
  MAX_RECENT_PROMPTS,
  MAX_TRACKER_ENTRIES,
  MAX_WORKSPACES,
  PLAN_30_DAYS,
  PROMPT_CATEGORIES,
  PROMPT_LIBRARY,
  TEMPLATE_CATEGORIES,
  TEMPLATE_LIBRARY,
  TIMER_MODE_LABELS,
  WORKSPACE_COLLECTION_VERSION,
  addRecentPrompt,
  addTrackerEntry,
  brandBriefCompleteness,
  brandBriefFacts,
  brandBriefToText,
  brandIntakeProgress,
  brandIntakeToText,
  buildCollectionBackup,
  buildPrompt,
  buildTemplateMarkdown,
  buildWorkspaceBackup,
  checklistKey,
  checklistProgress,
  chosenWorkbookPrompts,
  countAutoFilledTemplateFields,
  customPromptToItem,
  customTemplateToItem,
  deleteWorkspaceProfile,
  emptyBrandBrief,
  emptyCollection,
  emptyPromptDraft,
  emptyTemplateDraft,
  emptyWorkspace,
  fillBriefFromIntake,
  fillTemplateDraftFromBrief,
  filledWorkbookTemplates,
  formatMinutesLabel,
  formatTimerClock,
  nextPlanDay,
  parseWorkspace,
  parseWorkspaceBackup,
  parseWorkspaceCollection,
  planChecklistLines,
  planProgress,
  planToText,
  profileLabel,
  promptDraftIsEmpty,
  renameWorkspaceProfile,
  reviewDraft,
  reviewDraftIsClean,
  templateDraftIsEmpty,
  timerElapsedSeconds,
  timerMinutes,
  timerToTrackerInput,
  togglePlanDay,
  togglePromptFavorite,
  trackerInsights,
  trackerRowMath,
  trackerToCsv,
  trackerTotals,
} from "../src/lib/entrepreneur-os.ts";

test("prompt library has 150 prompts across 10 groups of 15", () => {
  assert.equal(PROMPT_CATEGORIES.length, 10);
  assert.ok(PROMPT_CATEGORIES.every((category) => category.tasks.length === 15));
  assert.equal(PROMPT_LIBRARY.length, 150);
  assert.equal(new Set(PROMPT_LIBRARY.map((item) => item.id)).size, 150);
  assert.equal(new Set(PROMPT_LIBRARY.map((item) => `${item.categoryId}:${item.task}`)).size, 150);
});

test("template library has 50 templates across 5 groups of 10", () => {
  assert.equal(TEMPLATE_CATEGORIES.length, 5);
  assert.ok(TEMPLATE_CATEGORIES.every((category) => category.names.length === 10));
  assert.equal(TEMPLATE_LIBRARY.length, 50);
  assert.equal(new Set(TEMPLATE_LIBRARY.map((item) => item.id)).size, 50);
});

test("30-day plan has 30 unique days and progress helpers work", () => {
  assert.equal(PLAN_30_DAYS.length, 30);
  assert.deepEqual(PLAN_30_DAYS.map((item) => item.day), Array.from({ length: 30 }, (_, i) => i + 1));
  assert.equal(nextPlanDay([]).day, 1);
  assert.equal(nextPlanDay([1, 2, 3]).day, 4);
  assert.equal(nextPlanDay(Array.from({ length: 30 }, (_, i) => i + 1)), null);

  assert.deepEqual(togglePlanDay([3, 1], 2), [1, 2, 3]);
  assert.deepEqual(togglePlanDay([1, 2, 3], 2), [1, 3]);
  assert.deepEqual(togglePlanDay([1], 99), [1]);
  assert.deepEqual(togglePlanDay([1, 1], 1), []);
  assert.deepEqual(planProgress([1, 2, 2, 99]), { done: 2, total: 30 });
  assert.match(planToText([1, 3]), /\[x\] Day 01/);
  assert.match(planToText([1, 3]), /\[ \] Day 02/);
});

test("every plan day has a guided step and a valid linked action", () => {
  const promptIds = new Set(PROMPT_LIBRARY.map((item) => item.id));
  const templateIds = new Set(TEMPLATE_LIBRARY.map((item) => item.id));
  const intakeIds = new Set(BRAND_INTAKE_QUESTIONS.map((item) => item.id));
  const checklistIds = new Set(CHECKLISTS.map((list) => list.id));
  const briefKeys = new Set(BRAND_BRIEF_FIELDS.map((field) => field.key));
  const trackerTargets = new Set(["workflow", "baseline", "review", "table"]);
  const kinds = new Set();

  for (const day of PLAN_30_DAYS) {
    assert.ok(day.guidance.trim().length > 10, `Day ${day.day} needs guidance`);
    assert.ok(day.actions.length > 0, `Day ${day.day} needs an action`);
    for (const action of day.actions) {
      assert.ok(action.label.trim().length > 0, `Day ${day.day} action needs a label`);
      kinds.add(action.kind);
      if (action.kind === "prompt") {
        assert.ok(promptIds.has(action.targetId), `Day ${day.day} has unknown prompt ${action.targetId}`);
      } else if (action.kind === "template") {
        assert.ok(templateIds.has(action.targetId), `Day ${day.day} has unknown template ${action.targetId}`);
      } else if (action.kind === "checklist") {
        assert.ok(checklistIds.has(action.targetId), `Day ${day.day} has unknown checklist ${action.targetId}`);
      } else if (action.kind === "intake") {
        assert.ok(intakeIds.has(action.targetId), `Day ${day.day} has unknown intake question ${action.targetId}`);
      } else if (action.kind === "brief") {
        assert.ok(briefKeys.has(action.targetId), `Day ${day.day} has unknown brief field ${action.targetId}`);
      } else if (action.kind === "tracker") {
        assert.ok(trackerTargets.has(action.targetId), `Day ${day.day} has unknown tracker target ${action.targetId}`);
      } else {
        assert.fail(`Day ${day.day} has unknown action kind ${action.kind}`);
      }
    }
  }

  assert.deepEqual([...kinds].sort(), ["brief", "checklist", "intake", "prompt", "template", "tracker"]);
  assert.equal(PLAN_30_DAYS.find((day) => day.day === 20).actions.length, 2);
  assert.equal(PLAN_30_DAYS.find((day) => day.day === 29).actions.length, 2);
  const day3 = nextPlanDay([1, 2]);
  assert.equal(day3.day, 3);
  assert.deepEqual(
    day3.actions.map((action) => [action.kind, action.targetId]),
    [
      ["intake", "q1"],
      ["brief", "businessName"],
    ]
  );
});

test("brand brief completeness, text and prompt injection", () => {
  const brief = emptyBrandBrief();
  assert.equal(BRAND_BRIEF_FIELDS.length, 10);
  assert.deepEqual(brandBriefCompleteness(brief), { filled: 0, total: 10 });
  brief.businessName = "River Bakery";
  brief.offer = "sourdough bread";
  brief.audience = "local families";
  brief.brandVoice = "warm and plain";
  brief.wordsToAvoid = "artisan";
  brief.limits = "pickup only in Leeds";
  brief.disclaimer = "Allergens change daily.";
  brief.cta = "Reserve a loaf";
  assert.deepEqual(brandBriefCompleteness(brief), { filled: 8, total: 10 });
  assert.match(brandBriefToText(brief), /Business name: River Bakery/);
  assert.match(brandBriefToText(brief), /Required disclaimer: Allergens change daily\./);

  const prompt = PROMPT_LIBRARY[0];
  const filled = buildPrompt(prompt, brief, {
    goal: "win five new weekly orders",
    facts: "Loaves cost 5 pounds. Pickup is on Friday.",
    channel: "email",
    length: "120 words",
  });
  assert.match(filled, /ROLE: Act as a careful small-business marketing strategy assistant\./);
  assert.match(filled, /BUSINESS CONTEXT: River Bakery, serving local families, offering sourdough bread\./);
  assert.match(filled, /BRAND RULES: .*Avoid these words: artisan\./);
  assert.match(filled, /TASK: Create a practical customer persona for win five new weekly orders\./);
  assert.match(filled, /VERIFIED INPUTS: Loaves cost 5 pounds\. Pickup is on Friday\./);
  assert.doesNotMatch(filled, /\.\./);
  assert.doesNotMatch(filled, /\?\./);
  assert.match(filled, /OUTPUT: .*appropriate for email and 120 words\./);
  assert.match(filled, /GUARDRAILS: Do not invent data, testimonials/);
  assert.match(filled, /Mark any missing facts as \[VERIFY\]/);

  const empty = buildPrompt(prompt, emptyBrandBrief(), emptyPromptDraft());
  assert.match(empty, /\[BUSINESS NAME\]/);
  assert.match(empty, /\[AUDIENCE\]/);
  assert.match(empty, /\[PRODUCT\/SERVICE\]/);
  assert.match(empty, /\[SPECIFIC GOAL\]/);
  assert.match(empty, /VERIFIED INPUTS: \[PASTE APPROVED FACTS/);
  assert.doesNotMatch(empty, /\.\./);
  assert.doesNotMatch(empty, /BRAND RULES/);
});

test("template document builder fills values and keeps placeholders", () => {
  const template = TEMPLATE_LIBRARY[0];
  const brief = emptyBrandBrief();
  brief.businessName = "River Bakery";
  const fresh = buildTemplateMarkdown(template, brief, emptyTemplateDraft());
  assert.match(fresh, /^# One-Sentence Positioning/);
  assert.match(fresh, /for River Bakery\./);
  assert.match(fresh, /Audience\/recipient: \[AUDIENCE OR NAME\]/);
  assert.match(fresh, /Quality check:/);

  const draft = {
    ...emptyTemplateDraft(),
    audience: "Local families",
    objective: "Get five bookings",
    point1: "Fresh bread daily",
    cta: "Order today",
  };
  assert.equal(templateDraftIsEmpty(emptyTemplateDraft()), true);
  assert.equal(templateDraftIsEmpty(draft), false);
  const built = buildTemplateMarkdown(template, emptyBrandBrief(), draft);
  assert.match(built, /for \[BUSINESS NAME\]\./);
  assert.match(built, /Audience\/recipient: Local families/);
  assert.match(built, /Objective: Get five bookings/);
  assert.match(built, /- Fresh bread daily/);
  assert.match(built, /- \[POINT 2: SPECIFIC BENEFIT OR INSTRUCTION\]/);
  assert.match(built, /Call to action \(if customer-facing\): Order today/);
});

test("template drafts auto-fill from the brand brief", () => {
  const brief = emptyBrandBrief();
  brief.businessName = "River Bakery";
  brief.offer = "sourdough bread";
  brief.audience = "local families";
  brief.problem = "Fresh bread is hard to get before work.";
  brief.differentiator = "Baked before sunrise";
  brief.limits = "pickup only in Leeds";
  brief.cta = "Reserve a loaf";

  const empty = emptyTemplateDraft();
  assert.equal(empty.offer, "");
  assert.equal(countAutoFilledTemplateFields(brief, empty), 4);

  assert.match(brandBriefFacts(brief), /Customer problem: Fresh bread is hard to get before work\./);
  assert.match(brandBriefFacts(brief), /What makes us different: Baked before sunrise\./);
  assert.match(brandBriefFacts(brief), /Service or location limits: pickup only in Leeds\./);
  assert.doesNotMatch(brandBriefFacts(brief), /\.\./);

  const filled = fillTemplateDraftFromBrief(brief, empty);
  assert.equal(filled.audience, "local families");
  assert.equal(filled.offer, "sourdough bread");
  assert.equal(filled.cta, "Reserve a loaf");
  assert.equal(filled.facts, brandBriefFacts(brief));
  assert.equal(filled.objective, "");
  assert.equal(countAutoFilledTemplateFields(brief, filled), 0);

  const doc = buildTemplateMarkdown(TEMPLATE_LIBRARY[0], brief, filled);
  assert.match(doc, /Audience\/recipient: local families/);
  assert.match(doc, /Offer or product: sourdough bread/);
  assert.match(doc, /Relevant verified facts: Customer problem: Fresh bread is hard to get before work\./);
  assert.match(doc, /Call to action \(if customer-facing\): Reserve a loaf/);
  assert.match(doc, /Objective: \[ONE MEASURABLE GOAL\]/);

  const edited = fillTemplateDraftFromBrief(brief, {
    ...empty,
    audience: "Wholesale cafes",
    facts: "Only two cafes per week",
  });
  assert.equal(edited.audience, "Wholesale cafes");
  assert.equal(edited.facts, "Only two cafes per week");
  assert.equal(edited.offer, "sourdough bread");
  assert.equal(edited.cta, "Reserve a loaf");

  const offerOnly = emptyBrandBrief();
  offerOnly.offer = "sourdough bread";
  assert.equal(brandBriefFacts(offerOnly), "Offer: sourdough bread.");
  assert.equal(fillTemplateDraftFromBrief(offerOnly, empty).facts, "Offer: sourdough bread.");
  assert.equal(fillTemplateDraftFromBrief(emptyBrandBrief(), empty).facts, "");
});

test("tracker validates input, computes totals and formats minutes", () => {
  const first = addTrackerEntry([], {
    date: "2026-12-27",
    workflow: "Weekly email",
    baseline: "60",
    drafting: "10",
    review: "15",
    quality: "4",
    notes: "Clear draft, fix one price",
  });
  assert.equal(first.error, undefined);
  assert.equal(first.entries.length, 1);
  const entry = first.entry;
  assert.equal(entry.workflow, "Weekly email");
  assert.equal(entry.date, "2026-12-27");
  assert.equal(entry.baseline, 60);
  assert.equal(entry.quality, 4);

  const second = addTrackerEntry(first.entries, {
    date: "not-a-date",
    workflow: "  Support   reply ",
    baseline: 30,
    drafting: 0,
    review: 45,
    quality: 9,
    notes: "",
  });
  assert.equal(second.error, undefined);
  assert.equal(second.entry.workflow, "Support reply");
  assert.match(second.entry.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(second.entry.quality, 5);

  const totals = trackerTotals(second.entries);
  assert.equal(totals.count, 2);
  assert.equal(totals.baseline, 90);
  assert.equal(totals.drafting, 10);
  assert.equal(totals.review, 60);
  assert.equal(totals.assisted, 70);
  assert.equal(totals.saved, 20);
  assert.equal(totals.averageQuality, 4.5);

  assert.equal(addTrackerEntry([], { date: "", workflow: "  ", baseline: 1, drafting: 1, review: 1, quality: 3, notes: "" }).error, "Add a workflow name.");
  assert.match(addTrackerEntry([], { date: "", workflow: "X", baseline: -1, drafting: 1, review: 1, quality: 3, notes: "" }).error, /Enter minutes/);
  assert.match(addTrackerEntry([], { date: "", workflow: "X", baseline: "abc", drafting: 1, review: 1, quality: 3, notes: "" }).error, /Enter minutes/);
  assert.equal(addTrackerEntry(new Array(MAX_TRACKER_ENTRIES).fill({}), { date: "", workflow: "X", baseline: 1, drafting: 1, review: 1, quality: 3, notes: "" }).entries.length, MAX_TRACKER_ENTRIES);

  assert.equal(formatMinutesLabel(0), "0 min");
  assert.equal(formatMinutesLabel(45), "45 min");
  assert.equal(formatMinutesLabel(60), "1 h");
  assert.equal(formatMinutesLabel(95), "1 h 35 min");
  assert.equal(formatMinutesLabel(-20), "-20 min");
  assert.equal(formatMinutesLabel(-75), "-1 h 15 min");
  assert.equal(trackerTotals([]).averageQuality, null);
});

test("CSV uses kit columns and escapes commas, quotes and newlines", () => {
  const entries = [
    {
      id: "a",
      date: "2026-12-27",
      workflow: 'Email, "welcome"',
      baseline: 40,
      drafting: 8.5,
      review: 6.5,
      quality: 4,
      notes: "Line one\nLine two",
    },
  ];
  const csv = trackerToCsv(entries);
  const lines = csv.split("\n");
  assert.equal(
    lines[0],
    "Date,Workflow,Baseline minutes,AI drafting minutes,Human review minutes,Total AI-assisted minutes,Net minutes saved,Quality rating 1-5,Notes"
  );
  assert.match(csv, /"Email, ""welcome"""/);
  assert.match(csv, /,15,25,4,"Line one\nLine two"/);
  assert.equal(trackerToCsv([]).split("\n").length, 1);
});

test("checklists count ticks and ignore unknown keys", () => {
  assert.equal(CHECKLISTS.length, 3);
  assert.ok(CHECKLISTS.every((list) => list.items.length === 8));
  const first = CHECKLISTS[0];
  const checks = { [checklistKey("approval", 0)]: true, [checklistKey("approval", 1)]: true, bogus: true };
  assert.deepEqual(checklistProgress(first, checks), { done: 2, total: 8 });
  assert.deepEqual(checklistProgress(first, {}), { done: 0, total: 8 });
});

test("parseWorkspace sanitizes bad data and keeps valid state", () => {
  assert.deepEqual(parseWorkspace(null), emptyWorkspace());
  assert.deepEqual(parseWorkspace("not json"), emptyWorkspace());
  assert.deepEqual(parseWorkspace("[]"), emptyWorkspace());

  const parsed = parseWorkspace(
    JSON.stringify({
      brief: { businessName: "  River   Bakery  ", offer: "x".repeat(500), extra: "drop me" },
      promptDrafts: {
        [PROMPT_LIBRARY[0].id]: { goal: "Grow", facts: "Fact", channel: "Email", length: "Short" },
        [PROMPT_LIBRARY[1].id]: { goal: "   ", facts: "", channel: "", length: "" },
        "not-real": { goal: "Nope" },
      },
      favoritePrompts: [PROMPT_LIBRARY[2].id, "not-real", PROMPT_LIBRARY[2].id],
      recentPrompts: [PROMPT_LIBRARY[3].id, PROMPT_LIBRARY[1].id, "bogus"],
      templateDrafts: {
        [TEMPLATE_LIBRARY[0].id]: { audience: "Families", objective: "Bookings" },
        "not-real": { audience: "Nope" },
      },
      completedDays: [3, 1, 3, 0, 31, "2", "x"],
      tracker: [
        { id: "row-1", date: "2026-12-27", workflow: "Email", baseline: 50, drafting: 10, review: 10, quality: 5, notes: "ok" },
        { id: "row-2", date: "bad", workflow: "Second", baseline: 20, drafting: 5, review: 5, quality: 99, notes: "" },
        { workflow: "Broken", baseline: -5, drafting: 1, review: 1 },
        { workflow: "" },
        "garbage",
      ],
      checks: { [checklistKey("approval", 0)]: true, [checklistKey("approval", 1)]: false, bogus: true },
    })
  );

  assert.equal(parsed.brief.businessName, "River Bakery");
  assert.equal(parsed.brief.offer.length, 200);
  assert.equal("extra" in parsed.brief, false);
  assert.equal(Object.keys(parsed.promptDrafts).length, 1);
  assert.deepEqual(parsed.promptDrafts[PROMPT_LIBRARY[0].id], {
    goal: "Grow",
    facts: "Fact",
    channel: "Email",
    length: "Short",
  });
  assert.deepEqual(parsed.favoritePrompts, [PROMPT_LIBRARY[2].id]);
  assert.deepEqual(parsed.recentPrompts, [PROMPT_LIBRARY[3].id, PROMPT_LIBRARY[1].id]);
  assert.equal(Object.keys(parsed.templateDrafts).length, 1);
  assert.equal(parsed.templateDrafts[TEMPLATE_LIBRARY[0].id].audience, "Families");
  assert.deepEqual(parsed.completedDays, [1, 2, 3]);
  assert.equal(parsed.tracker.length, 2);
  assert.equal(parsed.tracker[1].quality, 5);
  assert.match(parsed.tracker[1].date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(parsed.checks, { "approval:1": true });

  const roundTrip = parseWorkspace(JSON.stringify(parsed));
  assert.deepEqual(roundTrip, parsed);
  assert.equal(MAX_TRACKER_ENTRIES, 200);
});

test("prompt drafts, favorites and recent prompts save per prompt", () => {
  const first = PROMPT_LIBRARY[0];
  const second = PROMPT_LIBRARY[1];
  const draft = { ...emptyPromptDraft(), goal: "Get 10 bookings", channel: "Email" };
  assert.equal(promptDraftIsEmpty(emptyPromptDraft()), true);
  assert.equal(promptDraftIsEmpty(draft), false);

  assert.deepEqual(togglePromptFavorite([], first.id), [first.id]);
  assert.deepEqual(togglePromptFavorite([first.id, second.id], first.id), [second.id]);
  assert.deepEqual(togglePromptFavorite([first.id], "not-real"), [first.id, "not-real"]);
  assert.deepEqual(togglePromptFavorite([first.id], "   "), [first.id]);

  assert.deepEqual(addRecentPrompt([], first.id), [first.id]);
  assert.deepEqual(addRecentPrompt([first.id, second.id], second.id), [second.id, first.id]);
  let recent = [];
  for (const item of PROMPT_LIBRARY.slice(0, MAX_RECENT_PROMPTS + 3)) {
    recent = addRecentPrompt(recent, item.id);
  }
  assert.equal(recent.length, MAX_RECENT_PROMPTS);
  assert.equal(recent[0], PROMPT_LIBRARY[MAX_RECENT_PROMPTS + 2].id);
  assert.equal(new Set(recent).size, MAX_RECENT_PROMPTS);
  assert.deepEqual(addRecentPrompt([first.id], "not-real"), ["not-real", first.id]);
  assert.deepEqual(addRecentPrompt([first.id], "   "), [first.id]);

  const saved = parseWorkspace(
    JSON.stringify({
      promptDrafts: {
        [first.id]: draft,
        [second.id]: { ...emptyPromptDraft(), facts: "Second prompt fact" },
        "not-real": { goal: "Drop me" },
      },
      favoritePrompts: [second.id, first.id, second.id, "not-real"],
      recentPrompts: [first.id, second.id, "not-real", first.id],
    })
  );
  assert.equal(Object.keys(saved.promptDrafts).length, 2);
  assert.equal(saved.promptDrafts[first.id].goal, "Get 10 bookings");
  assert.equal(saved.promptDrafts[second.id].facts, "Second prompt fact");
  assert.equal(saved.promptDrafts[second.id].goal, "");
  assert.deepEqual(saved.favoritePrompts, [second.id, first.id]);
  assert.deepEqual(saved.recentPrompts, [first.id, second.id]);
  assert.equal(saved.favoritePrompts.includes("not-real"), false);

  const legacy = parseWorkspace(
    JSON.stringify({ promptDraft: { goal: "Old shared goal", facts: "Old fact", channel: "", length: "" } })
  );
  assert.deepEqual(legacy.promptDrafts, {
    [first.id]: { goal: "Old shared goal", facts: "Old fact", channel: "", length: "" },
  });
  assert.deepEqual(parseWorkspace(JSON.stringify({ promptDraft: emptyPromptDraft() })).promptDrafts, {});
});

test("workspace backup round-trips and rejects bad files", () => {
  const workspace = emptyWorkspace();
  workspace.brief.businessName = "River Bakery";
  workspace.brief.offer = "sourdough bread";
  workspace.promptDrafts[PROMPT_LIBRARY[0].id] = { ...emptyPromptDraft(), goal: "Get 10 bookings" };
  workspace.favoritePrompts = [PROMPT_LIBRARY[1].id];
  workspace.recentPrompts = [PROMPT_LIBRARY[0].id];
  workspace.templateDrafts[TEMPLATE_LIBRARY[0].id] = {
    ...emptyTemplateDraft(),
    audience: "local families",
    offer: "sourdough bread",
    cta: "Reserve a loaf",
  };
  workspace.completedDays = [1, 3];
  workspace.tracker = [
    { id: "row-1", date: "2026-12-27", workflow: "Email", baseline: 50, drafting: 10, review: 10, quality: 5, notes: "ok" },
  ];
  workspace.checks = { [checklistKey("approval", 0)]: true };

  const raw = buildWorkspaceBackup(workspace, new Date("2026-12-27T10:00:00.000Z"));
  const envelope = JSON.parse(raw);
  assert.equal(envelope.format, "trytools-entrepreneur-os-backup");
  assert.equal(envelope.version, 1);
  assert.equal(envelope.exportedAt, "2026-12-27T10:00:00.000Z");

  const restored = parseWorkspaceBackup(raw);
  assert.equal(restored.ok, true);
  assert.deepEqual(restored.workspace, workspace);

  const emptyRestored = parseWorkspaceBackup(buildWorkspaceBackup(emptyWorkspace()));
  assert.equal(emptyRestored.ok, true);
  assert.deepEqual(emptyRestored.workspace, emptyWorkspace());

  assert.equal(parseWorkspaceBackup("not json").ok, false);
  assert.match(parseWorkspaceBackup("not json").error, /not valid JSON/);
  assert.equal(parseWorkspaceBackup(JSON.stringify({ workspace })).ok, false);
  assert.match(parseWorkspaceBackup(JSON.stringify({ workspace })).error, /not an Entrepreneur OS backup/);
  assert.equal(
    parseWorkspaceBackup(JSON.stringify({ format: envelope.format, version: 99, workspace })).ok,
    false
  );
  assert.match(
    parseWorkspaceBackup(JSON.stringify({ format: envelope.format, version: 99, workspace })).error,
    /version is not supported/
  );
  assert.equal(
    parseWorkspaceBackup(JSON.stringify({ format: envelope.format, version: 2, workspace })).ok,
    false
  );
  assert.match(
    parseWorkspaceBackup(JSON.stringify({ format: envelope.format, version: 2, workspace })).error,
    /no workspace data/
  );
  assert.equal(
    parseWorkspaceBackup(JSON.stringify({ format: envelope.format, version: 1, workspace: null })).ok,
    false
  );
  assert.match(
    parseWorkspaceBackup(JSON.stringify({ format: envelope.format, version: 1, workspace: { other: true } })).error,
    /no workspace data/
  );

  const dirty = parseWorkspaceBackup(
    JSON.stringify({
      format: envelope.format,
      version: 1,
      workspace: { brief: { businessName: "  River   Bakery  ", extra: "drop" }, unknown: true },
    })
  );
  assert.equal(dirty.ok, true);
  assert.equal(dirty.workspace.brief.businessName, "River Bakery");
  assert.equal("extra" in dirty.workspace.brief, false);
  assert.deepEqual(dirty.workspace.tracker, []);
});

test("custom prompts and templates use the same guardrails", () => {
  const customPrompt = {
    id: "custom-prompt-launch",
    task: "Opening announcement",
    instructions: "Write a warm opening note.",
  };
  const item = customPromptToItem(customPrompt);
  assert.equal(item.categoryId, "custom");
  assert.equal(item.category, "Custom");
  assert.equal(item.custom, true);

  const brief = emptyBrandBrief();
  brief.businessName = "River Bakery";
  brief.audience = "local families";
  brief.offer = "sourdough bread";
  brief.wordsToAvoid = "artisan";
  const built = buildPrompt(item, brief, {
    ...emptyPromptDraft(),
    goal: "invite neighbours",
    channel: "email",
    length: "80 words",
  });
  assert.match(built, /TASK: Opening announcement\. Write a warm opening note\. Specific goal: invite neighbours\./);
  assert.match(built, /Avoid these words: artisan\./);
  assert.match(built, /Mark any missing facts as \[VERIFY\]/);

  const customTemplate = {
    id: "custom-template-wholesale",
    name: "Wholesale price sheet",
    instructions: "List three tiers and a clear order step.",
  };
  const templateItem = customTemplateToItem(customTemplate);
  assert.equal(templateItem.custom, true);
  assert.equal(templateItem.categoryId, "custom");
  const doc = buildTemplateMarkdown(templateItem, brief, emptyTemplateDraft());
  assert.match(doc, /^# Wholesale price sheet/);
  assert.match(doc, /Custom template instructions: List three tiers and a clear order step\./);
  assert.match(doc, /Quality check:/);

  const parsed = parseWorkspace(
    JSON.stringify({
      customPrompts: [customPrompt, { ...customPrompt, id: "bad-id" }],
      customTemplates: [customTemplate, { ...customTemplate, id: "bad-template" }],
      promptDrafts: {
        [customPrompt.id]: { goal: "Launch", facts: "", channel: "", length: "" },
        "custom-prompt-missing": { goal: "Drop me" },
      },
      favoritePrompts: [customPrompt.id, "custom-prompt-missing"],
      templateDrafts: {
        [customTemplate.id]: { audience: "Cafes" },
        "bad-template": { audience: "Drop me" },
      },
    })
  );
  assert.equal(parsed.customPrompts.length, 1);
  assert.equal(parsed.customTemplates.length, 1);
  assert.equal(parsed.promptDrafts[customPrompt.id].goal, "Launch");
  assert.deepEqual(parsed.favoritePrompts, [customPrompt.id]);
  assert.equal(parsed.templateDrafts[customTemplate.id].audience, "Cafes");
  assert.equal(Object.keys(parsed.templateDrafts).length, 1);
});

test("reviewDraft finds avoid words, missing facts, [VERIFY] marks and claims", () => {
  const brief = emptyBrandBrief();
  brief.wordsToAvoid = "artisan, revolutionary";
  const review = reviewDraft(
    brief,
    "Our artisan bread is 100% guaranteed #1. Call [VERIFY] the price. TBD opening date. [FACT: opening hours]"
  );
  assert.deepEqual(review.avoidWords, ["artisan"]);
  assert.ok(review.missingFacts.includes("TBD"));
  assert.ok(review.missingFacts.includes("[FACT: opening hours]"));
  assert.equal(review.missingFacts.includes("[VERIFY]"), false);
  assert.equal(review.verifyMarks, 1);
  assert.ok(review.claims.includes("guaranteed"));
  assert.ok(review.claims.includes("100%"));
  assert.ok(review.claims.includes("#1"));
  assert.equal(reviewDraftIsClean(review), false);

  const clean = reviewDraft(brief, "Fresh bread is ready on Friday. Reserve a loaf.");
  assert.deepEqual(clean, { avoidWords: [], missingFacts: [], verifyMarks: 0, claims: [] });
  assert.equal(reviewDraftIsClean(clean), true);

  const wholeWords = emptyBrandBrief();
  wholeWords.wordsToAvoid = "sale, art, world class";
  const partial = reviewDraft(wholeWords, "Wholesale starter art supplies for world-class events.");
  assert.deepEqual(partial.avoidWords, ["art"]);
  const phrases = reviewDraft(wholeWords, "A world  class\nsale on art prints.");
  assert.deepEqual(phrases.avoidWords, ["sale", "art", "world class"]);
});

test("timer turns sessions into tracker rows and insights rank workflows", () => {
  const timer = { workflow: "Weekly email", mode: "drafting", startedAt: 1_000_000 };
  assert.equal(timerElapsedSeconds(timer, 1_000_000 + 125_000), 125);
  assert.equal(timerElapsedSeconds(timer, 1_000_000 - 5_000), 0);
  assert.equal(formatTimerClock(0), "00:00");
  assert.equal(formatTimerClock(65), "01:05");
  assert.equal(formatTimerClock(3661), "1:01:01");
  assert.equal(timerMinutes(0), 0.1);
  assert.equal(timerMinutes(125), 2.1);

  const drafting = timerToTrackerInput(timer, 1_000_000 + 125_000);
  assert.equal(drafting.workflow, "Weekly email");
  assert.equal(drafting.baseline, 0);
  assert.equal(drafting.drafting, 2.1);
  assert.equal(drafting.review, 0);
  assert.equal(drafting.quality, 3);
  assert.match(drafting.notes, /Timer session: AI drafting/);
  assert.equal(timerToTrackerInput({ ...timer, mode: "baseline" }, 1_000_000 + 65_000).baseline, 1.1);
  assert.equal(timerToTrackerInput({ ...timer, mode: "baseline" }, 1_000_000 + 65_000).drafting, 0);
  assert.equal(timerToTrackerInput({ ...timer, mode: "review" }, 1_000_000 + 65_000).review, 1.1);
  assert.equal(TIMER_MODE_LABELS.baseline, "Baseline (before AI)");

  const entries = [
    { id: "1", date: "2026-12-27", workflow: "Weekly email", baseline: 60, drafting: 10, review: 15, quality: 4, notes: "" },
    { id: "2", date: "2026-12-27", workflow: "weekly email", baseline: 60, drafting: 10, review: 10, quality: 5, notes: "" },
    { id: "3", date: "2026-12-27", workflow: "Support reply", baseline: 15, drafting: 10, review: 10, quality: 2, notes: "" },
    { id: "4", date: "2026-12-27", workflow: "Blog draft", baseline: 30, drafting: 5, review: 5, quality: 5, notes: "" },
    { id: "5", date: "2026-12-27", workflow: "Slow proposal", baseline: 20, drafting: 25, review: 10, quality: 4, notes: "" },
    { id: "6", date: "2026-12-27", workflow: "Quick post", baseline: 10, drafting: 8, review: 0, quality: 2, notes: "" },
  ];
  const insights = trackerInsights(entries);
  assert.deepEqual(
    insights.map((insight) => [insight.workflow, insight.advice]),
    [
      ["Weekly email", "Keep"],
      ["Blog draft", "Keep"],
      ["Quick post", "Review quality"],
      ["Support reply", "Stop or change"],
      ["Slow proposal", "Check baseline"],
    ]
  );
  assert.equal(insights[0].count, 2);
  assert.equal(insights[0].saved, 75);
  assert.equal(insights[0].averageSaved, 37.5);
  assert.equal(insights[0].averageQuality, 4.5);
  assert.match(insights[0].reason, /Saves 37\.5 min per run/);
  assert.deepEqual(trackerInsights([]), []);
});

test("workspace collections migrate single workspaces and round-trip backups", () => {
  const empty = emptyCollection();
  assert.equal(empty.activeId, "default");
  assert.equal(empty.profiles.length, 1);
  assert.equal(MAX_WORKSPACES, 12);

  const legacyWorkspace = emptyWorkspace();
  legacyWorkspace.brief.businessName = "River Bakery";
  const migrated = parseWorkspaceCollection(JSON.stringify(legacyWorkspace));
  assert.equal(migrated.profiles.length, 1);
  assert.equal(migrated.activeId, "default");
  assert.equal(migrated.profiles[0].workspace.brief.businessName, "River Bakery");
  assert.equal(profileLabel(migrated.profiles[0]), "River Bakery");
  assert.deepEqual(parseWorkspaceCollection("not json"), emptyCollection());

  const secondWorkspace = emptyWorkspace();
  secondWorkspace.brief.businessName = "Client B";
  secondWorkspace.assets = [
    {
      id: "asset-1",
      title: "Welcome email",
      text: "Hello from Client B",
      source: "AI draft",
      approvedAt: "2026-12-27T10:00:00.000Z",
      review: { avoidWords: [], missingFacts: [], verifyMarks: 0, claims: [] },
    },
  ];
  const collection = {
    activeId: "client-b",
    profiles: [
      { id: "default", name: "River Bakery", workspace: legacyWorkspace },
      { id: "client-b", name: "", workspace: secondWorkspace },
    ],
  };
  assert.equal(profileLabel(collection.profiles[1]), "Client B");
  assert.equal(profileLabel({ id: "x", name: "", workspace: emptyWorkspace() }), "My business");

  const raw = buildCollectionBackup(collection, new Date("2026-12-27T10:00:00.000Z"));
  const envelope = JSON.parse(raw);
  assert.equal(envelope.version, WORKSPACE_COLLECTION_VERSION);
  assert.equal(envelope.version, 2);
  assert.equal(envelope.exportedAt, "2026-12-27T10:00:00.000Z");
  assert.equal("workspace" in envelope, false);
  const restored = parseWorkspaceBackup(raw);
  assert.equal(restored.ok, true);
  assert.equal(restored.collection.activeId, "client-b");
  assert.equal(restored.collection.profiles.length, 2);
  assert.deepEqual(restored.workspace, restored.collection.profiles[1].workspace);
  assert.equal(restored.workspace.assets[0].title, "Welcome email");

  const normalized = parseWorkspaceCollection(
    JSON.stringify({
      activeId: "missing",
      profiles: [
        { id: "a", name: "A", workspace: {} },
        { id: "a", name: "Dup", workspace: {} },
        { id: "b", name: "B", workspace: {} },
        "garbage",
      ],
    })
  );
  assert.equal(normalized.activeId, "a");
  assert.equal(normalized.profiles.length, 2);

  const many = Array.from({ length: MAX_WORKSPACES + 3 }, (_, index) => ({
    id: `w-${index}`,
    name: `Workspace ${index}`,
    workspace: {},
  }));
  const limited = parseWorkspaceCollection(JSON.stringify({ activeId: "w-0", profiles: many }));
  assert.equal(limited.profiles.length, MAX_WORKSPACES);
  assert.equal(limited.activeId, "w-0");
});

test("workspaces can be renamed and deleted without clearing the others", () => {
  const base = emptyCollection();
  base.profiles[0].workspace.brief.businessName = "Keep me";
  const renamed = renameWorkspaceProfile(base, "default", "  River   Bakery  ");
  assert.equal(renamed.ok, true);
  assert.equal(renamed.activeChanged, false);
  assert.equal(renamed.collection.profiles[0].name, "River Bakery");
  assert.equal(profileLabel(renamed.collection.profiles[0]), "River Bakery");
  assert.equal(renamed.collection.profiles[0].workspace.brief.businessName, "Keep me");
  assert.equal(renameWorkspaceProfile(base, "default", "   ").ok, false);
  assert.equal(renameWorkspaceProfile(base, "missing", "Name").ok, false);

  const collection = {
    activeId: "client-b",
    profiles: [
      { id: "default", name: "River Bakery", workspace: emptyWorkspace() },
      { id: "client-b", name: "Client B", workspace: emptyWorkspace() },
      { id: "client-c", name: "Client C", workspace: emptyWorkspace() },
    ],
  };
  const deleted = deleteWorkspaceProfile(collection, "client-b");
  assert.equal(deleted.ok, true);
  assert.equal(deleted.activeChanged, true);
  assert.equal(deleted.collection.profiles.length, 2);
  assert.deepEqual(
    deleted.collection.profiles.map((profile) => profile.id),
    ["default", "client-c"]
  );
  assert.equal(deleted.collection.activeId, "client-c");
  assert.equal(profileLabel(deleted.profile), "Client B");

  const quiet = deleteWorkspaceProfile(collection, "client-c");
  assert.equal(quiet.ok, true);
  assert.equal(quiet.activeChanged, false);
  assert.equal(quiet.collection.activeId, "client-b");
  assert.equal(quiet.collection.profiles.length, 2);

  const staleActive = deleteWorkspaceProfile({ ...collection, activeId: "gone" }, "client-c");
  assert.equal(staleActive.ok, true);
  assert.equal(staleActive.activeChanged, true);
  assert.equal(staleActive.collection.activeId, "default");

  assert.equal(deleteWorkspaceProfile(base, "default").ok, false);
  assert.equal(deleteWorkspaceProfile(collection, "missing").ok, false);
});

test("workbook selections and tracker row math use one shared rule", () => {
  const workspace = emptyWorkspace();
  const favorite = PROMPT_LIBRARY[1].id;
  const drafted = PROMPT_LIBRARY[0].id;
  workspace.favoritePrompts = [favorite, "missing-prompt"];
  workspace.promptDrafts = {
    [drafted]: { goal: "Sell more", facts: "", channel: "", length: "" },
  };
  workspace.customPrompts = [
    { id: "custom-prompt-local", task: "Local promo", instructions: "Write a short promo." },
  ];
  workspace.favoritePrompts.push("custom-prompt-local");
  assert.deepEqual(
    chosenWorkbookPrompts(workspace).map((item) => item.id),
    [drafted, favorite, "custom-prompt-local"]
  );
  assert.deepEqual(chosenWorkbookPrompts(emptyWorkspace()), []);

  const filledId = TEMPLATE_LIBRARY[0].id;
  const customId = "custom-template-local";
  workspace.templateDrafts = {
    [filledId]: { ...emptyTemplateDraft(), audience: "Cafes" },
    [TEMPLATE_LIBRARY[1].id]: emptyTemplateDraft(),
    [customId]: { ...emptyTemplateDraft(), facts: "Local only" },
  };
  workspace.customTemplates = [
    { id: customId, name: "Local sheet", instructions: "Make a local sheet." },
  ];
  const filled = filledWorkbookTemplates(workspace);
  assert.deepEqual(
    filled.map((entry) => [entry.template.id, entry.template.name, entry.draft.audience || entry.draft.facts]),
    [
      [filledId, TEMPLATE_LIBRARY[0].name, "Cafes"],
      [customId, "Local sheet", "Local only"],
    ]
  );
  assert.deepEqual(filledWorkbookTemplates(emptyWorkspace()), []);

  const row = { id: "r", date: "2026-12-27", workflow: "Email", baseline: 40, drafting: 8.5, review: 6.5, quality: 4, notes: "" };
  assert.deepEqual(trackerRowMath(row), { assisted: 15, saved: 25 });
  assert.deepEqual(planChecklistLines([1, 3])[0], "[x] Day 01 — List your five most repeated weekly tasks");
  assert.equal(planChecklistLines([1, 3])[1].startsWith("[ ] Day 02"), true);
  assert.deepEqual(planToText([1, 3]).split("\n").slice(2), planChecklistLines([1, 3]));
});

test("brand intake has 20 grouped questions, tracks answers and fills empty brief fields", () => {
  assert.equal(BRAND_INTAKE_QUESTIONS.length, 20);
  assert.deepEqual(
    BRAND_INTAKE_QUESTIONS.map((item) => item.number),
    Array.from({ length: 20 }, (_, i) => i + 1)
  );
  assert.equal(new Set(BRAND_INTAKE_QUESTIONS.map((item) => item.id)).size, 20);
  assert.ok(BRAND_INTAKE_QUESTIONS.every((item) => item.question.trim().length > 10 && item.group.trim().length > 0));
  assert.equal(BRAND_INTAKE_QUESTIONS.filter((item) => item.briefKey).length, 4);

  const intake = {
    q8: "  sourdough   bread  ",
    q10: "local families",
    q12: "Fresh bread is hard to get before work.",
    q19: "Baked before sunrise",
    q1: "I baked at night.",
    bogus: "drop me",
  };
  assert.deepEqual(brandIntakeProgress(intake), { answered: 5, total: 20 });
  assert.deepEqual(brandIntakeProgress({}), { answered: 0, total: 20 });
  assert.equal(brandIntakeProgress({ q1: "   " }).answered, 0);

  const text = brandIntakeToText(intake);
  assert.match(
    text,
    /Q1 — What was life like before you found your solution\? List the pain points\.\nI baked at night\./
  );
  assert.match(text, /Q2 — .*\n\[Not answered\]/);
  assert.doesNotMatch(text, /bogus/);

  const brief = emptyBrandBrief();
  brief.offer = "My own offer";
  const filled = fillBriefFromIntake(brief, intake);
  assert.equal(filled.filled, 3);
  assert.equal(filled.brief.offer, "My own offer");
  assert.equal(filled.brief.audience, "local families");
  assert.equal(filled.brief.problem, "Fresh bread is hard to get before work.");
  assert.equal(filled.brief.differentiator, "Baked before sunrise");
  assert.equal(brief.audience, "");
  assert.equal(fillBriefFromIntake(filled.brief, intake).filled, 0);
  assert.equal(fillBriefFromIntake(emptyBrandBrief(), {}).filled, 0);
  assert.equal(fillBriefFromIntake(emptyBrandBrief(), { q10: "x".repeat(500) }).brief.audience.length, 200);

  const parsed = parseWorkspace(
    JSON.stringify({ intake: { q1: "  Story   one  ", q8: "Bread", q99: "drop", bogus: "drop" } })
  );
  assert.deepEqual(parsed.intake, { q1: "Story one", q8: "Bread" });

  const workspace = emptyWorkspace();
  workspace.intake = { q8: "sourdough bread", q17: "Feature: fresh\nAdvantage: tastes good" };
  const restored = parseWorkspaceBackup(buildWorkspaceBackup(workspace));
  assert.equal(restored.ok, true);
  assert.deepEqual(restored.workspace.intake, workspace.intake);
});
