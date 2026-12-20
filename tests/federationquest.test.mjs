// Federation Quest — logic tests for content, level geometry, engine mechanics
// (weapons, beams, hostile orbs, bosses), galaxy rewards, the finale and saved
// progress.
//
// Run with: npm run test:federationquest

import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const C = require("../node_modules/.cache/federationquest/content.js");
const L = require("../node_modules/.cache/federationquest/levels.js");
const E = require("../node_modules/.cache/federationquest/engine.js");
const P = require("../node_modules/.cache/federationquest/progress.js");
const G = require("../node_modules/.cache/federationquest/gamepad.js");

const DT = 1 / 60;
const NO_INPUT = { left: false, right: false, jump: false, shoot: false };

/* ------------------------------ small helpers ----------------------------- */

function cloneRun(levelId) {
  const g = E.createRun({ level: levelId });
  g.level = { ...g.level, tiles: g.level.tiles.slice() };
  return g;
}

function step(g, seconds, input = NO_INPUT) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n && g.status === "playing"; i++) E.updateRun(g, DT, input);
}

function clearByBeacon(g) {
  if (g.boss) {
    g.boss.state = "dead";
    g.boss.hp = 0;
    g.boss.active = false;
  }
  const p = g.player;
  p.x = g.level.goalX - p.w / 2;
  p.y = g.level.goalBaseY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  E.updateRun(g, DT, NO_INPUT);
}

function quietRun(levelId) {
  const g = cloneRun(levelId);
  E.beginRun(g);
  for (const e of g.enemies) e.state = "dead";
  g.asteroidTimer = 999;
  return g;
}

/** Players Nova on the flat floor at x, at rest. */
function standAt(g, x) {
  const p = g.player;
  p.x = x;
  p.y = C.GROUND_ROW * C.TILE - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.invuln = 0;
  return p;
}

/** Puts Nova at the boss standoff, facing the boss, and returns the boss. */
function faceBoss(g, gap = 190) {
  const b = g.boss;
  assert.ok(b, "the level has a boss");
  standAt(g, b.x - b.w / 2 - gap - C.PLAYER.w);
  return b;
}

function grabPickup(g, kind) {
  const p = g.player;
  const pk = g.pickupsState.find((k) => k.kind === kind && !k.taken);
  assert.ok(pk, `pickup ${kind} exists`);
  pk.x = p.x + p.w / 2;
  pk.y = p.y + p.h / 2;
  E.updateRun(g, 0.001, NO_INPUT);
  return pk;
}

/** Turns the first level enemy into a chosen kind on the flat floor ahead. */
function putEnemy(g, kind, ahead) {
  const p = g.player;
  const e = g.enemies[0];
  e.kind = kind;
  e.x = p.x + ahead;
  e.y = C.GROUND_ROW * C.TILE;
  e.w = kind === "turret" ? 30 : 26;
  e.h = kind === "turret" ? 28 : 24;
  e.vx = 0;
  e.vy = 0;
  e.dir = 1;
  e.state = "alive";
  e.onGround = true;
  e.timer = 0;
  e.t = 0;
  e.spawnX = e.x;
  e.spawnY = e.y;
  return e;
}

/* ---------------------------------- content -------------------------------- */

test("content: 4 galaxies, 3 levels each, 12 levels, unique themes, weapons, pickups and bosses", () => {
  assert.equal(C.GAME_TITLE, "Federation Quest");
  assert.equal(C.WORLD_COUNT, 4);
  assert.equal(C.LEVELS_PER_WORLD, 3);
  assert.equal(C.PLANET_LEVELS, 12);
  assert.equal(C.FINALE_LEVEL, 12);
  assert.equal(C.LEVEL_COUNT, 12);
  assert.equal(C.TOTAL_STARS, 36);
  assert.equal(C.WORLDS.length, 4);
  assert.equal(C.LEVELS.length, 12);
  assert.equal(C.LEVEL_SPECS.length, 12);
  assert.equal(C.LEVEL_THEMES.length, 12);

  // Galaxy names from the design.
  assert.deepEqual(
    C.WORLDS.map((w) => w.name),
    ["The Outer Frontier", "The Burning Nebula", "The Alien Dominion", "The Galactic War"]
  );

  const names = new Set();
  const components = new Set();
  const leaders = new Set();
  for (const wd of C.WORLDS) {
    assert.ok(wd.name.length > 0 && !names.has(wd.name), `galaxy name unique: ${wd.name}`);
    names.add(wd.name);
    assert.ok(wd.leader.name.length > 0 && !leaders.has(wd.leader.name), `commander unique on ${wd.name}`);
    leaders.add(wd.leader.name);
    assert.ok(wd.leader.greeting.length > 20, "greeting text");
    assert.ok(wd.leader.offer.length > 20, "offer text");
    assert.ok(wd.leader.reply.length > 10, "reply text");
    assert.ok(wd.component.name.length > 0 && !components.has(wd.component.name), `component unique on ${wd.name}`);
    components.add(wd.component.name);
    assert.ok(wd.component.desc.length > 10, "component description");
    assert.ok(wd.tagline.length > 10, "galaxy tagline");
    assert.notEqual(wd.skyTop, wd.skyBottom, "each galaxy has its own look");
    assert.ok(wd.layout.gapMax <= 4, "fair layout values");
  }

  // Every level has its own theme.
  const themeNames = new Set();
  const themeIds = new Set();
  for (let id = 1; id <= 12; id++) {
    const th = C.themeForLevel(id);
    assert.equal(th.id, id, `theme id for level ${id}`);
    assert.ok(!themeNames.has(th.name), `theme name unique: ${th.name}`);
    assert.ok(!themeIds.has(th.biome), `biome unique: ${th.biome}`);
    themeNames.add(th.name);
    themeIds.add(th.biome);
    assert.notEqual(th.skyTop, th.skyBottom);
  }
  assert.equal(C.themeForLevel(12).biome, "overlord");

  // 6 weapon names in the design: 3 fireable weapons plus the Nova Bomb pickup
  // and 2 more pickups cover the rest. Check the fireable weapons and pickups.
  assert.equal(C.WEAPONS.laser.name, "Standard Laser");
  assert.equal(C.WEAPONS.spread.name, "Spread Shot");
  assert.equal(C.WEAPONS.plasma.name, "Plasma Cannon");
  assert.equal(C.WEAPONS.spread.count, 3);
  assert.ok(C.WEAPONS.plasma.dmg > C.WEAPONS.laser.dmg);
  assert.ok(C.WEAPONS.plasma.speed < C.WEAPONS.laser.speed);
  for (const kind of ["shield", "spread", "plasma", "life", "nova"]) {
    assert.ok(C.PICKUPS[kind] && C.PICKUPS[kind].name.length > 0, `pickup ${kind}`);
  }
  for (const kind of ["crawler", "hopper", "flyer", "spiky", "turret", "charger"]) {
    assert.ok(C.ENEMIES[kind] && C.ENEMIES[kind].name.length > 0, `enemy ${kind}`);
  }
  for (const kind of ["laser", "fire", "acid", "plasma", "electric"]) {
    assert.ok(C.BEAM_STYLE[kind] && C.BEAM_STYLE[kind].hit.length > 0, `beam ${kind}`);
  }
  assert.equal(Object.keys(C.BOSSES).length, 12, "one boss profile per level");
  assert.equal(C.BOSSES.overlord.intervals.length, 3, "the Overlord has 3 phases");
  assert.equal(C.BOSSES.reactor.intervals.length, 2);
});

test("content: level names, order, leader flags, finale and par values", () => {
  const expected = [
    "First Contact",
    "The Asteroid Graveyard",
    "Abandoned Station",
    "Inferno Passage",
    "Planet Voltar",
    "The Energy Refinery",
    "The Living Planet",
    "The Crystal Dimension",
    "The Alien Hive",
    "Battle of the Armada",
    "The Death Fortress",
    "Final Showdown",
  ];
  const names = new Set();
  for (let id = 1; id <= 12; id++) {
    const meta = C.levelMeta(id);
    assert.equal(meta.id, id);
    assert.equal(meta.name, expected[id - 1], `level ${id} name`);
    assert.equal(meta.world, Math.floor((id - 1) / 3));
    assert.equal(meta.index, ((id - 1) % 3) + 1);
    assert.equal(meta.leader, meta.index === 3, `level ${id} leader flag`);
    assert.equal(meta.finale, id === 12);
    assert.ok(!names.has(meta.name), `level name unique: ${meta.name}`);
    names.add(meta.name);
    assert.equal(meta.boss, C.LEVEL_SPECS[id - 1].boss.name);
    assert.ok(meta.parTime > 0 && meta.timeLimit > meta.parTime, "sane timers");
    assert.ok(meta.about.length > 10);
    assert.ok(meta.env.length > 5, "level environment");
    assert.ok(meta.steps.length >= 5, "level layout steps from the design");
    assert.ok(meta.enemies.length >= 4, "enemy list from the design");
    assert.ok(meta.hazards.length >= 2, "hazard list from the design");
    assert.equal(P.levelName(id), meta.name);
  }
  assert.equal(C.levelMeta(12).boss, "The Galactic Overlord");
  assert.equal(C.levelMeta(1).boss, "Frontier Command Ship");
  assert.equal(C.levelMeta(6).boss, "The Reactor Titan");
  assert.equal(C.levelMeta(0).id, 1);
  assert.equal(C.levelMeta(999).id, 12);

  assert.equal(C.leaderForLevel(3).name, C.WORLDS[0].leader.name);
  assert.equal(C.leaderForLevel(6).name, C.WORLDS[1].leader.name);
  assert.equal(C.leaderForLevel(9).name, C.WORLDS[2].leader.name);
  assert.equal(C.leaderForLevel(12).name, C.WORLDS[3].leader.name);
  assert.equal(C.leaderForLevel(1), null);
  assert.equal(C.leaderForLevel(11), null);
  assert.equal(C.componentForLevel(3).name, C.WORLDS[0].component.name);
  assert.equal(C.componentForLevel(12).name, C.WORLDS[3].component.name);
  assert.equal(C.componentForLevel(4), null);
  assert.equal(C.themeForLevel(5).name, "Planet Voltar");
  assert.equal(C.themeForMeta(C.levelMeta(7)).name, "Living Planet");
  assert.equal(E.isLastStand(12), true);
  assert.equal(E.isLastStand(11), false);
  assert.equal(E.goalHintFor(12), "Defeat the Galactic Overlord");
  assert.equal(E.goalHintFor(1), "Defeat Frontier Command Ship");
});

/* ---------------------------------- geometry ------------------------------- */

test("levels: all 12 build, are deterministic, and have valid tiles", () => {
  for (let id = 1; id <= C.LEVEL_COUNT; id++) {
    const lv = L.getLevel(id);
    const again = L.getLevel(id);
    assert.equal(lv, again, `level ${id} is cached`);
    assert.equal(lv.cols, again.cols, `level ${id} cols deterministic`);
    assert.equal(lv.width, lv.cols * C.TILE);
    assert.equal(lv.height, C.ROWS * C.TILE);
    assert.equal(lv.tiles.length, lv.cols * C.ROWS);
    assert.equal(lv.rows, C.ROWS);
    for (let i = 0; i < lv.tiles.length; i++) {
      assert.ok(lv.tiles[i] >= 0 && lv.tiles[i] <= 5, `level ${id} tile ${i} has a known id`);
    }
    assert.equal(lv.id, id);
    assert.ok(lv.cols >= 190, `level ${id} has room for its plan and boss arena`);
    assert.ok(lv.goalX > lv.startX + 32 * 60, `level ${id} has a real run to the goal`);
    assert.ok(lv.goalX < lv.width - 16, `level ${id} goal sits inside the map`);
    assert.equal(lv.sub, undefined, "main levels are not sub-levels");
    assert.equal(L.themeForLevelData(lv).id, id, `level ${id} draws its own theme`);
  }
});

test("levels: every level has one Stellar Core, shards, pickups, checkpoints, enemies and a boss arena", () => {
  for (let id = 1; id <= 12; id++) {
    const lv = L.getLevel(id);
    const spec = C.LEVEL_SPECS[id - 1];
    const meta = C.levelMeta(id);
    assert.equal(lv.cores.length, 1, `level ${id} has one hidden core`);
    assert.equal(lv.coreTotal, 1);
    assert.ok(lv.shards.length >= 45, `level ${id} has a good shard trail (${lv.shards.length})`);
    assert.equal(lv.shardTotal, lv.shards.length);
    assert.ok(lv.checkpoints.length >= 2, `level ${id} has checkpoints`);
    assert.ok(lv.checkpoints.length <= 4, `level ${id} checkpoints are not too dense`);
    assert.ok(lv.enemies.length >= 1, `level ${id} has at least one enemy`);
    assert.ok(lv.enemies.length <= 16, `level ${id} enemies are not too dense`);
    for (const e of lv.enemies) assert.ok(spec.pool.includes(e.kind), `level ${id} enemy ${e.kind} comes from its pool`);

    // Pickups from the design, in order.
    assert.deepEqual(
      lv.pickups.map((p) => p.kind),
      spec.pickups,
      `level ${id} pickups match the design`
    );
    for (const pk of lv.pickups) {
      const tx = Math.floor(pk.x / C.TILE);
      assert.equal(L.tileAtLevel(lv, tx, 15), C.T.GROUND, `level ${id} pickup ${pk.kind} sits on flat ground`);
    }
    if (id === 1) assert.equal(lv.pickups[0].kind, "spread", "the first pickup of the game is the Spread Shot");

    // Boss and arena: flat, empty ground for the last 30 columns.
    const arena = lv.cols - 30;
    assert.ok(lv.boss, `level ${id} has a boss`);
    assert.equal(lv.boss.kind, spec.boss.kind);
    assert.equal(lv.boss.name, meta.boss);
    assert.equal(lv.boss.hp, spec.boss.hp);
    assert.ok(lv.boss.x > arena * C.TILE && lv.boss.x < lv.goalX, `level ${id} boss stands before the beacon`);
    assert.equal(lv.goalX, (lv.cols - 7) * C.TILE + C.TILE / 2);
    for (let tx = arena; tx < lv.cols; tx++) {
      assert.equal(L.tileAtLevel(lv, tx, 15), C.T.GROUND, `level ${id} arena floor col ${tx}`);
      for (let ty = 0; ty < 14; ty++) {
        assert.equal(L.tileAtLevel(lv, tx, ty), C.T.EMPTY, `level ${id} arena is open air at ${tx},${ty}`);
      }
    }
    for (const e of lv.enemies) assert.ok(e.x < arena * C.TILE, `level ${id} enemy stays out of the arena`);
    for (const pk of lv.pickups) assert.ok(pk.x < arena * C.TILE, `level ${id} pickup stays out of the arena`);
    for (const bm of lv.beams) assert.ok(bm.x < arena * C.TILE, `level ${id} beam stays out of the arena`);
    for (const w of lv.warps) assert.ok(w.x < arena * C.TILE - C.TILE, `level ${id} warp stays out of the arena`);

    // Start: solid ground under the spawn tile. Goal: solid ground under the beacon.
    const stx = Math.floor(lv.startX / C.TILE);
    const sty = Math.floor(lv.startY / C.TILE);
    assert.ok(L.supportAt(lv, stx, sty), `level ${id} start tile is solid at ${stx},${sty}`);
    const gtx = Math.floor(lv.goalX / C.TILE);
    const gty = Math.floor(lv.goalBaseY / C.TILE);
    assert.ok(L.solidAt(lv, gtx, gty), `level ${id} goal tile is solid`);
  }
});

test("levels: gaps are never wider than 4 tiles, the start stays flat, and the plan gives each level its own layout", () => {
  const signatures = new Set();
  for (let id = 1; id <= C.LEVEL_COUNT; id++) {
    const lv = L.getLevel(id);
    for (let tx = 0; tx < 13; tx++) {
      assert.equal(L.tileAtLevel(lv, tx, 15), C.T.GROUND, `level ${id} flat start col ${tx}`);
      assert.equal(L.tileAtLevel(lv, tx, 14), C.T.EMPTY, `level ${id} open sky at start col ${tx}`);
    }
    let run = 0;
    for (let tx = 0; tx < lv.cols; tx++) {
      const foot = L.tileAtLevel(lv, tx, 15) === C.T.GROUND || L.tileAtLevel(lv, tx, 14) === C.T.GROUND || L.tileAtLevel(lv, tx, 13) === C.T.GROUND;
      run = foot ? 0 : run + 1;
      assert.ok(run <= 4, `level ${id} gap at col ${tx} is ${run} tiles wide`);
    }
    // A layout signature: the solid/empty rows above the floor in the play area.
    let sig = "";
    for (let tx = 13; tx < lv.cols - 30; tx += 4) {
      let bits = 0;
      for (let ty = 5; ty <= 14; ty++) if (L.tileAtLevel(lv, tx, ty) !== C.T.EMPTY) bits |= 1 << (ty - 5);
      sig += bits.toString(36);
    }
    signatures.add(sig);
  }
  assert.equal(signatures.size, 12, "all 12 levels have a different layout");
});

test("levels: beams and asteroid rain follow each level design", () => {
  let withBeams = 0;
  for (let id = 1; id <= 12; id++) {
    const lv = L.getLevel(id);
    const spec = C.LEVEL_SPECS[id - 1];
    assert.equal(lv.asteroidRate, spec.asteroidRate, `level ${id} asteroid rate`);
    assert.equal(lv.asteroidRate > 0, true, `level ${id} always has some asteroid rain`);
    if (spec.beam === null) {
      assert.equal(lv.beams.length, 0, `level ${id} has no beams`);
      continue;
    }
    withBeams += 1;
    assert.ok(lv.beams.length >= 1, `level ${id} has beams`);
    for (const bm of lv.beams) {
      assert.equal(bm.kind, spec.beam, `level ${id} beam kind`);
      assert.equal(bm.on, spec.beamOn);
      assert.equal(bm.period, spec.beamPeriod);
      assert.ok(bm.on > 0 && bm.on < bm.period, "each beam has a dim gap");
      const tx = Math.floor(bm.x / C.TILE);
      assert.equal(L.tileAtLevel(lv, tx, 15), C.T.GROUND, `level ${id} beam stands on the floor`);
      assert.equal(L.tileAtLevel(lv, tx, 14), C.T.EMPTY, `level ${id} beam column is open`);
    }
  }
  assert.ok(withBeams >= 9, "most levels have a beam hazard");
});

/* --------------------------------- mechanics ------------------------------- */

test("engine: a new run starts ready, then runs, moves, and jumps", () => {
  const g = E.createRun({ level: 1 });
  assert.equal(g.status, "ready");
  assert.equal(g.lives, C.MAX_LIVES);
  assert.equal(g.timeLeft, g.timeLimit);
  assert.equal(g.player.x, g.level.startX - C.PLAYER.w / 2);
  assert.equal(g.player.weapon, "laser");
  assert.ok(g.boss, "level 1 starts with its boss waiting in the arena");
  assert.equal(g.boss.state, "idle");
  E.beginRun(g);
  assert.equal(g.status, "playing");
  assert.equal(E.snapshotHud(g).status, "playing");

  const x0 = g.player.x;
  step(g, 0.4, { ...NO_INPUT, right: true });
  assert.ok(g.player.x > x0 + 60, "Nova runs to the right");
  assert.equal(g.player.facing, 1);

  step(g, 0.3, { ...NO_INPUT, left: true });
  assert.equal(g.player.facing, -1);

  const groundY = g.player.y;
  E.updateRun(g, DT, { ...NO_INPUT, jump: true });
  assert.ok(g.player.vy < 0, "jump starts upward");
  step(g, 0.2, { ...NO_INPUT, jump: true });
  assert.ok(g.player.y < groundY - 24, "Nova rises on a held jump");
  step(g, 0.8, NO_INPUT);
  assert.equal(g.player.onGround, true, "Nova lands again");
});

test("engine: pause and resume freeze the clock", () => {
  const g = E.createRun({ level: 2 });
  E.beginRun(g);
  step(g, 0.2, { ...NO_INPUT, right: true });
  E.pauseRun(g);
  assert.equal(g.status, "paused");
  const t = g.time;
  const x = g.player.x;
  E.updateRun(g, DT, { ...NO_INPUT, right: true });
  assert.equal(g.time, t);
  assert.equal(g.player.x, x);
  E.resumeRun(g);
  assert.equal(g.status, "playing");
  E.updateRun(g, DT, { ...NO_INPUT, right: true });
  assert.ok(g.time > t);
});

test("engine: the blaster fires bolts and destroys an enemy", () => {
  const g = cloneRun(1);
  E.beginRun(g);
  const p = g.player;
  for (const e of g.enemies) e.state = "dead";
  assert.ok(g.enemies.length >= 1, "level 1 has an enemy to test with");
  const enemy = putEnemy(g, "crawler", 150);

  E.updateRun(g, DT, { ...NO_INPUT, shoot: true });
  assert.equal(g.shots.length, 1, "a bolt appears when shoot is held");
  assert.ok(g.shots[0].vx > 0);
  assert.equal(g.shots[0].kind, "laser");
  assert.ok(g.sfx.includes("shoot"));
  step(g, 0.5, { ...NO_INPUT, shoot: true });
  assert.equal(enemy.state, "dead", "the bolt destroys the Crawler");
  assert.equal(g.enemiesDefeated, 1);
  assert.ok(g.score >= C.SCORE.zap, "zapping gives score");
  void p;
});

test("engine: landing on a Crawler squashes it and bounces Nova", () => {
  const g = quietRun(1);
  const p = g.player;
  const enemy = putEnemy(g, "crawler", 4);
  p.y = enemy.y - enemy.h - p.h - 2;
  p.vy = 260;
  p.onGround = false;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(enemy.state, "squashed");
  assert.equal(g.enemiesDefeated, 1);
  assert.ok(p.vy < 0, "stomp bounces Nova up");
  assert.equal(g.hitsTaken, 0);
});

test("engine: spikes hurt, shields absorb one hit, lives run out", () => {
  const g = quietRun(1);
  const p = g.player;
  const sx = Math.floor((p.x + 120) / C.TILE);
  for (let tx = sx; tx < sx + 2; tx++) g.level.tiles[14 * g.level.cols + tx] = C.T.SPIKE;

  const placeOnSpike = () => {
    p.x = sx * C.TILE + 4;
    p.y = 15 * C.TILE - p.h;
    p.vx = 0;
    p.vy = 0;
    p.invuln = 0;
    p.onGround = true;
  };

  p.shield = true;
  placeOnSpike();
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.hitsTaken, 1);
  assert.equal(p.dead, false, "a shield absorbs the hit");
  assert.equal(p.shield, false);
  assert.equal(g.lives, C.MAX_LIVES);
  assert.ok(p.invuln > 0, "a short grace period follows");
  assert.ok(g.sfx.includes("shieldBreak"));

  p.invuln = 0;
  placeOnSpike();
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(p.dead, true);
  assert.equal(g.lives, C.MAX_LIVES - 1);
  assert.equal(g.failReason, "Hit a hazard");

  step(g, 1.3, NO_INPUT);
  assert.equal(p.dead, false, "Nova respawns while lives remain");
  assert.equal(g.lives, C.MAX_LIVES - 1);
  assert.ok(g.timeLeft > g.timeLimit - 1, "the clock refills on respawn");

  for (let n = 0; n < 2; n++) {
    p.invuln = 0;
    placeOnSpike();
    E.updateRun(g, DT, NO_INPUT);
    if (g.status === "playing" && p.dead) step(g, 1.3, NO_INPUT);
  }
  assert.equal(g.status, "game-over");
  assert.equal(g.lives, 0);
});

test("engine: falling into a pit costs a life", () => {
  const g = quietRun(1);
  const p = g.player;
  p.x = 16;
  p.y = g.level.height + 80;
  p.vy = 0;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(p.dead, true);
  assert.equal(g.failReason, "Fell into the void");
  assert.equal(g.lives, C.MAX_LIVES - 1);
});

test("engine: a checkpoint moves the respawn point", () => {
  const g = quietRun(3);
  const p = g.player;
  const cp = g.checkpoints[0];
  assert.ok(cp, "level 3 has a checkpoint");
  p.x = cp.x - p.w / 2;
  p.y = cp.y - p.h;
  p.vx = 0;
  p.vy = 0;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(cp.taken, true);
  assert.equal(g.spawnX, cp.x);
  assert.equal(g.spawnY, cp.y);
  assert.equal(E.snapshotHud(g).checkpointReached, true);
});

/* -------------------------- pickups, weapons and beams ---------------------- */

test("engine: a shield pickup gives a shield and a second one gives points", () => {
  const g = quietRun(1);
  const p = g.player;
  p.shield = false;
  const pk = grabPickup(g, "shield");
  assert.equal(pk.taken, true);
  assert.equal(p.shield, true);
  assert.ok(g.sfx.includes("shield"));

  // Level 2 carries two shields from its design: a second shield gives score instead.
  const g2 = quietRun(2);
  g2.player.shield = false;
  grabPickup(g2, "shield");
  assert.equal(g2.player.shield, true);
  const before = g2.score;
  const pk2 = g2.pickupsState.find((k) => k.kind === "shield" && !k.taken);
  assert.ok(pk2, "level 2 has a second shield");
  pk2.x = g2.player.x + g2.player.w / 2;
  pk2.y = g2.player.y + g2.player.h / 2;
  E.updateRun(g2, 0.001, NO_INPUT);
  assert.equal(pk2.taken, true);
  assert.equal(g2.player.shield, true);
  assert.equal(g2.score, before + C.SCORE.shield);
});

test("engine: weapon pickups change the shot pattern and stay until a death", () => {
  const g = quietRun(1);
  const p = g.player;
  assert.equal(p.weapon, "laser");
  p.shootCooldown = 0;
  const spread = grabPickup(g, "spread");
  assert.equal(spread.taken, true);
  assert.equal(p.weapon, "spread");
  assert.ok(g.sfx.includes("weapon"));

  // Spread Shot: three bolts in a fan, the middle one flies straight.
  p.shootCooldown = 0;
  g.shots.length = 0;
  E.updateRun(g, DT, { ...NO_INPUT, shoot: true });
  assert.equal(g.shots.length, 3, "Spread Shot fires three bolts");
  const flat = g.shots.filter((s) => Math.abs(s.vy) < 0.001);
  assert.equal(flat.length, 1, "one bolt flies straight along the aim line");
  assert.equal(g.shots.every((s) => s.kind === "spread"), true);
  assert.equal(g.shots.every((s) => s.vx > 0), true);

  // Plasma Cannon from level 2's design.
  const g2 = quietRun(2);
  const p2 = g2.player;
  const plasma = grabPickup(g2, "plasma");
  assert.equal(plasma.taken, true);
  assert.equal(p2.weapon, "plasma");
  p2.shootCooldown = 0;
  g2.shots.length = 0;
  E.updateRun(g2, DT, { ...NO_INPUT, shoot: true });
  assert.equal(g2.shots.length, 1, "Plasma Cannon fires one heavy bolt");
  assert.equal(g2.shots[0].kind, "plasma");
  assert.equal(g2.shots[0].dmg, C.WEAPONS.plasma.dmg);
  assert.ok(g2.shots[0].w > C.SHOT.w, "the plasma bolt is bigger");
  assert.ok(g2.sfx.includes("shootHeavy"));

  // A death resets the weapon to the Standard Laser.
  const g3 = quietRun(2);
  E.beginRun(g3);
  grabPickup(g3, "plasma");
  assert.equal(g3.player.weapon, "plasma");
  for (const e of g3.enemies) e.state = "dead";
  g3.level.tiles[14 * g3.level.cols + Math.floor((g3.player.x + 60) / C.TILE)] = C.T.SPIKE;
  standAt(g3, g3.player.x + 60);
  g3.player.invuln = 0;
  E.updateRun(g3, DT, NO_INPUT);
  assert.equal(g3.player.dead, true);
  assert.equal(g3.player.weapon, "laser", "the laser comes back after a death");
});

test("engine: extra life raises the life count to the cap; Nova Bomb clears the screen", () => {
  const g = quietRun(1);
  assert.equal(g.lives, C.MAX_LIVES);
  grabPickup(g, "life");
  assert.equal(g.lives, C.MAX_LIVES + 1, "an extra life is added");
  assert.ok(g.lives <= C.MAX_LIVES_CAP);
  // Grab two more: the count stops at the cap and gives points instead.
  for (let i = 0; i < 2; i++) {
    const pk = g.pickupsState.find((k) => k.kind === "life");
    pk.taken = false;
    pk.x = g.player.x + g.player.w / 2;
    pk.y = g.player.y + g.player.h / 2;
    E.updateRun(g, 0.001, NO_INPUT);
  }
  assert.equal(g.lives, C.MAX_LIVES_CAP, "lives cap at five");

  // Nova Bomb on level 7: clears enemies in view and breaks rocks in view.
  const g2 = quietRun(7);
  const p2 = g2.player;
  const enemy = putEnemy(g2, "crawler", 140);
  g2.asteroids.push({ id: 700, x: p2.x + 220, y: p2.y + 40, vx: 0, vy: 0, r: 12, size: 0, rot: 0, spin: 0 });
  const before = g2.score;
  grabPickup(g2, "nova");
  assert.equal(enemy.state, "dead", "Nova Bomb destroys enemies in view");
  assert.equal(g2.asteroids.length, 0, "Nova Bomb breaks rocks in view");
  assert.ok(g2.score > before + C.SCORE.pickup, "Nova Bomb gives points");
  assert.ok(g2.sfx.includes("nova"));
});

test("engine: a timed beam hurts while lit and is safe while dim", () => {
  const g = quietRun(3);
  const bm = g.beams[0];
  assert.ok(bm, "level 3 has a laser");
  const p = g.player;
  assert.equal(E.beamLit(bm, 0.2), true, "the beam is lit at the start of its cycle");
  assert.equal(E.beamLit(bm, bm.on + 0.3), false, "the beam is dim in its gap");
  assert.equal(E.beamLit(bm, 0.2 + bm.period), true, "the cycle repeats");

  // Lit: a shield takes the hit and breaks.
  p.shield = true;
  p.invuln = 0;
  standAt(g, bm.x - p.w / 2);
  g.time = 0.2;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.hitsTaken, 1, "a lit beam hurts");
  assert.equal(p.shield, false);
  assert.equal(p.dead, false);
  assert.equal(g.hitsTaken >= 1, true);

  // Dim: standing in the column is safe.
  p.invuln = 0;
  p.shield = false;
  standAt(g, bm.x - p.w / 2);
  g.time = bm.on + 0.3;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.hitsTaken, 1, "the dim column is safe");

  // Lit without a shield: a lost life with the beam name.
  standAt(g, bm.x - p.w / 2);
  g.time = 0.2;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(p.dead, true);
  assert.equal(g.failReason, C.BEAM_STYLE[bm.kind].hit);
  assert.equal(g.lives, C.MAX_LIVES - 1);
});

test("engine: turrets fire slow orbs and the blaster shoots them down", () => {
  const g = quietRun(1);
  const turret = putEnemy(g, "turret", 210);
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.foes.length, 1, "the turret fires an orb");
  const orb = g.foes[0];
  assert.ok(orb.vx < 0, "the orb flies toward Nova");
  assert.ok(orb.vx > -C.ENEMY_SPEED.turret - 1 && orb.vx < -C.ENEMY_SPEED.turret + 1);
  assert.equal(orb.h, 18);

  // Hold fire: the next bolt meets the orb, and a later bolt breaks the turret.
  const before = g.score;
  step(g, 1.4, { ...NO_INPUT, shoot: true });
  assert.equal(g.foes.length, 0, "the orb is shot down");
  assert.equal(turret.state, "dead", "the turret is destroyed");
  assert.ok(g.score >= before + C.SCORE.intercept + C.SCORE.zap, "shooting an orb and a turret gives points");
  assert.equal(g.hitsTaken, 0, "Nova is never hit");
});

test("engine: a Kamikaze Ship rushes Nova when it gets close", () => {
  const g = quietRun(1);
  const e = putEnemy(g, "charger", 150);
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(e.dir, -1, "the charger turns toward Nova");
  assert.ok(e.vx < -200, "the charger rushes at full speed");
  step(g, 0.3, NO_INPUT);
  assert.ok(e.x < g.player.x + 150 - 50, "the charger closes the gap fast");
});

/* ----------------------------------- bosses -------------------------------- */

test("engine: the beacon stays locked until the boss falls; held fire shoots down orbs and beats the boss", () => {
  const g = quietRun(1);
  const p = g.player;
  const boss = g.boss;

  // The beacon is locked while the boss lives.
  p.x = g.level.goalX - p.w / 2;
  p.y = g.level.goalBaseY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.status, "playing", "no clear while the boss is alive");

  // Reset the boss to its idle state and take the standoff.
  g.boss = { ...boss, hp: boss.maxHp, state: "idle", active: false, timer: 0, t: 0, hurt: 0, phase: 0 };
  g.foes.length = 0;
  g.shots.length = 0;
  const b = faceBoss(g);
  E.beginRun(g); // no-op, the run is already playing
  let orbSeen = false;
  let activeSeen = false;
  let minHp = b.maxHp;
  let frames = 0;
  while (b.state !== "dead" && frames < 60 * 20) {
    E.updateRun(g, DT, { ...NO_INPUT, shoot: true });
    frames += 1;
    if (g.foes.length > 0) orbSeen = true;
    const hud = E.snapshotHud(g);
    if (hud.bossActive) activeSeen = true;
    minHp = Math.min(minHp, hud.bossHp);
    assert.equal(p.dead, false, "Nova must survive the boss fight");
  }
  assert.equal(b.state, "dead", "the held fire destroys the boss");
  assert.equal(activeSeen, true, "the boss wakes when Nova comes close");
  assert.equal(orbSeen, true, "the boss fires orbs");
  assert.equal(minHp, 0);
  assert.equal(g.hitsTaken, 0, "the bolt stream shoots down every orb");
  assert.equal(E.snapshotHud(g).bossDown, true);
  assert.ok(g.score >= C.SCORE.boss, "defeating a boss gives a big bonus");
  assert.ok(g.sfx.includes("boss") && g.sfx.includes("bossDown"));
  assert.ok(g.sfx.includes("foe") && g.sfx.includes("foeDown"));

  // The beacon opens and the level clears.
  p.x = g.level.goalX - p.w / 2;
  p.y = g.level.goalBaseY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  g.foes.length = 0;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.status, "clear", "the beacon clears the level once the boss is down");
});

test("engine: the Galactic Overlord fights in 3 phases", () => {
  const g = quietRun(12);
  const p = g.player;
  const b = faceBoss(g);
  const phases = new Set();
  let frames = 0;
  while (b.state !== "dead" && frames < 60 * 30) {
    E.updateRun(g, DT, { ...NO_INPUT, shoot: true });
    frames += 1;
    phases.add(b.phase);
    assert.equal(p.dead, false, "Nova must survive all 3 phases");
  }
  assert.equal(b.state, "dead", "the Overlord falls");
  assert.deepEqual([...phases].sort(), [0, 1, 2], "phases 1, 2 and 3 all happen");
  assert.equal(g.hitsTaken, 0, "no orb gets through");
  assert.equal(C.BOSSES[b.kind].intervals.length, 3);
});

test("engine: a death resets the boss to full health and the laser weapon", () => {
  const g = quietRun(1);
  const p = g.player;
  const b = faceBoss(g);
  E.updateRun(g, DT, { ...NO_INPUT, shoot: true });
  step(g, 1.0, { ...NO_INPUT, shoot: true });
  assert.ok(b.hp < b.maxHp, "the boss took damage");
  assert.equal(b.state, "active");
  p.weapon = "spread";
  // A spike right under Nova kills her.
  const tx = Math.floor(p.x / C.TILE);
  g.level.tiles[14 * g.level.cols + tx] = C.T.SPIKE;
  p.invuln = 0;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(p.dead, true);
  step(g, 1.3, NO_INPUT);
  assert.equal(p.dead, false, "Nova respawns");
  assert.equal(g.boss.hp, g.boss.maxHp, "the boss is back at full health");
  assert.equal(g.boss.state, "idle");
  assert.equal(p.weapon, "laser");
  assert.equal(g.foes.length, 0, "orbs are gone");
});

/* ------------------------------- clear rewards ----------------------------- */

test("engine: clearing a normal level banks score, stars and the next level", () => {
  const g = cloneRun(2);
  E.beginRun(g);
  clearByBeacon(g);
  assert.equal(g.status, "clear");
  assert.ok(g.exitTimer > 0, "the beacon light plays before the popup");
  const lc = g.lastClear;
  assert.ok(lc);
  assert.equal(lc.leader, false);
  assert.equal(lc.finale, false);
  assert.equal(lc.won, false);
  assert.equal(lc.nextLevel, 3);
  assert.ok(lc.stars >= 1 && lc.stars <= 3);
  assert.ok(lc.score > C.SCORE.clear);
  assert.ok(g.sfx.includes("clear"));
  assert.equal(E.snapshotHud(g).progressPct, 1);

  step(g, 0.3, NO_INPUT);
  assert.equal(g.status, "clear");
  assert.ok(g.exitTimer > 0);
});

test("engine: three stars need the clear, the par time and 70% of shards", () => {
  const g = cloneRun(4);
  E.beginRun(g);
  g.time = 1;
  g.shards = g.level.shardTotal;
  clearByBeacon(g);
  const lc = g.lastClear;
  assert.equal(lc.stars, 3);
  assert.equal(lc.timeBeat, true);
  assert.equal(lc.shardGoal, true);

  const slow = cloneRun(4);
  E.beginRun(slow);
  slow.time = slow.level.parTime + 5;
  slow.shards = 0;
  clearByBeacon(slow);
  assert.equal(slow.lastClear.stars, 1);
  assert.equal(slow.lastClear.timeBeat, false);
  assert.equal(slow.lastClear.shardGoal, false);
});

test("engine: the last level of each galaxy gives its commander's component", () => {
  for (let world = 0; world < C.WORLD_COUNT - 1; world++) {
    const id = world * 3 + 3;
    const wd = C.WORLDS[world];
    const g = cloneRun(id);
    E.beginRun(g);
    clearByBeacon(g);
    assert.equal(g.status, "clear", `level ${id} clears`);
    const lc = g.lastClear;
    assert.equal(lc.leader, true, `level ${id} is a commander level`);
    assert.equal(lc.componentName, wd.component.name, `level ${id} gives ${wd.component.name}`);
    assert.equal(lc.componentDesc, wd.component.desc);
    assert.equal(lc.nextLevel, id + 1);
    assert.ok(g.sfx.includes("leader"));
    assert.ok(lc.stars >= 1);
  }
});

test("engine: level 12 ends the campaign with victory, stars and the fourth component", () => {
  const g = cloneRun(12);
  E.beginRun(g);
  clearByBeacon(g);
  assert.equal(g.status, "victory");
  const lc = g.lastClear;
  const wd = C.WORLDS[3];
  assert.equal(lc.finale, true);
  assert.equal(lc.won, true);
  assert.equal(lc.leader, true, "Admiral Helios hands over the last component");
  assert.equal(lc.componentName, wd.component.name);
  assert.equal(lc.nextLevel, null, "there is no level after 12");
  assert.ok(lc.stars >= 1 && lc.stars <= 3, "the final level gives stars too");
  assert.ok(lc.score > C.SCORE.clear);
  assert.ok(g.sfx.includes("victory"));
  assert.ok(g.exitTimer > 1, "the victory burst plays longer");
});

test("engine: a run can time out and lose a life", () => {
  const g = quietRun(2);
  g.timeLeft = 0.01;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.player.dead, true);
  assert.equal(g.failReason, "Time up!");
  assert.equal(g.lives, C.MAX_LIVES - 1);
});

/* ---------------------------------- progress ------------------------------- */

test("progress: defaults and level unlocks follow the 12 levels", () => {
  const p = P.defaultProgress();
  assert.equal(p.maxLevel, 1);
  assert.equal(p.components.length, 4);
  assert.equal(p.stars.length, 12);
  assert.equal(P.componentCount(p), 0);
  assert.equal(P.allComponents(p), false);
  assert.equal(P.totalStars(p), 0);
  assert.equal(P.levelUnlocked(p, 1), true);
  assert.equal(P.levelUnlocked(p, 2), false);
  assert.equal(P.levelUnlocked(p, 12), false);
  assert.equal(P.levelUnlocked(p, 0), false);
  assert.equal(P.levelUnlocked(p, 13), false);
  assert.equal(P.levelUnlocked(p, Number.NaN), false);
  assert.equal(P.BEST_STARS, C.TOTAL_STARS);
  assert.equal(P.BEST_STARS, 36);
  assert.equal(P.starsForLevel(p, 1), 0);
  assert.equal(P.starsForLevel(p, 12), 0);
  assert.equal(P.levelName(12), "Final Showdown");
});

test("progress: clearing level 3 gives the component and opens the next level", () => {
  const p = P.defaultProgress();
  const g = cloneRun(3);
  E.beginRun(g);
  clearByBeacon(g);
  const res = P.bankClear(p, { levelId: 3, shards: 0, enemiesDefeated: 0, core: g.cores > 0 }, g.lastClear);
  assert.equal(res.newComponent, true);
  assert.equal(res.componentName, C.WORLDS[0].component.name);
  assert.equal(res.progress.components[0], true);
  assert.equal(P.componentCount(res.progress), 1);
  assert.equal(res.progress.maxLevel, 4);
  assert.equal(res.unlockedNext, true);
  assert.equal(res.progress.cleared[2], true);
  assert.equal(res.progress.stars[2], g.lastClear.stars);
  assert.equal(res.allComponentsNow, false);
  assert.equal(P.levelUnlocked(res.progress, 4), true);
  assert.equal(P.levelUnlocked(res.progress, 5), false);
  assert.equal(p.components[0], false, "the original profile object must not change");
  assert.equal(p.maxLevel, 1);

  // Clearing the same commander level again does not award a second component.
  const g2 = cloneRun(3);
  E.beginRun(g2);
  clearByBeacon(g2);
  const res2 = P.bankClear(res.progress, { levelId: 3, shards: 0, enemiesDefeated: 0 }, g2.lastClear);
  assert.equal(res2.newComponent, false);
  assert.equal(res2.componentName, "");
  assert.equal(P.componentCount(res2.progress), 1);
});

test("progress: a full campaign unlocks level 12, collects 4 components and saves Earth once", () => {
  let p = P.defaultProgress();
  for (let id = 1; id <= 12; id++) {
    const g = cloneRun(id);
    E.beginRun(g);
    g.time = 1;
    g.shards = g.level.shardTotal;
    clearByBeacon(g);
    const res = P.bankClear(p, { levelId: id, shards: 12, enemiesDefeated: 1, core: true }, g.lastClear);
    p = res.progress;
    assert.equal(res.newComponent, id % 3 === 0, `component awarded on level ${id}`);
    assert.equal(P.levelUnlocked(p, Math.min(12, id + 1)), true, `level ${Math.min(12, id + 1)} open after level ${id}`);
    if (id === 11) {
      assert.equal(p.maxLevel, 12, "clearing level 11 opens level 12");
      assert.equal(P.levelUnlocked(p, 12), true);
    }
    if (id === 12) {
      assert.equal(res.earthSavedNow, true);
      assert.equal(p.earthSaved, true);
    }
  }
  assert.equal(P.componentCount(p), 4);
  assert.equal(P.allComponents(p), true);
  assert.equal(p.maxLevel, 12);
  assert.equal(P.clearedPlanetLevels(p), 12);
  assert.equal(P.coreCount(p), 12);
  assert.equal(P.totalStars(p), 36, "12 levels x 3 stars");

  // A second final win does not count as newly saved.
  const fin2 = cloneRun(12);
  E.beginRun(fin2);
  clearByBeacon(fin2);
  const res2 = P.bankClear(p, { levelId: 12, shards: 0, enemiesDefeated: 0 }, fin2.lastClear);
  assert.equal(res2.earthSavedNow, false);
  assert.equal(res2.progress.stars[11], 3);
});

test("progress: bankClear keeps best score and best time", () => {
  let p = P.defaultProgress();
  const g = cloneRun(1);
  E.beginRun(g);
  g.time = 12;
  g.shards = 0;
  clearByBeacon(g);
  const first = P.bankClear(p, { levelId: 1, shards: 0, enemiesDefeated: 0 }, g.lastClear);
  assert.equal(first.newBestScore, true);
  assert.equal(first.newBestTime, true);
  p = first.progress;
  const best = p.bestScore[0];
  const time = p.bestTime[0];

  const g2 = cloneRun(1);
  E.beginRun(g2);
  g2.time = 80;
  clearByBeacon(g2);
  const second = P.bankClear(p, { levelId: 1, shards: 0, enemiesDefeated: 0 }, g2.lastClear);
  assert.equal(second.newBestScore, false);
  assert.equal(second.newBestTime, false);
  assert.equal(second.progress.bestScore[0], best);
  assert.equal(second.progress.bestTime[0], time);
  assert.equal(second.progress.runs, p.runs + 1);
});

test("progress: bankRun counts a failed run and keeps shards", () => {
  const p = P.defaultProgress();
  const next = P.bankRun(p, { shards: 7, enemiesDefeated: 3 });
  assert.equal(next.runs, 1);
  assert.equal(next.shards, 7);
  assert.equal(next.enemiesDefeated, 3);
  assert.equal(p.runs, 0, "the old profile is untouched");
});

test("progress: sanitizeProgress rejects bad data and clamps values", () => {
  const empty = P.sanitizeProgress(null);
  assert.equal(empty.maxLevel, 1);
  assert.equal(empty.components.length, 4);
  assert.equal(empty.stars.length, 12);
  assert.equal(P.sanitizeProgress("nonsense").maxLevel, 1);

  const dirty = P.sanitizeProgress({
    maxLevel: 9999,
    components: [true, true, true, true, true, true],
    stars: new Array(12).fill(99),
    bestScore: [-5, "x", 500],
    bestTime: [-2, 3, "bad"],
    cleared: new Array(12).fill(false),
    shards: -40,
    totalScore: -10,
    runs: 1e20,
    enemiesDefeated: -1,
    earthSaved: true,
  });
  assert.equal(dirty.maxLevel, 12, "maxLevel clamps to level 12");
  assert.equal(dirty.components.length, 4);
  assert.equal(dirty.components[3], true);
  assert.equal(dirty.stars[0], 3);
  assert.equal(dirty.stars[11], 3);
  assert.equal(dirty.bestScore[0], 0);
  assert.equal(dirty.bestScore[1], 0);
  assert.equal(dirty.bestScore[2], 500);
  assert.equal(dirty.bestTime[0], 0);
  assert.equal(dirty.bestTime[1], 3);
  assert.equal(dirty.bestTime[2], 0);
  assert.equal(dirty.shards, 0);
  assert.equal(dirty.totalScore, 0);
  assert.ok(dirty.runs <= 10_000_000);
  assert.equal(dirty.enemiesDefeated, 0);
  assert.equal(dirty.earthSaved, false, "Earth cannot be saved while level 12 is not cleared");
});

test("progress: galaxy summaries, achievements and star totals", () => {
  let p = P.defaultProgress();
  let list = P.planetSummaries(p);
  assert.equal(list.length, 4);
  assert.equal(list[0].unlocked, true);
  assert.equal(list[1].unlocked, false);
  assert.equal(list[0].levelsCleared, 0);
  assert.equal(list[0].maxStars, 9);
  assert.equal(list[0].name, "The Outer Frontier");

  // Clear levels 1..6 in order.
  for (let id = 1; id <= 6; id++) {
    const g = cloneRun(id);
    E.beginRun(g);
    g.time = 1;
    g.shards = g.level.shardTotal;
    clearByBeacon(g);
    p = P.bankClear(p, { levelId: id, shards: g.shards, enemiesDefeated: 2, core: true }, g.lastClear).progress;
  }
  list = P.planetSummaries(p);
  assert.equal(list[0].levelsCleared, 3);
  assert.equal(list[0].stars, 9);
  assert.equal(list[0].componentOwned, true);
  assert.equal(list[1].levelsCleared, 3);
  assert.equal(list[1].stars, 9);
  assert.equal(list[1].componentOwned, true);
  assert.equal(list[2].levelsCleared, 0);
  assert.equal(list[2].unlocked, true);
  assert.equal(list[2].componentOwned, false);
  assert.equal(P.totalStars(p), 18);
  assert.equal(P.planetEntryLevel(p, 0), 3);
  assert.equal(P.planetEntryLevel(p, 1), 6);
  assert.equal(P.planetEntryLevel(p, 2), 7);
  assert.equal(P.planetEntryLevel(p, 3), 10, "a locked galaxy points at its first level");
  assert.equal(P.starsForLevel(p, 6), 3);

  const ach = P.achievementList(p);
  const earned = Object.fromEntries(ach.map((a) => [a.def.id, a.earned]));
  assert.equal(earned["first-landing"], true);
  assert.equal(earned["new-friend"], true);
  assert.equal(earned["half-fleet"], true, "2 of 4 components");
  assert.equal(earned["ten-of-ten"], false);
  assert.equal(earned["core-hunter"], false, "only 6 cores found so far");
  assert.equal(earned["galaxy-guard"], false);
  assert.equal(earned["earths-shield"], false);
  assert.equal(P.achievementEarned("unknown", p), false);
  assert.equal(P.allComponents(p), false);
});

/* ------------------------- rocks, rifts and suit jets ---------------------- */

test("levels: floating rocks are solid, and every level holds space warps with rift sub-levels", () => {
  let rockTiles = 0;
  let warpCount = 0;
  for (let id = 1; id <= C.PLANET_LEVELS; id++) {
    const lv = L.getLevel(id);
    assert.ok(lv.warps.length >= 1, `level ${id} has a space warp`);
    warpCount += lv.warps.length;
    assert.equal(lv.warps.length, C.LEVEL_SPECS[id - 1].warps, `level ${id} warp count from its design`);
    for (const w of lv.warps) {
      assert.ok(w.x < lv.goalX - C.TILE * 4, `level ${id} warp sits before the goal`);
      assert.equal(w.groundY, C.GROUND_ROW * C.TILE);
    }
    for (let i = 0; i < lv.tiles.length; i++) if (lv.tiles[i] === C.T.ROCK) rockTiles++;
  }
  assert.equal(warpCount, 4 + 8 * 2, "4 levels with one warp and 8 levels with two");
  assert.ok(rockTiles > 100, "floating rocks appear in the levels");
  const lv = L.getLevel(1);
  const fake = { ...lv, tiles: new Uint8Array(lv.tiles) };
  fake.tiles[10 * fake.cols + 10] = C.T.ROCK;
  assert.equal(L.solidAt(fake, 10, 10), true);
  assert.equal(L.supportAt(fake, 10, 10), true);
  assert.equal(C.isSolid(C.T.ROCK), true);

  for (let id = 1; id <= C.PLANET_LEVELS; id++) {
    const main = L.getLevel(id);
    for (const w of main.warps) {
      const sub = L.getSubLevel(id, w.subIndex);
      assert.equal(sub, L.getSubLevel(id, w.subIndex), "sub-levels are cached");
      assert.ok(sub.sub && sub.sub.parentId === id, `sub-level for level ${id} knows its parent`);
      assert.equal(sub.sub.index, w.subIndex);
      assert.equal(sub.leader, false);
      assert.equal(sub.finale, false);
      assert.equal(sub.boss, null, "no boss inside a rift");
      assert.equal(sub.beams.length, 0, "no beams inside a rift");
      assert.ok(sub.cols >= 30, `rift for level ${id} has room`);
      assert.ok(sub.goalX > sub.startX + 18 * C.TILE, `rift for level ${id} has a run to the exit`);
      const stx = Math.floor(sub.startX / C.TILE);
      const sty = Math.floor(sub.startY / C.TILE);
      assert.ok(L.supportAt(sub, stx, sty), "rift start is solid");
      const gtx = Math.floor(sub.goalX / C.TILE);
      const gty = Math.floor(sub.goalBaseY / C.TILE);
      assert.ok(L.solidAt(sub, gtx, gty), "rift exit sits on solid ground");
      assert.ok(sub.enemies.length >= 1, "rift has an enemy");
      assert.ok(sub.shards.length >= 12, "rift has bonus shards");
      assert.equal(sub.cores.length, 0);
      assert.equal(sub.warps.length, 0);
      assert.equal(L.themeForLevelData(sub).biome, "rift");
      for (let i = 0; i < sub.tiles.length; i++) assert.ok(sub.tiles[i] >= 0 && sub.tiles[i] <= 5);
    }
  }
});

test("engine: a second jump press in the air flies with the suit jets", () => {
  const g = quietRun(1);
  const p = g.player;
  const floor = p.y;
  E.updateRun(g, DT, { ...NO_INPUT, jump: true });
  step(g, 0.28, { ...NO_INPUT, jump: true });
  const peakJump = floor - p.y;
  assert.ok(peakJump > C.TILE * 3, "the space-suit jump clears three tiles");
  E.updateRun(g, DT, NO_INPUT);
  E.updateRun(g, DT, { ...NO_INPUT, jump: true });
  assert.equal(p.jetActive, true, "the jets light on the second press");
  assert.ok(g.sfx.includes("jet"));
  const fuel0 = p.jetFuel;
  step(g, 0.35, { ...NO_INPUT, jump: true });
  assert.equal(p.jetActive, true);
  assert.ok(p.jetFuel < fuel0, "flying burns fuel");
  assert.ok(floor - p.y > peakJump + C.TILE * 2, "the jets climb well above a jump");
  assert.ok(E.snapshotHud(g).jetFuel < 1, "the HUD shows less fuel");
  step(g, 1.1, { ...NO_INPUT, jump: true });
  assert.equal(p.jetActive, false, "empty jets stop");
  step(g, 2.4, NO_INPUT);
  assert.equal(p.onGround, true);
  assert.ok(p.jetFuel > C.PHYS.jetFuelMax * 0.9, "fuel refills on the ground");
});

test("engine: a rift keeps the weapon and returns the boss and beams to the main level", () => {
  const g = quietRun(3);
  const p = g.player;
  const main = g.level;
  const beamCount = g.beams.length;
  const boss = g.boss;
  const warp = g.warpsState[0];
  assert.ok(warp, "level 3 has a warp");
  p.weapon = "spread";
  p.x = warp.x - p.w / 2;
  p.y = warp.groundY - p.h;
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  E.updateRun(g, DT, NO_INPUT);
  assert.ok(g.sub, "Nova enters the rift");
  assert.equal(warp.used, true);
  assert.ok(g.level.sub, "the active map is the sub-level");
  assert.equal(g.levelId, 3, "the main level id stays the same");
  assert.equal(g.boss, null, "no boss in the rift");
  assert.equal(g.beams.length, 0, "no beams in the rift");
  assert.equal(p.weapon, "spread", "the weapon carries into the rift");
  assert.equal(E.snapshotHud(g).inRift, true);
  assert.ok(g.sfx.includes("warp"));
  assert.ok(p.x < C.VIEW_W, "Nova starts at the left of the rift");

  for (const e of g.enemies) e.state = "dead";
  g.asteroidTimer = 999;
  p.x = g.level.goalX - p.w / 2;
  p.y = g.level.goalBaseY - p.h;
  p.vx = 0;
  p.vy = 0;
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.sub, null, "the exit warp returns Nova to the main level");
  assert.equal(g.level, main);
  assert.equal(g.warpsState[0].used, true, "the warp stays closed");
  assert.equal(g.subCleared, 1);
  assert.equal(g.boss, boss, "the boss is back in the main level");
  assert.equal(g.beams.length, beamCount, "the beams are back in the main level");
  assert.equal(E.snapshotHud(g).inRift, false);
  assert.ok(g.score >= C.SCORE.rift, "clearing a rift gives bonus points");
  assert.equal(g.status, "playing");
  assert.ok(p.invuln > 0, "a short grace period follows the return");
  assert.ok(Math.abs(p.x + p.w / 2 - warp.x) < 2, "Nova returns at the warp");
});

test("engine: blaster bolts split a big asteroid and break small ones", () => {
  const g = quietRun(1);
  const p = standAt(g, 4 * C.TILE);
  const ay = p.y + p.h * 0.42;
  g.asteroids.push({ id: 900, x: p.x + 150, y: ay, vx: 0, vy: 0, r: 17, size: 1, rot: 0, spin: 0 });
  g.nextAsteroidId = 950;
  E.updateRun(g, DT, { ...NO_INPUT, shoot: true });
  step(g, 0.3, NO_INPUT);
  assert.equal(g.asteroids.filter((a) => a.size === 1).length, 0, "the big rock is gone");
  assert.equal(g.asteroids.filter((a) => a.size === 0).length, 2, "the big rock splits into two small rocks");
  assert.ok(g.score >= C.SCORE.asteroid, "splitting gives points");

  const g2 = quietRun(1);
  const p2 = standAt(g2, 4 * C.TILE);
  g2.asteroids.push({ id: 901, x: p2.x + 130, y: p2.y + p2.h * 0.42, vx: 0, vy: 0, r: 10, size: 0, rot: 0, spin: 0 });
  E.updateRun(g2, DT, { ...NO_INPUT, shoot: true });
  step(g2, 0.3, NO_INPUT);
  assert.equal(g2.asteroids.length, 0, "the small rock breaks");
  assert.ok(g2.score >= C.SCORE.asteroidSmall, "a broken rock gives points");
});

test("engine: a falling asteroid hurts Nova, and a shield blocks it", () => {
  const g = quietRun(1);
  const p = standAt(g, 4 * C.TILE);
  const place = () => {
    g.asteroids.length = 0;
    g.asteroids.push({ id: 1, x: p.x + p.w / 2, y: p.y + p.h / 2, vx: 0, vy: 0, r: 12, size: 0, rot: 0, spin: 0 });
    g.asteroidTimer = 999;
  };
  p.shield = true;
  place();
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(g.hitsTaken, 1);
  assert.equal(p.shield, false);
  assert.equal(p.dead, false, "the shield absorbs the asteroid hit");
  assert.equal(g.asteroids.length, 0);

  p.invuln = 0;
  standAt(g, 4 * C.TILE);
  place();
  E.updateRun(g, DT, NO_INPUT);
  assert.equal(p.dead, true);
  assert.equal(g.failReason, "Hit by an asteroid");
  assert.equal(g.lives, C.MAX_LIVES - 1);
});

test("engine: asteroids fall on their own during a run, and stop when a boss wakes", () => {
  const g = quietRun(2);
  g.asteroidTimer = 0.05;
  step(g, 0.4, { ...NO_INPUT, right: true });
  assert.ok(g.asteroids.length >= 1, "an asteroid falls on the field");
  assert.ok(g.asteroids[0].vy > 0, "the asteroid falls down");
  assert.ok(Math.abs(g.asteroids[0].x - (g.player.x + g.player.w / 2)) > 80, "it does not spawn on Nova");

  // The boss fight is one-on-one: rocks clear when the boss wakes and none spawn.
  const g2 = quietRun(1);
  g2.asteroids.push({ id: 5, x: g2.boss.x - 600, y: 100, vx: 0, vy: 0, r: 12, size: 0, rot: 0, spin: 0 });
  faceBoss(g2);
  E.updateRun(g2, DT, NO_INPUT);
  assert.equal(g2.boss.state, "active", "the boss wakes at the standoff");
  assert.equal(g2.asteroids.length, 0, "rocks clear out at the start of the boss fight");
  g2.asteroidTimer = 0.01;
  step(g2, 0.5, NO_INPUT);
  assert.equal(g2.asteroids.length, 0, "no rocks fall during the boss fight");
});

/* ---------------------------------- gamepad -------------------------------- */

test("gamepad: standard pads map movement, jump, blaster, confirm and pause", () => {
  const btn = (pressed) => ({ pressed, value: pressed ? 1 : 0 });
  const buttons = Array.from({ length: 17 }, () => btn(false));
  buttons[15] = btn(true); // D-pad right
  buttons[0] = btn(true); // A jump / confirm
  buttons[2] = btn(true); // X blaster
  const pad = { connected: true, axes: [0, 0], buttons };
  const one = G.readPad(pad);
  assert.equal(one.connected, true);
  assert.equal(one.right, true);
  assert.equal(one.left, false);
  assert.equal(one.jump, true);
  assert.equal(one.shoot, true);
  assert.equal(one.confirm, true);
  assert.equal(one.start, false);

  const stick = { connected: true, axes: [-0.8, 0], buttons: [] };
  assert.equal(G.readPad(stick).left, true);
  assert.equal(G.readPad({ connected: true, axes: [-0.2, 0], buttons: [] }).left, false, "stick deadzone");
  assert.equal(G.readPad({ connected: true, axes: [0, 0], buttons: [null, { pressed: true }] }).jump, true, "B also jumps");

  const startButtons = [];
  startButtons[9] = { pressed: true };
  assert.equal(G.readPad({ connected: true, axes: [0, 0], buttons: startButtons }).start, true);
  const rbButtons = [];
  rbButtons[5] = { pressed: true };
  assert.equal(G.readPad({ connected: true, axes: [0, 0], buttons: rbButtons }).shoot, true, "RB fires");

  const merged = G.readPads([null, { connected: false, buttons: [btn(true)] }, pad, stick]);
  assert.equal(merged.connected, true);
  assert.equal(merged.right, true);
  assert.equal(merged.left, true);
  assert.equal(merged.shoot, true);
  assert.equal(G.readPads(null).connected, false);
});

test("gamepad: rumble picks the strongest event and uses the vibration actuator", () => {
  assert.equal(G.rumbleEffectForSfx(["shard", "shoot"]), null);
  assert.equal(G.rumbleEffectForSfx(["stomp", "asteroid"]), "hit");
  assert.equal(G.rumbleEffectForSfx(["asteroid", "warp"]), "warp");
  assert.equal(G.rumbleEffectForSfx(["warp", "die"]), "die");
  assert.equal(G.rumbleEffectForSfx(["die", "clear"]), "clear");
  const calls = [];
  const actuator = {
    playEffect: (type, params) => {
      calls.push({ type, params });
      return Promise.resolve();
    },
  };
  G.playRumble([{ connected: true, vibrationActuator: actuator }], "warp");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].type, "dual-rumble");
  assert.ok(calls[0].params.duration > 0 && calls[0].params.strongMagnitude > 0);
  let pulsed = 0;
  G.playRumble(
    [{ connected: true, hapticActuators: [{ pulse: () => { pulsed += 1; } }] }, { connected: false, vibrationActuator: actuator }],
    "stomp"
  );
  assert.equal(pulsed, 1);
  assert.equal(calls.length, 1, "disconnected pads are skipped");
  assert.doesNotThrow(() =>
    G.playRumble([{ connected: true, vibrationActuator: { playEffect: () => { throw new Error("no"); } } }], "hit")
  );
});
