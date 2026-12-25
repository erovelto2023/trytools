import test from "node:test";
import assert from "node:assert/strict";
import {
  CLARITY_FIELDS,
  CLARITY_SECTIONS,
  DEFAULT_CLARITY,
  DEFAULT_PLAN,
  MAX_REVIEW_HISTORY,
  OBJECTION_SCENARIOS,
  PLAN_MINUTE_OPTIONS,
  PLAN_STAGES,
  RESEARCH_QUESTIONS,
  REVIEW_ITEM_COUNT,
  REVIEW_STAGES,
  VOICE_QUESTIONS,
  VOICE_ROLES,
  blankPlan,
  briefFromClarity,
  buildAgendaText,
  buildClarityMarkdown,
  buildClarityPrintHtml,
  buildConversationPlanMarkdown,
  buildConversationPlanPrintHtml,
  buildCustomObjectionScenario,
  buyerAdaptTips,
  clarityCompleteness,
  clarityFileName,
  customerFollowUp,
  evaluateObjectionReply,
  findObjectionScenario,
  formatClock,
  historyToCsv,
  nextObjectionId,
  objectionFeedbackText,
  parseObjectionHistory,
  parseReviewHistory,
  parseSalesBrief,
  parseSavedPlan,
  planFileName,
  planLines,
  planLinesByStage,
  practiceScenarioForStage,
  recordObjectionResult,
  reviewToText,
  salesFileSlug,
  sanitizeBrief,
  sanitizeClarityMap,
  sanitizeHistoryEntry,
  sanitizeMinutes,
  sanitizePlan,
  scanTranscript,
  scoreVoiceCheck,
  stageTimeBudget,
  summarizeReview,
  voiceResultText,
} from "../src/lib/sales-tools.ts";

/* ------------------------------------------------------------------ */
/* Sales Voice Check                                                   */
/* ------------------------------------------------------------------ */

/** Picks, for each question, the option that best fits one pattern. */
function voiceAnswers(pick) {
  return VOICE_QUESTIONS.map((question) => {
    let bestIndex = 0;
    let bestScore = -Infinity;
    question.options.forEach((option, index) => {
      const score = pick(option);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });
    return bestIndex;
  });
}

test("voice check has 16 original questions with four options each", () => {
  assert.equal(VOICE_QUESTIONS.length, 16);
  assert.equal(new Set(VOICE_QUESTIONS.map((question) => question.id)).size, 16);
  assert.deepEqual(
    VOICE_QUESTIONS.map((question) => question.id),
    Array.from({ length: 16 }, (_, index) => `q${index + 1}`)
  );
  for (const question of VOICE_QUESTIONS) {
    assert.equal(question.options.length, 4);
    assert.ok(question.scenario.length > 20);
    for (const option of question.options) {
      assert.ok(option.text.length > 20);
      assert.ok(option.empathy >= 0 && option.empathy <= 3);
      assert.ok(option.assertiveness >= 0 && option.assertiveness <= 3);
    }
  }
});

test("every voice question has one clear choice for each of the four patterns", () => {
  for (const question of VOICE_QUESTIONS) {
    const options = question.options;
    const both = options.filter((option) => option.empathy + option.assertiveness === 6);
    const empathy = options.filter((option) => option.empathy - option.assertiveness === 2);
    const assertive = options.filter((option) => option.assertiveness - option.empathy === 2);
    const guarded = options.filter((option) => option.empathy === 1 && option.assertiveness === 1);
    assert.equal(both.length, 1, `${question.id} needs one listen-and-lead choice`);
    assert.equal(empathy.length, 1, `${question.id} needs one empathy-led choice`);
    assert.equal(assertive.length, 1, `${question.id} needs one assertive-led choice`);
    assert.equal(guarded.length, 1, `${question.id} needs one holding-back choice`);
  }
});

test("scoreVoiceCheck returns null until every answer is valid", () => {
  assert.equal(scoreVoiceCheck([]), null);
  assert.equal(scoreVoiceCheck(new Array(15).fill(0)), null);
  assert.equal(scoreVoiceCheck(new Array(16).fill(null)), null);
  assert.equal(scoreVoiceCheck(new Array(16).fill(4)), null);
  assert.equal(scoreVoiceCheck(new Array(16).fill(1.5)), null);
  assert.equal(scoreVoiceCheck(new Array(16).fill(-1)), null);
});

test("listen-and-lead answers score Partner at the top of both axes", () => {
  const result = scoreVoiceCheck(voiceAnswers((option) => option.empathy + option.assertiveness));
  assert.ok(result);
  assert.equal(result.role, "partner");
  assert.equal(result.roleName, "Partner");
  assert.equal(result.empathy, 100);
  assert.equal(result.assertiveness, 100);
  assert.equal(result.balance, 100);
  assert.deepEqual(result.practices, VOICE_ROLES.partner.practices);
});

test("empathy-led answers score Supporter, assertive-led score Driver, and guarded answers score Observer", () => {
  const supporter = scoreVoiceCheck(voiceAnswers((option) => option.empathy - option.assertiveness));
  assert.ok(supporter);
  assert.equal(supporter.role, "supporter");
  assert.equal(supporter.empathy, 100);
  assert.equal(supporter.assertiveness, 33);
  assert.equal(supporter.balance, 33);

  const driver = scoreVoiceCheck(voiceAnswers((option) => option.assertiveness - option.empathy));
  assert.ok(driver);
  assert.equal(driver.role, "driver");
  assert.equal(driver.empathy, 33);
  assert.equal(driver.assertiveness, 100);

  const observer = scoreVoiceCheck(voiceAnswers((option) => -(option.empathy + option.assertiveness)));
  assert.ok(observer);
  assert.equal(observer.role, "observer");
  assert.equal(observer.empathy, 33);
  assert.equal(observer.assertiveness, 33);
  assert.equal(observer.balance, 100);
});

test("extra answers are ignored and the result text lists the role, scores and practices", () => {
  const answers = voiceAnswers((option) => option.empathy + option.assertiveness);
  const result = scoreVoiceCheck([...answers, 0, 0]);
  assert.ok(result);
  assert.equal(result.role, "partner");
  const text = voiceResultText(result);
  assert.match(text, /My selling style: Partner/);
  assert.match(text, /Empathy: 100\/100/);
  assert.match(text, /Three practices for my next calls:/);
  assert.equal(text.split("\n").filter((line) => /^\d\. /.test(line)).length, 3);
});

/* ------------------------------------------------------------------ */
/* Sales Conversation Planner                                          */
/* ------------------------------------------------------------------ */

test("planner stages cover the five steps with unique fields", () => {
  assert.deepEqual(
    PLAN_STAGES.map((stage) => stage.id),
    ["launch", "unlock", "align", "defuse", "advance"]
  );
  const keys = PLAN_STAGES.flatMap((stage) => stage.fields.map((field) => field.key));
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(Object.keys(DEFAULT_PLAN.fields).sort(), [...keys].sort());
  for (const stage of PLAN_STAGES) {
    assert.ok(stage.fields.length >= 3);
    assert.ok(stage.aim.length > 20);
  }
});

test("the sample plan fills every field within its limit", () => {
  for (const stage of PLAN_STAGES) {
    for (const field of stage.fields) {
      const value = DEFAULT_PLAN.fields[field.key];
      assert.ok(value && value.trim().length > 0, `${field.key} needs a sample value`);
      assert.ok(value.length <= field.max, `${field.key} is over its limit`);
    }
  }
  assert.deepEqual(sanitizePlan(DEFAULT_PLAN), DEFAULT_PLAN);
  assert.ok(PLAN_MINUTE_OPTIONS.includes(DEFAULT_PLAN.minutes));
});

test("stageTimeBudget always adds up to the booked minutes", () => {
  for (let minutes = 5; minutes <= 240; minutes += 1) {
    const budget = stageTimeBudget(minutes);
    const values = Object.values(budget);
    assert.equal(values.reduce((sum, value) => sum + value, 0), minutes, `total for ${minutes}`);
    assert.ok(values.every((value) => value >= 1), `each stage gets time for ${minutes}`);
  }
  assert.deepEqual(stageTimeBudget(30), { launch: 3, unlock: 9, align: 8, defuse: 6, advance: 4 });
  assert.deepEqual(stageTimeBudget(60), { launch: 6, unlock: 18, align: 15, defuse: 12, advance: 9 });
  assert.deepEqual(stageTimeBudget(15), { launch: 1, unlock: 5, align: 4, defuse: 3, advance: 2 });
  assert.deepEqual(stageTimeBudget(20), { launch: 2, unlock: 6, align: 5, defuse: 4, advance: 3 });
});

test("sanitizeMinutes clamps bad input to a safe range", () => {
  assert.equal(sanitizeMinutes("45"), 45);
  assert.equal(sanitizeMinutes("44.6"), 45);
  assert.equal(sanitizeMinutes(""), 30);
  assert.equal(sanitizeMinutes("abc"), 30);
  assert.equal(sanitizeMinutes(0), 5);
  assert.equal(sanitizeMinutes(-20), 5);
  assert.equal(sanitizeMinutes(999), 240);
});

test("planLines strips leading dashes and drops blank lines", () => {
  assert.deepEqual(planLines("- One\n\n• Two\n   \n* Three"), ["One", "Two", "Three"]);
  assert.deepEqual(planLines("   \n- \n"), []);
});

test("blankPlan keeps the time and empties every field", () => {
  const blank = blankPlan();
  assert.equal(blank.minutes, 30);
  assert.equal(blank.customer, "");
  assert.ok(Object.values(blank.fields).every((value) => value === ""));
  assert.equal(Object.keys(blank.fields).length, PLAN_STAGES.reduce((sum, stage) => sum + stage.fields.length, 0));
});

test("sanitizePlan trims text, caps long fields and drops unknown keys", () => {
  const messy = {
    ...DEFAULT_PLAN,
    customer: "  Maya Chen  ",
    minutes: 999,
    fields: {
      ...DEFAULT_PLAN.fields,
      launch_humanize: `  ${"a".repeat(400)}  `,
      unlock_business: "Q1\nQ2\n\n\n\nQ3",
      extra_key: "should not appear",
    },
  };
  const clean = sanitizePlan(messy);
  assert.equal(clean.customer, "Maya Chen");
  assert.equal(clean.minutes, 240);
  assert.equal(clean.fields.launch_humanize.length, 300);
  assert.equal(clean.fields.unlock_business, "Q1\nQ2\n\nQ3");
  assert.equal("extra_key" in clean.fields, false);
});

test("conversation plan Markdown has every stage, time budget and list of questions", () => {
  const markdown = buildConversationPlanMarkdown(DEFAULT_PLAN);
  assert.match(markdown, /^# Conversation plan: Maya Chen, Northwind Logistics/);
  assert.match(markdown, /\*\*Meeting goal:\*\* Agree to a six-week pilot/);
  assert.match(markdown, /\*\*Time booked:\*\* 30 minutes/);
  assert.match(markdown, /## 1\. Launch \(about 3 min\)/);
  assert.match(markdown, /## 2\. Unlock \(about 9 min\)/);
  assert.match(markdown, /## 3\. Align \(about 8 min\)/);
  assert.match(markdown, /## 4\. Defuse \(about 6 min\)/);
  assert.match(markdown, /## 5\. Advance \(about 4 min\)/);
  assert.match(markdown, /- What is slowing deliveries down during the peak\?/);
  assert.match(markdown, /\*\*Check question:\*\* How does that match what you need so far\?/);
  assert.match(markdown, /Ask before you tell/);
});

test("conversation plan Markdown marks empty fields instead of dropping them", () => {
  const markdown = buildConversationPlanMarkdown(blankPlan());
  assert.match(markdown, /^# Conversation plan: New customer/);
  assert.match(markdown, /\*\*Opening line:\*\* _Not filled in yet\._/);
  assert.match(markdown, /## 1\. Launch \(about 3 min\)/);
});

test("planFileName uses the first part of the customer name", () => {
  assert.equal(planFileName(DEFAULT_PLAN), "maya-chen-plan.md");
  assert.equal(planFileName(blankPlan()), "conversation-plan.md");
  assert.equal(salesFileSlug("  Café Déjà Vu!  ", "fallback"), "cafe-deja-vu");
  assert.equal(salesFileSlug("!!!", "fallback"), "fallback");
});

/* ------------------------------------------------------------------ */
/* Objection Rehearsal                                                 */
/* ------------------------------------------------------------------ */

test("objection rehearsal has six distinct scenarios with complete coaching", () => {
  assert.equal(OBJECTION_SCENARIOS.length, 6);
  assert.equal(new Set(OBJECTION_SCENARIOS.map((scenario) => scenario.id)).size, 6);
  for (const scenario of OBJECTION_SCENARIOS) {
    assert.ok(scenario.opener.length > 20);
    assert.ok(scenario.softReply.length > 20);
    assert.ok(scenario.hardReply.length > 20);
    assert.ok(scenario.hint.length > 20);
    assert.ok(scenario.modelReply.length > 100);
    assert.ok(scenario.benefitWords.length >= 3);
  }
  assert.equal(findObjectionScenario("price").id, "price");
  assert.equal(findObjectionScenario("missing").id, OBJECTION_SCENARIOS[0].id);
});

test("each model reply passes all five checks and scores 100", () => {
  for (const scenario of OBJECTION_SCENARIOS) {
    const evaluation = evaluateObjectionReply(scenario.modelReply, scenario);
    const failed = evaluation.checks.filter((check) => !check.pass).map((check) => check.id);
    assert.deepEqual(failed, [], `${scenario.id} model reply failed: ${failed.join(", ")}`);
    assert.equal(evaluation.score, 100, scenario.id);
    assert.equal(evaluation.level, "strong");
    assert.equal(evaluation.checks.length, 5);
  }
});

test("a defensive answer with no question scores at the bottom", () => {
  const evaluation = evaluateObjectionReply(
    "No, that is not right. Our product is the best one you will find.",
    findObjectionScenario("price")
  );
  assert.equal(evaluation.score, 0);
  assert.equal(evaluation.level, "needs-work");
  const byId = Object.fromEntries(evaluation.checks.map((check) => [check.id, check]));
  assert.equal(byId.acknowledge.pass, false);
  assert.equal(byId.question.pass, false);
  assert.equal(byId.open.pass, false);
  assert.equal(byId.result.pass, false);
  assert.equal(byId.next.pass, false);
  assert.equal(byId.question.note, "Information alone rarely settles an objection. Ask a question first.");
});

test("a reply that only acknowledges the concern earns 20", () => {
  const evaluation = evaluateObjectionReply("I understand. That is a fair concern.", findObjectionScenario("price"));
  const byId = Object.fromEntries(evaluation.checks.map((check) => [check.id, check]));
  assert.equal(byId.acknowledge.pass, true);
  assert.equal(byId.question.pass, false);
  assert.equal(evaluation.score, 20);
  assert.equal(evaluation.level, "needs-work");
});

test("a full reply with a yes-or-no question misses the open-question check", () => {
  const evaluation = evaluateObjectionReply(
    "I understand. Is that a problem? We helped a team save ten hours a week, so the cost pays back in a month. Does that work for you?",
    findObjectionScenario("price")
  );
  const byId = Object.fromEntries(evaluation.checks.map((check) => [check.id, check]));
  assert.equal(byId.acknowledge.pass, true);
  assert.equal(byId.question.pass, true);
  assert.equal(byId.open.pass, false);
  assert.equal(byId.result.pass, true);
  assert.equal(byId.next.pass, true);
  assert.equal(evaluation.score, 80);
  assert.equal(evaluation.level, "good");
});

test("a reply without a closing check fails the next-step check", () => {
  const evaluation = evaluateObjectionReply(
    "I understand. What would make the cost worthwhile? A short pilot saves ten hours a week for most teams, so the cost pays back fast.",
    findObjectionScenario("price")
  );
  const byId = Object.fromEntries(evaluation.checks.map((check) => [check.id, check]));
  assert.equal(byId.open.pass, true);
  assert.equal(byId.result.pass, true);
  assert.equal(byId.next.pass, false);
  assert.equal(evaluation.score, 80);
});

test("tips flag the word but, long replies and very short replies", () => {
  const scenario = findObjectionScenario("timing");
  const withBut = evaluateObjectionReply(
    "I understand, but we cannot move the date. What would help your team plan? We could save budget by starting now. What do you think?",
    scenario
  );
  assert.ok(withBut.tips.some((tip) => /used "but"/i.test(tip)));

  const long = evaluateObjectionReply(`${scenario.modelReply} ${"word ".repeat(120)}`, scenario);
  assert.ok(long.tips.some((tip) => /shorter reply/i.test(tip)));

  const short = evaluateObjectionReply("I hear you. What matters most?", scenario);
  assert.ok(short.tips.some((tip) => /25 to 60 words/i.test(tip)));
  assert.ok(short.tips.includes(scenario.tip));
});

test("the customer warms up at a score of 60 or more", () => {
  const scenario = findObjectionScenario("fit");
  assert.equal(customerFollowUp(scenario, 100), scenario.softReply);
  assert.equal(customerFollowUp(scenario, 60), scenario.softReply);
  assert.equal(customerFollowUp(scenario, 40), scenario.hardReply);
  assert.equal(customerFollowUp(scenario, 0), scenario.hardReply);
});

test("nextObjectionId moves through the list and wraps around", () => {
  const ids = OBJECTION_SCENARIOS.map((scenario) => scenario.id);
  for (let index = 0; index < ids.length; index += 1) {
    assert.equal(nextObjectionId(ids[index]), ids[(index + 1) % ids.length]);
  }
});

/* ------------------------------------------------------------------ */
/* Meeting Mirror                                                      */
/* ------------------------------------------------------------------ */

const ratingsFor = (scores) => {
  const values = [];
  for (const stageScore of scores) {
    for (let index = 0; index < 3; index += 1) values.push(stageScore);
  }
  return values;
};

test("meeting review has five stages with three statements each", () => {
  assert.equal(REVIEW_STAGES.length, 5);
  assert.equal(REVIEW_ITEM_COUNT, 15);
  assert.equal(new Set(REVIEW_STAGES.map((stage) => stage.id)).size, 5);
  for (const stage of REVIEW_STAGES) {
    assert.equal(stage.items.length, 3);
    assert.ok(stage.practices.length >= 2);
    assert.ok(stage.practices.every((practice) => practice.length > 30));
  }
});

test("summarizeReview returns null until all 15 ratings are valid", () => {
  assert.equal(summarizeReview([]), null);
  assert.equal(summarizeReview(new Array(14).fill(4)), null);
  assert.equal(summarizeReview(new Array(15).fill(null)), null);
  assert.equal(summarizeReview(new Array(15).fill(5)), null);
  assert.equal(summarizeReview(new Array(15).fill(-1)), null);
  assert.equal(summarizeReview(new Array(15).fill(2.5)), null);
});

test("a perfect review scores 100 on every stage and sets a keep-going focus", () => {
  const summary = summarizeReview(new Array(15).fill(4));
  assert.ok(summary);
  assert.equal(summary.overall, 100);
  assert.deepEqual(
    summary.stages.map((stage) => stage.score),
    [100, 100, 100, 100, 100]
  );
  assert.equal(summary.strengths.length, 5);
  assert.equal(summary.gaps.length, 0);
  assert.match(summary.focus, /^Strong meeting/);
  assert.equal(summary.actions.length, 1);
  assert.match(summary.actions[0], /^Launch: /);
});

test("a weak Unlock and Align become the two actions", () => {
  const summary = summarizeReview(ratingsFor([4, 1, 1, 4, 4]));
  assert.ok(summary);
  assert.equal(summary.overall, 70);
  assert.deepEqual(
    summary.stages.map((stage) => [stage.id, stage.score]),
    [
      ["launch", 100],
      ["unlock", 25],
      ["align", 25],
      ["defuse", 100],
      ["advance", 100],
    ]
  );
  assert.deepEqual(
    summary.gaps.map((stage) => stage.id),
    ["unlock", "align"]
  );
  assert.deepEqual(
    summary.strengths.map((stage) => stage.id),
    ["launch", "defuse", "advance"]
  );
  assert.match(summary.actions[0], /^Unlock: /);
  assert.match(summary.actions[1], /^Align: /);
  assert.match(summary.focus, /practise Unlock/);
});

test("missing stages are listed lowest first in the action plan", () => {
  const summary = summarizeReview(ratingsFor([3, 2, 3, 1, 4]));
  assert.ok(summary);
  assert.equal(summary.overall, 65);
  assert.deepEqual(
    summary.stages.map((stage) => stage.score),
    [75, 50, 75, 25, 100]
  );
  assert.deepEqual(
    summary.strengths.map((stage) => stage.id),
    ["advance", "launch", "align"]
  );
  assert.deepEqual(
    summary.gaps.map((stage) => stage.id),
    ["defuse", "unlock"]
  );
  assert.match(summary.actions[0], /^Defuse: /);
  assert.match(summary.actions[1], /^Unlock: /);
});

test("reviewToText prints the meeting name, scores, actions and personal note", () => {
  const summary = summarizeReview(ratingsFor([3, 2, 3, 1, 4]));
  assert.ok(summary);
  const text = reviewToText(summary, { meeting: "Northwind pilot call", note: "Ask one more question before answering." });
  assert.match(text, /^Meeting Mirror review/);
  assert.match(text, /Meeting: Northwind pilot call/);
  assert.match(text, /Overall: 65\/100/);
  assert.match(text, /- Unlock: 50\/100/);
  assert.match(text, /What worked: Advance \(100\), Launch \(75\), Align \(75\)/);
  assert.match(text, /What to improve: Defuse \(25\), Unlock \(50\)/);
  assert.match(text, /1\. Defuse: /);
  assert.match(text, /One thing I will do differently: Ask one more question before answering\./);
  const plain = reviewToText(summary);
  assert.match(plain, /Meeting: Untitled meeting/);
  assert.match(plain, /One thing I will do differently: Not written yet\./);
});

const sampleEntry = (overrides = {}) => ({
  id: "entry-1",
  date: "2026-12-24",
  meeting: "Pilot call",
  overall: 65,
  scores: { launch: 75, unlock: 50, align: 75, defuse: 25, advance: 100 },
  focus: "This week: practise Defuse.",
  ...overrides,
});

test("sanitizeHistoryEntry accepts clean data and rejects broken shapes", () => {
  const clean = sanitizeHistoryEntry(sampleEntry());
  assert.deepEqual(clean, sampleEntry());
  assert.equal(sanitizeHistoryEntry(null), null);
  assert.equal(sanitizeHistoryEntry("text"), null);
  assert.equal(sanitizeHistoryEntry({}), null);
  assert.equal(sanitizeHistoryEntry({ ...sampleEntry(), scores: undefined }), null);
  assert.equal(sanitizeHistoryEntry({ ...sampleEntry(), id: 7 }), null);
});

test("sanitizeHistoryEntry clamps scores, caps text and fills missing numbers", () => {
  const entry = sanitizeHistoryEntry({
    id: "  x  ",
    date: "2026-12-24T10:00:00Z",
    meeting: `  ${"m".repeat(200)}  `,
    overall: 140,
    scores: { launch: -5, unlock: 250, align: "50", defuse: "bad" },
    focus: 12,
  });
  assert.ok(entry);
  assert.equal(entry.id, "x");
  assert.equal(entry.date, "2026-12-24");
  assert.equal(entry.meeting.length, 120);
  assert.equal(entry.overall, 100);
  assert.deepEqual(entry.scores, { launch: 0, unlock: 100, align: 50, defuse: 0, advance: 0 });
  assert.equal(entry.focus, "");
});

test("parseReviewHistory returns an empty list for bad input and keeps valid reviews", () => {
  assert.deepEqual(parseReviewHistory(null), []);
  assert.deepEqual(parseReviewHistory(""), []);
  assert.deepEqual(parseReviewHistory("not json"), []);
  assert.deepEqual(parseReviewHistory('{"a":1}'), []);
  const raw = JSON.stringify([sampleEntry(), { bad: true }, null, sampleEntry({ id: "entry-2", overall: 80 })]);
  const parsed = parseReviewHistory(raw);
  assert.deepEqual(
    parsed.map((entry) => entry.id),
    ["entry-1", "entry-2"]
  );
  assert.equal(parsed[1].overall, 80);
  const many = Array.from({ length: MAX_REVIEW_HISTORY + 5 }, (_, index) => sampleEntry({ id: `entry-${index}` }));
  assert.equal(parseReviewHistory(JSON.stringify(many)).length, MAX_REVIEW_HISTORY);
});

test("historyToCsv writes a header and escapes commas, quotes and line breaks", () => {
  const csv = historyToCsv([
    sampleEntry(),
    sampleEntry({ id: "entry-2", meeting: 'Call with "Maya", day 2', focus: "Line one\nLine two" }),
  ]);
  const lines = csv.split("\r\n");
  assert.equal(lines[0], "Date,Meeting,Overall,Launch,Unlock,Align,Defuse,Advance,Focus");
  assert.equal(lines[1], "2026-12-24,Pilot call,65,75,50,75,25,100,This week: practise Defuse.");
  assert.ok(csv.includes('"Call with ""Maya"", day 2"'));
  assert.ok(csv.includes('"Line one\nLine two"'));
  assert.ok(csv.endsWith("\r\n"));
  assert.deepEqual(historyToCsv([]).split("\r\n").filter(Boolean).length, 1);
});

test("scanTranscript counts questions, focus words, empathy, next steps and buts", () => {
  const transcript =
    "Thank you for making the time, Maya. What is slowing deliveries down? That sounds stressful. How is that impacting your team? I hear you. What would help most this week? We can start with a short pilot. What do you think? Can we book a review on Friday? I will send the plan today.";
  const scan = scanTranscript(transcript);
  assert.equal(scan.words, 54);
  assert.equal(scan.questions, 5);
  assert.equal(scan.questionsPer100, 9.3);
  assert.equal(scan.youShare, 50);
  assert.equal(scan.empathyTotal, 3);
  assert.equal(scan.nextStepTotal, 2);
  assert.equal(scan.butCount, 0);
  assert.ok(scan.score >= 80);
  assert.deepEqual(scan.tips, ["Balanced call. Keep asking questions, naming feelings and checking the next step."]);
});

test("scanTranscript gives practical tips for a one-sided pitch", () => {
  const transcript =
    "Our product is the best on the market. We have many features and we are cheaper than everyone else. Our team works hard. I think you should buy it because it is great and it will help your company. We are sure it is the right choice for you.";
  const scan = scanTranscript(transcript);
  assert.equal(scan.questions, 0);
  assert.equal(scan.empathyTotal, 0);
  assert.equal(scan.nextStepTotal, 0);
  assert.equal(scan.butCount, 0);
  assert.ok(scan.youShare < 50);
  assert.ok(scan.tips.some((tip) => /Ask more questions/.test(tip)));
  assert.ok(scan.tips.some((tip) => /Add an empathy line/.test(tip)));
  assert.ok(scan.tips.some((tip) => /outnumber "you"/.test(tip)));
  assert.ok(scan.tips.some((tip) => /No next-step phrase/.test(tip)));
  assert.ok(scan.score < 40);
});

test("scanTranscript flags but, calculates the you share and refuses very short text", () => {
  const scan = scanTranscript(
    "You said the price is high, but we can help. Our team can save you money and we will check the numbers. What do you think?"
  );
  assert.equal(scan.butCount, 1);
  assert.ok(scan.tips.some((tip) => /"But" appears 1 time/.test(tip)));
  assert.equal(scan.youShare, 50);

  const short = scanTranscript("Hello there, thanks for the call.");
  assert.equal(short.score, 0);
  assert.equal(short.tips.length, 1);
  assert.match(short.tips[0], /at least 20 words/);
  assert.equal(scanTranscript("").words, 0);
});

/* ------------------------------------------------------------------ */
/* Customer Clarity Map                                                */
/* ------------------------------------------------------------------ */

test("clarity map fields cover four sections and every field has a sample value", () => {
  assert.deepEqual(
    CLARITY_SECTIONS.map((section) => section.id),
    ["people", "goals", "research", "open"]
  );
  assert.equal(CLARITY_FIELDS.length, 13);
  assert.equal(new Set(CLARITY_FIELDS.map((field) => field.key)).size, 13);
  assert.deepEqual(
    CLARITY_FIELDS.filter((field) => field.essential).map((field) => field.key),
    ["customer", "businessGoals", "personalStakes", "nextQuestion"]
  );
  for (const field of CLARITY_FIELDS) {
    const value = DEFAULT_CLARITY[field.key];
    assert.ok(value && value.trim().length > 0, `${field.key} needs a sample`);
    assert.ok(value.length <= field.max, `${field.key} is over its limit`);
  }
  assert.deepEqual(sanitizeClarityMap(DEFAULT_CLARITY), DEFAULT_CLARITY);
});

test("sanitizeClarityMap trims, collapses blank lines and handles missing input", () => {
  const clean = sanitizeClarityMap({
    customer: "  Acme   Ltd  ",
    businessGoals: "Line one.\n\n\n\nLine two.",
    successLooksLike: "Grow\nby 10%",
    nextQuestion: "  What\nnext?  ",
  });
  assert.equal(clean.customer, "Acme Ltd");
  assert.equal(clean.businessGoals, "Line one.\n\nLine two.");
  assert.equal(clean.successLooksLike, "Grow by 10%");
  assert.equal(clean.nextQuestion, "What next?");
  assert.equal(clean.personalStakes, "");
  const empty = sanitizeClarityMap(null);
  assert.ok(Object.values(empty).every((value) => value === ""));
  assert.equal(sanitizeClarityMap({ customer: "a".repeat(500) }).customer.length, 120);
});

test("clarityCompleteness shows progress and lists missing essential fields", () => {
  const full = clarityCompleteness(DEFAULT_CLARITY);
  assert.deepEqual(full, { percent: 100, filled: 13, total: 13, missing: [] });

  const empty = clarityCompleteness(sanitizeClarityMap(null));
  assert.equal(empty.percent, 0);
  assert.equal(empty.filled, 0);
  assert.deepEqual(empty.missing, [
    "Customer or company",
    "Business goals in their words",
    "What is at stake for them personally",
    "The next question I will ask",
  ]);

  const partial = clarityCompleteness(sanitizeClarityMap({ customer: "Acme", businessGoals: "Grow", contact: "Sam" }));
  assert.equal(partial.filled, 3);
  assert.equal(partial.percent, 23);
  assert.deepEqual(partial.missing, ["What is at stake for them personally", "The next question I will ask"]);
});

test("clarity Markdown is a full brief with the three research questions", () => {
  const markdown = buildClarityMarkdown(DEFAULT_CLARITY);
  assert.match(markdown, /^# Customer clarity map: Northwind Logistics/);
  assert.match(markdown, /## People/);
  assert.match(markdown, /## What they want/);
  assert.match(markdown, /## What they already know/);
  assert.match(markdown, /## What is still open/);
  assert.match(markdown, /\*\*Business goals in their words:\*\* Cut late deliveries/);
  assert.match(markdown, /\*\*The next question I will ask:\*\* What happens to your team/);
  for (const question of RESEARCH_QUESTIONS) {
    assert.ok(markdown.includes(question));
  }
  assert.match(markdown, /1\. Have you looked into this already/);
  assert.match(markdown, /help them narrow the choices/);
  assert.match(markdown, /Keep the next question in view/);
  assert.equal(RESEARCH_QUESTIONS.length, 3);
});

test("clarity Markdown skips empty fields and marks empty sections", () => {
  const markdown = buildClarityMarkdown(sanitizeClarityMap({ customer: "Acme" }));
  assert.match(markdown, /^# Customer clarity map: Acme/);
  assert.match(markdown, /\*\*Customer or company:\*\* Acme/);
  assert.equal(markdown.includes("**Main contact and role:**"), false);
  assert.match(markdown, /## What they want\n\n_Nothing added yet\._/);
  assert.match(markdown, /## What they already know\n\n_Nothing added yet\._\n\n\*\*Questions to ask about their research:\*\*/);
  const blank = buildClarityMarkdown(sanitizeClarityMap(null));
  assert.match(blank, /^# Customer clarity map: New customer/);
});

test("clarityFileName builds a safe file name", () => {
  assert.equal(clarityFileName(DEFAULT_CLARITY), "northwind-logistics-clarity-map.md");
  assert.equal(clarityFileName(sanitizeClarityMap(null)), "customer-clarity-map.md");
  assert.equal(clarityFileName(sanitizeClarityMap({ customer: "  Café & Co.!  " })), "cafe-co-clarity-map.md");
});

/* ------------------------------------------------------------------ */
/* Follow-up helpers                                                   */
/* ------------------------------------------------------------------ */

test("buyerAdaptTips gives one tip for each style and the result text includes them", () => {
  for (const role of Object.keys(VOICE_ROLES)) {
    const tips = buyerAdaptTips(role);
    assert.equal(tips.length, 4);
    assert.deepEqual(
      tips.map((item) => item.role),
      ["supporter", "partner", "observer", "driver"]
    );
    for (const item of tips) assert.ok(item.tip.length > 20);
  }
  const result = scoreVoiceCheck(voiceAnswers((option) => option.empathy + option.assertiveness));
  assert.ok(result);
  const text = voiceResultText(result);
  assert.match(text, /How to adapt to other styles:/);
  assert.match(text, /- Driver: /);
});

test("the shared brief keeps the five key Clarity Map fields", () => {
  const brief = briefFromClarity(DEFAULT_CLARITY);
  assert.deepEqual(Object.keys(brief).sort(), ["businessGoals", "contact", "customer", "nextQuestion", "personalStakes"]);
  assert.equal(brief.customer, DEFAULT_CLARITY.customer);
  assert.equal(brief.businessGoals, DEFAULT_CLARITY.businessGoals);
  assert.equal(brief.contact, DEFAULT_CLARITY.contact);
  assert.deepEqual(parseSalesBrief(JSON.stringify(brief)), brief);
  assert.equal(parseSalesBrief(null), null);
  assert.equal(parseSalesBrief("bad json"), null);
  assert.equal(parseSalesBrief(JSON.stringify({ customer: "   " })), null);
  const trimmed = sanitizeBrief({ customer: " Acme ", nextQuestion: " Next? ", extra: "x" });
  assert.deepEqual(trimmed, { customer: "Acme", contact: "", businessGoals: "", personalStakes: "", nextQuestion: "Next?" });
});

test("parseSavedPlan reads a saved planner object and rejects empty or broken data", () => {
  assert.equal(parseSavedPlan(null), null);
  assert.equal(parseSavedPlan("not json"), null);
  assert.equal(parseSavedPlan("[]"), null);
  assert.equal(parseSavedPlan(JSON.stringify(blankPlan())), null);
  assert.deepEqual(parseSavedPlan(JSON.stringify(DEFAULT_PLAN)), DEFAULT_PLAN);
  const saved = parseSavedPlan(JSON.stringify({ ...blankPlan(), customer: "  Acme  " }));
  assert.ok(saved);
  assert.equal(saved.customer, "Acme");
  assert.equal(saved.minutes, 30);
});

test("planLinesByStage picks one key line from each stage", () => {
  const lines = planLinesByStage(DEFAULT_PLAN);
  assert.deepEqual(Object.keys(lines), ["launch", "unlock", "align", "defuse", "advance"]);
  for (const [id, line] of Object.entries(lines)) assert.ok(line.length > 10, `${id} needs a planned line`);
  const empty = planLinesByStage(blankPlan());
  assert.ok(Object.values(empty).every((value) => value === ""));
});

test("buildAgendaText lists the goal, time and each stage with its budget", () => {
  const agenda = buildAgendaText(DEFAULT_PLAN);
  assert.match(agenda, /^Conversation plan: Agree to a six-week pilot/);
  assert.match(agenda, /With: Maya Chen, Northwind Logistics/);
  assert.match(agenda, /Time: 30 minutes/);
  assert.match(agenda, /1\. Launch \(3 min\)/);
  assert.match(agenda, /2\. Unlock \(9 min\)/);
  assert.match(agenda, /5\. Advance \(4 min\)/);
  assert.equal(agenda.split("\n").filter((line) => /^\d\. /.test(line)).length, 5);
});

test("formatClock formats seconds and practiceScenarioForStage maps every stage", () => {
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(65), "1:05");
  assert.equal(formatClock(90 * 60), "90:00");
  assert.equal(formatClock(-5), "0:00");
  for (const stage of PLAN_STAGES) {
    const scenarioId = practiceScenarioForStage(stage.id);
    assert.ok(OBJECTION_SCENARIOS.some((item) => item.id === scenarioId), `${stage.id} needs a built-in scenario`);
  }
  assert.equal(practiceScenarioForStage("defuse"), "trust");
});

test("a custom objection uses the writer's own outcome words and reply rules", () => {
  assert.equal(buildCustomObjectionScenario({ objection: "   " }), null);
  const scenario = buildCustomObjectionScenario({
    name: "  Maya  ",
    objection: "  Your setup takes too long for our team.  ",
    outcome: "go live in one week, avoid overtime, save hours",
  });
  assert.ok(scenario);
  assert.equal(scenario.id, "custom");
  assert.equal(scenario.customer, "Maya");
  assert.deepEqual(scenario.benefitWords, ["go live in one week", "avoid overtime", "save hours"]);
  assert.equal(scenario.modelReply, "");
  const weak = evaluateObjectionReply("We are the best. Trust us.", scenario);
  assert.equal(weak.score, 0);
  const strong = evaluateObjectionReply(
    "That is a fair concern. What would make a one-week start worth it for your team? Teams like yours go live in one week and avoid overtime. Can we map the first week together on Friday?",
    scenario
  );
  assert.equal(strong.score, 100);
  const plain = buildCustomObjectionScenario({ objection: "We have no budget." });
  assert.ok(plain);
  assert.equal(plain.customer, "Your customer");
  assert.deepEqual(plain.benefitWords, []);
});

test("feedback names the exact words that passed each check", () => {
  const scenario = findObjectionScenario("price");
  const strong = evaluateObjectionReply(scenario.modelReply, scenario);
  const byId = Object.fromEntries(strong.checks.map((check) => [check.id, check]));
  for (const check of strong.checks) {
    assert.ok(check.pass && check.evidence && check.evidence.length > 0, check.id);
  }
  assert.match(byId.question.evidence, /\?$/);
  assert.match(byId.next.evidence, /\?$/);
  const text = objectionFeedbackText(strong, scenario);
  assert.match(text, /Score: 100\/100 \(Strong reply\)/);
  assert.equal((text.match(/\[x\]/g) ?? []).length, 5);
  assert.ok(text.includes('("'));
  const weak = evaluateObjectionReply("No, that is not right.", scenario);
  assert.ok(weak.checks.every((check) => check.pass === false && check.evidence === null));
  assert.match(objectionFeedbackText(weak, scenario), /Score: 0\/100 \(Keep going\)/);
});

test("objection history keeps rounds, best and last score per objection", () => {
  let history = {};
  history = recordObjectionResult(history, "price", 40);
  history = recordObjectionResult(history, "price", 80);
  history = recordObjectionResult(history, "trust", 100);
  assert.deepEqual(history.price, { rounds: 2, best: 80, last: 80 });
  assert.deepEqual(history.trust, { rounds: 1, best: 100, last: 100 });
  assert.deepEqual(parseObjectionHistory(JSON.stringify(history)), history);
  assert.deepEqual(parseObjectionHistory(null), {});
  assert.deepEqual(parseObjectionHistory("bad"), {});
  const bad = JSON.stringify({
    price: { rounds: 0, best: 50 },
    timing: { rounds: 2, best: 140, last: -3 },
    extra: { rounds: 1 },
  });
  assert.deepEqual(parseObjectionHistory(bad), { timing: { rounds: 2, best: 100, last: 0 } });
});

test("transcript scan uses speaker labels to show talk share and seller questions", () => {
  const transcript = [
    "Seller: Thank you for your time, Maya. That sounds stressful. How is that impacting your team?",
    "Customer: We are behind on deliveries every week. The team is tired.",
    "Seller: I hear you. What would help most this week? Can we book a review on Friday?",
    "Customer: Yes, Friday works for me. Please send a plan before then.",
  ].join("\n");
  const scan = scanTranscript(transcript);
  const sellersText =
    "Thank you for your time, Maya. That sounds stressful. How is that impacting your team? I hear you. What would help most this week? Can we book a review on Friday?";
  const allText = transcript.replace(/^(Seller|Customer):\s*/gm, "");
  const count = (value) => (value.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;
  assert.equal(scan.talkShare, Math.round((count(sellersText) / count(allText)) * 100));
  assert.equal(scan.questions, 3);
  assert.equal(scan.empathyTotal, 3);
  assert.equal(scan.nextStepTotal, 1);
  assert.equal(scan.butCount, 0);

  const heavy = scanTranscript(
    [
      "Seller: Our product is the best on the market and we have many features that we would love to show you today. We are sure it is the right choice for your company and your team will love it.",
      "Customer: Okay.",
    ].join("\n")
  );
  assert.ok(heavy.talkShare > 65);
  assert.ok(heavy.tips.some((tip) => /spoke about/.test(tip)));
  assert.equal(scanTranscript("We should talk about your goals and the plan for next week.").talkShare, null);
});

test("print pages hold the brief and plan with escaped user text", () => {
  const briefHtml = buildClarityPrintHtml({
    ...DEFAULT_CLARITY,
    customer: "Acme <script>alert(1)</script>",
    nextQuestion: "What <next>?",
  });
  assert.match(briefHtml, /^<!doctype html>/);
  assert.ok(briefHtml.includes("Acme &lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.equal(briefHtml.includes("<script>alert(1)</script>"), false);
  assert.ok(briefHtml.includes("What &lt;next&gt;?"));
  for (const question of RESEARCH_QUESTIONS) assert.ok(briefHtml.includes(question));
  assert.ok(briefHtml.includes("Customer clarity map"));
  const planHtml = buildConversationPlanPrintHtml({ ...DEFAULT_PLAN, meetingGoal: "Pilot <b>plan</b>" });
  assert.match(planHtml, /^<!doctype html>/);
  assert.ok(planHtml.includes("Pilot &lt;b&gt;plan&lt;/b&gt;"));
  assert.ok(planHtml.includes("about 9 min"));
  assert.ok(planHtml.includes("Unlock"));
  assert.equal(planHtml.includes("<b>plan</b>"), false);
});
