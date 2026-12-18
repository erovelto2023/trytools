import test from "node:test";
import assert from "node:assert/strict";
import {
  accuracyPercent,
  boardLink,
  dailySeed,
  emptyStats,
  formatDuration,
  shareResultText,
  todayString,
} from "../src/lib/breakout/meta.ts";

test("todayString uses local calendar fields", () => {
  assert.equal(todayString(new Date(2026, 11, 18, 23, 59)), "2026-12-18");
  assert.equal(todayString(new Date(2027, 0, 3, 0, 1)), "2027-01-03");
});

test("dailySeed is stable, non-zero and changes with the date", () => {
  assert.equal(dailySeed("2026-12-18"), dailySeed("2026-12-18"));
  assert.notEqual(dailySeed("2026-12-18"), dailySeed("2026-12-19"));
  for (let day = 1; day <= 28; day++) {
    const seed = dailySeed(`2026-02-${String(day).padStart(2, "0")}`);
    assert.ok(seed > 0 && seed <= 0xffffffff);
  }
});

test("formatDuration prints minutes and seconds", () => {
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(65.9), "1:05");
  assert.equal(formatDuration(600), "10:00");
});

test("accuracyPercent counts saves against saves plus lost balls", () => {
  const stats = { ...emptyStats(), paddleHits: 9, ballsLost: 1 };
  assert.equal(accuracyPercent(stats), 90);
  assert.equal(accuracyPercent(emptyStats()), 0);
  assert.equal(accuracyPercent({ ...emptyStats(), paddleHits: 0, ballsLost: 2 }), 0);
});

test("boardLink keeps the board seed, level and endless mode", () => {
  assert.equal(
    boardLink("http://localhost:3000/tools/breakout?foo=1#x", 12345, 2, "classic"),
    "http://localhost:3000/tools/breakout?seed=12345&level=2"
  );
  assert.equal(
    boardLink("http://localhost:3000/tools/breakout", 7, 9, "endless"),
    "http://localhost:3000/tools/breakout?seed=7&level=9&mode=endless"
  );
});

test("shareResultText names the mode, date and run stats", () => {
  const stats = { ...emptyStats(), bricksBroken: 42, powerUpsCaught: 3, longestRally: 8, paddleHits: 19, ballsLost: 1 };
  const daily = shareResultText({
    mode: "daily",
    dailyDate: "2026-12-18",
    score: 1240,
    level: 3,
    stats,
    url: "https://example.test/tools/breakout?seed=5&level=3",
  });
  assert.match(daily, /Prism Breakout Daily 2026-12-18: 1240 points, level 3/);
  assert.match(daily, /Bricks 42, power-ups 3, longest rally 8, save rate 95%/);
  assert.match(daily, /https:\/\/example\.test\/tools\/breakout\?seed=5&level=3$/);

  const endless = shareResultText({ mode: "endless", dailyDate: null, score: 500, level: 8, stats, url: "https://x.test/" });
  assert.match(endless, /^Prism Breakout Endless: 500 points, level 8/);
  const classic = shareResultText({ mode: "classic", dailyDate: null, score: 10, level: 1, stats, url: "https://x.test/" });
  assert.match(classic, /^Prism Breakout: 10 points, level 1/);
});
