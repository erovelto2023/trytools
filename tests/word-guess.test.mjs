import test from "node:test";
import assert from "node:assert/strict";

import { scoreGuess, keyboardStates } from "../src/lib/word-guess/engine.ts";
import { pickAnswer } from "../src/lib/word-guess/schedule.ts";
import { utcDateKey, utcTimestamp, addUtcDays, isRecentUtcDate } from "../src/lib/word-guess/date.ts";
import { DAILY_ANSWERS, ALLOWED_GUESSES } from "../src/lib/word-guess/words.ts";
import { ENABLE_GUESSES } from "../src/lib/word-guess/enable-guesses.mjs";
import { parseDelimited, validateList } from "../src/lib/word-guess/parse.ts";

test("exact matches are marked first", () => {
  assert.deepEqual(scoreGuess("APPLE", "APPLE"), [
    "correct",
    "correct",
    "correct",
    "correct",
    "correct",
  ]);
});

test("present letters are found in another position", () => {
  assert.deepEqual(scoreGuess("BANAL", "ALLEY"), [
    "present",
    "present",
    "absent",
    "absent",
    "absent",
  ]);
});

test("duplicate letters use the real count in the answer", () => {
  assert.deepEqual(scoreGuess("ABBEY", "BABES"), [
    "present",
    "present",
    "correct",
    "correct",
    "absent",
  ]);
});

test("a second copy of a single letter is absent", () => {
  assert.deepEqual(scoreGuess("HOUSE", "EERIE"), [
    "absent",
    "absent",
    "absent",
    "absent",
    "correct",
  ]);
});

test("repeated letters match position by position", () => {
  assert.deepEqual(scoreGuess("EERIE", "EAGLE"), [
    "correct",
    "absent",
    "absent",
    "absent",
    "correct",
  ]);
});

test("scoreGuess rejects words of different lengths", () => {
  assert.throws(() => scoreGuess("APPLE", "APP"));
});

test("keyboard states keep the best mark for each letter", () => {
  const states = keyboardStates([
    { guess: "APPLE", marks: ["absent", "present", "absent", "absent", "correct"] },
  ]);
  assert.equal(states.A, "absent");
  assert.equal(states.P, "present");
  assert.equal(states.E, "correct");
});

test("Eastern date keys ignore the local timezone", () => {
  assert.equal(utcDateKey(new Date("2026-12-13T01:00:00+05:00")), "2026-12-12");
  assert.equal(utcDateKey(new Date("2026-12-12T23:30:00Z")), "2026-12-12");
  /* 00:30 UTC is still 19:30 EST on the day before. */
  assert.equal(utcDateKey(new Date("2026-12-13T00:30:00Z")), "2026-12-12");
  assert.equal(utcDateKey(new Date("2026-12-13T05:00:00Z")), "2026-12-13");
  /* In July (EDT, UTC-4) the new day starts at 04:00 UTC. */
  assert.equal(utcDateKey(new Date("2027-07-01T03:59:00Z")), "2027-06-30");
  assert.equal(utcDateKey(new Date("2027-07-01T04:00:00Z")), "2027-07-01");
});

test("date helpers reject impossible dates", () => {
  assert.equal(utcTimestamp("2026-02-30"), null);
  assert.equal(utcTimestamp("2026-13-01"), null);
  assert.equal(addUtcDays("2026-02-28", 1), "2026-03-01");
});

test("only today and yesterday are recent", () => {
  const now = new Date("2026-12-12T23:00:00Z");
  assert.equal(isRecentUtcDate("2026-12-12", now), true);
  assert.equal(isRecentUtcDate("2026-12-11", now), true);
  assert.equal(isRecentUtcDate("2026-12-10", now), false);
});

test("the answer for a date never changes", () => {
  const a = pickAnswer(DAILY_ANSWERS, "2026-12-12");
  const b = pickAnswer([...DAILY_ANSWERS], "2026-12-12");
  assert.equal(a, b);
  assert.ok(a);
});

test("consecutive UTC dates move through the schedule", () => {
  const days = ["2026-12-12", "2026-12-13", "2026-12-14"].map((date) =>
    pickAnswer(["ONE", "TWO", "THREE"], date)
  );
  assert.equal(new Set(days).size, 3);
});

test("the schedule repeats after the answer list", () => {
  const answers = ["ALPHA", "BRAVO", "CHARLIE"];
  assert.equal(
    pickAnswer(answers, "2026-01-01"),
    pickAnswer(answers, "2026-01-04")
  );
});

test("dates before the epoch still map safely", () => {
  assert.equal(pickAnswer(["ALPHA"], "2025-12-31"), "ALPHA");
  assert.equal(pickAnswer(["ALPHA"], "not-a-date"), null);
  assert.equal(pickAnswer([], "2026-01-01"), null);
});

test("answers are five letters, unique and accepted as guesses", () => {
  assert.ok(DAILY_ANSWERS.length > 200);
  assert.equal(new Set(DAILY_ANSWERS).size, DAILY_ANSWERS.length);
  for (const word of DAILY_ANSWERS) {
    assert.match(word, /^[A-Z]{5}$/);
    assert.ok(ALLOWED_GUESSES.has(word), `${word} must be an allowed guess`);
  }
});

test("all allowed guesses are five A–Z letters", () => {
  for (const word of ALLOWED_GUESSES) assert.match(word, /^[A-Z]{5}$/);
});

test("the ENABLE dictionary is complete and clean", () => {
  assert.equal(ENABLE_GUESSES.length, 8636);
  assert.equal(new Set(ENABLE_GUESSES).size, ENABLE_GUESSES.length);
  for (const word of ENABLE_GUESSES) assert.match(word, /^[A-Z]{5}$/);
});

test("common words that were missing are now accepted", () => {
  assert.ok(ALLOWED_GUESSES.size > 8500);
  for (const word of ["ADIEU", "XENON", "SQUAB"]) {
    assert.ok(ALLOWED_GUESSES.has(word), `${word} must be accepted`);
  }
});

test("pasted lists split on commas, semicolons, tabs and new lines", () => {
  const result = validateList({ text: "CAT,DOG;FOX\tBAT\n", format: "txt" });
  assert.deepEqual(result.accepted.sort(), ["BAT", "CAT", "DOG", "FOX"]);
});

test("duplicates are removed without case sensitivity", () => {
  const result = validateList({ text: "apple\nAPPLE\nBread\n", format: "txt" });
  assert.deepEqual(result.accepted, ["APPLE", "BREAD"]);
  assert.equal(result.duplicates.length, 1);
  assert.equal(result.duplicates[0].line, 2);
});

test("invalid entries are rejected with clear reasons", () => {
  const result = validateList({ text: "ice cream\nnaïve\nabc1\nno\n", format: "txt" });
  assert.equal(result.accepted.length, 0);
  assert.equal(result.rejected.length, 4);
  assert.match(result.rejected[0].reason, /Spaces/);
  assert.match(result.rejected[1].reason, /A–Z/);
  assert.match(result.rejected[2].reason, /Numbers/);
  assert.match(result.rejected[3].reason, /Shorter/);
});

test("a word-length filter rejects other lengths", () => {
  const result = validateList({ text: "CAT\nHORSES\nAPPLE\n", format: "txt", lengths: [5] });
  assert.deepEqual(result.accepted, ["APPLE"]);
  assert.equal(result.rejected.length, 2);
});

test("CSV quotes keep separators inside one cell", () => {
  const rows = parseDelimited('word,note\nAPPLE,"red, sweet"\nBREAD,"fresh"\n', ",");
  assert.deepEqual(rows[1], ["APPLE", "red, sweet"]);
});

test("CSV headers and a chosen column work", () => {
  const result = validateList({
    text: "name,hint\nAPPLE,fruit\nBREAD,bakery\n",
    format: "csv",
    column: 0,
    hasHeader: true,
  });
  assert.deepEqual(result.accepted, ["APPLE", "BREAD"]);
  assert.deepEqual(result.headers, ["name", "hint"]);
  assert.equal(result.columnCount, 2);
});

test("removing a word keeps it out of the saved accepted list", () => {
  const result = validateList({
    text: "APPLE\nBREAD\n",
    format: "txt",
    removed: ["APPLE"],
  });
  assert.deepEqual(result.accepted, ["BREAD"]);
});
