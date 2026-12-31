import test from "node:test";
import assert from "node:assert/strict";
import { BADGES, earnedBadges } from "../src/lib/badges.ts";

const none = {
  toolsUsed: 0,
  daysUsed: 0,
  currentStreak: 0,
  bestStreak: 0,
  cardWins: 0,
  gamesWon: [],
  chessWins: 0,
  chessHardWins: 0,
  chessPeopleWins: 0,
  wordPlayed: 0,
  wordWins: 0,
  nightOwl: false,
  hasPhoto: false,
  hasBio: false,
  paid: false,
  challengesFinished: 0,
};

test("a new player has no badges", () => {
  assert.deepEqual(earnedBadges(none), []);
});

test("every badge id is unique and has a rule", () => {
  const ids = BADGES.map((badge) => badge.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const badge of BADGES) {
    assert.ok(badge.name.length > 0);
    assert.ok(badge.how.length > 0);
  }
});

test("tool counts open the start badges", () => {
  assert.deepEqual(earnedBadges({ ...none, toolsUsed: 1 }), ["day-one"]);
  assert.deepEqual(earnedBadges({ ...none, toolsUsed: 10 }), ["day-one", "explorer"]);
  assert.deepEqual(earnedBadges({ ...none, toolsUsed: 25 }), [
    "day-one",
    "explorer",
    "toolbox",
  ]);
});

test("a streak badge stays after the streak ends", () => {
  assert.deepEqual(earnedBadges({ ...none, currentStreak: 0, bestStreak: 7 }), [
    "regular",
    "devoted",
  ]);
});

test("card wins open the game badges", () => {
  assert.deepEqual(earnedBadges({ ...none, cardWins: 1, gamesWon: ["solitaire"] }), [
    "first-win",
  ]);
  assert.deepEqual(earnedBadges({ ...none, cardWins: 10, gamesWon: ["spider"] }), [
    "first-win",
    "card-shark",
  ]);
});

test("all-rounder needs a win in every card game", () => {
  const three = ["solitaire", "spider", "freecell"];
  assert.ok(!earnedBadges({ ...none, cardWins: 3, gamesWon: three }).includes("all-rounder"));
  assert.ok(
    earnedBadges({ ...none, cardWins: 4, gamesWon: [...three, "pyramid"] }).includes("all-rounder")
  );
});

test("chess wins open the chess badges", () => {
  assert.deepEqual(earnedBadges({ ...none, chessWins: 1 }), ["chess-first-win"]);
  assert.deepEqual(earnedBadges({ ...none, chessWins: 1, chessHardWins: 1 }), [
    "chess-first-win",
    "chess-hard-win",
  ]);
  assert.deepEqual(earnedBadges({ ...none, chessWins: 10, chessHardWins: 2 }), [
    "chess-first-win",
    "chess-hard-win",
    "chess-club",
  ]);
  assert.deepEqual(earnedBadges({ ...none, chessWins: 1, chessPeopleWins: 1 }), [
    "chess-first-win",
    "chess-person-win",
  ]);
  /* A loss to a person earns nothing. */
  assert.deepEqual(earnedBadges({ ...none, chessPeopleWins: 0, chessWins: 0 }), []);
  /* A loss on Hard earns nothing. */
  assert.deepEqual(earnedBadges({ ...none, chessWins: 0, chessHardWins: 0 }), []);
});

test("a chess badge does not count card deals", () => {
  assert.ok(!earnedBadges({ ...none, chessWins: 1 }).includes("first-win"));
  assert.ok(!earnedBadges({ ...none, cardWins: 1, gamesWon: ["solitaire"] }).includes("chess-first-win"));
});

test("word rounds open the daily badges", () => {
  assert.deepEqual(earnedBadges({ ...none, wordPlayed: 1 }), ["daily-player"]);
  assert.deepEqual(earnedBadges({ ...none, wordPlayed: 12, wordWins: 10 }), [
    "daily-player",
    "wordsmith",
  ]);
});

test("profile and plan badges follow the account", () => {
  assert.deepEqual(
    earnedBadges({ ...none, hasPhoto: true, hasBio: true, paid: true }),
    ["photo", "story", "supporter"]
  );
  assert.deepEqual(earnedBadges({ ...none, nightOwl: true }), ["night-owl"]);
});

test("badges come back in list order", () => {
  const ids = earnedBadges({
    ...none,
    toolsUsed: 30,
    bestStreak: 30,
    cardWins: 12,
    gamesWon: ["solitaire", "spider", "freecell", "pyramid"],
    chessWins: 12,
    chessHardWins: 1,
    chessPeopleWins: 1,
    checkersWins: 1,
    battleshipWins: 1,
    wordPlayed: 20,
    wordWins: 10,
    nightOwl: true,
    hasPhoto: true,
    hasBio: true,
    paid: true,
    challengesFinished: 1,
  });
  assert.deepEqual(
    ids,
    BADGES.map((badge) => badge.id)
  );
});

test("finishing a weekly challenge opens Week done", () => {
  assert.deepEqual(earnedBadges({ ...none, challengesFinished: 1 }), ["week-done"]);
});
