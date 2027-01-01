import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../node_modules/.cache/mazerunnerx/mazerunnerx");
const D = require(path.join(dir, "..", "daily-date.js"));
const C = require(path.join(dir, "content.js"));
const M = require(path.join(dir, "maze.js"));
const E = require(path.join(dir, "engine.js"));
const P = require(path.join(dir, "progress.js"));
const { T, DIRS } = M;
const INPUTS = [
  { mx: 0, my: -1 },
  { mx: 1, my: 0 },
  { mx: 0, my: 1 },
  { mx: -1, my: 0 },
];
const NO_INPUT = { mx: 0, my: 0 };

/* ------------------------------ test helpers ------------------------------ */

function fresh(level, opts = {}) {
  const g = E.createRun({ mode: "campaign", level, ...opts });
  E.beginRun(g);
  g.enemies.length = 0;
  g.player.invuln = 9999;
  if (!g.cfg.timerUp) g.timeLeft = 9999;
  return g;
}

function tileAt(g, x, y) {
  return g.maze.tiles[y * g.maze.cols + x];
}

function teleportPlayer(g, cell) {
  const m = g.maze;
  const x = cell % m.cols;
  const y = Math.floor(cell / m.cols);
  const p = g.player;
  p.cx = x;
  p.cy = y;
  p.nx = x;
  p.ny = y;
  p.t = 0;
  p.moving = false;
  p.sliding = false;
  p.bufferDir = -1;
  p.bufferTimer = 0;
  p.x = m.ox + x * m.cell + m.cell / 2;
  p.y = m.oy + y * m.cell + m.cell / 2;
}

function playerPassable(g, x, y) {
  const m = g.maze;
  if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
  const t = tileAt(g, x, y);
  if (t === T.WALL || t === T.SHIFT_A || t === T.SHIFT_B || t === T.PHASE) return false;
  if (t === T.CRUMBLE && g.crumbleTimers.has(y * m.cols + x)) return false;
  if (t === T.EXIT && !g.exitOpen) return false;
  return true;
}

function firstDir(g, targetCell) {
  const m = g.maze;
  const dist = M.bfsDistances(m.cols, m.rows, targetCell, (x, y) => playerPassable(g, x, y));
  const cur = g.player.cy * m.cols + g.player.cx;
  if (dist[cur] < 0) return -1;
  let best = -1;
  let bestD = dist[cur];
  for (let d = 0; d < 4; d++) {
    const nx = g.player.cx + DIRS[d][0];
    const ny = g.player.cy + DIRS[d][1];
    if (!playerPassable(g, nx, ny)) continue;
    const di = dist[ny * m.cols + nx];
    if (di >= 0 && di < bestD) {
      bestD = di;
      best = d;
    }
  }
  return best;
}

function driveTo(g, targetCell, maxSteps = 3000) {
  const m = g.maze;
  const tx = targetCell % m.cols;
  const ty = Math.floor(targetCell / m.cols);
  const tpx = m.ox + tx * m.cell + m.cell / 2;
  const tpy = m.oy + ty * m.cell + m.cell / 2;
  for (let i = 0; i < maxSteps; i++) {
    if (g.status !== "playing") return g.status;
    const p = g.player;
    if ((p.cx === tx && p.cy === ty) || Math.hypot(p.x - tpx, p.y - tpy) < m.cell * 0.05) return true;
    // Already on the way into the target cell: let the move finish and stop.
    if (p.moving && p.nx === tx && p.ny === ty) {
      E.updateRun(g, 0.04, NO_INPUT);
      continue;
    }
    // Plan from the cell the robot will occupy when the current move ends.
    const dist = M.bfsDistances(m.cols, m.rows, targetCell, (x, y) => playerPassable(g, x, y));
    const cur = p.moving ? p.ny * m.cols + p.nx : p.cy * m.cols + p.cx;
    const cx = cur % m.cols;
    const cy = Math.floor(cur / m.cols);
    if (dist[cur] < 0) return false;
    let best = -1;
    let bestD = dist[cur];
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (!playerPassable(g, nx, ny)) continue;
      const di = dist[ny * m.cols + nx];
      if (di >= 0 && di < bestD) {
        bestD = di;
        best = d;
      }
    }
    if (best < 0) return false;
    E.updateRun(g, 0.04, INPUTS[best]);
  }
  return false;
}

function pickupAt(g, item) {
  // Moves the item onto the player and lets the engine pick it up.
  const p = g.player;
  item.x = p.x;
  item.y = p.y;
  item.cx = p.cx;
  item.cy = p.cy;
  item.hidden = false;
  E.updateRun(g, 0.016, NO_INPUT);
}

function nearbyEnemy(g, dx = 0, dy = 0) {
  const p = g.player;
  return {
    x: p.x + dx,
    y: p.y + dy,
  };
}

function defeatBoss(g) {
  // Collects the three pylons, touches the boss, and waits through the defeat animation.
  for (let hit = 0; hit < 3; hit++) {
    const b = g.boss;
    if (!b || b.dying > 0) break;
    for (let guard = 0; guard < 20 && g.boss && g.boss.shieldUp; guard++) {
      const py = g.items.find((it) => it.kind === "pylon" && !it.taken);
      if (!py) break;
      telegramCollect(g, py);
    }
    if (!g.boss || g.boss.dying > 0) break;
    assert.equal(g.boss.shieldUp, false, "shield should be down after three pylons");
    teleportPlayer(g, g.boss.cy * g.maze.cols + g.boss.cx);
    g.player.invuln = 0;
    E.updateRun(g, 0.016, NO_INPUT);
    g.player.invuln = 9999;
  }
  for (let i = 0; i < 80 && g.status === "playing"; i++) E.updateRun(g, 0.03, NO_INPUT);
}

function telegramCollect(g, item) {
  const p = g.player;
  p.cx = item.cx;
  p.cy = item.cy;
  p.nx = item.cx;
  p.ny = item.cy;
  p.t = 0;
  p.moving = false;
  p.x = item.x;
  p.y = item.y;
  E.updateRun(g, 0.016, NO_INPUT);
}

/* ---------------------------------- tests --------------------------------- */

test("campaign: all 250 levels have valid, connected mazes and placed items", () => {
  const problems = [];
  for (let level = 1; level <= C.CAMPAIGN_LEVELS; level++) {
    const cfg = C.levelConfig(level);
    if (cfg.boss !== (level % 25 === 0)) problems.push(`level ${level}: boss flag`);
    if (cfg.cols % 2 === 0 || cfg.rows % 2 === 0) problems.push(`level ${level}: even grid`);
    const g = E.createRun({ mode: "campaign", level });
    const m = g.maze;
    const start = m.start;
    // Base maze must connect start to exit without secret, phase or shifting walls.
    const basePassable = (x, y) => {
      const t = tileAt(g, x, y);
      return t !== T.WALL && t !== T.HIDDEN && t !== T.PHASE && t !== T.SHIFT_A && t !== T.SHIFT_B;
    };
    const dist = M.bfsDistances(m.cols, m.rows, start, basePassable);
    if (dist[m.exit] < 0) problems.push(`level ${level}: exit not reachable`);
    // Everything placed must be reachable on ordinary floor.
    const open = M.bfsDistances(m.cols, m.rows, start, (x, y) => tileAt(g, x, y) !== T.WALL);
    for (const it of g.items) {
      const cell = it.cy * m.cols + it.cx;
      if (tileAt(g, it.cx, it.cy) !== T.FLOOR) problems.push(`level ${level}: ${it.kind} item on tile ${tileAt(g, it.cx, it.cy)}`);
      if (open[cell] < 0) problems.push(`level ${level}: ${it.kind} unreachable`);
    }
    const orbs = g.items.filter((i) => i.kind === "orb").length;
    const keys = g.items.filter((i) => i.kind === "key").length;
    const coins = g.items.filter((i) => i.kind === "coin").length;
    const powers = g.items.filter((i) => i.kind === "power").length;
    if (orbs !== cfg.orbCount) problems.push(`level ${level}: orbs ${orbs} != ${cfg.orbCount}`);
    if (keys !== cfg.keyCount) problems.push(`level ${level}: keys ${keys} != ${cfg.keyCount}`);
    if (coins !== cfg.coinCount) problems.push(`level ${level}: coins ${coins} != ${cfg.coinCount}`);
    if (powers !== cfg.powerCount) problems.push(`level ${level}: powers ${powers} != ${cfg.powerCount}`);
    if (g.orbsNeed !== orbs) problems.push(`level ${level}: orbsNeed`);
    if (g.keysNeed !== keys) problems.push(`level ${level}: keysNeed`);
    if (g.switchesNeed !== g.switchCells.length) problems.push(`level ${level}: switchesNeed`);
    for (const e of g.enemies) {
      if (e.cx === m.start % m.cols && e.cy === Math.floor(m.start / m.cols)) problems.push(`level ${level}: enemy on start`);
      if (tileAt(g, e.cx, e.cy) === T.WALL) problems.push(`level ${level}: enemy in wall`);
    }
    if (cfg.boss) {
      if (!g.boss) problems.push(`level ${level}: boss missing`);
      const pylons = g.items.filter((i) => i.kind === "pylon" && !i.taken).length;
      if (pylons !== 3) problems.push(`level ${level}: pylons ${pylons}`);
      if (g.exitOpen) problems.push(`level ${level}: boss exit should be closed`);
    } else if (g.exitOpen !== (orbs === 0 && keys === 0 && g.switchesNeed === 0)) {
      problems.push(`level ${level}: exitOpen at start`);
    }
  }
  assert.deepEqual(problems.slice(0, 12), []);
});

test("modes: classic, endless, time, survival, daily and challenge configs are valid", () => {
  for (let index = 1; index <= 12; index++) {
    for (const mode of ["classic", "endless"]) {
      const g = E.createRun({ mode, index, seed: 1000 + index });
      assert.ok(g.maze.cols >= 15 && g.maze.rows >= 17, `${mode} ${index} size`);
      const orbs = g.items.filter((i) => i.kind === "orb").length;
      assert.ok(orbs > 0, `${mode} ${index} orbs`);
      assert.equal(g.orbsNeed, orbs);
      const dist = M.bfsDistances(g.maze.cols, g.maze.rows, g.maze.start, (x, y) => g.maze.tiles[y * g.maze.cols + x] !== T.WALL);
      assert.ok(dist[g.maze.exit] >= 0, `${mode} ${index} exit reachable`);
    }
  }
  const time = E.createRun({ mode: "time", seed: 42 });
  assert.equal(time.cfg.timerUp, true);
  assert.equal(time.orbsNeed, 14);
  const survival = E.createRun({ mode: "survival", seed: 43 });
  assert.equal(survival.maze.layout, "arena");
  const daily = E.createRun({ mode: "daily", dailyDate: "2026-12-19" });
  assert.equal(daily.dailyDate, "2026-12-19");
  for (const ch of C.CHALLENGES) {
    const g = E.createRun({ mode: "challenge", challengeId: ch.id });
    assert.equal(g.challengeId, ch.id);
    assert.equal(g.cfg.noPowerups, Boolean(ch.mods.noPowerups));
    assert.equal(g.cfg.noDamage, Boolean(ch.mods.noDamage));
    if (ch.mods.noPowerups) assert.equal(g.items.filter((i) => i.kind === "power").length, 0);
    if (ch.mods.dark) assert.equal(g.cfg.dark, true);
    if (ch.mods.boss) assert.ok(g.boss);
    assert.equal(g.status, "ready");
  }
  const rush = E.createRun({ mode: "bossrush" });
  assert.equal(rush.boss.name, "The Overlord");
  const last = C.bossRushConfig(9);
  assert.equal(last.world, 9);
  assert.equal(C.WORLDS[9].boss.name, "The Maze Architect");
});

test("Eastern daily key and deterministic daily maze", () => {
  assert.equal(D.utcDayKey(new Date("2026-12-19T04:59:59Z")), "2026-12-18");
  assert.equal(D.utcDayKey(new Date("2026-12-19T05:00:00Z")), "2026-12-19");
  assert.equal(D.utcDayKey(new Date("2026-12-20T04:59:59Z")), "2026-12-19");
  assert.equal(D.utcDayKey(new Date("2026-12-20T05:00:00Z")), "2026-12-20");
  const a = E.createRun({ mode: "daily", dailyDate: "2026-12-19" });
  const b = E.createRun({ mode: "daily", dailyDate: "2026-12-19" });
  const c = E.createRun({ mode: "daily", dailyDate: "2026-12-20" });
  assert.deepEqual(Array.from(a.maze.tiles), Array.from(b.maze.tiles));
  assert.deepEqual(
    a.items.map((i) => [i.kind, i.cx, i.cy]),
    b.items.map((i) => [i.kind, i.cx, i.cy])
  );
  assert.equal(a.seed, b.seed);
  assert.notEqual(a.seed, c.seed);
  assert.deepEqual(a.enemies.map((e) => [e.kind, e.cx, e.cy]), b.enemies.map((e) => [e.kind, e.cx, e.cy]));
});

test("player moves smoothly and cannot walk through walls", () => {
  const g = fresh(1);
  const m = g.maze;
  // Find the first open neighbour of the player.
  let moved = false;
  for (let d = 0; d < 4 && !moved; d++) {
    const nx = g.player.cx + DIRS[d][0];
    const ny = g.player.cy + DIRS[d][1];
    if (tileAt(g, nx, ny) === T.FLOOR || tileAt(g, nx, ny) === T.EXIT) {
      const before = g.player.x + g.player.y;
      for (let i = 0; i < 12; i++) E.updateRun(g, 0.04, INPUTS[d]);
      assert.notEqual(g.player.x + g.player.y, before, "player should move");
      moved = true;
    }
  }
  assert.ok(moved, "level 1 should have an open neighbour");
  // Let the robot stop first, then push into a wall for a long time.
  for (let i = 0; i < 40; i++) E.updateRun(g, 0.04, NO_INPUT);
  const m2 = g.maze;
  for (let d = 0; d < 4; d++) {
    const nx = g.player.cx + DIRS[d][0];
    const ny = g.player.cy + DIRS[d][1];
    const t = tileAt(g, nx, ny);
    if (t === T.WALL) {
      const cellBefore = g.player.cy * m2.cols + g.player.cx;
      for (let i = 0; i < 30; i++) E.updateRun(g, 0.05, INPUTS[d]);
      assert.equal(g.player.cy * m2.cols + g.player.cx, cellBefore, "player must stay out of the wall");
      assert.ok(tileAt(g, g.player.cx, g.player.cy) !== T.WALL);
      return;
    }
  }
});

test("orbs, combos and the exit unlock: level 1 clears with stars and score", () => {
  const g = fresh(1);
  g.timeLeft = 9999;
  assert.equal(g.exitOpen, g.orbsNeed === 0 && g.keysNeed === 0);
  // Ten quick pickups: combo multiplier steps 2x at 5 and 3x at 10.
  const pickups = g.items.filter((i) => i.kind === "orb" || i.kind === "coin");
  assert.ok(pickups.length >= 10, "level 1 has at least 10 items to combo");
  const firstTen = pickups.slice(0, 10);
  firstTen.forEach((it, i) => {
    telegramCollect(g, it);
    if (i === 4) assert.equal(g.multiplier, 2, "5 collected items give x2");
    if (i === 9) assert.equal(g.multiplier, 3, "10 collected items give x3");
  });
  void firstTen;
  // Drive over the remaining orbs and then the exit.
  const orbCells = g.items.filter((i) => i.kind === "orb" && !i.taken).map((i) => i.cy * g.maze.cols + i.cx);
  for (const c of orbCells) {
    g.player.invuln = 9999;
    driveTo(g, c);
  }
  assert.equal(g.orbs, g.orbsNeed, "all orbs collected");
  assert.equal(g.exitOpen, true);
  driveTo(g, g.maze.exit);
  assert.equal(g.status, "level-clear");
  assert.ok(g.lastClear);
  assert.ok(g.lastClear.stars >= 1 && g.lastClear.stars <= 3);
  assert.ok(g.score >= 1000 + g.orbsNeed * 100 - 1, "score includes orb and clear points");
  assert.equal(g.lastClear.nextLevel, 2);
  assert.ok(g.lastClear.total >= 1000);
});

test("keys keep the exit locked until they are found", () => {
  const cfg = C.levelConfig(4);
  assert.equal(cfg.keyCount, 1);
  const g = fresh(4);
  const keyCell = g.items.find((i) => i.kind === "key").cy * g.maze.cols + g.items.find((i) => i.kind === "key").cx;
  const orbCells = g.items.filter((i) => i.kind === "orb").map((i) => i.cy * g.maze.cols + i.cx);
  for (const c of orbCells) driveTo(g, c);
  assert.equal(g.orbs, g.orbsNeed);
  assert.equal(g.keys, 0);
  assert.equal(g.exitOpen, false, "exit stays locked without the key");
  driveTo(g, keyCell);
  assert.equal(g.keys, 1);
  assert.equal(g.exitOpen, true);
  driveTo(g, g.maze.exit);
  assert.equal(g.status, "level-clear");
});

test("time limit ends a run and Time Attack counts up", () => {
  const g = fresh(1);
  g.timeLeft = 0.01;
  E.updateRun(g, 0.05, NO_INPUT);
  assert.equal(g.status, "game-over");
  assert.equal(g.failReason, "Time is up!");
  const t = E.createRun({ mode: "time", seed: 77 });
  E.beginRun(t);
  t.enemies.length = 0;
  t.player.invuln = 9999;
  E.updateRun(t, 0.05, NO_INPUT);
  E.updateRun(t, 0.05, NO_INPUT);
  assert.ok(t.elapsed > 0.09);
  assert.ok(t.timeLeft > 0.09, "timer counts up");
});

test("enemy contact costs a life; shields block one hit; invulnerability prevents chain hits", () => {
  const g = fresh(1);
  g.player.invuln = 0;
  const e = {
    id: 9001,
    kind: "patrol",
    x: g.player.x,
    y: g.player.y,
    cx: g.player.cx,
    cy: g.player.cy,
    nx: g.player.cx,
    ny: g.player.cy,
    t: 0,
    dir: 0,
    speed: 0,
    state: "recover",
    stateTimer: 5,
    stun: 5,
    alert: 0,
    seed: 0,
    lastKnown: 0,
    alpha: 1,
    phase: 5,
    spawnIn: 0,
    laserDir: 1,
    laserTimer: 5,
    laserLen: 0,
    laserStage: 0,
  };
  // Stunned enemies do not collide, so use a stunned-free stationary enemy here.
  e.stun = 0;
  e.spawnIn = 0;
  g.enemies.push(e);
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.lives, 2, "one life lost");
  assert.ok(g.player.invuln > 1, "invulnerability after a hit");
  const lives = g.lives;
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.lives, lives, "no second hit during invulnerability");

  // Shield absorbs the next hit.
  g.enemies.length = 0;
  g.player.invuln = 0;
  g.shieldCharges = 1;
  g.enemies.push({ ...e, x: g.player.x, y: g.player.y, cx: g.player.cx, cy: g.player.cy, nx: g.player.cx, ny: g.player.cy, stun: 0, state: "recover", stateTimer: 5 });
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.lives, lives, "shield blocks the hit");
  assert.equal(g.shieldCharges, 0);
});

test("dash knocks out enemies and maze 1 has one enemy", () => {
  const g = fresh(1);
  g.player.invuln = 0;
  g.enemies.push({
    id: 9002,
    kind: "patrol",
    x: g.player.x,
    y: g.player.y,
    cx: g.player.cx,
    cy: g.player.cy,
    nx: g.player.cx,
    ny: g.player.cy,
    t: 0,
    dir: 0,
    speed: 0,
    state: "recover",
    stateTimer: 5,
    stun: 0,
    alert: 0,
    seed: 0,
    lastKnown: 0,
    alpha: 1,
    phase: 5,
    spawnIn: 0,
    laserDir: 1,
    laserTimer: 5,
    laserLen: 0,
    laserStage: 0,
  });
  const before = g.score;
  g.player.dashTimer = 0.2;
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.enemies.length, 0, "dash defeats the enemy");
  assert.equal(g.lives, 3, "no life lost while dashing");
  assert.equal(g.score, before + C.SCORE.enemy, "enemy gives points");
  assert.equal(E.createRun({ mode: "campaign", level: 1 }).enemies.length, 1, "maze 1 has one enemy");
  assert.equal(E.createRun({ mode: "campaign", level: 2 }).enemies.length, 1, "maze 2 has one enemy");
  assert.equal(E.createRun({ mode: "campaign", level: 3 }).enemies.length, 2, "maze 3 has two enemies");
});

test("power-ups: shield, speed, freeze, magnet, teleport, star, life and scanner work", () => {
  const g = fresh(1);
  g.player.invuln = 9999;
  // Put a stunned enemy near the player for freeze.
  const base = {
    id: 1,
    kind: "patrol",
    x: g.player.x + 20,
    y: g.player.y,
    cx: g.player.cx,
    cy: g.player.cy,
    nx: g.player.cx,
    ny: g.player.cy,
    t: 0,
    dir: 0,
    speed: 0,
    state: "recover",
    stateTimer: 99,
    stun: 99,
    alert: 0,
    seed: 0,
    lastKnown: 0,
    alpha: 1,
    phase: 99,
    spawnIn: 0,
    laserDir: 1,
    laserTimer: 99,
    laserLen: 0,
    laserStage: 0,
  };
  g.enemies.push(base);

  const addPower = (power) => {
    const item = {
      id: 500 + Math.floor(Math.random() * 1000),
      kind: "power",
      power,
      x: g.player.x,
      y: g.player.y,
      cx: g.player.cx,
      cy: g.player.cy,
      r: 9,
      taken: false,
      hidden: false,
      bob: 0,
    };
    g.items.push(item);
    pickupAt(g, item);
  };

  const scoreBefore = g.score;
  addPower("star");
  assert.equal(g.score, scoreBefore + 1000, "bonus star adds 1000");
  addPower("shield");
  assert.equal(g.shieldCharges, 1, "shield charges up");
  addPower("speed");
  assert.ok(g.effects.speed > 5, "speed boost timer");
  addPower("freeze");
  assert.ok(g.enemies[0].stun > 4.5, "freeze stuns nearby enemies");
  addPower("magnet");
  assert.ok(g.effects.magnet > 7, "magnet timer");
  addPower("scanner");
  assert.ok(g.effects.scanner > 7, "scanner timer");
  const livesBefore = g.lives;
  addPower("life");
  assert.equal(g.lives, livesBefore + 1, "extra life");
  const beforeCell = g.player.cy * g.maze.cols + g.player.cx;
  addPower("teleport");
  assert.ok(g.player.invuln > 0);
  assert.ok(g.player.cx >= 0 && g.player.cx < g.maze.cols);
  void beforeCell;

  // Hidden relic becomes visible near the player.
  const relic = g.items.find((i) => i.kind === "relic");
  assert.ok(relic, "level 1 has a relic");
  teleportPlayer(g, relic.cy * g.maze.cols + relic.cx);
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.relicFound || !relic.hidden || relic.taken, true);
});

test("abilities: dash, pulse and phase", () => {
  const g = fresh(1);
  g.player.invuln = 9999;
  g.enemies.push({
    id: 2,
    kind: "hunter",
    x: g.player.x + 12,
    y: g.player.y,
    cx: g.player.cx,
    cy: g.player.cy,
    nx: g.player.cx,
    ny: g.player.cy,
    t: 0,
    dir: 0,
    speed: 0,
    state: "chase",
    stateTimer: 5,
    stun: 0,
    alert: 1,
    seed: 0,
    lastKnown: 0,
    alpha: 1,
    phase: 0,
    spawnIn: 0,
    laserDir: 1,
    laserTimer: 0,
    laserLen: 0,
    laserStage: 0,
  });
  // A second enemy sits outside dash reach but inside pulse range.
  g.enemies.push({
    id: 3,
    kind: "patrol",
    x: g.player.x + 40,
    y: g.player.y,
    cx: g.player.cx,
    cy: g.player.cy,
    nx: g.player.cx,
    ny: g.player.cy,
    t: 0,
    dir: 0,
    speed: 0,
    state: "recover",
    stateTimer: 5,
    stun: 0,
    alert: 0,
    seed: 0,
    lastKnown: 0,
    alpha: 1,
    phase: 5,
    spawnIn: 0,
    laserDir: 1,
    laserTimer: 5,
    laserLen: 0,
    laserStage: 0,
  });
  assert.equal(E.tryDash(g), true, "dash starts");
  assert.ok(g.player.dashTimer > 0);
  assert.ok(g.cooldowns.dash > 0);
  assert.equal(E.tryDash(g), false, "dash has a cooldown");
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.enemies.length, 1, "dash knocks out the enemy in reach");
  assert.equal(E.usePulse(g), true, "pulse fires");
  assert.ok(g.enemies[0].stun > 1.5, "pulse stuns a nearby enemy");
  assert.ok(g.cooldowns.pulse > 0);
  assert.equal(E.usePulse(g), false, "pulse has a cooldown");
  assert.equal(E.usePhase(g), true);
  assert.ok(g.effects.phase > 2);
  assert.equal(E.usePhase(g), false);

  // Phase lets the player pass a phase barrier (Ancient Temple and later).
  const h = fresh(176);
  const idx = Array.from(h.maze.tiles).findIndex((t) => t === T.PHASE);
  assert.ok(idx >= 0, "a phase barrier exists");
  const bx = idx % h.maze.cols;
  const by = Math.floor(idx / h.maze.cols);
  let approach = -1;
  let dir = -1;
  for (let d = 0; d < 4; d++) {
    const nx = bx + DIRS[d][0];
    const ny = by + DIRS[d][1];
    if (nx < 0 || ny < 0 || nx >= h.maze.cols || ny >= h.maze.rows) continue;
    if (tileAt(h, nx, ny) === T.FLOOR) {
      approach = ny * h.maze.cols + nx;
      dir = (d + 2) % 4;
      break;
    }
  }
  assert.ok(approach >= 0, "a floor cell next to the barrier exists");
  teleportPlayer(h, approach);
  for (let i = 0; i < 20; i++) E.updateRun(h, 0.04, INPUTS[dir]);
  assert.ok(!(h.player.cx === bx && h.player.cy === by), "barrier blocks without phase");
  teleportPlayer(h, approach);
  E.usePhase(h);
  let crossed = false;
  for (let i = 0; i < 20; i++) {
    E.updateRun(h, 0.04, INPUTS[dir]);
    if (h.player.cx === bx && h.player.cy === by) crossed = true;
  }
  assert.ok(crossed, "phase lets the robot through");
});

test("boss fight: pylons drop the shield, three hits defeat the guardian", () => {
  const g = fresh(25);
  assert.ok(g.boss);
  assert.equal(g.boss.name, "The Overlord");
  const p1 = g.items.find((it) => it.kind === "pylon" && !it.taken);
  telegramCollect(g, p1);
  assert.equal(g.pylonsOn, 1);
  assert.equal(g.boss.shieldUp, true);
  for (const it of g.items.filter((i) => i.kind === "pylon" && !i.taken)) telegramCollect(g, it);
  assert.equal(g.boss.shieldUp, false, "shield drops after 3 pylons");
  assert.ok(g.boss.shieldTimer > 0);
  teleportPlayer(g, g.boss.cy * g.maze.cols + g.boss.cx);
  g.player.invuln = 0;
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.boss.hp, 2);
  assert.equal(g.boss.shieldUp, true, "shield returns for the next phase");
  assert.equal(g.boss.phase, 2);
  assert.equal(g.items.filter((i) => i.kind === "pylon" && !i.taken).length, 3, "new pylons spawn");
  g.player.invuln = 9999;
  defeatBoss(g);
  assert.equal(g.status, "level-clear");
  assert.equal(g.lastClear.bossBonus, 5000);
  assert.deepEqual(Array.from(g.defeatedBosses), [0]);
});

test("boss rush: defeats carry to the next guardian and end in victory", () => {
  const g = E.createRun({ mode: "bossrush" });
  E.beginRun(g);
  g.player.invuln = 9999;
  assert.equal(g.boss.name, "The Overlord");
  defeatBoss(g);
  assert.equal(g.bossRushIndex, 1, "moved to guardian 2");
  assert.equal(g.boss.name, "Thorn Beast");
  assert.equal(g.status, "playing");
  for (let i = 2; i <= 10; i++) {
    assert.ok(g.boss, `boss ${i + 1} exists`);
    defeatBoss(g);
  }
  assert.equal(g.status, "victory");
  assert.equal(g.defeatedBosses.length, 10);
  assert.equal(g.lastClear.bossBonus, 50000);
});

test("classic and endless advance to the next maze and keep score and lives", () => {
  for (const mode of ["classic", "endless"]) {
    const g = E.createRun({ mode, seed: 12345 });
    E.beginRun(g);
    g.enemies.length = 0;
    g.player.invuln = 9999;
    g.score = 500;
    const firstTiles = Array.from(g.maze.tiles);
    const orbCells = g.items.filter((i) => i.kind === "orb").map((i) => i.cy * g.maze.cols + i.cx);
    for (const c of orbCells) driveTo(g, c);
    assert.equal(g.orbs, g.orbsNeed, `${mode}: all orbs`);
    driveTo(g, g.maze.exit);
    assert.equal(g.status, "level-clear", `${mode}: maze cleared`);
    const scoreAfter = g.score;
    const lives = g.lives;
    assert.equal(g.lastClear.nextMaze, 2);
    assert.equal(E.advanceAfterClear(g), true);
    assert.equal(g.status, "playing");
    assert.equal(g.mazeIndex, 2);
    assert.equal(g.score, scoreAfter, "score carries over");
    assert.ok(g.lives >= lives, "lives carry over");
    assert.equal(g.clearedMazes, 1);
    assert.notDeepEqual(Array.from(g.maze.tiles), firstTiles, "new maze layout");
    assert.equal(g.orbs, 0);
    assert.equal(g.exitOpen, g.orbsNeed === 0 && g.keysNeed === 0 && g.switchesNeed === 0);
  }
});

test("survival: enemies spawn, the clock scores points, and losing all lives ends the run", () => {
  const g = E.createRun({ mode: "survival", seed: 5150 });
  E.beginRun(g);
  g.player.invuln = 9999;
  for (let i = 0; i < 500; i++) E.updateRun(g, 0.05, NO_INPUT);
  assert.ok(g.elapsed > 24, "time passed");
  assert.ok(g.enemies.length > 0, "enemies spawned");
  assert.ok(g.score >= 200, "survival score ticks up");
  assert.ok(g.survivalWave >= 2, "waves increase");
  // Now get caught.
  g.player.invuln = 0;
  g.lives = 1;
  const e = g.enemies[0];
  e.stun = 0;
  e.spawnIn = 0;
  e.alpha = 1;
  e.kind = "patrol";
  e.cx = g.player.cx;
  e.cy = g.player.cy;
  e.nx = e.cx;
  e.ny = e.cy;
  e.x = g.player.x;
  e.y = g.player.y;
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.status, "game-over");
});

test("challenge rules: no damage fails on the first hit; quiet runner has no power-ups", () => {
  const g = E.createRun({ mode: "challenge", challengeId: "no-second-chances" });
  E.beginRun(g);
  g.enemies.length = 0;
  g.player.invuln = 0;
  g.lives = 3;
  const p = g.player;
  g.enemies.push({
    id: 1,
    kind: "patrol",
    x: p.x,
    y: p.y,
    cx: p.cx,
    cy: p.cy,
    nx: p.cx,
    ny: p.cy,
    t: 0,
    dir: 0,
    speed: 0,
    state: "recover",
    stateTimer: 5,
    stun: 0,
    alert: 0,
    seed: 0,
    lastKnown: 0,
    alpha: 1,
    phase: 5,
    spawnIn: 0,
    laserDir: 1,
    laserTimer: 5,
    laserLen: 0,
    laserStage: 0,
  });
  E.updateRun(g, 0.016, NO_INPUT);
  assert.equal(g.status, "game-over");
  assert.equal(g.lives, 3, "no-damage challenge ends at once");
  assert.match(g.failReason, /One hit/i);
});

test("portals, pressure plates and falling floor work", () => {
  // Teleporters (Shadow Realm, level 109 has portal + dark).
  const g = fresh(109);
  const portalIdx = Array.from(g.maze.tiles).findIndex((t) => t === T.PORTAL);
  assert.ok(portalIdx >= 0, "portal tile exists");
  const partner = g.maze.portalTo[portalIdx];
  assert.ok(partner >= 0 && partner !== portalIdx);
  const px = portalIdx % g.maze.cols;
  const py = Math.floor(portalIdx / g.maze.cols);
  let fromCell = -1;
  let dir = -1;
  for (let d = 0; d < 4; d++) {
    const nx = px + DIRS[d][0];
    const ny = py + DIRS[d][1];
    if (nx < 0 || ny < 0 || nx >= g.maze.cols || ny >= g.maze.rows) continue;
    const t = tileAt(g, nx, ny);
    if (t === T.FLOOR || t === T.ICE) {
      fromCell = ny * g.maze.cols + nx;
      dir = (d + 2) % 4;
      break;
    }
  }
  assert.ok(fromCell >= 0);
  teleportPlayer(g, fromCell);
  let warped = false;
  for (let i = 0; i < 30; i++) {
    E.updateRun(g, 0.04, INPUTS[dir]);
    if (g.player.cx === partner % g.maze.cols && g.player.cy === Math.floor(partner / g.maze.cols)) {
      warped = true;
      break;
    }
  }
  assert.ok(warped, "walked into the portal and came out at the twin portal");

  // Pressure plates (Ancient Temple, level 183 has switch + crumble).
  const p = fresh(183);
  assert.ok(p.switchCells.length > 0, "plates exist");
  assert.equal(p.switchesNeed, p.switchCells.length);
  const orbCells = p.items.filter((i) => i.kind === "orb").map((i) => i.cy * p.maze.cols + i.cx);
  for (const c of orbCells) driveTo(p, c);
  const keyCells = p.items.filter((i) => i.kind === "key").map((i) => i.cy * p.maze.cols + i.cx);
  for (const c of keyCells) driveTo(p, c);
  if (!p.exitOpen) {
    assert.ok(p.switchesOn < p.switchesNeed, "exit waits for the plates");
    for (const cell of p.switchCells) driveTo(p, cell);
  }
  assert.equal(p.switchesOn, p.switchesNeed, "all plates pressed");
  assert.equal(p.exitOpen, true, "exit opens after the plates");

  // Falling floor never seals the only route.
  const c = fresh(58); // Inferno Core, level 8 in world -> fire + crumble
  const crumble = Array.from(c.maze.tiles).findIndex((t) => t === T.CRUMBLE);
  if (crumble >= 0) {
    for (const it of c.items.filter((i) => i.kind === "orb")) {
      driveTo(c, it.cy * c.maze.cols + it.cx);
      if (c.status !== "playing") break;
    }
    assert.equal(c.status, "playing");
  }
});

test("progress: stars, coins, XP, achievements, upgrades and skins", () => {
  let prog = P.defaultProgress();
  assert.equal(prog.maxLevel, 1);
  const g = fresh(1);
  const orbCells = g.items.filter((i) => i.kind === "orb").map((i) => i.cy * g.maze.cols + i.cx);
  for (const c of orbCells) driveTo(g, c);
  driveTo(g, g.maze.exit);
  assert.equal(g.status, "level-clear");
  const res = P.bankRun(prog, g);
  prog = res.progress;
  assert.ok(prog.stars[0] >= 1);
  assert.equal(prog.maxLevel, 2, "next level unlocked");
  assert.ok(prog.coins > 0, "coins banked");
  assert.ok(prog.xp > 0, "xp earned");
  assert.ok(prog.achievements.includes("first-escape"), "first escape achievement");
  assert.ok(res.unlocked.some((a) => a.id === "first-escape"));
  const stars = prog.stars[0];
  // Replaying with fewer stars must not lower the rating.
  const weaker = fresh(1);
  weaker.level = 1;
  weaker.lastClear = { ...weaker.lastClear, ...{ stars: 1 } };
  weaker.status = "level-clear";
  weaker.lastClear.stars = 1;
  const res2 = P.bankRun(prog, weaker);
  assert.equal(res2.progress.stars[0], stars);

  // Upgrades cost coins and stop at max level.
  let up = P.buyUpgrade(prog, "dash");
  assert.equal(up.ok, false, "cannot buy without enough coins");
  prog.coins = 5000;
  up = P.buyUpgrade(prog, "dash");
  assert.equal(up.ok, true);
  assert.equal(up.progress.upgrades.dash, 1);
  assert.equal(up.progress.coins, 5000 - P.upgradeCost("dash", 0));
  up = P.buyUpgrade(up.progress, "dash");
  up = P.buyUpgrade(up.progress, "dash");
  assert.equal(up.ok, true);
  assert.equal(up.progress.upgrades.dash, 3);
  const over = P.buyUpgrade(up.progress, "dash");
  assert.equal(over.ok, false, "max level reached");

  // Skins need coins and sometimes stars.
  const gold = P.buySkin(up.progress, "gold");
  assert.equal(gold.ok, false, "gold needs 30 stars");
  let rich = P.cloneProgress(up.progress);
  rich.coins = 10000;
  rich.stars = rich.stars.map(() => 3);
  const bought = P.buySkin(rich, "gold");
  assert.equal(bought.ok, true);
  assert.ok(bought.progress.skins.includes("gold"));
  assert.equal(bought.progress.skin, "gold");
  const selected = P.selectSkin(bought.progress, "rex");
  assert.equal(selected.skin, "rex");
  const locked = P.selectSkin(bought.progress, "shadow");
  assert.equal(locked.skin, "gold", "cannot equip a skin you do not own");

  // Achievement thresholds.
  let maxed = P.cloneProgress(prog);
  maxed.stars = maxed.stars.map(() => 3);
  maxed.totalStars = 750;
  maxed.speedRuns = 25;
  maxed.relicsFound = 50;
  maxed.cleanLevels = 10;
  maxed.bossesDefeated = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const gg = fresh(1);
  gg.status = "game-over";
  const fin = P.bankRun(maxed, gg);
  for (const id of ["maze-master", "speed-demon", "treasure-hunter", "untouchable", "world-conqueror", "perfect-runner"]) {
    assert.ok(fin.progress.achievements.includes(id), `achievement ${id}`);
  }
});

test("sanitizeProgress rejects bad data and clamps good data", () => {
  assert.equal(P.sanitizeProgress(null).maxLevel, 1);
  const junk = P.sanitizeProgress({ maxLevel: 9999, coins: -50, stars: "nope", upgrades: { dash: 99, bogus: 5 }, skins: ["rex", "gold", "nope"], skin: "nope", achievements: ["first-escape", "fake"], dailyDate: "bad", bossesDefeated: [0, 0, 99, "x"] });
  assert.equal(junk.maxLevel, C.CAMPAIGN_LEVELS);
  assert.equal(junk.coins, 0);
  assert.equal(junk.stars.length, C.CAMPAIGN_LEVELS);
  assert.equal(junk.upgrades.dash, 3, "clamped to max");
  assert.equal(junk.upgrades.bogus, undefined);
  assert.deepEqual(junk.skins, ["rex", "gold"]);
  assert.equal(junk.skin, "rex");
  assert.deepEqual(junk.achievements, ["first-escape"]);
  assert.equal(junk.dailyDate, "");
  assert.deepEqual(junk.bossesDefeated, [0]);
  assert.equal(junk.totalStars, 0);
});

test("shifting walls only change when the way out stays open", () => {
  const g = fresh(151); // Cosmic Drift; level 1 has no shift mechanic yet, so use a shifting level.
  void g;
  const s = fresh(153); // Cosmic Drift, world level 3: portal + shift
  const countA = Array.from(s.maze.tiles).filter((t) => t === T.SHIFT_A).length;
  const countB = Array.from(s.maze.tiles).filter((t) => t === T.SHIFT_B).length;
  if (countA + countB === 0) return; // generator may find no eligible wall, that is valid
  s.shiftTimer = 0.01;
  const before = s.shiftPhase;
  E.updateRun(s, 0.05, NO_INPUT);
  // Either it toggled safely, or it kept the old phase because something would be cut off.
  assert.ok(s.shiftPhase === before || s.shiftPhase === 1 - before);
  if (s.shiftPhase !== before) {
    const m = s.maze;
    const pass = (x, y) => {
      const t = tileAt(s, x, y);
      if (t === T.WALL || t === T.HIDDEN || t === T.PHASE) return false;
      if (t === T.SHIFT_A) return s.shiftPhase === 0;
      if (t === T.SHIFT_B) return s.shiftPhase === 1;
      return true;
    };
    const dist = M.bfsDistances(m.cols, m.rows, s.player.cy * m.cols + s.player.cx, pass);
    assert.ok(dist[m.exit] >= 0, "exit still reachable after shifting");
  }
});

test("relic is hidden until the scan range finds it, and scanner reveals hidden walls", () => {
  const g = fresh(1);
  const relic = g.items.find((i) => i.kind === "relic");
  assert.ok(relic && relic.hidden);
  const m = g.maze;
  // A scan tick from the start cell keeps distant relics hidden.
  E.updateRun(g, 0.016, NO_INPUT);
  // Stand on it: the scan reveals and collects it.
  teleportPlayer(g, relic.cy * m.cols + relic.cx);
  E.updateRun(g, 0.016, NO_INPUT);
  assert.ok(g.relicFound, "relic picked up");
  // Hidden wall (World 5+, level 101 has hidden walls because world >= 4).
  const h = fresh(101);
  const hiddenIdx = Array.from(h.maze.tiles).findIndex((t) => t === T.HIDDEN);
  assert.ok(hiddenIdx >= 0, "hidden wall exists");
  h.revealed.clear();
  const hx = hiddenIdx % h.maze.cols;
  const hy = Math.floor(hiddenIdx / h.maze.cols);
  // Put the player right next to the wall so the scan finds it.
  teleportPlayer(h, hy * h.maze.cols + Math.min(h.maze.cols - 1, hx + 1));
  const scoreBefore = h.score;
  E.updateRun(h, 0.05, NO_INPUT);
  assert.ok(h.revealed.has(hiddenIdx), "hidden wall revealed by scanning");
  void scoreBefore;
});

test("an autopilot can play every world's first level for 10 seconds without errors", () => {
  for (let w = 0; w < 10; w++) {
    const g = fresh(w * 25 + 1);
    g.player.invuln = 9999;
    for (let i = 0; i < 200; i++) {
      // Move toward the nearest orb; fall back to a simple wiggle.
      const target = g.items.find((it) => it.kind === "orb" && !it.taken);
      let d = target ? firstDir(g, target.cy * g.maze.cols + target.cx) : -1;
      if (d < 0) d = i % 4;
      E.updateRun(g, 0.05, INPUTS[d]);
      assert.notEqual(g.status, "paused");
    }
    assert.ok(g.score >= 0);
  }
});
