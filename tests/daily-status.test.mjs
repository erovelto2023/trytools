import test from "node:test";
import assert from "node:assert/strict";
import {
  easternDayKey,
  easternDayStart,
  addUtcDays,
  dayNumber,
  msToNextEasternDay,
  formatResetCountdown,
} from "../src/lib/daily-date.ts";
import {
  bestDailyStreak,
  currentDailyStreak,
  dailyProgress,
  emptyDailyStore,
  fullSweepDays,
  markDailyResult,
  readDailyStore,
  recentDayKeys,
} from "../src/lib/daily-status.ts";
import { dailyChallenges } from "../src/lib/daily-challenges.ts";

/* A small in-memory localStorage for the Node test. */
function useFakeStorage() {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    clear: () => data.clear(),
  };
  return data;
}

const IDS = [
  "word-guess",
  "dice-bingo",
  "freecell",
  "maze-runner-x",
  "space-defender",
  "neon-shift",
  "fluxball",
  "breakout",
  "crystal-crush",
  "skyhopper",
];

test("the Eastern day changes at midnight Eastern time, not at UTC midnight", () => {
  /* 23:59 EST on Dec 18 is 04:59 UTC on Dec 19. */
  assert.equal(easternDayKey(new Date("2026-12-18T23:59:00-05:00")), "2026-12-18");
  assert.equal(easternDayKey(new Date("2026-12-19T00:01:00-05:00")), "2026-12-19");
  assert.equal(easternDayKey(new Date("2026-12-19T04:59:00Z")), "2026-12-18");
  assert.equal(easternDayKey(new Date("2026-12-19T05:00:00Z")), "2026-12-19");
  /* 00:01 in Sydney (UTC+10) is still the Eastern day before. */
  assert.equal(easternDayKey(new Date("2026-12-19T00:01:00+10:00")), "2026-12-18");
});

test("Eastern midnight follows daylight saving time", () => {
  /* July is EDT (UTC-4), so midnight is 04:00 UTC. */
  assert.equal(easternDayKey(new Date("2027-07-01T03:59:00Z")), "2027-06-30");
  assert.equal(easternDayKey(new Date("2027-07-01T04:00:00Z")), "2027-07-01");
  assert.equal(easternDayStart("2027-07-01"), Date.parse("2027-07-01T04:00:00Z"));
  assert.equal(easternDayStart("2027-01-01"), Date.parse("2027-01-01T05:00:00Z"));
  /* DST starts on 2027-03-14: midnight is still EST (05:00 UTC). */
  assert.equal(easternDayStart("2027-03-14"), Date.parse("2027-03-14T05:00:00Z"));
  /* DST ends on 2027-11-07: midnight is EDT (04:00 UTC). */
  assert.equal(easternDayStart("2027-11-07"), Date.parse("2027-11-07T04:00:00Z"));
});

test("UTC day helpers add days and count days across months and years", () => {
  assert.equal(addUtcDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addUtcDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addUtcDays("2024-03-01", -1), "2024-02-29");
  assert.equal(addUtcDays("not-a-day", 1), null);
  assert.equal(dayNumber("1970-01-02"), 1);
  assert.equal(dayNumber("1970-01-01"), 0);
  assert.deepEqual(recentDayKeys("2027-01-02", 3), ["2026-12-31", "2027-01-01", "2027-01-02"]);
});

test("the reset countdown shows the time left until midnight Eastern time", () => {
  /* 14:40 EST is 19:40 UTC. Eastern midnight is 05:00 UTC, 9 h 20 m later. */
  const now = new Date(Date.UTC(2026, 11, 23, 19, 40, 0));
  assert.equal(msToNextEasternDay(now), (9 * 60 + 20) * 60_000);
  /* In July (EDT, UTC-4) Eastern midnight is 04:00 UTC. */
  assert.equal(msToNextEasternDay(new Date("2027-07-01T00:00:00Z")), 4 * 60 * 60_000);
  assert.equal(formatResetCountdown((4 * 60 + 20) * 60_000), "4 h 20 m");
  assert.equal(formatResetCountdown(35 * 60_000), "35 m");
  assert.equal(formatResetCountdown(26 * 60 * 60_000), "1 d 2 h");
  assert.equal(formatResetCountdown(30_000), "1 m");
  assert.equal(formatResetCountdown(0), "less than a minute");
});

test("marking results records the Eastern day, wins and best scores", () => {
  useFakeStorage();
  const day1 = new Date("2026-12-23T00:30:00-05:00"); // 2026-12-23 Eastern
  const day2 = new Date("2026-12-24T12:00:00Z"); // 2026-12-24 Eastern

  markDailyResult("breakout", { score: 1200 }, day1);
  markDailyResult("breakout", { score: 900 }, day1); // lower score does not replace the best
  markDailyResult("breakout", { score: 1500 }, day1);
  markDailyResult("breakout", { won: true }, day1);
  markDailyResult("word-guess", { won: false }, day1);
  markDailyResult("dice-bingo", { won: true }, day2);

  const store = readDailyStore();
  assert.deepEqual(store.days["2026-12-23"].done.sort(), ["breakout", "word-guess"]);
  assert.deepEqual(store.days["2026-12-23"].won, ["breakout"]);
  assert.equal(store.days["2026-12-23"].scores.breakout, 1500);
  assert.deepEqual(store.days["2026-12-24"].done, ["dice-bingo"]);

  /* A win stays even when a later result has no win flag, and a loss clears it. */
  markDailyResult("dice-bingo", { score: 40 }, day2);
  assert.deepEqual(readDailyStore().days["2026-12-24"].won, ["dice-bingo"]);
  markDailyResult("dice-bingo", { won: false }, day2);
  assert.deepEqual(readDailyStore().days["2026-12-24"].won, []);

  /* A bad store gives an empty result instead of an error. */
  globalThis.localStorage.setItem("tt-daily-status-v1", "{oops");
  assert.deepEqual(readDailyStore(), emptyDailyStore());
});

test("daily progress counts finished and won games for the day", () => {
  useFakeStorage();
  const now = new Date("2026-12-23T12:00:00Z");
  assert.deepEqual(dailyProgress(readDailyStore(), "2026-12-23", IDS), {
    done: 0,
    total: 10,
    allDone: false,
    won: 0,
  });
  markDailyResult("breakout", { score: 800 }, now);
  markDailyResult("breakout", { won: true, score: 800 }, now);
  markDailyResult("dice-bingo", { won: true }, now);
  const progress = dailyProgress(readDailyStore(), "2026-12-23", IDS);
  assert.equal(progress.done, 2);
  assert.equal(progress.won, 2);
  assert.equal(progress.allDone, false);
  for (const id of IDS) markDailyResult(id, {}, now);
  assert.equal(dailyProgress(readDailyStore(), "2026-12-23", IDS).allDone, true);
});

test("daily streaks count days in a row that end today or yesterday", () => {
  useFakeStorage();
  const day = (d) => new Date(`${d}T12:00:00Z`);
  assert.equal(currentDailyStreak(readDailyStore(), "2026-12-23"), 0);

  markDailyResult("breakout", {}, day("2026-12-20"));
  markDailyResult("breakout", {}, day("2026-12-21"));
  markDailyResult("breakout", {}, day("2026-12-22"));
  assert.equal(currentDailyStreak(readDailyStore(), "2026-12-23"), 3, "a streak still counts before today is played");
  assert.equal(currentDailyStreak(readDailyStore(), "2026-12-25"), 0, "a gap breaks the streak");
  assert.equal(bestDailyStreak(readDailyStore()), 3);

  markDailyResult("word-guess", {}, day("2026-12-23"));
  markDailyResult("word-guess", {}, day("2026-12-24"));
  assert.equal(currentDailyStreak(readDailyStore(), "2026-12-24"), 5);
  assert.equal(bestDailyStreak(readDailyStore()), 5);
});

test("a full sweep needs all 10 daily challenges on the same Eastern day", () => {
  useFakeStorage();
  const day = (d) => new Date(`${d}T12:00:00Z`);
  const store = emptyDailyStore();
  assert.equal(fullSweepDays(store, IDS), 0);

  for (const id of IDS.slice(0, 9)) markDailyResult(id, {}, day("2026-12-22"));
  assert.equal(fullSweepDays(readDailyStore(), IDS), 0, "nine of ten is not a sweep");

  for (const id of IDS) markDailyResult(id, {}, day("2026-12-23"));
  for (const id of IDS) markDailyResult(id, {}, day("2026-12-24"));
  assert.equal(fullSweepDays(readDailyStore(), IDS), 2);
  assert.equal(dailyProgress(readDailyStore(), "2026-12-23", IDS).allDone, true);
});

test("the daily challenges rotate by Eastern day and carry a rule for each card", () => {
  const first = dailyChallenges("2026-12-23");
  const second = dailyChallenges("2026-12-24");
  assert.equal(first.length, 10);
  assert.equal(new Set(first.map((item) => item.id)).size, 10);
  assert.equal(new Set(first.map((item) => item.id)).size, new Set(IDS).size);
  for (const item of first) {
    assert.ok(typeof item.rule === "string" && item.rule.length > 0, `${item.id} has a rule`);
    assert.ok(item.image.endsWith(".webp"), `${item.id} uses a small WebP image`);
    assert.ok(item.href.startsWith("/"), `${item.id} has a local link`);
  }
  const rules = Object.fromEntries(first.map((item) => [item.id, item.rule]));
  assert.equal(rules["word-guess"], "One try a day");
  assert.equal(rules["dice-bingo"], "One try a day");
  assert.equal(rules.freecell, "First finished round counts");
  assert.equal(rules.breakout, "Best score today");

  /* The same day gives the same order, and the next day starts one card later. */
  assert.deepEqual(dailyChallenges("2026-12-23").map((item) => item.id), first.map((item) => item.id));
  assert.notDeepEqual(second.map((item) => item.id), first.map((item) => item.id));
  const index = first.findIndex((item) => item.id === second[0].id);
  assert.equal(first[(index + 9) % 10].id, second[9].id);
});
