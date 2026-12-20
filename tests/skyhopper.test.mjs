import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../node_modules/.cache/skyhopper");
const C = require(path.join(dir, "content.js"));
const L = require(path.join(dir, "levels.js"));
const E = require(path.join(dir, "engine.js"));
const P = require(path.join(dir, "progress.js"));
const G = require(path.join(dir, "ghost.js"));
const GP = require(path.join(dir, "gamepad.js"));
const { T, TILE, PHYS } = C;
const NO_INPUT = { left: false, right: false, jump: false };
const RIGHT = { left: false, right: true, jump: false };
const RIGHT_JUMP = { left: false, right: true, jump: true };

/* ------------------------------ test helpers ------------------------------ */

function fresh(level, opts = {}) {
  const g = E.createRun({ mode: opts.mode ?? "campaign", level });
  E.beginRun(g);
  if (!opts.keepEnemies) g.enemies.length = 0;
  g.player.invuln = opts.invuln ?? 0;
  if (!opts.keepTimer) g.timeLeft = 9999;
  return g;
}

function step(g, input, frames = 1, dt = 1 / 60) {
  for (let i = 0; i < frames; i++) E.updateRun(g, dt, input);
}

function place(g, x, y, vx = 0, vy = 0) {
  const p = g.player;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.onGround = false;
  p.coyote = 0;
}

function boxTile(gOrLevel, tx, ty) {
  return L.tileAtLevel(gOrLevel.level ?? gOrLevel, tx, ty);
}

/** Simple bot: runs right and jumps over pits, walls, spikes and enemies. */
function botInput(g, mem) {
  const p = g.player;
  const inp = { left: false, right: true, jump: false };
  if (g.status !== "playing" || p.dead) {
    mem.held = false;
    return inp;
  }
  const feet = p.y + p.h;
  const tile = (px, py) => boxTile(g, Math.floor(px / TILE), Math.floor(py / TILE));
  let want = false;
  let floorSoon = false;
  for (let d = 2; d <= 30; d += 6) {
    for (const dy of [4, 20, 40]) {
      const t = tile(p.x + p.w + d, feet + dy);
      if (C.isSolid(t) || t === T.PLATFORM) floorSoon = true;
    }
  }
  if (p.onGround && !floorSoon) want = true;
  for (let y = p.y + 2; y <= feet - 6; y += 8) {
    if (C.isSolid(tile(p.x + p.w + 4, y))) want = want || p.onGround;
  }
  for (let d = 4; d <= 40; d += 6) {
    if (tile(p.x + p.w + d, feet - 10) === T.SPIKES) want = want || p.onGround;
  }
  for (const e of g.enemies) {
    if (e.state !== "alive" || e.kind === "boss") continue;
    const gap = e.x - e.w / 2 - (p.x + p.w);
    const level = Math.abs(e.y - e.h - (p.y + p.h)) < 56;
    if (gap > -20 && gap < (e.kind === "spiky" ? 60 : 58) && level) want = want || p.onGround;
  }
  if (!p.onGround) {
    mem.held = true;
    inp.jump = true;
  } else if (mem.held) {
    mem.held = false;
  } else if (want) {
    mem.held = true;
    inp.jump = true;
  }
  return inp;
}

/* --------------------------------- levels --------------------------------- */

test("all 41 stages (40 levels + Final Castle) build with valid geometry and goals on solid ground", () => {
  assert.equal(C.LEVEL_COUNT, 49);
  assert.equal(C.LEVELS.length, 49);
  assert.equal(C.WORLD_COUNT, 8);
  assert.equal(C.WORLDS.length, 8);
  assert.equal(C.LEVELS_PER_WORLD, 5);
  assert.equal(C.STANDARD_LEVELS, 40);
  assert.equal(C.CASTLE_LEVEL, 41);
  assert.equal(C.BONUS_LEVEL_START, 42);
  assert.equal(C.BONUS_LEVEL_COUNT, 8);
  assert.equal(C.TOTAL_STARS, 123);
  assert.equal(C.LEVELS.filter((m) => m.bonus).length, 8, "8 hidden bonus rooms");
  assert.equal(C.LEVELS.filter((m) => m.boss).length, 8, "8 boss levels");
  assert.equal(C.LEVELS.filter((m) => m.castle).length, 1, "1 Final Castle");
  assert.deepEqual(
    C.LEVELS.filter((m) => m.boss).map((m) => m.id),
    [5, 10, 15, 20, 25, 30, 35, 40],
    "each world ends with a boss"
  );
  const seen = new Set();
  for (let id = 1; id <= C.CASTLE_LEVEL; id++) {
    const level = L.getLevel(id);
    assert.equal(level.id, id);
    assert.equal(level.rows, C.ROWS);
    assert.equal(level.tiles.length, level.cols * level.rows);
    assert.ok(level.cols >= 140, `level ${id} has enough room`);
    assert.equal(seen.has(level.name), false, "level names are unique");
    seen.add(level.name);
    // Start and goal stand on solid ground.
    const startTx = Math.floor(level.startX / TILE);
    const startTy = Math.floor(level.startY / TILE);
    assert.ok(C.isSolid(boxTile(level, startTx, startTy)), `level ${id} start has a floor`);
    const goalTx = Math.floor(level.goalX / TILE);
    const goalTy = Math.floor(level.goalBaseY / TILE);
    assert.ok(C.isSolid(boxTile(level, goalTx, goalTy)), `level ${id} goal has a floor`);
    // Solid floor from the flag to the right end, so the exit run never falls into a pit.
    for (let tx = goalTx; tx < level.cols; tx++) {
      let solid = false;
      for (let ty = goalTy; ty < level.rows; ty++) {
        if (C.isSolid(boxTile(level, tx, ty))) solid = true;
      }
      assert.ok(solid, `stage ${id} has floor at column ${tx} after the flag`);
    }
    assert.ok(level.coinTotal >= 20, `level ${id} has coins`);
    assert.equal(level.coins.length, level.coinTotal);
    for (const c of level.coins) {
      assert.ok(c.x > TILE && c.x < level.width - TILE, "coin inside the level");
      assert.ok(c.y > TILE && c.y < level.height, "coin above the bottom");
    }
    // No collectable sits on or past the flag: Pip clears the stage when he touches it.
    const goalCol = Math.floor(level.goalX / TILE);
    assert.equal(level.warpZone, false, `stage ${id} is a main stage`);
    for (const c of [...level.coins, ...level.bigCoins]) {
      assert.ok(Math.floor(c.x / TILE) < goalCol, `stage ${id} has no collectable on or past the flag`);
    }
    for (const cp of level.checkpoints) {
      const tx = Math.floor(cp.x / TILE);
      const ty = Math.floor(cp.y / TILE);
      assert.ok(C.isSolid(boxTile(level, tx, ty)), `level ${id} checkpoint has a floor`);
    }
    // Pits are at most 4 tiles wide so every gap is inside the jump envelope.
    let run = 0;
    for (let x = 0; x <= level.cols; x++) {
      let floor = false;
      for (let y = 0; y < level.rows; y++) {
        const t = boxTile(level, x, y);
        if (t === T.GROUND || t === T.STONE || t === T.PLATFORM || t === T.BRICK) floor = true;
      }
      if (x >= 2 && x <= level.cols - 2 && !floor) {
        run += 1;
        assert.ok(run <= 4, `level ${id} has a gap of ${run} tiles near column ${x}`);
      } else run = 0;
    }
    // Enemies stand on something, except flyers and bosses.
    const bosses = level.enemies.filter((e) => e.kind === "boss");
    if (level.boss) {
      assert.equal(bosses.length, 1, `level ${id} has one boss`);
      assert.ok(level.arena, `level ${id} has a boss arena`);
      assert.ok(level.arena.left < level.goalX, "arena is before the flag");
    } else {
      assert.equal(bosses.length, 0, `level ${id} is not a boss level`);
      assert.equal(level.arena, null);
    }
    for (const e of level.enemies) {
      if (e.kind === "flyer" || e.kind === "boss") continue;
      const tx = Math.floor(e.x / TILE);
      const ty = Math.floor(e.y / TILE);
      assert.ok(L.supportAt(level, tx, ty), `level ${id} ${e.kind} at ${tx},${ty} stands on a tile`);
    }
  }
});

test("all 8 hidden bonus rooms are small, safe coin vaults with a return pipe", () => {
  for (let id = C.BONUS_LEVEL_START; id < C.BONUS_LEVEL_START + C.BONUS_LEVEL_COUNT; id++) {
    const m = C.levelMeta(id);
    const level = L.getLevel(id);
    assert.equal(m.bonus, true, `stage ${id} is a bonus room`);
    assert.equal(m.boss, false);
    assert.equal(m.world, id - C.BONUS_LEVEL_START, "one bonus room per world");
    assert.equal(m.index, 0);
    assert.equal(level.goalX < 0, true, "a bonus room has no flag");
    assert.ok(level.coinTotal >= 20, `bonus room ${id} has plenty of coins`);
    assert.equal(level.enemies.length, 0, "no enemies in a bonus room");
    assert.equal(level.bigCoins.length, 0, "no Star Coin in a bonus room");
    // A full solid floor with no pits and no spikes.
    for (let x = 0; x < level.cols; x++) {
      assert.ok(C.isSolid(boxTile(level, x, C.GROUND_ROW)), `bonus room ${id} has a solid floor at ${x}`);
      for (let y = 0; y < C.GROUND_ROW; y++) {
        assert.notEqual(boxTile(level, x, y), T.SPIKES, `bonus room ${id} has no spikes at ${x},${y}`);
      }
    }
    for (const c of level.coins) {
      const tx = Math.floor(c.x / TILE);
      const ty = Math.floor(c.y / TILE);
      assert.equal(C.isSolid(boxTile(level, tx, ty)), false, `bonus room ${id} coin ${tx},${ty} is in open air`);
    }
    // Exactly one warp: the return pipe to the main level.
    assert.equal(level.warps.length, 1, `bonus room ${id} has one return pipe`);
    const wp = level.warps[0];
    assert.equal(wp.toLevel, -1, `bonus room ${id} pipe returns to the main level`);
    assert.equal(boxTile(level, wp.fromTx, wp.fromTy), T.PIPE_TL);
    assert.equal(boxTile(level, wp.fromTx + 1, wp.fromTy), T.PIPE_TR);
    // The parent stage has a hidden door to this room and the matching exit pipe.
    const parentId = 4 + m.world * 5;
    const parent = L.getLevel(parentId);
    const door = parent.warps.find((w) => w.toLevel === id);
    assert.ok(door, `stage ${parentId} has the hidden pipe to bonus room ${id}`);
    assert.equal(boxTile(parent, door.fromTx, door.fromTy), T.PIPE_TL);
    assert.ok(
      parent.warpExits.some((e) => e.tx === wp.toTx && e.ty === wp.toTy),
      `stage ${parentId} marks the bonus exit pipe`
    );
    assert.equal(boxTile(parent, wp.toTx, wp.toTy), T.PIPE_TL, `stage ${parentId} has the exit pipe`);
  }
});

test("boss arenas are flat ground with no platforms, spikes or blocks", () => {
  for (const id of [5, 10, 15, 20, 25, 30, 35, 40]) {
    const level = L.getLevel(id);
    assert.ok(level.arena, `level ${id} has an arena`);
    const boss = level.enemies.find((e) => e.kind === "boss");
    assert.ok(boss, `level ${id} has a boss`);
    const left = level.arena.left;
    const right = level.arena.right;
    // The boss is clamped to arena.left..arena.right, so it must spawn inside.
    assert.ok(boss.x - 36 >= left && boss.x + 36 <= right, `level ${id} boss spawns inside its arena`);
    for (let tx = Math.floor(left / TILE); tx < Math.ceil(right / TILE); tx++) {
      for (let ty = 0; ty < C.GROUND_ROW; ty++) {
        const t = boxTile(level, tx, ty);
        assert.ok(
          t !== T.PLATFORM && t !== T.SPIKES && !C.isSolid(t),
          `level ${id} arena column ${tx} row ${ty} is open air, so the boss cannot land on anything (found tile ${t})`
        );
      }
      for (const ty of [C.GROUND_ROW, C.GROUND_ROW + 1]) {
        assert.ok(C.isSolid(boxTile(level, tx, ty)), `level ${id} arena column ${tx} has solid ground`);
      }
    }
  }
});

test("the first levels are gentle and later levels add enemies", () => {
  const l1 = L.getLevel(1);
  const l2 = L.getLevel(2);
  const l18 = L.getLevel(18);
  assert.ok(l1.enemies.length <= 5, "level 1 has only a few enemies");
  assert.equal(l1.enemies[0].kind, "walker", "the first enemy is a simple walker");
  assert.ok(l2.enemies.length <= 11);
  assert.ok(l18.enemies.length >= 8, "level 18 is busier");
  assert.ok(l18.enemies.length > l1.enemies.length);
  assert.equal(l1.boss, false);
  assert.equal(L.getLevel(5).boss, true);
  assert.equal(L.getLevel(20).boss, true);
  assert.equal(L.getLevel(20).enemies.find((e) => e.kind === "boss").hp, 4);
  assert.equal(L.getLevel(40).enemies.find((e) => e.kind === "boss").hp, 5);
  assert.equal(L.getLevel(40).enemies.find((e) => e.kind === "boss").bossName, "Cosmic Emperor");
  assert.equal(L.getLevel(5).enemies.find((e) => e.kind === "boss").bossName, "Bramble Brute");
  assert.equal(L.getLevel(C.CASTLE_LEVEL).boss, false, "the Final Castle is a course, not a boss level");
});

/* --------------------------------- physics -------------------------------- */

test("jump height, jump cut and run speed match the level design", () => {
  const g = fresh(1);
  const p = g.player;
  // Full jump.
  step(g, { left: false, right: false, jump: true });
  assert.ok(p.vy < 0, "jump starts");
  let minY = p.y;
  for (let i = 0; i < 90; i++) {
    E.updateRun(g, 1 / 60, { left: false, right: false, jump: true });
    minY = Math.min(minY, p.y);
  }
  const fullHeight = p.onGround ? g.spawnY - PLAYER_SMALL_H() - minY : 0;
  assert.ok(fullHeight >= 100 && fullHeight <= 115, `full jump height is about 3.3 tiles (got ${fullHeight})`);
  // Tapped jump is lower.
  const g2 = fresh(1);
  const p2 = g2.player;
  step(g2, { left: false, right: false, jump: true }, 3);
  step(g2, { left: false, right: false, jump: false }, 1);
  let minY2 = p2.y;
  for (let i = 0; i < 80; i++) {
    E.updateRun(g2, 1 / 60, { left: false, right: false, jump: false });
    minY2 = Math.min(minY2, p2.y);
  }
  const shortHeight = g2.spawnY - PLAYER_SMALL_H() - minY2;
  assert.ok(shortHeight < fullHeight * 0.65, `short hop (${shortHeight}) is much lower than a full jump`);
});

function PLAYER_SMALL_H() {
  return C.PLAYER_SMALL.h;
}

test("a full running jump crosses a 4-tile gap", () => {
  const g = fresh(1);
  const p = g.player;
  g.enemies.length = 0;
  // Clear the level so only flat ground is used: place the player on a fresh platform.
  p.x = 100;
  p.y = 480 - p.h;
  p.onGround = true;
  p.vx = PHYS.runSpeed;
  step(g, RIGHT_JUMP, 1);
  let landedX = 0;
  for (let i = 0; i < 120; i++) {
    E.updateRun(g, 1 / 60, RIGHT_JUMP);
    if (p.onGround) {
      landedX = p.x;
      break;
    }
  }
  assert.ok(landedX > 100 + 128, `jump covers at least a 4-tile gap (travelled ${(landedX - 100).toFixed(0)}px)`);
});

test("pits cost a life, respawn works and running out of lives ends the run", () => {
  const g = fresh(1);
  g.lives = 3;
  const p = g.player;
  place(g, 800, g.level.height + 60, 0, 200);
  step(g, NO_INPUT, 1);
  assert.equal(p.dead, true, "falling into a pit kills the player");
  assert.equal(g.lives, 2);
  assert.equal(g.failReason, "Fell into a pit");
  // After the death animation the player respawns with a short shield.
  step(g, NO_INPUT, 90);
  assert.equal(p.dead, false, "player respawns");
  assert.equal(g.status, "playing");
  assert.ok(p.invuln > 1, "respawn shield is active");
  // Lose the last two lives.
  for (let n = 0; n < 2; n++) {
    p.invuln = 0;
    place(g, 800, g.level.height + 60, 0, 200);
    step(g, NO_INPUT, 1);
    step(g, NO_INPUT, 90);
  }
  assert.equal(g.lives, 0);
  assert.equal(g.status, "game-over");
});

test("coins stay with Pip through a death and respawn", () => {
  const g = fresh(1);
  g.lives = 3;
  const coin = g.coinsState.find((c) => !c.taken);
  assert.ok(coin);
  place(g, coin.x - g.player.w / 2, coin.y - g.player.h / 2, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.coins, 1);
  assert.equal(coin.taken, true);
  const scoreBefore = g.score;
  // Fall into a pit and let the death animation finish.
  place(g, 800, g.level.height + 60, 0, 200);
  step(g, NO_INPUT, 1);
  assert.equal(g.player.dead, true);
  assert.equal(g.coins, 1, "coins are kept while Pip is dead");
  step(g, NO_INPUT, 90);
  assert.equal(g.player.dead, false, "Pip respawns");
  assert.equal(g.coins, 1, "collected coins stay after respawn");
  assert.ok(g.score >= scoreBefore, "score from coins stays too");
  assert.equal(coin.taken, true, "a collected coin does not come back to the level");
  assert.ok(g.coinsState.some((c) => !c.taken), "coins not collected yet are still in the level");
});

test("the timer ends a life when it reaches zero", () => {
  const g = E.createRun({ mode: "campaign", level: 1 });
  E.beginRun(g);
  g.enemies.length = 0;
  g.timeLeft = 0.02;
  step(g, NO_INPUT, 3);
  assert.equal(g.player.dead, true);
  assert.equal(g.failReason, "Time up!");
  assert.equal(g.lives, C.MAX_LIVES - 1);
});

/* --------------------------------- blocks --------------------------------- */

test("question blocks give coins or a power berry, and big Pip breaks bricks", () => {
  const g = fresh(1);
  const p = g.player;
  // Level 1 has a coin block at column 11, row 11.
  p.x = 11 * TILE + 5;
  p.y = 12 * TILE + 8 - p.h;
  p.vy = -200;
  step(g, { left: false, right: false, jump: true }, 1);
  assert.equal(boxTile(g, 11, 11), T.USED, "coin block becomes a used block");
  assert.equal(g.coins, 1);
  assert.equal(g.score, C.SCORE.coin);
  assert.equal(g.pops.length, 1, "a coin pops out");
  assert.equal(g.sfx.includes("coin"), true);

  // Power block at column 41, row 11.
  p.x = 41 * TILE + 5;
  p.y = 12 * TILE + 8 - p.h;
  p.vy = -200;
  g.prevJump = true;
  step(g, { left: false, right: false, jump: true }, 1);
  assert.equal(boxTile(g, 41, 11), T.USED);
  assert.equal(g.items.length, 1, "a berry appears");
  assert.equal(g.items[0].state, "emerging");
  // Let it rise, then walk into it.
  step(g, NO_INPUT, 40);
  const berry = g.items[0];
  assert.ok(berry && berry.state === "active", "berry starts moving");
  place(g, berry.x, berry.y - 4, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(p.big, true, "Pip grows big");
  assert.equal(p.h, C.PLAYER_BIG.h);
  assert.equal(g.items.length, 0);
  assert.equal(g.score, C.SCORE.coin + C.SCORE.berry);

  // Big Pip breaks a brick from below (brick at column 10, row 11).
  p.x = 10 * TILE + 5;
  p.y = 12 * TILE + 10 - p.h;
  p.vy = -200;
  step(g, { left: false, right: false, jump: true }, 1);
  assert.equal(boxTile(g, 10, 11), T.EMPTY, "brick breaks for big Pip");
  assert.ok(g.score >= C.SCORE.coin + C.SCORE.berry + C.SCORE.brick);

  // A new run gets fresh blocks.
  const g2 = E.createRun({ mode: "campaign", level: 1 });
  assert.equal(boxTile(g2, 11, 11), T.QCOIN, "blocks reset for the next run");
  assert.equal(boxTile(g2, 10, 11), T.BRICK);
});

/* -------------------------------- enemies --------------------------------- */

test("stomping a walker knocks it out, bounces Pip and builds a combo", () => {
  const g = E.createRun({ mode: "campaign", level: 1 });
  E.beginRun(g);
  g.timeLeft = 999;
  const p = g.player;
  const walker = g.enemies.find((e) => e.kind === "walker");
  assert.ok(walker, "level 1 has a walker");
  // Drop onto the walker from above.
  place(g, walker.x - p.w / 2, walker.y - walker.h - p.h - 4, 0, 250);
  step(g, NO_INPUT, 2);
  assert.equal(walker.state, "squashed", "walker is knocked out");
  assert.ok(p.vy < 0, "Pip bounces up");
  assert.equal(g.score, C.SCORE.stomp);
  assert.equal(g.enemiesDefeated, 1);
  assert.equal(g.combo, 1);
  assert.equal(g.lives, C.MAX_LIVES, "a stomp does not hurt Pip");
});

test("a second stomp in one chain doubles the points", () => {
  const g = fresh(1, { keepEnemies: true });
  const p = g.player;
  const walker = g.enemies[0];
  // First stomp.
  place(g, walker.x - p.w / 2, walker.y - walker.h - p.h - 4, 0, 250);
  step(g, NO_INPUT, 2);
  assert.equal(g.combo, 1);
  const first = g.score;
  // Second target.
  const extra = { ...walker, id: 99, kind: "walker", state: "alive", x: walker.x + 120, y: 480, w: 26, h: 24, hp: 0 };
  g.enemies.push(extra);
  place(g, extra.x - p.w / 2, extra.y - extra.h - p.h - 4, 0, 250);
  step(g, NO_INPUT, 2);
  assert.equal(extra.state, "squashed");
  assert.equal(g.combo, 2);
  assert.equal(g.score - first, C.SCORE.stomp * 2);
});

test("spikeback hurts small Pip and only shrinks big Pip", () => {
  const g = fresh(2, { keepEnemies: true });
  const p = g.player;
  const spiky = g.enemies.find((e) => e.kind === "spiky");
  assert.ok(spiky, "level 2 has a spikeback");
  // Side hit on big Pip.
  p.big = true;
  p.w = C.PLAYER_BIG.w;
  p.h = C.PLAYER_BIG.h;
  place(g, spiky.x - p.w, spiky.y - p.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.lives, C.MAX_LIVES, "big Pip keeps his life");
  assert.equal(p.big, false, "big Pip shrinks");
  assert.ok(p.invuln > 1, "Pip gets a short shield");
  assert.equal(g.hitsTaken, 1);
  // Stomping a spiky still hurts.
  p.invuln = 0;
  place(g, spiky.x - p.w / 2, spiky.y - spiky.h - p.h - 4, 0, 250);
  step(g, NO_INPUT, 2);
  assert.equal(p.dead, true, "small Pip is knocked out");
  assert.equal(spiky.state, "alive", "spikeback cannot be stomped");
});

test("big Pip takes one extra hit, but a pit still costs a life", () => {
  const g = fresh(1, { keepEnemies: true });
  const p = g.player;
  const walker = g.enemies.find((e) => e.kind === "walker");
  g.lives = 3;
  p.invuln = 0;
  // Small Pip loses a life in a pit.
  place(g, 800, g.level.height + 60, 0, 200);
  step(g, NO_INPUT, 1);
  assert.equal(g.lives, 2, "small Pip loses a life");
  step(g, NO_INPUT, 90);
  assert.equal(p.dead, false, "Pip respawns");
  // Big Pip survives an enemy hit and shrinks instead.
  p.big = true;
  p.w = C.PLAYER_BIG.w;
  p.h = C.PLAYER_BIG.h;
  p.invuln = 0;
  place(g, walker.x - walker.w / 2 - p.w + 8, walker.y - p.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.lives, 2, "big Pip does not lose a life from an enemy hit");
  assert.equal(p.big, false, "big Pip shrinks");
  assert.ok(p.invuln > 1, "Pip gets a short shield after the hit");
  assert.equal(g.hitsTaken, 1);
  // A pit ignores size and still costs a life.
  p.invuln = 0;
  p.big = true;
  p.w = C.PLAYER_BIG.w;
  p.h = C.PLAYER_BIG.h;
  place(g, 800, g.level.height + 60, 0, 200);
  step(g, NO_INPUT, 1);
  assert.equal(g.lives, 1, "a pit costs a life even when Pip is big");
});

test("an autopilot clears level 1 and earns at least two stars", () => {
  const g = E.createRun({ mode: "campaign", level: 1 });
  E.beginRun(g);
  const mem = { held: false };
  let t = 0;
  while (g.status === "playing" && t < 90) {
    E.updateRun(g, 1 / 60, botInput(g, mem));
    t += 1 / 60;
  }
  assert.equal(g.status, "clear", `bot cleared level 1 (status ${g.status}, x ${g.player.x.toFixed(0)})`);
  assert.ok(g.lastClear, "clear info exists");
  assert.ok(g.lastClear.stars >= 2, "fast clear earns at least two stars");
  assert.ok(g.lastClear.nextLevel === 2);
  assert.ok(g.score > 2000);
  assert.equal(g.sfx.includes("clear"), true);
});

/* ------------------------------- checkpoints ------------------------------ */

test("checkpoints move the respawn point", () => {
  const g = fresh(1);
  const p = g.player;
  const cp = g.checkpoints[0];
  assert.ok(cp, "level 1 has a checkpoint");
  place(g, cp.x - 5, cp.y - p.h, 0, 0);
  step(g, NO_INPUT, 2);
  assert.equal(cp.taken, true);
  assert.equal(g.spawnX, cp.x);
  assert.equal(g.spawnY, cp.y);
  assert.equal(g.sfx.includes("checkpoint"), true);
  // Lose a life and confirm the respawn position.
  p.invuln = 0;
  place(g, 400, g.level.height + 60, 0, 200);
  step(g, NO_INPUT, 1);
  step(g, NO_INPUT, 90);
  assert.equal(Math.abs(p.x + p.w / 2 - cp.x) < 1, true, "respawn at the checkpoint");
  assert.equal(p.y + p.h, cp.y);
});

/* ------------------------------- goal & boss ------------------------------ */

test("touching the flag clears the level, scores it and unlocks the next one", () => {
  const g = E.createRun({ mode: "campaign", level: 2 });
  E.beginRun(g);
  g.enemies.length = 0;
  g.timeLeft = 100;
  const p = g.player;
  const level = g.level;
  place(g, level.goalX - p.w / 2, level.goalBaseY - p.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.status, "clear");
  const lc = g.lastClear;
  assert.ok(lc);
  assert.equal(lc.levelId, 2);
  assert.equal(lc.nextLevel, 3);
  assert.ok(lc.timeBonus > 900, "time bonus counts the time left");
  assert.equal(lc.stars, 1 + Number(lc.timeBeat) + Number(lc.coinGoal));
  assert.equal(g.sfx.includes("clear"), true);
  // Valid stars: par and coins both met → 3.
  const h = E.createRun({ mode: "campaign", level: 2 });
  E.beginRun(h);
  h.enemies.length = 0;
  h.timeLeft = 999;
  h.time = 10;
  for (const c of h.coinsState) c.taken = true;
  h.coins = h.level.coinTotal;
  const hp = h.player;
  place(h, h.level.goalX - hp.w / 2, h.level.goalBaseY - hp.h, 0, 0);
  step(h, NO_INPUT, 1);
  assert.equal(h.lastClear.stars, 3, "fast clear with enough coins earns three stars");
});

test("Time Attack records a time but no stars, and the Final Castle wins the campaign", () => {
  const g = E.createRun({ mode: "time", level: 1 });
  E.beginRun(g);
  g.enemies.length = 0;
  place(g, g.level.goalX - 11, g.level.goalBaseY - g.player.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.status, "clear");
  assert.equal(g.lastClear.stars, 0);

  // World 8 boss (level 40) unlocks the Final Castle (41), not a bonus room.
  const lastBoss = E.createRun({ mode: "campaign", level: 40 });
  E.beginRun(lastBoss);
  for (const e of lastBoss.enemies) if (e.kind === "boss") e.state = "dead";
  lastBoss.bossDefeated = true;
  lastBoss.timeLeft = 100;
  place(lastBoss, lastBoss.level.goalX - 11, lastBoss.level.goalBaseY - lastBoss.player.h, 0, 0);
  step(lastBoss, NO_INPUT, 1);
  assert.equal(lastBoss.status, "clear");
  assert.equal(lastBoss.lastClear.nextLevel, C.CASTLE_LEVEL, "the Final Castle comes after level 40");

  const win = E.createRun({ mode: "campaign", level: C.CASTLE_LEVEL });
  E.beginRun(win);
  win.enemies.length = 0;
  win.timeLeft = 100;
  place(win, win.level.goalX - 11, win.level.goalBaseY - win.player.h, 0, 0);
  step(win, NO_INPUT, 1);
  assert.equal(win.status, "victory");
  assert.equal(win.lastClear.won, true);
  assert.equal(win.lastClear.nextLevel, null);
  assert.equal(win.sfx.includes("victory"), true);
});

test("the boss gate holds the flag shut until the boss takes all its hits", () => {
  const g = E.createRun({ mode: "campaign", level: 5 });
  E.beginRun(g);
  g.timeLeft = 999;
  const p = g.player;
  const boss = g.enemies.find((e) => e.kind === "boss");
  assert.ok(boss, "level 5 has a boss");
  assert.equal(boss.hp, 3);
  // Touching the flag early does nothing.
  place(g, g.level.goalX - p.w / 2, g.level.goalBaseY - p.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.status, "playing", "the gate blocks the flag");
  // Side hit hurts.
  p.invuln = 0;
  place(g, boss.x - boss.w / 2 - p.w + 8, boss.y - p.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.lives, C.MAX_LIVES - 1, "touching the boss from the side costs a life");
  step(g, NO_INPUT, 90);
  // Now stomp it three times.
  const liveBoss = g.enemies.find((e) => e.kind === "boss");
  liveBoss.x = liveBoss.arenaLeft + 40;
  for (let hit = 0; hit < 3; hit++) {
    liveBoss.hurt = 0;
    liveBoss.vy = 0;
    liveBoss.onGround = true;
    p.invuln = 0;
    p.dead = false;
    place(g, liveBoss.x - p.w / 2, liveBoss.y - liveBoss.h - p.h - 4, 0, 260);
    step(g, NO_INPUT, 2);
    assert.equal(liveBoss.hp, 2 - hit, `boss loses one hit (${hit + 1})`);
  }
  assert.equal(liveBoss.state, "dead");
  assert.equal(g.bossDefeated, true);
  assert.ok(g.score >= C.SCORE.bossHit * 2 + C.SCORE.bossDown);
  assert.equal(g.sfx.includes("bossDown"), true);
  // The flag now clears the level.
  place(g, g.level.goalX - p.w / 2, g.level.goalBaseY - p.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.status, "clear", "flag opens after the boss is down");
  assert.equal(g.lastClear.bossDefeated, true);
});

test("flyers move without gravity and hoppers hop toward Pip", () => {
  const g = fresh(3, { keepEnemies: true });
  const flyer = g.enemies.find((e) => e.kind === "flyer");
  const hopper = g.enemies.find((e) => e.kind === "hopper");
  assert.ok(flyer && hopper);
  const fx = flyer.x;
  const fy = flyer.y;
  const hy = hopper.y;
  step(g, NO_INPUT, 12);
  assert.notEqual(flyer.x, fx, "flyer follows its path");
  assert.ok(Math.abs(flyer.y - fy) < 32, "flyer stays near its path");
  assert.ok(hopper.y < hy || hopper.vy < 0 || hopper.y === hy, "hopper stays on its ground");
  // Move Pip near the hopper so it hops toward him.
  const p = g.player;
  place(g, hopper.x - 100, 480 - p.h, 0, 0);
  p.invuln = 999;
  let hopped = false;
  for (let i = 0; i < 120; i++) {
    E.updateRun(g, 1 / 60, NO_INPUT);
    if (hopper.vy < 0) hopped = true;
  }
  assert.equal(hopped, true, "hopper jumps when Pip is close");
});

/* --------------------------------- progress ------------------------------- */

test("banking a clear saves stars, bests, unlocks the next level and awards achievements", () => {
  let prog = P.defaultProgress();
  const g = E.createRun({ mode: "campaign", level: 1 });
  E.beginRun(g);
  g.enemies.length = 0;
  g.timeLeft = 100;
  g.time = 20;
  g.coins = Math.ceil(g.level.coinTotal * 0.7);
  g.score = g.coins * C.SCORE.coin;
  place(g, g.level.goalX - 11, g.level.goalBaseY - g.player.h, 0, 0);
  step(g, NO_INPUT, 1);
  const info = g.lastClear;
  assert.equal(info.stars, 3);
  const result = P.bankClear(prog, { mode: "campaign", levelId: 1, coins: g.coins, enemiesDefeated: g.enemiesDefeated }, info);
  prog = result.progress;
  assert.equal(prog.maxLevel, 2);
  assert.equal(result.unlockedNext, true);
  assert.equal(prog.stars[0], 3);
  assert.equal(prog.cleared[0], true);
  assert.equal(prog.bestScore[0], info.score);
  assert.equal(prog.bestTime[0], info.time);
  assert.equal(prog.coins, g.coins);
  assert.equal(result.newBestScore, true);
  assert.equal(result.newBestTime, true);
  assert.ok(prog.achievements.includes("first-steps"));
  assert.ok(prog.achievements.includes("clean-run"));
  assert.ok(prog.achievements.includes("speed-runner"));
  // A worse clear does not lower stars, bests or unlock anything new.
  const worse = P.bankClear(prog, { mode: "campaign", levelId: 1, coins: 0, enemiesDefeated: 0 }, { ...info, score: 1, time: 99, stars: 1, bossDefeated: false });
  assert.equal(worse.progress.stars[0], 3);
  assert.equal(worse.progress.bestScore[0], info.score);
  assert.equal(worse.progress.bestTime[0], info.time);
  assert.equal(worse.newBestScore, false);
  assert.equal(worse.newBestTime, false);

  // Time Attack does not unlock levels but records a best time.
  const timeRun = E.createRun({ mode: "time", level: 1 });
  E.beginRun(timeRun);
  timeRun.enemies.length = 0;
  place(timeRun, timeRun.level.goalX - 11, timeRun.level.goalBaseY - timeRun.player.h, 0, 0);
  step(timeRun, NO_INPUT, 1);
  const tRes = P.bankClear(P.defaultProgress(), { mode: "time", levelId: 1, coins: 3, enemiesDefeated: 0 }, timeRun.lastClear);
  assert.equal(tRes.progress.maxLevel, 1);
  assert.equal(tRes.progress.cleared[0], true);
  assert.ok(tRes.progress.bestTime[0] > 0);
  assert.equal(tRes.progress.stars[0], 0);
});

test("boss clears count bosses, and skins unlock with stars", () => {
  let prog = P.defaultProgress();
  const g = E.createRun({ mode: "campaign", level: 5 });
  E.beginRun(g);
  g.enemies.length = 0;
  g.bossDefeated = true;
  g.time = 20;
  g.timeLeft = 100;
  place(g, g.level.goalX - 11, g.level.goalBaseY - g.player.h, 0, 0);
  step(g, NO_INPUT, 1);
  const res = P.bankClear(prog, { mode: "campaign", levelId: 5, coins: 10, enemiesDefeated: 4 }, g.lastClear);
  prog = res.progress;
  assert.equal(prog.bossesBeaten, 1);
  assert.ok(prog.achievements.includes("boss-breaker"));
  assert.equal(prog.maxLevel, 6);
  // Skins need stars.
  assert.equal(P.skinList(prog).find((r) => r.def.id === "ember").owned, false, "Ember needs 9 stars");
  assert.equal(P.selectSkin(prog, "ember").skin, C.STARTER_SKIN, "cannot equip a locked skin");
  prog.stars = prog.stars.map(() => 3);
  const refreshed = P.refreshSkins(prog);
  assert.ok(refreshed.progress.skins.includes("ember"));
  assert.ok(refreshed.progress.skins.includes("royal"), "78 stars unlock Royal");
  assert.equal(refreshed.unlocked.length, 5, "all five star skins unlock at once");
  assert.equal(P.selectSkin(refreshed.progress, "royal").skin, "royal");
  assert.ok(refreshed.progress.achievements.includes("star-collector") === false, "achievements come from bankClear");
});

test("bankCoins adds coins at once, without changing the old profile", () => {
  const p0 = P.defaultProgress();
  const p1 = P.bankCoins(p0, 7);
  assert.equal(p1.coins, 7);
  assert.equal(p0.coins, 0, "the old profile is not changed");
  assert.equal(P.bankCoins(p1, 3).coins, 10);
  assert.equal(P.bankCoins(p1, 2.6).coins, 10, "fractions round to the nearest coin");
  assert.equal(P.bankCoins(p1, 0), p1);
  assert.equal(P.bankCoins(p1, -5), p1);
  assert.equal(P.bankCoins(p1, Number.NaN), p1);
});

test("sanitizeProgress rejects junk and clamps values", () => {
  const base = P.sanitizeProgress(null);
  assert.equal(base.maxLevel, 1);
  assert.equal(base.stars.length, C.LEVEL_COUNT);
  assert.equal(base.skin, C.STARTER_SKIN);
  const junk = P.sanitizeProgress({
    maxLevel: 999,
    stars: [9, -2, 2, "x"],
    bestScore: [500000000, -4],
    bestTime: [-2, 12.5],
    cleared: [true, "yes", false],
    coins: -20,
    totalScore: "nope",
    runs: -1,
    skins: ["pip", "royal", "bogus"],
    skin: "bogus",
    achievements: ["first-steps", "fake", "first-steps"],
  });
  assert.equal(junk.maxLevel, C.CASTLE_LEVEL, "maxLevel never goes past the Final Castle");
  assert.equal(junk.stars[0], 3);
  assert.equal(junk.stars[1], 0);
  assert.equal(junk.stars[2], 2);
  assert.equal(junk.bestScore[0], 100000000);
  assert.equal(junk.bestScore[1], 0);
  assert.equal(junk.bestTime[0], 0);
  assert.equal(junk.bestTime[1], 12.5);
  assert.equal(junk.cleared[0], true);
  assert.equal(junk.cleared[1], false);
  assert.equal(junk.coins, 0);
  assert.equal(junk.totalScore, 0);
  assert.equal(junk.runs, 0);
  assert.deepEqual(junk.skins, ["pip", "royal"]);
  assert.equal(junk.skin, "pip");
  assert.deepEqual(junk.achievements, ["first-steps"]);
  assert.equal(P.totalStars(junk), 5);
});

test("a failed run still banks coins and enemy count without touching stars", () => {
  const prog = P.bankRun(P.defaultProgress(), { coins: 7, enemiesDefeated: 2 });
  assert.equal(prog.coins, 7);
  assert.equal(prog.enemiesDefeated, 2);
  assert.equal(prog.runs, 1);
  assert.equal(prog.maxLevel, 1);
  assert.equal(P.totalStars(prog), 0);
  assert.equal(P.levelsByWorld().length, 8, "8 worlds");
  assert.equal(P.levelsByWorld()[0].levels.length, 5, "5 levels per world");
  assert.equal(P.levelsByWorld().every((g) => g.levels.every((m) => !m.bonus && !m.castle)), true);
});

test("a cleared stage starts with an intro card and ends with Pip running off the screen", () => {
  for (let id = 1; id <= C.CASTLE_LEVEL; id++) {
    const g = E.createRun({ mode: "campaign", level: id });
    E.beginRun(g);
    assert.ok(g.introTimer > 0, `level ${id} shows the intro card`);
    g.introTimer = 0;
    const level = g.level;
    // Keep only the boss on boss levels, beaten, so the gate is open.
    g.enemies = g.enemies.filter((e) => e.kind === "boss");
    for (const e of g.enemies) e.state = "dead";
    g.bossDefeated = true;
    g.timeLeft = 100;
    const p = g.player;
    place(g, level.goalX - p.w / 2, level.goalBaseY - p.h, 0, 0);
    step(g, NO_INPUT, 1);
    assert.equal(g.status, id === C.CASTLE_LEVEL ? "victory" : "clear", `stage ${id} clears`);
    assert.ok(g.exitTimer > 0, `level ${id} starts the flag-exit run`);
    const score = g.score;
    const lc = g.lastClear;
    let frames = 0;
    while (g.exitTimer > 0 && frames < 600) {
      E.updateRun(g, 1 / 60, NO_INPUT);
      frames += 1;
    }
    assert.equal(g.exitTimer, 0, `level ${id} exit finishes`);
    assert.ok(p.x >= g.cameraX + C.VIEW_W, `level ${id}: Pip ran off the right side of the screen`);
    assert.ok(frames < 240, `level ${id} exit takes under 4 seconds`);
    assert.equal(g.score, score, "the exit run does not change the score");
    assert.equal(g.lastClear, lc, "clear info stays the same");
  }
});

/* ------------------------ star coins, difficulty, flag --------------------- */

test("every scored stage hides one reachable Star Coin, and collecting it scores it", () => {
  for (let id = 1; id <= C.CASTLE_LEVEL; id++) {
    const level = L.getLevel(id);
    assert.equal(level.bigCoins.length, 1, `level ${id} has one Star Coin`);
    const sc = level.bigCoins[0];
    const tx = Math.floor(sc.x / TILE);
    const ty = Math.floor(sc.y / TILE);
    const t = L.tileAtLevel(level, tx, ty);
    assert.equal(C.isSolid(t), false, `level ${id} Star Coin is not inside a block`);
    assert.notEqual(t, T.SPIKES, `level ${id} Star Coin is not on spikes`);
    // A floor or platform within jump reach sits right below or beside it.
    let support = false;
    for (let dy = 1; dy <= 3 && !support; dy++) {
      for (let dx = -2; dx <= 2 && !support; dx++) {
        if (L.supportAt(level, tx + dx, ty + dy)) support = true;
      }
    }
    assert.ok(support, `level ${id} Star Coin is within jump reach of a floor or platform`);
    assert.equal(
      level.coins.some((c) => Math.floor(c.x / TILE) === tx && Math.floor(c.y / TILE) === ty),
      false,
      `level ${id} Star Coin does not overlap a normal coin`
    );
  }
  const g = E.createRun({ mode: "campaign", level: 1 });
  E.beginRun(g);
  g.enemies.length = 0;
  g.timeLeft = 100;
  assert.equal(g.bigCoins, 0);
  const sc = g.bigCoinsState[0];
  const before = g.score;
  place(g, sc.x - g.player.w / 2, sc.y - g.player.h / 2, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.bigCoins, 1);
  assert.equal(sc.taken, true);
  assert.equal(g.score, before + C.SCORE.bigCoin);
  assert.equal(g.sfx.includes("starCoin"), true);
  assert.equal(g.coins, 1 - 1, "a Star Coin does not count as a normal coin");
});

test("easy mode gives more lives and time, and big Pip is not knocked back", () => {
  const normal = E.createRun({ mode: "campaign", level: 1 });
  const easy = E.createRun({ mode: "campaign", level: 1, difficulty: "easy" });
  assert.equal(normal.lives, C.MAX_LIVES);
  assert.equal(easy.lives, 5);
  assert.ok(easy.timeLimit > normal.timeLimit, "easy mode adds time");
  assert.equal(normal.timeLimit, normal.level.timeLimit, "normal mode keeps the level time limit");
  // Spike tiles on level 2 sit at columns 85 and 86 on row 14.
  for (const difficulty of ["normal", "easy"]) {
    const g = E.createRun({ mode: "campaign", level: 2, difficulty });
    E.beginRun(g);
    g.enemies.length = 0;
    const p = g.player;
    p.big = true;
    p.w = C.PLAYER_BIG.w;
    p.h = C.PLAYER_BIG.h;
    p.y -= C.PLAYER_BIG.h - C.PLAYER_SMALL.h;
    place(g, 85 * TILE + 8, 14 * TILE - p.h + 8, 0, 0);
    step(g, NO_INPUT, 1);
    assert.equal(g.hitsTaken, 1, `${difficulty}: the spike hit counts`);
    assert.equal(p.big, false, `${difficulty}: big Pip shrinks`);
    assert.ok(p.invuln > 1, `${difficulty}: invulnerable time after a hit`);
    if (difficulty === "easy") assert.equal(p.vx, 0, "easy mode: no knockback");
    else assert.ok(Math.abs(p.vx) > 100, "normal mode: Pip is knocked back");
  }
});

test("the flag drops while Pip leaves, then rises behind the popup", () => {
  const g = E.createRun({ mode: "campaign", level: 2 });
  E.beginRun(g);
  g.enemies.length = 0;
  g.timeLeft = 100;
  place(g, g.level.goalX - g.player.w / 2, g.level.goalBaseY - g.player.h, 0, 0);
  // Put the camera where it would be in real play, so the exit run is on screen.
  g.cameraX = Math.max(0, Math.min(g.level.width - C.VIEW_W, g.player.x + g.player.w / 2 - C.VIEW_W * 0.4));
  step(g, NO_INPUT, 1);
  assert.equal(g.status, "clear");
  assert.equal(g.flagDrop, 0, "the flag starts at the top");
  step(g, NO_INPUT, 30);
  assert.ok(g.flagDrop > 0.9, "the flag slides down while Pip runs off");
  while (g.exitTimer > 0) E.updateRun(g, 1 / 60, NO_INPUT);
  assert.equal(g.flagDrop, 1);
  E.updateRun(g, 1 / 60, NO_INPUT);
  E.updateRun(g, 1 / 60, NO_INPUT);
  assert.ok(g.flagDrop < 1, "the flag rises again after the exit run");
  for (let i = 0; i < 60; i++) E.updateRun(g, 1 / 60, NO_INPUT);
  assert.equal(g.flagDrop, 0, "the flag is back at the top");
  assert.equal(g.status, "clear", "the status stays clear while the flag rises");
});

test("boss clears can show a world-clear card before the next level card", () => {
  const g = E.createRun({ mode: "campaign", level: 5, worldClear: "Meadow March" });
  assert.equal(g.worldClear, "Meadow March");
  E.beginRun(g);
  assert.ok(g.worldClearTimer > 0, "the world-clear card shows first");
  assert.ok(g.introTimer > 0, "the level card follows it");
  assert.equal(E.createRun({ mode: "campaign", level: 5 }).worldClear, "");
  assert.equal(E.createRun({ mode: "campaign", level: 5 }).worldClearTimer, 0);
});

/* ------------------------------- warp pipes -------------------------------- */

test("every level has warp pipes, and every warp lands on top of a real pipe", () => {
  for (let id = 1; id <= C.LEVEL_COUNT; id++) {
    const level = L.getLevel(id);
    assert.ok(level.warps.length >= 1, `stage ${id} has at least one warp pipe`);
    const seen = new Set();
    const checkPipe = (tx, ty, tag) => {
      assert.equal(boxTile(level, tx, ty), T.PIPE_TL, `stage ${id} warp ${tag} pipe lip at ${tx},${ty}`);
      assert.equal(boxTile(level, tx + 1, ty), T.PIPE_TR, `stage ${id} warp ${tag} pipe is two tiles wide`);
      // Two open tiles stand above the pipe lip, so Pip fits when he lands.
      assert.equal(boxTile(level, tx, ty - 1), T.EMPTY, `stage ${id} warp ${tag} pipe has open air above it`);
      assert.equal(boxTile(level, tx + 1, ty - 1), T.EMPTY, `stage ${id} warp ${tag} pipe has open air above it`);
      // The pipe stands on something solid.
      const below = boxTile(level, tx, ty + 2);
      assert.ok(C.isSolid(below) || below === T.PLATFORM, `stage ${id} warp ${tag} pipe at ${tx},${ty} rests on a floor`);
      if (level.arena) {
        assert.ok(tx * TILE < level.arena.left || tx * TILE > level.arena.right, `stage ${id} warp ${tag} stays out of the boss arena`);
      }
    };
    for (const wp of level.warps) {
      assert.equal(wp.toLevel === undefined || wp.toLevel === 0, false, `stage ${id} warp has a target level`);
      assert.notEqual(`${wp.fromTx},${wp.fromTy}`, `${wp.toTx},${wp.toTy}`, `stage ${id} warp goes somewhere else`);
      if (wp.toLevel > 0) {
        checkPipe(wp.fromTx, wp.fromTy, "entry");
        if (L.isWarpZone(wp.toLevel)) {
          // A normal warp pipe: it lands on its exit pipe in this stage.
          checkPipe(wp.toTx, wp.toTy, "exit");
          assert.ok(
            level.warpExits.some((e) => e.tx === wp.toTx && e.ty === wp.toTy),
            `stage ${id} marks its warp exit pipe at ${wp.toTx},${wp.toTy}`
          );
          const zone = L.getLevel(wp.toLevel);
          assert.equal(zone.warpZone, true, `stage ${id} warp leads to a warp zone`);
          assert.equal(zone.world, level.world, `stage ${id} warp zone shares the world`);
        } else {
          assert.equal(C.levelMeta(wp.toLevel).bonus, true, `stage ${id} warp leads to a bonus room`);
          assert.ok(level.warpExits.length >= 1, `stage ${id} marks its bonus exit pipe`);
        }
        for (const e of level.warpExits) {
          assert.equal(boxTile(level, e.tx, e.ty), T.PIPE_TL, `stage ${id} exit pipe at ${e.tx},${e.ty}`);
          assert.equal(boxTile(level, e.tx + 1, e.ty), T.PIPE_TR);
          assert.equal(boxTile(level, e.tx, e.ty - 1), T.EMPTY, `stage ${id} exit pipe has open air above it`);
        }
      } else {
        assert.equal(wp.toLevel, -1, `stage ${id} only uses known warp kinds`);
        assert.ok(level.bonus || level.warpZone, `stage ${id}: return pipes live in bonus rooms and warp zones`);
        checkPipe(wp.fromTx, wp.fromTy, "return");
      }
      assert.equal(seen.has(`${wp.fromTx},${wp.fromTy}`), false, `stage ${id} warp entries are unique`);
      seen.add(`${wp.fromTx},${wp.fromTy}`);
    }
  }
});

test("pressing Down on a warp pipe drops Pip into a warp zone, and its return pipe puts him out at the exit pipe", () => {
  const g = fresh(1);
  const level = g.level;
  const wp = level.warps[0];
  const p = g.player;
  assert.equal(L.isWarpZone(wp.toLevel), true, "level 1's pipe leads to a warp zone");
  place(g, (wp.fromTx + 1) * TILE - p.w / 2, wp.fromTy * TILE - p.h, 0, 0);
  p.onGround = true;
  g.prevDown = true;
  // Moving neither left, right nor jumping, and no Down: nothing happens.
  step(g, { left: false, right: false, jump: false }, 1);
  assert.equal(p.x + p.w / 2, (wp.fromTx + 1) * TILE, "standing still on the pipe rim does not warp");
  // Hold Down on the rim: Pip drops into the warp zone for this pipe.
  step(g, { left: false, right: false, jump: false, down: true }, 1);
  assert.equal(g.levelId, wp.toLevel, "Pip is in the warp zone for this pipe");
  assert.equal(g.level.warpZone, true, "the sub-level is a warp zone");
  assert.equal(g.level.bonus, false, "a warp zone is not a bonus room");
  assert.equal(g.bonusId, 0, "a warp zone does not count as a bonus room");
  assert.equal(g.level.world, level.world, "the zone uses the world of its stage");
  assert.ok(g.parent, "the main level is saved for the way back");
  assert.equal(g.enemies.length, 0, "warp zones have no enemies");
  assert.equal(g.sfx.includes("warp"), true, "the warp plays its sound");
  // Collect treasure inside the zone by walking right.
  step(g, RIGHT, 90);
  const got = g.coins;
  assert.ok(got >= 10, `Pip picks up warp zone coins (got ${got})`);
  // Press Down on the return pipe inside the zone.
  const ret = g.level.warps.find((w) => w.toLevel === -1);
  g.prevDown = false;
  place(g, (ret.fromTx + 1) * TILE - p.w / 2, ret.fromTy * TILE - p.h, 0, 0);
  p.onGround = true;
  step(g, { left: false, right: false, jump: false, down: true }, 1);
  assert.equal(g.levelId, 1, "Pip is back in the main level");
  assert.equal(g.bonusId, 0);
  assert.equal(g.parent, null);
  assert.equal(Math.round(p.x + p.w / 2), (wp.toTx + 1) * TILE, "Pip lands centred on the exit pipe");
  assert.equal(p.y + p.h, wp.toTy * TILE, "Pip stands on the exit pipe lip");
  assert.equal(p.onGround, true);
  assert.equal(p.vx, 0);
  assert.equal(p.vy, 0);
  assert.equal(g.coins, got, "warp zone coins stay in the bag");
  // Holding Down on the exit pipe (no warp entry there) does nothing.
  const before = p.y;
  step(g, { left: false, right: false, jump: false, down: true }, 3);
  assert.equal(p.y, before, "no warp entry on the exit pipe");
  // Cameras follow Pip to the exit pipe.
  assert.ok(g.cameraX > 0, "the camera moved to the exit pipe");
});

test("every warp pipe leads to its own safe warp zone full of treasure, with a return pipe", () => {
  const zoneIds = new Set();
  for (let id = 1; id <= C.CASTLE_LEVEL; id++) {
    const level = L.getLevel(id);
    for (const wp of level.warps) {
      if (!L.isWarpZone(wp.toLevel)) continue;
      assert.equal(zoneIds.has(wp.toLevel), false, `zone ${wp.toLevel} belongs to only one pipe`);
      zoneIds.add(wp.toLevel);
      const zone = L.getLevel(wp.toLevel);
      assert.equal(zone.warpZone, true, `zone ${zone.id} is a warp zone`);
      assert.equal(zone.id, wp.toLevel);
      assert.equal(zone.world, level.world, `zone ${zone.id} uses its stage's world`);
      assert.equal(L.warpZoneStage(zone.id), id, `zone ${zone.id} points back at its stage`);
      assert.equal(zone.goalX < 0, true, `zone ${zone.id} has no flag`);
      assert.ok(zone.coinTotal >= 30, `zone ${zone.id} has a pile of treasure`);
      assert.equal(zone.enemies.length, 0, `zone ${zone.id} has no enemies`);
      assert.equal(zone.bigCoins.length, 0);
      assert.ok(
        C.isSolid(boxTile(zone, Math.floor(zone.startX / TILE), Math.floor(zone.startY / TILE))),
        `zone ${zone.id} start has a floor`
      );
      // Solid floor, no spikes, and walls on both sides.
      for (let x = 0; x < zone.cols; x++) {
        assert.ok(C.isSolid(boxTile(zone, x, C.GROUND_ROW)), `zone ${zone.id} has a solid floor at ${x}`);
        for (let y = 0; y < C.GROUND_ROW; y++) {
          assert.notEqual(boxTile(zone, x, y), T.SPIKES, `zone ${zone.id} has no spikes at ${x},${y}`);
        }
      }
      for (let y = 0; y < zone.rows; y++) {
        assert.ok(C.isSolid(boxTile(zone, 0, y)) && C.isSolid(boxTile(zone, zone.cols - 1, y)), `zone ${zone.id} is walled in`);
      }
      // Coins are inside the room and in open air.
      for (const c of zone.coins) {
        const tx = Math.floor(c.x / TILE);
        const ty = Math.floor(c.y / TILE);
        assert.ok(tx >= 2 && tx <= zone.cols - 3, `zone ${zone.id} coin at ${tx},${ty} is inside the walls`);
        assert.equal(C.isSolid(boxTile(zone, tx, ty)), false, `zone ${zone.id} coin at ${tx},${ty} is in open air`);
      }
      // One warp only: the return pipe on the far side.
      assert.equal(zone.warps.length, 1, `zone ${zone.id} has one return pipe`);
      const ret = zone.warps[0];
      assert.equal(ret.toLevel, -1, `zone ${zone.id} return pipe leads back`);
      assert.equal(boxTile(zone, ret.fromTx, ret.fromTy), T.PIPE_TL);
      assert.equal(boxTile(zone, ret.fromTx + 1, ret.fromTy), T.PIPE_TR);
      assert.equal(boxTile(zone, ret.fromTx, ret.fromTy - 1), T.EMPTY);
      assert.equal(boxTile(zone, ret.fromTx + 1, ret.fromTy - 1), T.EMPTY);
      assert.ok(ret.fromTx > 20, `zone ${zone.id} return pipe sits at the far end`);
    }
  }
  assert.ok(zoneIds.size >= 40, `many warp pipes have their own warp zone (${zoneIds.size})`);
});

test("pressing Down away from a warp pipe does nothing", () => {
  const g = fresh(1);
  const p = g.player;
  const x0 = p.x;
  step(g, { left: false, right: false, jump: false, down: true }, 30);
  assert.equal(p.x, x0, "Pip stays put on open ground");
  assert.equal(g.sfx.includes("warp"), false);
});

test("a hidden pipe leads into a bonus room, and its return pipe brings Pip back to the main level", () => {
  const g = fresh(4);
  const p = g.player;
  const parent = g.level;
  const door = parent.warps.find((w) => w.toLevel > 0);
  assert.ok(door, "level 4 has a hidden pipe to a bonus room");
  const exit = parent.warpExits[0];
  // Walk into the bonus room from the hidden pipe.
  place(g, (door.fromTx + 1) * TILE - p.w / 2, door.fromTy * TILE - p.h, 0, 0);
  p.onGround = true;
  g.prevDown = false;
  step(g, { left: false, right: false, jump: false, down: true }, 1);
  assert.equal(g.bonusId, 42, "Pip is now in bonus room 42");
  assert.equal(g.levelId, 42);
  assert.equal(g.level.bonus, true);
  assert.ok(g.parent, "the main level is saved for the way back");
  assert.equal(g.enemies.length, 0, "bonus rooms have no enemies");
  assert.equal(g.sfx.includes("warp"), true);
  // Collect some coins inside the bonus room by walking right.
  step(g, RIGHT, 120);
  const got = g.coins;
  assert.ok(got >= 5, `Pip picks up bonus coins (got ${got})`);
  // Press Down on the return pipe inside the bonus room.
  const ret = g.level.warps.find((w) => w.toLevel === -1);
  g.prevDown = false;
  place(g, (ret.fromTx + 1) * TILE - p.w / 2, ret.fromTy * TILE - p.h, 0, 0);
  p.onGround = true;
  step(g, { left: false, right: false, jump: false, down: true }, 1);
  assert.equal(g.bonusId, 0, "Pip is back in the main level");
  assert.equal(g.levelId, 4);
  assert.equal(g.parent, null);
  assert.equal(Math.round(p.x + p.w / 2), (exit.tx + 1) * TILE, "Pip pops out on the bonus exit pipe");
  assert.equal(p.y + p.h, exit.ty * TILE);
  assert.equal(g.coins, got, "bonus coins stay in the bag");
  assert.equal(g.level.warps.some((w) => w.toLevel > 0), true, "the hidden pipe is still there on return");
  // Finding a bonus room is banked in the profile, one per world.
  const marked = P.bankBonus(P.defaultProgress(), C.levelMeta(42).world);
  assert.equal(marked.progress.bonus[0], true);
  assert.equal(marked.progress.bonus[1], false);
  assert.equal(marked.unlockedAchievements.length, 0);
  let all = P.defaultProgress();
  for (let w = 0; w < 8; w++) all = P.bankBonus(all, w).progress;
  assert.equal(all.bonus.every(Boolean), true);
  assert.ok(all.achievements.includes("bonus-hunter"), "finding all 8 bonus rooms earns Bonus Hunter");
  assert.equal(P.levelUnlocked({ ...all, maxLevel: 10 }, 42), false, "bonus rooms are not selected from the level list");
});

/* --------------------------- profile and share code ------------------------- */

test("Star Coins bank into the profile and award achievements", () => {
  const base = P.defaultProgress();
  assert.equal(base.starCoins.length, C.LEVEL_COUNT);
  assert.equal(P.totalStars(base), 0);
  const g = E.createRun({ mode: "campaign", level: 1 });
  E.beginRun(g);
  g.enemies.length = 0;
  g.timeLeft = 100;
  const sc = g.bigCoinsState[0];
  place(g, sc.x - g.player.w / 2, sc.y - g.player.h / 2, 0, 0);
  step(g, NO_INPUT, 1);
  place(g, g.level.goalX - g.player.w / 2, g.level.goalBaseY - g.player.h, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.status, "clear");
  assert.equal(g.lastClear.bigCoin, true);
  const res = P.bankClear(base, { mode: "campaign", levelId: 1, coins: 0, enemiesDefeated: 0, bigCoin: true }, g.lastClear);
  assert.equal(res.progress.starCoins[0], 1);
  assert.ok(res.progress.achievements.includes("star-coin"));
  assert.ok(res.unlockedAchievements.some((a) => a.id === "star-coin"));
  const res2 = P.bankClear(base, { mode: "campaign", levelId: 1, coins: 0, enemiesDefeated: 0, bigCoin: false }, g.lastClear);
  assert.equal(res2.progress.starCoins[0], 0);
  assert.equal(res2.progress.achievements.includes("star-coin"), false);
});

test("share codes round-trip a profile and reject junk", () => {
  const prog = P.defaultProgress();
  prog.maxLevel = 9;
  prog.stars[0] = 3;
  prog.stars[4] = 2;
  prog.starCoins[0] = 1;
  prog.coins = 123;
  prog.achievements = ["first-steps", "star-coin"];
  prog.skins = ["pip", "ember"];
  prog.skin = "ember";
  const code = P.encodeProgress(prog);
  assert.ok(code.startsWith("SKY1-"));
  assert.ok(/^[A-Za-z0-9_-]+$/.test(code.slice(5)), "the code is URL-safe text");
  const back = P.decodeProgress(code);
  assert.ok(back);
  assert.equal(back.maxLevel, 9);
  assert.equal(back.stars[0], 3);
  assert.equal(back.stars[4], 2);
  assert.equal(back.starCoins[0], 1);
  assert.equal(back.coins, 123);
  assert.equal(back.skin, "ember");
  assert.deepEqual(back.achievements.slice().sort(), ["first-steps", "star-coin"]);
  assert.equal(P.decodeProgress("nonsense"), null);
  assert.equal(P.decodeProgress("SKY1-@@@"), null);
  const body = btoa(JSON.stringify({ maxLevel: 9999, stars: [9, -1, "x"], coins: -5 }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const cleaned = P.decodeProgress("SKY1-" + body);
  assert.equal(cleaned.maxLevel, C.CASTLE_LEVEL);
  assert.equal(cleaned.stars[0], 3);
  assert.equal(cleaned.coins, 0);
});

/* --------------------------------- gamepad -------------------------------- */

function fakePad(opts = {}) {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  for (const [i, v] of Object.entries(opts.buttons ?? {})) {
    const n = Number(i);
    buttons[n] = { pressed: v >= 0.5, value: v };
  }
  return {
    connected: opts.connected ?? true,
    mapping: opts.mapping ?? "standard",
    axes: opts.axes ?? [0, 0],
    buttons,
    id: opts.id ?? "Test Pad",
  };
}

test("gamepad input reads the stick, D-pad and buttons, with a dead zone", () => {
  const idle = GP.readPads([fakePad()]);
  assert.equal(idle.connected, true);
  assert.equal(idle.left || idle.right || idle.jump || idle.down || idle.start || idle.confirm, false);
  assert.equal(GP.readPads([null, undefined]).connected, false, "no pad means no input");
  assert.equal(GP.readPads(null).connected, false);
  assert.equal(GP.readPad(null).connected, false);

  const stick = GP.readPads([fakePad({ axes: [-0.9, 0.8] })]);
  assert.equal(stick.left, true);
  assert.equal(stick.right, false);
  assert.equal(stick.down, true);
  const drift = GP.readPads([fakePad({ axes: [-0.2, 0.2] })]);
  assert.equal(drift.left || drift.right || drift.down, false, "small stick drift is ignored");

  assert.equal(GP.readPads([fakePad({ buttons: { 14: 1 } })]).left, true);
  assert.equal(GP.readPads([fakePad({ buttons: { 15: 1 } })]).right, true);
  assert.equal(GP.readPads([fakePad({ buttons: { 13: 1 } })]).down, true);

  const a = GP.readPads([fakePad({ buttons: { 0: 1 } })]);
  assert.equal(a.jump, true);
  assert.equal(a.confirm, true);
  assert.equal(a.start, false);
  const b = GP.readPads([fakePad({ buttons: { 1: 1 } })]);
  assert.equal(b.jump, true, "B also jumps");
  assert.equal(b.confirm, false, "B does not confirm menus");
  const start = GP.readPads([fakePad({ buttons: { 9: 1 } })]);
  assert.equal(start.start, true);
  assert.equal(start.jump, false);

  const soft = fakePad();
  soft.buttons[0] = { pressed: false, value: 0.7 };
  assert.equal(GP.readPad(soft).confirm, true, "a half-pressed A still counts");

  const off = GP.readPads([fakePad({ connected: false, buttons: { 0: 1 } })]);
  assert.equal(off.connected, false);
  assert.equal(off.jump, false, "a disconnected pad is ignored");
});

test("two gamepads merge, so either pad can play", () => {
  const merged = GP.readPads([fakePad({ buttons: { 0: 1 } }), fakePad({ axes: [0.9, 0] })]);
  assert.equal(merged.jump, true);
  assert.equal(merged.right, true);
  assert.equal(merged.left, false);
  assert.equal(GP.readPads([null, fakePad({ buttons: { 9: 1 } })]).start, true);
});

test("rumble picks the strongest effect and asks the pad to shake", () => {
  assert.equal(GP.rumbleEffectForSfx(["coin", "bump", "jump"]), null);
  assert.equal(GP.rumbleEffectForSfx(["stomp"]), "stomp");
  assert.equal(GP.rumbleEffectForSfx(["stomp", "hurt"]), "hurt");
  assert.equal(GP.rumbleEffectForSfx(["hurt", "die", "bossHit"]), "die");
  assert.equal(GP.rumbleEffectForSfx(["bossHit"]), "boss");
  assert.equal(GP.rumbleEffectForSfx(["bossDown", "victory"]), "clear");
  assert.equal(GP.rumbleEffectForSfx(["gameover"]), "die");

  const calls = [];
  const pad = {
    connected: true,
    vibrationActuator: {
      playEffect(type, params) {
        calls.push([type, params]);
        return Promise.resolve();
      },
    },
  };
  GP.playRumble([pad], "boss");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "dual-rumble");
  assert.ok(calls[0][1].duration > 0 && calls[0][1].strongMagnitude > 0 && calls[0][1].weakMagnitude > 0);

  const legacy = [];
  GP.playRumble([{ connected: true, hapticActuators: [{ pulse: (value, ms) => legacy.push([value, ms]) }] }], "hurt");
  assert.equal(legacy.length, 1);
  assert.ok(legacy[0][0] > 0 && legacy[0][1] > 0);

  assert.doesNotThrow(() =>
    GP.playRumble([{ connected: true, vibrationActuator: { playEffect() { throw new Error("blocked"); } } }], "hurt")
  );
  assert.doesNotThrow(() => GP.playRumble([null, {}, { connected: false }], "hurt"));
  assert.doesNotThrow(() => GP.playRumble(null, "hurt"));
});

/* ------------------------------ daily and ghost ----------------------------- */

test("the daily level is stable per day, and ghost helpers round-trip a run", () => {
  assert.equal(G.dayKey(new Date(2026, 11, 19)), "2026-12-19");
  const a = G.dailyLevel("2026-12-19", C.LEVEL_COUNT);
  assert.ok(a >= 1 && a <= C.LEVEL_COUNT);
  assert.equal(G.dailyLevel("2026-12-19", C.LEVEL_COUNT), a, "same day, same level");
  const seen = new Set();
  for (let d = 1; d <= 28; d++) seen.add(G.dailyLevel(`2026-02-${String(d).padStart(2, "0")}`, C.LEVEL_COUNT));
  assert.ok(seen.size >= 6, "the daily level changes from day to day");
  const samples = [];
  G.packPose(samples, 100, 452, false, 1, true);
  G.packPose(samples, 120, 452, true, 1, true);
  G.packPose(samples, 140, 452, true, -1, false);
  assert.equal(samples.length, 9);
  assert.equal(G.ghostPoseAt(samples, 0), null, "no ghost before the start");
  const p1 = G.ghostPoseAt(samples, 0.025); // half way between sample 0 and 1 (20 samples per second)
  assert.ok(p1);
  assert.ok(Math.abs(p1.x - 110) < 0.01, `x is interpolated (${p1.x})`);
  assert.equal(p1.big, false);
  assert.equal(p1.facing, 1);
  assert.equal(p1.onGround, true);
  const p2 = G.ghostPoseAt(samples, 0.1);
  assert.ok(p2);
  assert.equal(p2.x, 140);
  assert.equal(p2.big, true);
  assert.equal(p2.facing, -1);
  assert.equal(p2.onGround, false);
  assert.equal(G.ghostPoseAt(samples, 5), null, "the ghost ends with the run");
  const ghost = G.sanitizeGhost({ date: "2026-12-19", level: 3, time: 12.5, samples });
  assert.ok(ghost);
  assert.equal(ghost.samples.length, 9);
  assert.equal(G.sanitizeGhost({ date: "bad", level: 3, time: 1, samples }), null);
  assert.equal(G.sanitizeGhost({ date: "2026-12-19", level: 0, time: 1, samples }), null);
  assert.equal(G.sanitizeGhost({ date: "2026-12-19", level: 3, time: 1, samples: [] }), null);
  assert.equal(G.sanitizeGhost("junk"), null);
});

/* ------------------------- gems, hearts and 1-UPs ------------------------- */

test("every stage has gems, and extra life hearts hide in each world", () => {
  let livesInStages = 0;
  const zones = [];
  for (let id = 1; id <= 49; id++) {
    const level = L.getLevel(id);
    const kinds = level.pickups.map((p) => p.kind);
    assert.ok(kinds.includes("diamond"), `stage ${id} has a diamond`);
    assert.ok(kinds.includes("ruby") && kinds.includes("emerald"), `stage ${id} has a ruby and an emerald`);
    if (C.isBonusLevel(id)) {
      assert.ok(kinds.includes("life"), `bonus room ${id} has an extra life heart`);
    } else {
      if (kinds.includes("life")) {
        livesInStages += 1;
        assert.equal(id, Math.floor((id - 1) / 5) * 5 + 4, `stage ${id} extra life heart sits in the last stage of its world`);
      }
      for (const wp of level.warps) {
        if (wp.toLevel >= 100) zones.push(wp.toLevel);
      }
    }
    const goalCol = Math.floor(level.goalX / TILE);
    const coinTiles = new Set([...level.coins, ...level.bigCoins].map((c) => `${Math.floor(c.x / TILE)},${Math.floor(c.y / TILE)}`));
    for (const pk of level.pickups) {
      assert.equal(C.isSolid(boxTile(level, pk.tx, pk.ty)), false, `stage ${id} ${pk.kind} at ${pk.tx},${pk.ty} is in open air`);
      assert.equal(coinTiles.has(`${pk.tx},${pk.ty}`), false, `stage ${id} pickup at ${pk.tx},${pk.ty} does not overlap a coin`);
      if (!C.isBonusLevel(id)) assert.ok(pk.tx < goalCol, `stage ${id} ${pk.kind} is before the flag`);
      let held = false;
      for (let dy = 1; dy <= 4 && !held; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const t = boxTile(level, pk.tx + dx, pk.ty + dy);
          if (L.supportAt(level, pk.tx + dx, pk.ty + dy) && t !== T.SPIKES) held = true;
        }
      }
      assert.equal(held, true, `stage ${id} ${pk.kind} at ${pk.tx},${pk.ty} sits over a surface`);
    }
  }
  assert.equal(livesInStages, 8, "one extra life heart in each of the 8 worlds");
  assert.ok(zones.length >= 40, "warp zones exist");
  for (const zoneId of zones) {
    const z = L.getLevel(zoneId);
    assert.ok(z.warpZone, `zone ${zoneId} is a warp zone`);
    const kinds = z.pickups.map((p) => p.kind);
    assert.ok(kinds.includes("diamond"), `warp zone ${zoneId} has a diamond`);
    assert.ok(kinds.includes("ruby") || kinds.includes("emerald"), `warp zone ${zoneId} has another gem`);
    for (const pk of z.pickups) {
      assert.equal(C.isSolid(boxTile(z, pk.tx, pk.ty)), false, `warp zone ${zoneId} ${pk.kind} is in open air`);
    }
  }
});

test("gems and extra life hearts add score and lives", () => {
  const g = fresh(1);
  const p = g.player;
  const d = g.pickupsState.find((pk) => pk.kind === "diamond");
  assert.ok(d, "level 1 has a diamond");
  place(g, d.x - p.w / 2, d.y - p.h / 2, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(d.taken, true);
  assert.equal(g.gems, 1);
  assert.equal(g.score, C.GEMS.diamond.score);
  assert.equal(g.sfx.includes("diamond"), true);
  const hud = E.snapshotHud(g);
  assert.equal(hud.gems, 1, "the HUD counts gems found");
  assert.equal(hud.gemTotal, g.pickupsState.filter((pk) => pk.kind !== "life").length);
  // A ruby is worth its own score.
  const r = g.pickupsState.find((pk) => pk.kind === "ruby" && !pk.taken);
  place(g, r.x - p.w / 2, r.y - p.h / 2, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(g.score, C.GEMS.diamond.score + C.GEMS.ruby.score);
  assert.equal(g.gems, 2);
  assert.equal(g.sfx.includes("gem"), true);
  // Stage 4 hides an extra life heart.
  const g4 = fresh(4);
  const heart = g4.pickupsState.find((pk) => pk.kind === "life");
  assert.ok(heart, "stage 4 has an extra life heart");
  place(g4, heart.x - g4.player.w / 2, heart.y - g4.player.h / 2, 0, 0);
  step(g4, NO_INPUT, 1);
  assert.equal(heart.taken, true);
  assert.equal(g4.lives, C.MAX_LIVES + 1, "the heart gives one more life");
  assert.equal(g4.sfx.includes("1up"), true);
  // With the life cap reached, the heart gives points instead.
  const g4b = fresh(4);
  g4b.lives = 9;
  const heart2 = g4b.pickupsState.find((pk) => pk.kind === "life");
  place(g4b, heart2.x - g4b.player.w / 2, heart2.y - g4b.player.h / 2, 0, 0);
  step(g4b, NO_INPUT, 1);
  assert.equal(g4b.lives, 9, "lives stay at the cap");
  assert.equal(g4b.score, C.SCORE.life, "the heart becomes points at the cap");
});

test("100 coins gives an extra life", () => {
  const g = fresh(1);
  const p = g.player;
  const coin = g.coinsState[0];
  g.coins = 99;
  g.lives = C.MAX_LIVES;
  g.score = 0;
  place(g, coin.x - p.w / 2, coin.y - p.h / 2, 0, 0);
  step(g, NO_INPUT, 1);
  assert.equal(coin.taken, true);
  assert.equal(g.coins, 100);
  assert.equal(g.lives, C.MAX_LIVES + 1, "the 100th coin gives one more life");
  assert.equal(g.score, C.SCORE.coin, "the coin still counts its points");
  assert.equal(g.sfx.includes("1up"), true);
  // At the life cap the 100th coin gives points instead.
  const g2 = fresh(1);
  const coin2 = g2.coinsState[0];
  g2.coins = 99;
  g2.lives = 9;
  g2.score = 0;
  place(g2, coin2.x - g2.player.w / 2, coin2.y - g2.player.h / 2, 0, 0);
  step(g2, NO_INPUT, 1);
  assert.equal(g2.coins, 100);
  assert.equal(g2.lives, 9, "lives stay at the cap");
  assert.equal(g2.score, C.SCORE.coin + C.SCORE.life, "the 1-UP becomes points at the cap");
});
