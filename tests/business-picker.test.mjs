import test from "node:test";
import assert from "node:assert/strict";

import {
  EXAMPLE_ANSWERS,
  PICKER_OFFERS,
  PICKER_QUESTIONS,
  decodeAnswers,
  defaultAnswers,
  encodeAnswers,
  normalizeAnswers,
  planText,
  rankOffers,
  salesToCover,
  startupEstimate,
} from "../src/lib/bizbox/picker.ts";
import { boxToolLink, defaultContent } from "../src/lib/bizbox/content.ts";
import { BIZBOX_PLR_DAYS } from "../src/lib/bizbox/calendar-plr.ts";

test("offers are complete and the quiz has 8 questions", () => {
  assert.equal(PICKER_QUESTIONS.length, 8);
  assert.ok(PICKER_OFFERS.length >= 12);
  const ids = new Set();
  for (const offer of PICKER_OFFERS) {
    assert.ok(!ids.has(offer.id), `duplicate offer ${offer.id}`);
    ids.add(offer.id);
    assert.ok(offer.name && offer.tagline && offer.whoPays && offer.outcome);
    assert.ok(offer.week.length === 7, `${offer.id} needs 7 days`);
    assert.ok(offer.message.includes("[name]"), `${offer.id} message needs a name placeholder`);
    assert.ok(offer.costs.length >= 4, `${offer.id} needs cost items`);
    assert.ok(offer.price > 0);
  }
});

test("the first example picks a beginner side hustle with a full plan", () => {
  const ranked = rankOffers(EXAMPLE_ANSWERS);
  assert.equal(ranked.length, PICKER_OFFERS.length);
  assert.equal(ranked[0].offer.id, "pet-sitting");
  assert.ok(ranked[0].reasons.length >= 3);
  for (let i = 1; i < ranked.length; i += 1) {
    assert.ok(ranked[i - 1].score >= ranked[i].score, "picks must be sorted by score");
  }
  const estimate = startupEstimate(ranked[0].offer);
  assert.ok(estimate.low <= estimate.high);
  assert.ok(estimate.salesToCover >= 1);
  assert.ok(planText(ranked[0].offer, estimate.midpoint).includes("Day 7:"));
  assert.equal(salesToCover(0, 25), 0);
  assert.equal(salesToCover(100, 25), 4);
});

test("answers round-trip through the share code", () => {
  assert.deepEqual(decodeAnswers(encodeAnswers(EXAMPLE_ANSWERS)), EXAMPLE_ANSWERS);
  assert.deepEqual(decodeAnswers("bad"), defaultAnswers());
  assert.deepEqual(normalizeAnswers({ skill: "nope" }).skill, defaultAnswers().skill);
});

test("day 1 links to the live tool with the first example", () => {
  const day1 = BIZBOX_PLR_DAYS[0];
  const link = boxToolLink(day1);
  assert.deepEqual(link, {
    name: day1.tool,
    href: "/tools/business-picker-quiz?example=side-hustles",
  });
  assert.equal(boxToolLink({ tool: "Something else", slug: "day-2-x" }), null);
  const content = defaultContent(day1);
  assert.ok(content.playbook.includes("/tools/business-picker-quiz?example=side-hustles"));
});
