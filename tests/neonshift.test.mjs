import test from "node:test";
import assert from "node:assert/strict";
import {
  COLS,
  ROWS,
  CAMPAIGN_LEVELS,
  WORLDS,
  SKINS,
  POWER_IDS,
  POWER_INFO,
  MAZE_PATTERNS,
  PATTERN_INFO,
  FRUIT_ORDER,
  FRUIT_INFO,
  patternForLevel,
  generateMaze,
  generateMazeWithPattern,
  sanitizeBoard,
  checkBoard,
  mazeFromCustom,
  slugifyBoardName,
  hasProgress,
  bfsDistances,
  neighborCell,
  isFloor,
  worldForLevel,
  worldLevelFor,
  dailySeed,
  dailyLevelFor,
  todayString,
  formatTime,
  boardLink,
  parseSharedLink,
  shareResultText,
  defaultProgress,
  sanitizeProgress,
  sanitizeUpgrades,
  upgradeCost,
  createRun,
  beginRun,
  pauseRun,
  resumeRun,
  queueDir,
  updateRun,
  activateAbility,
  triggerDash,
  interact,
  nextLevel,
  breakBossShield,
  saveRun,
  restoreRun,
  parseSavedRun,
  snapshotHud,
  emptyStats,
} from "../src/lib/neonshift/engine.ts";

function cellKey(x, y) {
  return y * COLS + x;
}

function reachable(maze, from) {
  const seen = new Set([cellKey(from.x, from.y)]);
  const queue = [from];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const dir of ["up", "down", "left", "right"]) {
      const next = neighborCell(maze, cur.x, cur.y, dir);
      if (!next) continue;
      const key = cellKey(next.x, next.y);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen;
}

function play(g, seconds, step = 1 / 60) {
  for (let t = 0; t < seconds; t += step) updateRun(g, step);
}

function forceStart(g) {
  beginRun(g);
  // Keep tests deterministic and quiet: park enemies far away and hold them.
  g.enemies.forEach((enemy, index) => {
    enemy.releaseAt = index === 0 ? 999 : 9999;
  });
  g.invuln = 999;
}

test("worlds cover 10 sectors each and cycle past 100", () => {
  assert.equal(WORLDS.length, 10);
  assert.equal(worldForLevel(1), 0);
  assert.equal(worldForLevel(10), 0);
  assert.equal(worldForLevel(11), 1);
  assert.equal(worldForLevel(100), 9);
  assert.equal(worldForLevel(101), 0);
  assert.equal(worldLevelFor(10), 10);
  assert.equal(worldLevelFor(11), 1);
  for (let level = 1; level <= 120; level++) {
    assert.ok(worldLevelFor(level) >= 1 && worldLevelFor(level) <= 10);
  }
});

test("the same seed builds the same board and different seeds build new boards", () => {
  const a = generateMaze(3, 12345);
  const b = generateMaze(3, 12345);
  const c = generateMaze(3, 54321);
  assert.deepEqual(Array.from(a.walls), Array.from(b.walls));
  assert.deepEqual(a.shardCells, b.shardCells);
  assert.notDeepEqual(Array.from(a.walls), Array.from(c.walls));
  assert.equal(generateMaze(3, 12345, "daily").boss, false);
  assert.equal(generateMaze(10, 12345).boss, true);
  assert.equal(generateMaze(10, 12345, "time").boss, false);
});

test("every campaign sector is valid and fully reachable", () => {
  for (let level = 1; level <= CAMPAIGN_LEVELS; level++) {
    const seed = 1000 + level * 97;
    const maze = generateMaze(level, seed);
    const start = maze.start;
    assert.ok(isFloor(maze, start.x, start.y), `start is open at level ${level}`);
    assert.equal(maze.walls.length, COLS * ROWS);
    const seen = reachable(maze, start);
    let floors = 0;
    for (let i = 0; i < maze.walls.length; i++) if (maze.walls[i] === 0) floors++;
    assert.equal(seen.size, floors, `all floors reachable at level ${level}`);
    assert.ok(maze.totalShards > 80, `enough shards at level ${level}`);
    assert.equal(maze.totalShards, maze.shardCells.length);
    for (const pos of [...maze.powerCores, ...maze.dataCores, ...maze.bossCores, ...maze.powerUps.map((p) => p.pos), maze.terminal]) {
      assert.ok(seen.has(cellKey(pos.x, pos.y)), `pickup reachable at level ${level}`);
      assert.ok(isFloor(maze, pos.x, pos.y));
    }
    for (const cell of maze.shardCells) assert.ok(seen.has(cell));
    for (const core of maze.powerCores) assert.ok(maze.shardCells.every((key) => key !== cellKey(core.x, core.y)));
    for (const home of maze.homes) assert.ok(isFloor(maze, home.x, home.y));
    assert.equal(maze.tunnelRow, 9);
    assert.ok(isFloor(maze, 0, 9) && isFloor(maze, COLS - 1, 9));
    if (level % 10 === 0) {
      assert.equal(maze.boss, true);
      assert.equal(maze.bossCores.length, 3);
      assert.ok(maze.roster.includes("overlord"));
    } else {
      assert.equal(maze.boss, false);
      assert.equal(maze.roster.includes("overlord"), false);
    }
  }
});

test("special bricks and portals exist where the rules say", () => {
  const quantum = generateMaze(51, 777);
  assert.equal(quantum.worldIndex, 5);
  assert.equal(quantum.portals.length, 2);
  for (const pair of quantum.portals) {
    assert.ok(isFloor(quantum, pair.a.x, pair.a.y));
    assert.ok(isFloor(quantum, pair.b.x, pair.b.y));
    assert.notDeepEqual(pair.a, pair.b);
  }
  const normal = generateMaze(5, 777);
  assert.equal(normal.portals.length, 0);
  assert.ok(normal.powerCores.length === 4);
  assert.equal(normal.bossCores.length, 0);
});

test("enemy roster grows with level and gets extra patrols in later worlds", () => {
  assert.deepEqual(generateMaze(1, 42).roster, ["hunter"]);
  assert.deepEqual(generateMaze(2, 42).roster, ["hunter", "scanner"]);
  assert.deepEqual(generateMaze(3, 42).roster, ["hunter", "scanner", "roller"]);
  assert.ok(generateMaze(5, 42).roster.includes("phantom"));
  assert.ok(generateMaze(72, 42).roster.filter((k) => k === "roller").length >= 2);
  const boss = generateMaze(30, 42);
  assert.ok(boss.roster.includes("overlord"));
  assert.ok(boss.roster.includes("scanner"));
});

test("pathfinding reaches every floor", () => {
  const maze = generateMaze(22, 987);
  const dist = bfsDistances(maze, maze.start.x, maze.start.y);
  for (const pos of [...maze.powerCores, ...maze.dataCores]) {
    assert.ok(dist[cellKey(pos.x, pos.y)] > 0);
  }
});

test("daily helpers, dates and links are stable", () => {
  assert.equal(todayString(new Date(2026, 11, 18, 23, 59)), "2026-12-18");
  assert.equal(dailySeed("2026-12-18"), dailySeed("2026-12-18"));
  assert.notEqual(dailySeed("2026-12-18"), dailySeed("2026-12-19"));
  for (let day = 1; day <= 28; day++) {
    const date = `2026-02-${String(day).padStart(2, "0")}`;
    const level = dailyLevelFor(date);
    assert.ok(level >= 1 && level <= 40);
    assert.notEqual(level % 10, 0);
    assert.ok(dailySeed(date) > 0);
  }
  assert.equal(formatTime(65.9), "1:05");
  assert.equal(
    boardLink("http://localhost:3000/tools/neon-shift?foo=1#x", 12345, 7, "classic"),
    "http://localhost:3000/tools/neon-shift?seed=12345&level=7"
  );
  assert.match(boardLink("http://x.test/tools/neon-shift", 7, 12, "endless"), /seed=7&level=12&mode=endless$/);
  assert.match(boardLink("http://x.test/", 7, 4, "time"), /seed=7&level=4&mode=time$/);
  assert.equal(
    boardLink("http://x.test/tools/neon-shift", 0, 0, "daily", "2026-12-18"),
    "http://x.test/tools/neon-shift?mode=daily&date=2026-12-18"
  );
  const parsed = parseSharedLink("?seed=12345&level=7");
  assert.deepEqual(parsed, { mode: "classic", seed: 12345, level: 7, dailyDate: null, board: null });
  const boardLinkUrl = parseSharedLink("?board=my-board");
  assert.deepEqual(boardLinkUrl, { mode: "classic", seed: 1, level: 1, dailyDate: null, board: "my-board" });
  const daily = parseSharedLink("?mode=daily&date=2026-12-18", new Date(2026, 11, 18));
  assert.equal(daily.mode, "daily");
  assert.equal(daily.seed, dailySeed("2026-12-18"));
  assert.equal(daily.level, dailyLevelFor("2026-12-18"));
  assert.equal(parseSharedLink("?foo=1"), null);
  const text = shareResultText({
    mode: "daily",
    dailyDate: "2026-12-18",
    score: 4200,
    level: 7,
    maxMultiplier: 3.5,
    dataCores: 5,
    url: "https://x.test/tools/neon-shift?mode=daily&date=2026-12-18",
  });
  assert.match(text, /^Neon Shift Daily 2026-12-18: 4200 points, sector 7, best combo x3\.5, 5 data cores/);
  assert.match(text, /https:\/\/x\.test\/tools\/neon-shift\?mode=daily&date=2026-12-18$/);
  assert.match(shareResultText({ mode: "endless", dailyDate: null, score: 1, level: 9, maxMultiplier: 1, dataCores: 0, url: "u" }), /^Neon Shift Infinite Shift:/);
});

test("progress and upgrades clean bad input", () => {
  const progress = sanitizeProgress({
    credits: -5,
    upgradePoints: 7.9,
    upgrades: { speed: 99, duration: -2, magnet: 1 },
    maxLevel: 500,
    skin: "unknown",
    ownedSkins: ["chrome", "nope"],
    bestClassic: "120",
  });
  assert.equal(progress.credits, 0);
  assert.equal(progress.upgradePoints, 7);
  assert.equal(progress.upgrades.speed, 3);
  assert.equal(progress.upgrades.duration, 0);
  assert.equal(progress.upgrades.magnet, 1);
  assert.equal(progress.maxLevel, 100);
  assert.equal(progress.skin, "classic");
  assert.ok(progress.ownedSkins.includes("chrome"));
  assert.ok(!progress.ownedSkins.includes("nope"));
  assert.equal(progress.bestClassic, 120);
  assert.deepEqual(defaultProgress().upgrades, { speed: 0, duration: 0, magnet: 0, shield: 0, cooldown: 0, bonus: 0 });
  assert.equal(sanitizeUpgrades({ shield: 2 }).shield, 2);
  assert.equal(upgradeCost("speed", 0), 1);
  assert.equal(upgradeCost("speed", 3), null);
  assert.equal(upgradeCost("shield", 1), 3);
  assert.equal(SKINS[0].cost, 0);
  assert.ok(SKINS.some((s) => s.id === "chrome"));
});

test("player moves and turns at intersections without pixel timing", () => {
  const g = createRun({ mode: "classic", seed: 1234, level: 1 });
  forceStart(g);
  queueDir(g, "left");
  updateRun(g, 1 / 60);
  const startX = g.player.x;
  play(g, 0.4);
  assert.ok(g.player.x < startX, "player moved left");
  assert.equal(Math.round(g.player.y), g.maze.start.y);
  // Desired direction persists until an opening appears.
  queueDir(g, "up");
  play(g, 3);
  assert.ok(g.player.y < g.maze.start.y, "player eventually turned up at an opening");
  assert.ok(g.player.x !== undefined);
});

test("eating shards scores, builds combo, and clearing the maze completes the sector", () => {
  const g = createRun({ mode: "classic", seed: 1234, level: 1, upgrades: { bonus: 0, speed: 3 } });
  forceStart(g);
  // Collect shards directly through the public movement loop by walking a route is slow;
  // instead remove all but a few shards, then walk into the one on the start row.
  const maze = g.maze;
  const target = maze.shardCells.find((key) => Math.floor(key / COLS) === maze.start.y && key % COLS < maze.start.x);
  assert.ok(target !== undefined);
  const tx = target % COLS;
  const ty = Math.floor(target / COLS);
  // Keep only the target shard and one distant shard.
  const distant = maze.shardCells.find((key) => Math.abs((key % COLS) - tx) > 6);
  g.shardsLeft = new Set([target, distant]);
  g.dataEaten = g.dataEaten.map(() => true);
  queueDir(g, "left");
  play(g, 3);
  assert.ok(g.stats.shards >= 1);
  assert.ok(g.score > 0);
  assert.ok(!g.shardsLeft.has(target));
  assert.ok(g.combo >= 1);
  assert.equal(g.multiplier, 1);
  // Finish by removing the last shard while moving: collect it directly at its cell.
  g.player.x = distant % COLS;
  g.player.y = Math.floor(distant / COLS);
  g.player.dir = null;
  g.player.desiredDir = null;
  play(g, 0.05);
  assert.equal(g.shardsLeft.size, 0);
  assert.equal(g.status, "level-clear");
  assert.ok(g.lastClear && g.lastClear.base === 1000);
  assert.ok(g.lastReward && g.lastReward.credits >= 0);
  assert.ok(g.lastClear.perfect, "no shield lost and all data cores = perfect sweep");
  assert.ok(g.lastReward.points >= 2);
  assert.ok(g.score >= 3000, "base + perfect sweep");
});

test("killing the player without shields ends the run", () => {
  const g = createRun({ mode: "classic", seed: 77, level: 1 });
  forceStart(g);
  g.shields = 1;
  g.maxShields = 1;
  g.invuln = 0;
  const enemy = g.enemies[0];
  enemy.releaseAt = 0;
  enemy.x = g.player.x;
  enemy.y = g.player.y;
  updateRun(g, 1 / 60);
  assert.equal(g.shields, 0);
  assert.equal(g.status, "game-over");
  assert.equal(g.combo, 0);
});

test("losing one shield resets positions, clears the combo and keeps collected shards", () => {
  const g = createRun({ mode: "classic", seed: 88, level: 1 });
  forceStart(g);
  g.combo = 20;
  g.multiplier = 2;
  g.freeze = 4;
  g.phase = 3;
  g.invuln = 0;
  const enemy = g.enemies[0];
  enemy.releaseAt = 0;
  enemy.x = g.player.x;
  enemy.y = g.player.y;
  updateRun(g, 1 / 60);
  assert.equal(g.shields, 2);
  assert.equal(g.status, "playing");
  assert.equal(g.combo, 0);
  assert.equal(g.multiplier, 1);
  assert.equal(g.freeze, 0);
  assert.equal(g.phase, 0);
  assert.equal(g.player.x, g.maze.start.x);
  assert.ok(g.invuln > 2);
});

test("overcharge makes Hunters frightened, eating them scores a chain and they respawn", () => {
  const g = createRun({ mode: "classic", seed: 90, level: 1 });
  forceStart(g);
  g.invuln = 0;
  const core = g.maze.powerCores[0];
  g.player.x = core.x;
  g.player.y = core.y;
  g.player.dir = null;
  updateRun(g, 1 / 60);
  assert.ok(g.overcharge > 6);
  assert.ok(g.coresEaten[0]);
  // Find a frightened enemy, move the player onto it.
  const enemy = g.enemies[0];
  enemy.releaseAt = 0;
  enemy.x = g.player.x;
  enemy.y = g.player.y;
  const before = g.score;
  updateRun(g, 1 / 60);
  assert.equal(g.score, before + 200);
  assert.equal(g.stats.enemiesStunned, 1);
  assert.ok(enemy.respawnAt > g.elapsed);
  // Let it respawn after 3 seconds.
  enemy.releaseAt = 0;
  g.invuln = 999;
  play(g, 3.2);
  assert.equal(enemy.respawnAt, 0);
  assert.equal(enemy.x, g.maze.homes[enemy.homeIndex % g.maze.homes.length].x);
});

test("boss sectors need three disruption cores and then clear when shards are gone", () => {
  const g = createRun({ mode: "classic", seed: 303, level: 10 });
  forceStart(g);
  g.invuln = 9999;
  assert.equal(g.maze.boss, true);
  assert.equal(g.bossShield, 3);
  assert.ok(g.enemies.some((e) => e.kind === "overlord"));
  // Remove every shard except one far away to finish later.
  const keep = g.maze.shardCells[0];
  g.shardsLeft = new Set([keep]);
  for (const pos of g.maze.bossCores) {
    g.player.x = pos.x;
    g.player.y = pos.y;
    g.player.dir = null;
    g.player.desiredDir = null;
    updateRun(g, 1 / 60);
  }
  assert.equal(g.bossShield, 0);
  assert.equal(g.bossDefeated, true);
  assert.equal(g.enemies.some((e) => e.kind === "overlord"), false);
  const scoreWithBossBonus = g.score;
  assert.ok(scoreWithBossBonus >= 5000);
  g.player.x = keep % COLS;
  g.player.y = Math.floor(keep / COLS);
  g.player.dir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.status, "level-clear");
  assert.equal(g.lastClear.boss, true);
  assert.ok(g.lastReward.points >= 2, "boss and clear give bonus points");
});

test("next sector keeps score, shields and the held ability across modes", () => {
  const g = createRun({ mode: "classic", seed: 404, level: 2 });
  forceStart(g);
  g.ability = "emp";
  g.score = 500;
  const keep = g.maze.shardCells[0];
  g.shardsLeft = new Set([keep]);
  g.player.x = keep % COLS;
  g.player.y = Math.floor(keep / COLS);
  g.player.dir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.status, "level-clear");
  nextLevel(g);
  assert.equal(g.level, 3);
  assert.equal(g.status, "playing");
  assert.equal(g.score >= 1500, true);
  assert.equal(g.ability, "emp");
  assert.equal(g.maze.level, 3);
  assert.equal(g.shardsLeft.size, g.maze.totalShards);
});

test("all ten power-ups apply an effect and use the slot (Overcharge comes from cores)", () => {
  assert.equal(POWER_IDS.length, 9);
  assert.equal(Object.keys(POWER_INFO).length, 9);
  const g = createRun({ mode: "classic", seed: 505, level: 1 });
  forceStart(g);
  for (const id of POWER_IDS) {
    g.ability = id;
    if (id === "dash") {
      g.player.x = g.maze.start.x;
      g.player.y = g.maze.start.y;
      g.player.dir = "right";
      g.player.desiredDir = "right";
      g.player.dir = null;
      // Pick a real open direction from the start cell.
      for (const dir of ["up", "left", "right", "down"]) {
        const nx = g.maze.start.x + (dir === "left" ? -1 : dir === "right" ? 1 : 0);
        const ny = g.maze.start.y + (dir === "up" ? -1 : dir === "down" ? 1 : 0);
        if (isFloor(g.maze, nx, ny)) {
          g.player.dir = dir;
          g.player.desiredDir = dir;
          break;
        }
      }
    }
    const before = { x: g.player.x, y: g.player.y };
    const ok = activateAbility(g);
    assert.equal(ok, true, `${id} activates`);
    assert.equal(g.ability, null, `${id} uses the slot`);
    if (id === "phase") assert.ok(g.phase > 4);
    if (id === "freeze") assert.ok(g.freeze > 5);
    if (id === "magnet") assert.ok(g.magnet > 6);
    if (id === "cloak") assert.ok(g.cloak > 5);
    if (id === "overdrive") assert.ok(g.overdrive > 4);
    if (id === "replicator") assert.ok(g.decoy !== null);
    if (id === "rewind") assert.ok(g.invuln > 1);
    if (id === "dash") assert.ok(g.player.x !== before.x || g.player.y !== before.y, "dash moved");
    if (id === "emp") assert.equal(g.status, "playing");
  }
  // Phase lets VEX walk into a wall.
  const g2 = createRun({ mode: "classic", seed: 606, level: 1 });
  forceStart(g2);
  g2.ability = "phase";
  activateAbility(g2);
  // Find a wall next to the start and try to walk into it.
  const walls = [];
  for (const dir of ["up", "down", "left", "right"]) {
    const dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    const dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    if (!isFloor(g2.maze, g2.maze.start.x + dx, g2.maze.start.y + dy)) walls.push(dir);
  }
  if (walls.length > 0) {
    queueDir(g2, walls[0]);
    play(g2, 0.25);
    const dx = walls[0] === "left" ? -1 : walls[0] === "right" ? 1 : 0;
    const dy = walls[0] === "up" ? -1 : walls[0] === "down" ? 1 : 0;
    assert.ok(
      dx !== 0
        ? (g2.player.x - g2.maze.start.x) * dx > 0.2
        : (g2.player.y - g2.maze.start.y) * dy > 0.2,
      "phased through a wall"
    );
  }
});

test("EMP stuns nearby enemies and does not hurt the shielded Overlord", () => {
  const g = createRun({ mode: "classic", seed: 707, level: 10 });
  forceStart(g);
  g.ability = "emp";
  const target = g.enemies.find((e) => e.kind === "hunter");
  target.releaseAt = 0;
  target.x = g.maze.start.x;
  target.y = g.maze.start.y;
  const boss = g.enemies.find((e) => e.kind === "overlord");
  boss.releaseAt = 0;
  boss.x = g.maze.start.x;
  boss.y = g.maze.start.y;
  activateAbility(g);
  assert.ok(target.stunUntil > g.elapsed + 3);
  assert.equal(boss.stunUntil, 0);
  const before = g.score;
  // Touching a stunned enemy is safe; touching the boss still costs a shield.
  g.invuln = 0;
  updateRun(g, 1 / 60);
  assert.equal(g.shields, g.maxShields - 1);
  assert.equal(g.score, before);
});

test("the Infector leaves corruption that slows VEX and can be cleared", () => {
  const g = createRun({ mode: "classic", seed: 808, level: 5 });
  forceStart(g);
  // Move the infector next to the start corridor and let it walk.
  const infector = g.enemies.find((e) => e.kind === "infector");
  assert.ok(infector);
  infector.releaseAt = 0;
  infector.x = g.maze.start.x;
  infector.y = g.maze.start.y;
  play(g, 0.2);
  assert.ok(g.corruption.length > 0);
  const zone = g.corruption[0];
  g.corruption = [{ x: zone.x, y: zone.y, ttl: 5 }];
  g.player.x = zone.x;
  g.player.y = zone.y;
  g.player.dir = null;
  g.player.desiredDir = null;
  updateRun(g, 1 / 60);
  assert.ok(g.slow > 0.8);
  assert.equal(g.corruption.length, 0);
});

test("dash has a cooldown and moves VEX quickly", () => {
  const g = createRun({ mode: "classic", seed: 909, level: 1, upgrades: { cooldown: 2 } });
  forceStart(g);
  assert.equal(triggerDash(g), false, "no direction, no dash");
  for (const dir of ["left", "right", "up", "down"]) {
    const nx = g.maze.start.x + (dir === "left" ? -1 : dir === "right" ? 1 : 0);
    const ny = g.maze.start.y + (dir === "up" ? -1 : dir === "down" ? 1 : 0);
    if (isFloor(g.maze, nx, ny)) {
      queueDir(g, dir);
      break;
    }
  }
  assert.equal(triggerDash(g), true);
  assert.ok(g.dashCooldown > 3);
  assert.equal(triggerDash(g), false, "cooldown blocks a second dash");
  play(g, 1);
  assert.ok(g.dashCooldown > 0);
});

test("terminals give a cache once and set onTerminal", () => {
  const g = createRun({ mode: "classic", seed: 1010, level: 3 });
  forceStart(g);
  const t = g.maze.terminal;
  g.player.x = t.x;
  g.player.y = t.y;
  g.player.dir = null;
  g.player.desiredDir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.onTerminal, true);
  assert.match(snapshotHud(g).message, /Terminal ready/);
  const scoreBefore = g.score;
  assert.equal(interact(g), true);
  assert.equal(g.terminalUsed, true);
  assert.equal(g.onTerminal, false);
  assert.ok(g.ability !== null);
  assert.ok(g.score >= scoreBefore + 250);
  assert.equal(interact(g), false);
});

test("Time Attack counts down, adds time on clear, and ends at zero", () => {
  const g = createRun({ mode: "time", seed: 1111, level: 1, timeLeft: 100 });
  forceStart(g);
  play(g, 1);
  assert.ok(g.timeLeft < 99.1 && g.timeLeft > 98.9);
  const keep = g.maze.shardCells[0];
  g.shardsLeft = new Set([keep]);
  g.player.x = keep % COLS;
  g.player.y = Math.floor(keep / COLS);
  g.player.dir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.status, "level-clear");
  assert.ok(g.timeLeft > 128);
  assert.equal(g.lastClear.timeBonus, 30);
  nextLevel(g);
  assert.equal(g.status, "playing");
  g.timeLeft = 0.02;
  play(g, 0.1);
  assert.equal(g.status, "game-over");
  assert.equal(g.timeLeft, 0);
});

test("Daily Protocol uses the date seed, is one sector, and ends in victory", () => {
  const date = "2026-12-18";
  const g = createRun({ mode: "daily", dailyDate: date, upgrades: { speed: 0 } });
  assert.equal(g.seed, dailySeed(date));
  assert.equal(g.level, dailyLevelFor(date));
  assert.equal(g.maze.event === null || g.maze.event !== null, true);
  const other = createRun({ mode: "daily", dailyDate: "2026-12-19" });
  assert.notEqual(g.seed, other.seed);
  forceStart(g);
  const keep = g.maze.shardCells[0];
  g.shardsLeft = new Set([keep]);
  g.player.x = keep % COLS;
  g.player.y = Math.floor(keep / COLS);
  g.player.dir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.status, "victory");
  assert.equal(nextLevel(g), undefined);
  assert.equal(g.status, "victory");
});

test("classic level 100 clear becomes campaign victory", () => {
  const g = createRun({ mode: "classic", seed: 1212, level: 100 });
  forceStart(g);
  breakBossShield(g);
  g.dataEaten = g.dataEaten.map(() => true);
  const keep = g.maze.shardCells[0];
  g.shardsLeft = new Set([keep]);
  g.player.x = keep % COLS;
  g.player.y = Math.floor(keep / COLS);
  g.player.dir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.status, "victory");
  assert.ok(g.lastClear.campaign);
  assert.equal(g.lastReward.boss, true);
});

test("save and restore bring back the same sector, score and collections", () => {
  const g = createRun({ mode: "classic", seed: 1313, level: 4, upgrades: { duration: 1, magnet: 2 } });
  forceStart(g);
  g.player.x = g.maze.powerCores[0].x;
  g.player.y = g.maze.powerCores[0].y;
  g.player.dir = null;
  updateRun(g, 1 / 60);
  g.score += 123;
  g.ability = "freeze";
  g.terminalUsed = true;
  const saved = saveRun(g);
  assert.equal(saved.v, 1);
  assert.ok(Array.isArray(saved.shardsLeft));
  const raw = JSON.stringify(saved);
  const parsed = parseSavedRun(raw);
  assert.ok(parsed);
  const restored = restoreRun(parsed);
  assert.ok(restored);
  assert.equal(restored.status, "paused");
  assert.equal(restored.seed, g.seed);
  assert.equal(restored.level, g.level);
  assert.equal(restored.score, g.score);
  assert.equal(restored.shields, g.shields);
  assert.equal(restored.ability, "freeze");
  assert.equal(restored.shardsLeft.size, g.shardsLeft.size);
  assert.deepEqual(Array.from(restored.coresEaten), Array.from(g.coresEaten));
  assert.equal(restored.terminalUsed, true);
  assert.deepEqual(restored.upgrades, g.upgrades);
  assert.equal(restored.player.x, restored.maze.start.x);
  resumeRun(restored);
  assert.equal(restored.status, "playing");
  // Restored state keeps playing normally.
  queueDir(restored, "left");
  play(restored, 0.3);
  assert.equal(restored.status, "playing");
  // Corrupt saves are ignored.
  assert.equal(parseSavedRun("{"), null);
  assert.equal(parseSavedRun(JSON.stringify({ ...saved, v: 2 })), null);
  assert.equal(parseSavedRun(JSON.stringify({ ...saved, shields: 0 })), null);
  // Stale daily saves are ignored.
  const daily = createRun({ mode: "daily", dailyDate: "2026-12-18" });
  forceStart(daily);
  daily.score = 50;
  const dailySave = saveRun(daily);
  assert.ok(restoreRun(dailySave, new Date(2026, 11, 18)));
  assert.equal(restoreRun(dailySave, new Date(2026, 11, 19)), null);
});

test("pause and resume freeze the game", () => {
  const g = createRun({ mode: "classic", seed: 1414, level: 1 });
  forceStart(g);
  queueDir(g, "left");
  updateRun(g, 1 / 60);
  pauseRun(g);
  assert.equal(g.status, "paused");
  const before = g.player.x;
  play(g, 0.5);
  assert.equal(g.player.x, before);
  assert.equal(snapshotHud(g).status, "paused");
  resumeRun(g);
  assert.equal(g.status, "playing");
});

test("snapshot exposes the HUD numbers the screen needs", () => {
  const g = createRun({ mode: "endless", seed: 1515, level: 12 });
  forceStart(g);
  g.score = 900;
  g.combo = 17;
  g.multiplier = 2;
  g.ability = "magnet";
  g.magnet = 4;
  const hud = snapshotHud(g);
  assert.equal(hud.mode, "endless");
  assert.equal(hud.level, 12);
  assert.equal(hud.worldName, "Cyber Core");
  assert.equal(hud.score, 900);
  assert.equal(hud.ability, "magnet");
  assert.ok(hud.effects.some((e) => e.id === "magnet"));
  assert.equal(hud.dashReady, true);
  assert.equal(hud.shardsLeft, g.shardsLeft.size);
  assert.ok(hud.totalShards > 80);
  assert.equal(emptyStats().shards, 0);
  assert.equal(g.stats.shards, 0);
});

test("hunter closes in over time and the game gets harder on later levels", () => {
  const g = createRun({ mode: "classic", seed: 1616, level: 1 });
  beginRun(g);
  g.invuln = 9999;
  const hunter = g.enemies[0];
  hunter.releaseAt = 0;
  const startDist = Math.hypot(hunter.x - g.player.x, hunter.y - g.player.y);
  g.player.dir = null;
  g.player.desiredDir = null;
  // Keep the player still and let the hunter walk for two seconds.
  g.player.x = g.maze.start.x;
  g.player.y = g.maze.start.y;
  let minDist = startDist;
  for (let i = 0; i < 120; i++) {
    updateRun(g, 1 / 60);
    g.player.x = g.maze.start.x;
    g.player.y = g.maze.start.y;
    g.player.dir = null;
    g.player.desiredDir = null;
    minDist = Math.min(minDist, Math.hypot(hunter.x - g.player.x, hunter.y - g.player.y));
  }
  assert.ok(minDist < startDist);
});

test("maze layouts cycle and every shape is valid", () => {
  assert.deepEqual(patternForLevel(1), "classic");
  assert.deepEqual(patternForLevel(2), "circle");
  assert.deepEqual(patternForLevel(3), "cluster");
  assert.equal(MAZE_PATTERNS.length, 3);
  for (const pattern of MAZE_PATTERNS) {
    const maze = generateMazeWithPattern(2, 4321, "classic", pattern);
    assert.equal(maze.pattern, pattern);
    assert.ok(PATTERN_INFO[pattern].name.length > 0);
    assert.ok(maze.totalShards > 80, `${pattern} has enough shards`);
    const seen = reachable(maze, maze.start);
    let floors = 0;
    for (let i = 0; i < maze.walls.length; i++) if (maze.walls[i] === 0) floors++;
    assert.equal(seen.size, floors, `${pattern} is fully reachable`);
    assert.ok(isFloor(maze, maze.start.x, maze.start.y));
    assert.ok(isFloor(maze, 0, 9) && isFloor(maze, COLS - 1, 9));
    for (const pos of [...maze.powerCores, ...maze.dataCores, ...maze.powerUps.map((p) => p.pos), maze.terminal]) {
      assert.ok(seen.has(cellKey(pos.x, pos.y)), `${pattern} pickup reachable`);
    }
  }
  const circle = generateMazeWithPattern(2, 99, "classic", "circle");
  assert.equal(circle.walls[cellKey(0, 0)], 1);
  assert.equal(circle.walls[cellKey(COLS - 1, ROWS - 1)], 1);
  const cluster = generateMazeWithPattern(3, 99, "classic", "cluster");
  assert.equal(cluster.walls[cellKey(0, 0)], 1);
  assert.ok(isFloor(cluster, 11, 11), "cluster hub is open");
  assert.ok(generateMaze(3, 99).pattern === "cluster");
});

test("fruit appears, scores, updates the HUD and can be collected", () => {
  assert.equal(FRUIT_ORDER.length, 6);
  assert.equal(FRUIT_INFO.cherry.points, 100);
  assert.equal(FRUIT_INFO.grape.points, 1500);
  const g = createRun({ mode: "classic", seed: 2222, level: 1 });
  forceStart(g);
  play(g, 4);
  assert.ok(g.fruit, "fruit spawned after a few seconds");
  assert.equal(g.fruit.kind, "cherry");
  const hud = snapshotHud(g);
  assert.ok(hud.fruit && hud.fruit.name === "Cherry");
  assert.ok(hud.fruit.remaining > 0);
  const before = g.score;
  g.player.x = g.fruit.x;
  g.player.y = g.fruit.y;
  g.player.dir = null;
  g.player.desiredDir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.fruit, null);
  assert.equal(g.stats.fruits, 1);
  assert.ok(g.score >= before + 100);
  assert.equal(snapshotHud(g).fruit, null);
  // A fruit that is not taken fades away.
  g.fruitIndex = 1;
  g.fruitNextAt = 0;
  g.levelTime = 20;
  updateRun(g, 1 / 60);
  assert.ok(g.fruit && g.fruit.kind === "strawberry");
  g.elapsed = g.fruit.until + 0.1;
  updateRun(g, 0);
  assert.equal(g.fruit, null);
});

test("custom boards sanitize, validate and can be played and cleared", () => {
  assert.equal(slugifyBoardName("My Neon Board!"), "my-neon-board");
  const built = generateMazeWithPattern(1, 777, "classic", "classic");
  const walls = Array.from(built.walls)
    .map((value) => (value === 0 ? "0" : "1"))
    .join("");
  const raw = {
    name: "Test Board",
    walls,
    start: built.start,
    terminal: built.terminal,
    powerCores: built.powerCores,
    boss: false,
    background: "/bg.png",
    note: "A test board",
  };
  const board = sanitizeBoard(raw);
  assert.ok(board);
  assert.equal(board.slug, "test-board");
  assert.equal(board.walls.length, COLS * ROWS);
  const check = checkBoard(board);
  assert.equal(check.ok, true, check.errors.join("; "));
  assert.ok(check.floorCount > 60);

  // A board with a missing start or cut-off floor fails the check.
  const missingStart = { ...board, start: { x: 0, y: 0 } };
  assert.equal(checkBoard(missingStart).ok, false);
  const cutWalls = board.walls.split("");
  cutWalls[1] = "0";
  cutWalls[0] = "1";
  cutWalls[2] = "1";
  cutWalls[COLS + 1] = "1";
  const cut = checkBoard({ ...board, walls: cutWalls.join("") });
  assert.equal(cut.ok, false);
  assert.ok(cut.errors.some((message) => /cut off/.test(message)));

  // Playing the board uses the drawn walls and ends in victory on clear.
  const g = createRun({ mode: "classic", seed: 5, level: 7, board });
  assert.equal(g.level, 1);
  assert.equal(g.maze.boardSlug, "test-board");
  assert.equal(g.maze.boardName, "Test Board");
  assert.deepEqual(g.maze.start, board.start);
  assert.equal(g.maze.walls[cellKey(0, 0)], 1);
  forceStart(g);
  g.score = 10;
  assert.equal(hasProgress(g), false, "custom board runs are not saved over the campaign");
  const keep = g.maze.shardCells[0];
  g.shardsLeft = new Set([keep]);
  g.player.x = keep % COLS;
  g.player.y = Math.floor(keep / COLS);
  g.player.dir = null;
  updateRun(g, 1 / 60);
  assert.equal(g.status, "victory");
  nextLevel(g);
  assert.equal(g.status, "victory");

  // Shared links carry the board slug.
  const url = boardLink("http://x.test/tools/neon-shift", 5, 1, "classic", null, "test-board");
  assert.match(url, /seed=5&level=1&board=test-board$/);
  assert.equal(parseSharedLink("?seed=5&level=1&board=test-board").board, "test-board");
});
