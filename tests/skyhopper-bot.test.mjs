/**
 * Bot playtest for Skyhopper 2030.
 *
 * A solver bot plays all 16 campaign levels, including the 4 boss fights. It
 * looks ahead by simulating copies of the game state, then plays the real run
 * by sending one { left, right, jump } input per frame to the engine. It never
 * edits the run state directly, so a level only counts as cleared when real
 * inputs can finish it.
 *
 * Run with: npm run test:skyhopper-bot
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../node_modules/.cache/skyhopper");
const C = require(path.join(dir, "content.js"));
const E = require(path.join(dir, "engine.js"));
const { T, TILE, PHYS, MAX_LIVES } = C;

const DT = 1 / 60;

/** Every input the bot can press. Each one lasts `step` frames. */
const ACTIONS = [
  { name: "R", left: false, right: true, jump: false },
  { name: "RJ", left: false, right: true, jump: true },
  { name: "J", left: false, right: false, jump: true },
  { name: "N", left: false, right: false, jump: false },
  { name: "L", left: true, right: false, jump: false },
  { name: "LJ", left: true, right: false, jump: true },
];

/**
 * Planner settings. `step` frames per action, `depth` actions of look-ahead and
 * `beam` states kept per depth. Boss fights get a deeper look-ahead.
 */
const NORMAL = { depth: 18, beam: 12, step: 4 };
const COMBAT = { depth: 20, beam: 12, step: 4 };
const CHUNK_NORMAL = 4;
const CHUNK_COMBAT = 6;
const MAX_GAME_TIME = 180;

/* --------------------------------- thinking -------------------------------- */

/** Copy the parts of the run that the engine changes while playing. */
function cloneRun(g) {
  return {
    ...g,
    player: { ...g.player },
    enemies: g.enemies.map((e) => ({ ...e })),
    items: g.items.map((i) => ({ ...i })),
    coinsState: g.coinsState.map((c) => ({ ...c })),
    bigCoinsState: g.bigCoinsState.map((c) => ({ ...c })),
    pickupsState: g.pickupsState.map((p) => ({ ...p })),
    checkpoints: g.checkpoints.map((c) => ({ ...c })),
    particles: [],
    texts: [],
    bumps: [],
    pops: [],
    sfx: [],
    // ? blocks and bricks change, so each copy gets its own tile grid.
    level: { ...g.level, tiles: g.level.tiles.slice() },
  };
}

function tileOf(level, tx, ty) {
  if (ty < 0 || ty >= C.ROWS || tx < 0 || tx >= level.cols) return T.EMPTY;
  return level.tiles[ty * level.cols + tx];
}

/** True when an airborne Pip would come down in a pit or on spikes. */
function landingDoom(g) {
  const p = g.player;
  const level = g.level;
  let x = p.x;
  let y = p.y;
  let vy = p.vy;
  const w = p.w;
  const h = p.h;
  for (let i = 0; i < 80; i++) {
    vy = Math.min(PHYS.maxFall, vy + PHYS.gravity * DT);
    const prevBottom = y + h;
    x += p.vx * DT;
    y += vy * DT;
    if (y > 484) return true;
    // Spikes hurt on touch, even before landing.
    const sx0 = Math.floor((x + 3) / TILE);
    const sx1 = Math.floor((x + w - 4) / TILE);
    const sy0 = Math.floor((y + 2) / TILE);
    const sy1 = Math.floor((y + h - 3) / TILE);
    for (let ty = sy0; ty <= sy1; ty++) {
      for (let tx = sx0; tx <= sx1; tx++) {
        if (tileOf(level, tx, ty) === T.SPIKES) return true;
      }
    }
    if (vy > 0) {
      const tx0 = Math.floor(x / TILE);
      const tx1 = Math.floor((x + w - 0.001) / TILE);
      const ty = Math.floor((y + h - 0.001) / TILE);
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = tileOf(level, tx, ty);
        if (C.isSolid(t) || (t === T.PLATFORM && prevBottom <= ty * TILE + 0.6)) return false;
      }
    }
  }
  return false;
}

/** Score a simulated state. Higher is better. */
function heuristic(g, ctx) {
  const p = g.player;
  if (g.status === "clear" || g.status === "victory") return 1e12 + g.timeLeft * 100 - g.time * 10;
  if (g.status === "game-over") return -1e12;
  if (p.dead) return -1e9 - (g.lives - 3) * 1e6 + p.x;
  // Below the floor line Pip is falling into a pit and cannot recover.
  if (p.y > 484) return -5e8 - p.y;
  // An airborne arc that ends in a pit or on spikes is doomed.
  if (!p.onGround && landingDoom(g)) return -3e8 + p.x;

  let s = -g.time * 25 - g.hitsTaken * 25000;

  if (ctx.bossLevel) {
    const b = g.enemies.find((e) => e.kind === "boss");
    if (b && b.state === "alive" && !g.bossDefeated) {
      const adx = Math.abs(p.x + p.w / 2 - b.x);
      const bTop = b.y - b.h;
      const pBottom = p.y + p.h;
      // Walk to a good jump spot beside the boss, then come down on its head.
      s -= Math.abs(adx - 60) * 55;
      // Each landed hit is worth far more than anything else.
      s += (b.maxHp - b.hp) * 4e7;
      if (adx < b.w / 2 + 14 && pBottom <= bTop + 8) s += 200000;
      if (adx < b.w / 2 + 32 && p.vy > 0 && pBottom < bTop + 60) s += 80000;
      return s;
    }
    // Boss is down: run for the flag.
    return s + p.x * 10 + 2e8;
  }
  return s + p.x * 10;
}

function makeContext(g) {
  const lv = g.level;
  return {
    bossLevel: lv.boss === true,
    arenaX: lv.arena ? lv.arena.left : Infinity,
  };
}

/**
 * Beam search from a copy of the real state. Returns the list of actions for
 * the best line found. Uses copies only, so the real run never changes here.
 */
function planAhead(root, ctx, opts) {
  const { depth, beam, step } = opts;
  let nodes = [{ g: cloneRun(root), score: heuristic(root, ctx), actions: [] }];
  let bestEnd = null;

  for (let d = 0; d < depth; d++) {
    const next = [];
    for (const node of nodes) {
      if (node.g.status !== "playing" || node.g.player.dead) continue;
      for (let a = 0; a < ACTIONS.length; a++) {
        const c = cloneRun(node.g);
        const act = ACTIONS[a];
        for (let f = 0; f < step; f++) E.updateRun(c, DT, act);
        // Drop visual-only data so the copies stay small.
        c.particles.length = 0;
        c.texts.length = 0;
        c.bumps.length = 0;
        c.pops.length = 0;
        c.sfx.length = 0;
        const score = heuristic(c, ctx);
        const actions = node.actions.concat(a);
        if (c.status === "clear" || c.status === "victory") {
          if (!bestEnd || score > bestEnd.score) bestEnd = { actions, score };
          continue;
        }
        next.push({ g: c, score, actions });
      }
    }
    if (bestEnd) return bestEnd.actions;
    if (next.length === 0) break;
    next.sort((x, y) => y.score - x.score);
    // Remove near-duplicate states so the beam keeps different ideas.
    const kept = [];
    const seen = new Set();
    for (const n of next) {
      const p = n.g.player;
      const b = n.g.enemies.find((e) => e.kind === "boss");
      const key = [
        Math.round(p.x / 3),
        Math.round(p.y / 3),
        Math.round(p.vx / 40),
        Math.round(p.vy / 60),
        p.onGround ? 1 : 0,
        p.big ? 1 : 0,
        p.dead ? 1 : 0,
        b ? b.hp : "",
        b ? Math.round(b.x / 8) : "",
        b ? Math.round(b.y / 8) : "",
        n.g.bossDefeated ? 1 : 0,
      ].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      kept.push(n);
      if (kept.length >= beam) break;
    }
    nodes = kept;
  }
  return nodes.length > 0 ? nodes[0].actions : [];
}

/* ---------------------------------- playing -------------------------------- */

/**
 * Play one level from the start with real inputs only. Returns a report.
 */
function playLevelWithBot(levelId) {
  const g = E.createRun({ mode: "campaign", level: levelId });
  E.beginRun(g);
  const ctx = makeContext(g);
  const boss = g.enemies.find((e) => e.kind === "boss");
  const bossMaxHp = boss ? boss.maxHp : 0;

  let plan = [];
  let planIdx = 0;
  let planEnd = 0;
  let frames = 0;
  let plans = 0;
  const deaths = [];

  while (g.status === "playing" && g.time < MAX_GAME_TIME) {
    if (g.player.dead) {
      // Wait for the respawn.
      E.updateRun(g, DT, ACTIONS[3]);
      frames++;
      planIdx = planEnd = 0;
      continue;
    }

    const inCombat =
      ctx.bossLevel && !g.bossDefeated && g.player.x + g.player.w > ctx.arenaX - 6 * TILE && boss && boss.state === "alive";

    if (planIdx >= planEnd) {
      // Think on a copy, then follow the plan for a few actions.
      plan = planAhead(g, ctx, inCombat ? COMBAT : NORMAL);
      planIdx = 0;
      planEnd = Math.min(plan.length, inCombat ? CHUNK_COMBAT : CHUNK_NORMAL);
      plans++;
      if (plan.length === 0) break;
    }

    // Apply the planned input to the real run, `step` frames per action.
    const act = ACTIONS[plan[planIdx++]];
    const stepFrames = inCombat ? COMBAT.step : NORMAL.step;
    for (let f = 0; f < stepFrames; f++) {
      const wasDead = g.player.dead;
      E.updateRun(g, DT, act);
      frames++;
      if (g.player.dead && !wasDead) deaths.push({ t: g.time, x: g.player.x, reason: g.failReason });
      if (g.status !== "playing" || g.player.dead) break;
    }
  }

  return {
    levelId,
    status: g.status,
    cleared: g.status === "clear" || g.status === "victory",
    time: g.time,
    frames,
    plans,
    lives: g.lives,
    deaths: deaths.length,
    deathLog: deaths,
    hitsTaken: g.hitsTaken,
    bossDefeated: g.bossDefeated,
    bossHp: boss ? boss.hp : 0,
    bossMaxHp,
    bossHits: boss ? bossMaxHp - boss.hp : 0,
    x: g.player.x,
    goalX: g.level.goalX,
    failReason: g.failReason,
    stars: g.lastClear ? g.lastClear.stars : 0,
    lastClear: g.lastClear,
  };
}

/* ---------------------------------- tests ---------------------------------- */

test("a real-input bot clears all 40 levels, the 8 boss fights and the Final Castle", async (t) => {
  for (let id = 1; id <= C.CASTLE_LEVEL; id++) {
    const meta = C.levelMeta(id);
    const label = `level ${id} (${meta.name})${meta.boss ? `, boss ${meta.bossName}` : ""}`;
    await t.test(label, () => {
      const r = playLevelWithBot(id);
      const why = `status=${r.status} time=${r.time.toFixed(1)}s x=${Math.round(r.x)}/${Math.round(r.goalX)} lives=${r.lives} deaths=${r.deaths} bossHp=${r.bossHp}/${r.bossMaxHp} fail=${r.failReason || "-"}`;

      assert.equal(r.cleared, true, `the bot must finish ${label} with real inputs: ${why}`);
      assert.equal(r.deaths, 0, `the bot must finish ${label} without losing a life (${JSON.stringify(r.deathLog)}): ${why}`);
      assert.ok(r.lives >= MAX_LIVES, `no lives lost: ${why}`);
      assert.equal(r.hitsTaken, 0, `no hits taken: ${why}`);
      assert.ok(r.stars >= 2, `a clean clear earns at least two stars, got ${r.stars}`);

      if (meta.boss) {
        assert.equal(r.bossDefeated, true, `${meta.bossName} must be defeated before the flag opens: ${why}`);
        assert.equal(r.bossHp, 0, `${meta.bossName} drops to zero hits: ${why}`);
        assert.equal(r.bossHits, r.bossMaxHp, `all ${r.bossMaxHp} boss hits come from stomps: ${why}`);
        assert.equal(r.lastClear.bossDefeated, true);
        assert.equal(r.lastClear.bossName, meta.bossName);
      }

      if (id === C.CASTLE_LEVEL) {
        assert.equal(r.status, "victory", `the Final Castle ends the campaign: ${why}`);
        assert.equal(r.lastClear.won, true);
        assert.equal(r.lastClear.nextLevel, null);
      } else if (id === C.STANDARD_LEVELS) {
        assert.equal(r.status, "clear", `level 40 clears normally: ${why}`);
        assert.equal(r.lastClear.nextLevel, C.CASTLE_LEVEL, "level 40 unlocks the Final Castle");
      } else {
        assert.equal(r.status, "clear", `level ${id} clears normally: ${why}`);
        assert.equal(r.lastClear.nextLevel, id + 1, "the next level unlocks");
      }
    });
  }
});
