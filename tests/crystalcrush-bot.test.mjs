/**
 * Bot playtest for Crystal Crush 2030.
 *
 * A bot plays all 250 campaign levels plus some daily and endless boards. It
 * tries every valid move on a copy of the game, scores the real goal progress
 * (with partial damage on obstacles), and looks one move ahead. It checks that
 * every board starts with a valid move and that the generated levels can be
 * cleared with good play.
 *
 * Run with: npm run test:crystalcrush-bot
 */
import test from "node:test";
import assert from "node:assert/strict";

import { CAMPAIGN_LEVELS, WORLDS } from "../node_modules/.cache/crystalcrush/crystalcrush/content.js";
import { createGame, drainFx, findValidMoves, tickTime, trySwap } from "../node_modules/.cache/crystalcrush/crystalcrush/engine.js";
import {
  buildCampaignLevel,
  buildDailyLevel,
  buildEndlessLevel,
} from "../node_modules/.cache/crystalcrush/crystalcrush/levels.js";
import { cloneGame } from "../node_modules/.cache/crystalcrush/crystalcrush/snapshot.js";

/** The bot spends about one second on each move on timed levels. */
const SECONDS_PER_MOVE = 1.0;
/** Obstacles that count for a rescue goal. */
const RESCUE_KINDS = new Set(["chain", "cage"]);
/** Small nudge toward higher scores when goal progress is equal. */
const SCORE_TIEBREAK = 1e-6;

function obstacleHp(g) {
  let hp = 0;
  for (const cell of g.board) {
    if (cell.blocker) hp += Math.max(1, cell.blockerHp || 1);
    if (cell.overlay) hp += Math.max(1, cell.overlayHp || 1);
  }
  return hp;
}

function rescueHp(g) {
  let hp = 0;
  for (const cell of g.board) {
    if (cell.overlay && RESCUE_KINDS.has(cell.overlay)) hp += Math.max(1, cell.overlayHp || 1);
  }
  return hp;
}

function fraction(have, need) {
  return need > 0 ? Math.max(0, Math.min(1, have / need)) : 1;
}

/** Progress on goals counted by broken obstacles plus damage dealt to them. */
function hpProgress(broken, need, hpLeft, hpStart) {
  const count = fraction(broken, need);
  const damage = hpStart > 0 ? fraction(hpStart - hpLeft, hpStart) : count;
  return 0.6 * count + 0.4 * damage;
}

/** How close a state is to the level goal, from 0 to 1. */
function progressOf(g, start) {
  const o = g.objective;
  if (o.type === "score") return fraction(g.score, o.scoreTarget);
  if (o.type === "collect") {
    let have = 0;
    let need = 0;
    for (const item of o.collect) {
      have += Math.min(item.have, item.need);
      need += item.need;
    }
    return fraction(have, need);
  }
  if (o.type === "obstacles") return hpProgress(o.obstaclesHave, o.obstaclesNeed, obstacleHp(g), start.obstacleHp);
  if (o.type === "rescue") return hpProgress(o.rescueHave, o.rescueNeed, rescueHp(g), start.rescueHp);
  if (o.type === "treasure") return fraction(o.treasureHave, o.treasureNeed);
  if (o.type === "boss" && g.boss) return fraction(g.boss.maxHp - g.boss.hp, g.boss.maxHp);
  return 0;
}

/** A won game scores 2; anything else scores its goal progress plus a score nudge. */
function valueOf(g, start, baseScore) {
  if (g.status === "won") return 2;
  return progressOf(g, start) + (g.score - baseScore) * SCORE_TIEBREAK;
}

/** Picks the move with the best result now and after the reply to it. */
function pickMove(g, moves, start) {
  const baseScore = g.score;
  let best = moves[0];
  let bestValue = -Infinity;
  for (const move of moves) {
    const s1 = cloneGame(g);
    if (!trySwap(s1, move[0], move[1]).ok) continue;
    if (s1.status === "won") return move;
    const now = valueOf(s1, start, baseScore);
    let value = now;
    if (s1.status === "playing") {
      let later = -Infinity;
      for (const reply of findValidMoves(s1)) {
        const s2 = cloneGame(s1);
        if (!trySwap(s2, reply[0], reply[1]).ok) continue;
        later = Math.max(later, valueOf(s2, start, baseScore));
      }
      if (later > -Infinity) value = later * 0.85 + now * 0.15;
    }
    if (value > bestValue) {
      bestValue = value;
      best = move;
    }
  }
  return best;
}

function playLevel(def) {
  const g = createGame(def, { evolved: [] });
  const startMoves = findValidMoves(g).length;
  const start = { obstacleHp: obstacleHp(g), rescueHp: rescueHp(g) };
  let stuck = false;
  for (let turns = 0; g.status === "playing" && turns < 200; turns += 1) {
    const moves = findValidMoves(g);
    if (moves.length === 0) {
      stuck = true;
      break;
    }
    const [a, b] = pickMove(g, moves, start);
    if (!trySwap(g, a, b).ok) {
      stuck = true;
      break;
    }
    drainFx(g);
    if (g.def.seconds > 0 && g.status === "playing") tickTime(g, SECONDS_PER_MOVE);
  }
  return { g, startMoves, stuck, won: g.status === "won" };
}

test("cloneGame copies every field of the live game and stays in step", () => {
  const defs = [
    ...[1, 6, 7, 12, 15, 25, 50, 75, 126, 175, 225, 250].map((n) => buildCampaignLevel(n)),
    buildDailyLevel("2026-12-18"),
    buildEndlessLevel(4, 42),
  ];
  // Plain view of a game: the random generator shows its state as a number.
  const asPlain = (g) => ({ ...g, rng: g.rng.state });
  const freeze = (g) => JSON.parse(JSON.stringify(asPlain(g)));
  for (const def of defs) {
    const g = createGame(def, { evolved: [] });
    for (let i = 0; i < 6 && g.status === "playing"; i += 1) {
      drainFx(g);
      const moves = findValidMoves(g);
      if (moves.length === 0) break;
      const [a, b] = moves[(i * 5 + 3) % moves.length];
      const before = freeze(g);
      const copy = cloneGame(g);
      assert.deepEqual(asPlain(copy), before, `${def.id}: the copy matches the game`);
      const trial = trySwap(copy, a, b);
      assert.deepEqual(asPlain(g), before, `${def.id}: a trial move on the copy leaves the game unchanged`);
      const real = trySwap(g, a, b);
      assert.equal(trial.ok, real.ok, `${def.id}: the copy accepts the same swaps`);
      assert.deepEqual(asPlain(copy), asPlain(g), `${def.id}: the copy stays in step after a move`);
    }
  }
});

test("campaign: every board starts valid and the bot clears nearly all levels", (t) => {
  const winsByWorld = Array(WORLDS.length).fill(0);
  const losses = [];
  let stuck = 0;
  let tutorialWins = 0;
  for (let level = 1; level <= CAMPAIGN_LEVELS; level += 1) {
    const def = buildCampaignLevel(level);
    const run = playLevel(def);
    if (run.startMoves === 0 || run.stuck) stuck += 1;
    if (run.won) {
      winsByWorld[def.world] += 1;
      if (level <= 3) tutorialWins += 1;
    } else {
      losses.push(`${level}:${def.objective.type}`);
    }
  }
  const wins = winsByWorld.reduce((sum, n) => sum + n, 0);
  t.diagnostic(`bot wins ${wins}/${CAMPAIGN_LEVELS} campaign levels`);
  t.diagnostic(`wins per world: ${winsByWorld.join(", ")}`);
  t.diagnostic(`levels not cleared by the bot: ${losses.join(" ")}`);
  assert.equal(stuck, 0, "every campaign board must offer a valid move and accept the bot's swap");
  assert.equal(tutorialWins, 3, "levels 1 to 3 must be clearable by the bot");
  assert.ok(wins >= 240, `the bot should clear at least 240 levels, got ${wins}`);
});

test("daily and endless boards start valid and finish cleanly", (t) => {
  const dates = ["2026-12-18", "2026-12-19", "2027-01-01", "2026-06-15", "2026-02-28"];
  const seeds = [1, 42, 987654321, 20261218];
  let games = 0;
  let wins = 0;

  for (const date of dates) {
    const def = buildDailyLevel(date);
    assert.equal(def.seed, buildDailyLevel(date).seed, `daily ${date} must be the same for every player`);
    const run = playLevel(def);
    assert.ok(run.startMoves > 0, `daily ${date} must start with a valid move`);
    assert.equal(run.stuck, false, `daily ${date} must not get stuck`);
    assert.ok(run.g.status === "won" || run.g.status === "lost", `daily ${date} must finish`);
    games += 1;
    if (run.won) wins += 1;
  }

  for (const seed of seeds) {
    for (let depth = 1; depth <= 10; depth += 1) {
      const def = buildEndlessLevel(depth, seed);
      const run = playLevel(def);
      assert.ok(run.startMoves > 0, `endless seed ${seed} depth ${depth} must start with a valid move`);
      assert.equal(run.stuck, false, `endless seed ${seed} depth ${depth} must not get stuck`);
      assert.ok(run.g.status === "won" || run.g.status === "lost", `endless seed ${seed} depth ${depth} must finish`);
      games += 1;
      if (run.won) wins += 1;
    }
  }
  t.diagnostic(`daily and endless: bot wins ${wins}/${games}`);
  assert.equal(games, dates.length + seeds.length * 10);
  assert.ok(wins >= 40, `the bot should clear at least 40 of ${games} daily and endless boards, got ${wins}`);
});
