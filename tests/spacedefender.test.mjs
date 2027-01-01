/**
 * Rules tests for Space Defender 2030.
 *
 * The engine is TypeScript. `npm run test:spacedefender` compiles it to
 * node_modules/.cache/spacedefender first; run the npm script, not bare node.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  ACHIEVEMENTS,
  BOSSES,
  EVENTS,
  FORMATIONS,
  GALAXIES,
  MODES,
  POWERS,
  SHIPS,
  UPGRADES,
  WEAPONS,
  ENEMY_ORDER,
  CAMPAIGN_MISSIONS,
} from "../node_modules/.cache/spacedefender/spacedefender/content.js";
import {
  accuracyBonusFor,
  beginRun,
  createRun,
  dailySeed,
  galaxyForMission,
  missionInGalaxy,
  missionObjectiveKind,
  multiplierFor,
  objectiveTextFor,
  parseSavedRun,
  pauseRun,
  restoreRun,
  saveRun,
  snapshotHud,
  updateRun,
  useAbility,
  fireSpecial,
} from "../node_modules/.cache/spacedefender/spacedefender/engine.js";
import {
  bankRun,
  buyUpgrade,
  chooseShip,
  chooseWeapon,
  defaultProgress,
  pilotLevelFor,
  sanitizeProgress,
  upgradeCost,
} from "../node_modules/.cache/spacedefender/spacedefender/progress.js";
import { utcDayKey } from "../node_modules/.cache/spacedefender/daily-date.js";

function botInput(g) {
  let tx = 240;
  if (g.boss) tx = g.boss.x;
  else if (g.enemies.length) {
    let lowest = null;
    for (const e of g.enemies) if (e.hp > 0 && (!lowest || e.y > lowest.y)) lowest = e;
    if (lowest) tx = lowest.x;
  }
  const p = g.player;
  return {
    mx: Math.max(-1, Math.min(1, (tx - p.x) / 30)),
    my: Math.max(-1, Math.min(1, (620 - p.y) / 30)),
    fire: true,
  };
}

function runSim(g, seconds, opts = {}) {
  const dt = 1 / 60;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    if (g.status !== "playing") break;
    updateRun(g, dt, botInput(g));
    if (opts.maxed) {
      g.player.weaponLevel = 5;
      g.player.abilityCharge = g.player.abilityMax;
      g.player.missiles = g.player.maxMissiles;
      g.player.invuln = Math.max(g.player.invuln, 0.2);
    }
    if (opts.maxed && i % 6 === 0) {
      useAbility(g);
      fireSpecial(g);
    }
  }
  return g;
}

function godRun(mode, opts = {}) {
  const p = defaultProgress();
  const upgrades = opts.upgrades ?? p.upgrades;
  const g = createRun({
    mode,
    shipId: opts.shipId ?? "falcon",
    weaponId: opts.weaponId ?? "laser",
    upgrades,
    level: opts.level ?? 1,
    seed: opts.seed ?? 24680,
    dailyDate: opts.dailyDate,
  });
  g.player.maxHp = 100000;
  g.player.hp = 100000;
  beginRun(g);
  return g;
}

test("catalog sizes match the blueprint", () => {
  assert.equal(GALAXIES.length, 12);
  assert.equal(SHIPS.length, 10);
  assert.equal(ENEMY_ORDER.length, 12);
  assert.equal(BOSSES.length, 10);
  assert.equal(POWERS.length, 15);
  assert.equal(WEAPONS.length, 5);
  assert.equal(UPGRADES.length, 8);
  assert.equal(ACHIEVEMENTS.length, 8);
  assert.equal(FORMATIONS.length, 10);
  assert.equal(EVENTS.length, 10);
  assert.equal(MODES.length, 7);
  assert.equal(CAMPAIGN_MISSIONS, 120);
});

test("all 120 missions map to a galaxy, a step and a valid objective", () => {
  for (let level = 1; level <= CAMPAIGN_MISSIONS; level++) {
    const galaxy = galaxyForMission(level);
    const m = missionInGalaxy(level);
    assert.ok(galaxy >= 0 && galaxy <= 11);
    assert.ok(m >= 1 && m <= 10);
    assert.equal((m === 10), missionObjectiveKind(level) === "boss");
    const g = createRun({ mode: "campaign", shipId: "falcon", weaponId: "laser", upgrades: {}, level });
    assert.ok(g.objective.label.length > 0);
    assert.ok(g.objective.need >= 1);
    assert.ok(objectiveTextFor(g).length > 0);
  }
});

test("combo multiplier and accuracy bonus thresholds", () => {
  assert.equal(multiplierFor(0), 1);
  assert.equal(multiplierFor(2), 1);
  assert.equal(multiplierFor(3), 2);
  assert.equal(multiplierFor(5), 3);
  assert.equal(multiplierFor(10), 4);
  assert.equal(multiplierFor(15), 5);
  assert.equal(multiplierFor(25), 8);
  assert.equal(multiplierFor(99), 8);
  assert.equal(accuracyBonusFor(0.79).bonus, 0);
  assert.equal(accuracyBonusFor(0.8).bonus, 2000);
  assert.equal(accuracyBonusFor(0.9).bonus, 5000);
  assert.equal(accuracyBonusFor(0.95).bonus, 10000);
});

test("daily date key uses Eastern time so it matches the online board day", () => {
  assert.equal(utcDayKey(new Date("2026-12-18T23:30:00-05:00")), "2026-12-18");
  assert.equal(utcDayKey(new Date("2026-12-19T00:30:00-05:00")), "2026-12-19");
  assert.equal(utcDayKey(new Date("2026-12-19T04:59:00Z")), "2026-12-18");
  assert.equal(utcDayKey(new Date("2026-12-19T05:00:00Z")), "2026-12-19");
});

test("daily challenge seed is the same for one date and changes by date", () => {
  assert.equal(dailySeed("2026-12-18"), dailySeed("2026-12-18"));
  assert.notEqual(dailySeed("2026-12-18"), dailySeed("2026-12-19"));
  const a = createRun({ mode: "daily", shipId: "falcon", weaponId: "laser", upgrades: {}, dailyDate: "2026-12-18" });
  const b = createRun({ mode: "daily", shipId: "falcon", weaponId: "laser", upgrades: {}, dailyDate: "2026-12-18" });
  assert.equal(a.seed, b.seed);
  assert.equal(a.rngState, b.rngState);
  beginRun(a);
  beginRun(b);
  for (let i = 0; i < 600; i++) {
    updateRun(a, 1 / 60, { mx: 0, my: 0, fire: true });
    updateRun(b, 1 / 60, { mx: 0, my: 0, fire: true });
  }
  assert.equal(a.score, b.score);
  assert.equal(a.enemies.length, b.enemies.length);
  assert.deepEqual(a.player, b.player);
});

test("ships and upgrades change the starting ship", () => {
  const base = createRun({ mode: "campaign", shipId: "falcon", weaponId: "laser", upgrades: {}, level: 1 });
  const titan = createRun({
    mode: "campaign",
    shipId: "titan",
    weaponId: "railgun",
    upgrades: { armor: 2, shields: 2, missiles: 1, energy: 2, weapons: 1, targeting: 0, engine: 0, repair: 0 },
    level: 1,
  });
  assert.ok(titan.player.maxHp > base.player.maxHp);
  assert.equal(titan.player.shield, 2);
  assert.equal(titan.player.missiles, 6);
  assert.ok(titan.player.abilityMax < base.player.abilityMax);
  const phoenix = createRun({ mode: "campaign", shipId: "phoenix", weaponId: "laser", upgrades: {}, level: 1 });
  assert.equal(phoenix.player.reviveAvailable, true);
  assert.equal(base.player.reviveAvailable, false);
  const hunter = createRun({ mode: "campaign", shipId: "hunter", weaponId: "seeker", upgrades: {}, level: 1 });
  assert.equal(hunter.player.maxMissiles, 6);
});

test("campaign missions clear and bank credits and progress", () => {
  for (const level of [1, 2, 3, 6]) {
    const g = godRun("campaign", { level, weaponId: "plasma" });
    runSim(g, 90);
    assert.equal(g.status, "level-clear", `mission ${level} should clear`);
    assert.ok(g.lastClear && g.lastClear.credits > 0);
    assert.ok(g.creditsEarned > 0);
    const progress = defaultProgress();
    const banked = bankRun(progress, g);
    assert.equal(banked.progress.missions, 1);
    assert.ok(banked.progress.credits >= g.creditsEarned);
    assert.equal(banked.progress.maxMission, level + 1);
    const hud = snapshotHud(g);
    assert.equal(hud.status, "level-clear");
    assert.ok(hud.lastClear && hud.lastClear.base === 10000);
  }
});

test("a perfect mission pays the perfect defense bonus and achievement", () => {
  const g = godRun("campaign", { level: 3 }); // survival mission, no fire needed
  g.player.invuln = 999; // no hit lands, so the mission is perfect
  runSim(g, 40);
  assert.equal(g.status, "level-clear");
  assert.equal(g.lastClear.perfect, true);
  assert.equal(g.lastClear.perfectBonus, 15000);
  const banked = bankRun(defaultProgress(), g);
  assert.ok(banked.unlocked.some((item) => item.id === "perfect-defense"));
});

test("campaign boss missions clear for every galaxy", () => {
  for (const level of [10, 30, 60, 120]) {
    const g = godRun("campaign", { level, weaponId: "railgun" });
    g.player.weaponLevel = 5;
    runSim(g, 120, { maxed: true });
    assert.ok(g.status === "level-clear" || g.status === "victory", `boss mission ${level} -> ${g.status}`);
    assert.equal(g.stats.bossKills, 1);
    assert.equal(g.boss, null);
  }
});

test("endless waves advance and bosses arrive every ten waves", () => {
  const g = godRun("endless", {
    upgrades: { engine: 0, armor: 0, shields: 0, weapons: 5, targeting: 5, energy: 5, missiles: 0, repair: 0 },
  });
  g.player.weaponLevel = 5;
  runSim(g, 45, { maxed: true });
  assert.ok(g.wave >= 3, `wave should advance, got ${g.wave}`);
  assert.ok(g.stats.wavesCleared >= 2);
  assert.ok(g.score > 0);

  const boss = godRun("endless", { seed: 777 });
  boss.wave = 9;
  boss.wavePhase = "clearing";
  boss.waveClearTimer = 0.01;
  boss.enemies = [];
  boss.spawnQueue = [];
  updateRun(boss, 0.05, { mx: 0, my: 0, fire: true });
  updateRun(boss, 0.05, { mx: 0, my: 0, fire: true });
  assert.equal(boss.wave, 10);
  assert.ok(boss.boss, "wave 10 should spawn a boss");
});

test("boss rush clears all ten bosses", () => {
  const g = godRun("bossrush", {
    upgrades: { engine: 0, armor: 0, shields: 0, weapons: 5, targeting: 5, energy: 5, missiles: 0, repair: 0 },
    seed: 999,
  });
  g.player.weaponLevel = 5;
  runSim(g, 360, { maxed: true });
  assert.equal(g.status, "victory");
  assert.equal(g.stats.bossKills, 10);
  const banked = bankRun(defaultProgress(), g);
  assert.ok(banked.progress.achievements.includes("void-slayer"));
  assert.ok(banked.progress.achievements.includes("boss-hunter"));
});

test("daily challenge ends in victory after six waves and a boss", () => {
  const g = godRun("daily", {
    dailyDate: "2026-12-18",
    upgrades: { engine: 0, armor: 0, shields: 0, weapons: 5, targeting: 5, energy: 5, missiles: 0, repair: 0 },
  });
  g.player.weaponLevel = 5;
  runSim(g, 240, { maxed: true });
  assert.equal(g.status, "victory");
  const banked = bankRun(defaultProgress(), g);
  assert.equal(banked.progress.dailyDate, "2026-12-18");
  assert.ok(banked.progress.dailyBest > 0);
});

test("time attack ends when the clock reaches zero", () => {
  const g = godRun("time");
  runSim(g, 95);
  assert.equal(g.status, "game-over");
  assert.equal(g.timeLeft, 0);
  assert.ok(Object.keys(g.stats).length > 0);
});

test("survival runs keep going and scale waves", () => {
  const g = godRun("survival");
  g.player.weaponLevel = 5;
  runSim(g, 45, { maxed: true });
  assert.ok(g.wave >= 2);
  assert.ok(g.hazards.length >= 0);
});

test("player can lose lives and the run ends without lives", () => {
  const g = createRun({ mode: "campaign", shipId: "falcon", weaponId: "laser", upgrades: {}, level: 1, seed: 13 });
  beginRun(g);
  g.player.hp = 1;
  g.player.shield = 0;
  g.player.invuln = 0;
  g.lives = 1;
  // Force a hit through the public collision path: place a bullet on the ship.
  g.enemyBullets.push({ x: g.player.x, y: g.player.y, vx: 0, vy: 0, r: 3, dmg: 10, life: 2, kind: "shot", color: "#fff" });
  updateRun(g, 1 / 60, { mx: 0, my: 0, fire: false });
  assert.equal(g.status, "game-over");
  assert.ok(g.creditsEarned >= 0);
});

test("progress helpers buy upgrades and ships safely", () => {
  let p = defaultProgress();
  assert.equal(chooseShip(p, "viper"), null);
  p = { ...p, credits: 2000 };
  const bought = chooseShip(p, "viper");
  assert.ok(bought && bought.bought && bought.progress.ship === "viper");
  assert.equal(bought.progress.credits, 1400);
  const again = chooseShip(bought.progress, "falcon");
  assert.ok(again && !again.bought && again.progress.ship === "falcon");

  const cost0 = upgradeCost("engine", 0);
  const up = buyUpgrade({ ...p, credits: 5000 }, "engine");
  assert.ok(up && up.credits === 5000 - cost0 && up.upgrades.engine === 1);
  const poor = buyUpgrade({ ...p, credits: 0 }, "engine");
  assert.equal(poor, null);
  assert.equal(chooseWeapon(p, "plasma").weapon, "plasma");
  assert.ok(pilotLevelFor(0) === 1 && pilotLevelFor(600) === 2 && pilotLevelFor(2400) === 3);

  const cleaned = sanitizeProgress({
    credits: -10,
    ships: ["viper", "not-a-ship"],
    ship: "not-a-ship",
    weapon: "nope",
    upgrades: { engine: 9, armor: -3 },
    achievements: ["first-contact", "fake"],
    best: { campaign: "x", endless: 50 },
    maxMission: 9999,
  });
  assert.equal(cleaned.credits, 0);
  assert.deepEqual(cleaned.ships, ["falcon", "viper"]);
  assert.equal(cleaned.ship, "falcon");
  assert.equal(cleaned.weapon, "laser");
  assert.equal(cleaned.upgrades.engine, 5);
  assert.equal(cleaned.upgrades.armor, 0);
  assert.deepEqual(cleaned.achievements, ["first-contact"]);
  assert.equal(cleaned.best.endless, 50);
  assert.equal(cleaned.maxMission, 120);
});

test("a paused run saves, parses and restores", () => {
  const g = godRun("campaign", { level: 4 });
  runSim(g, 4);
  pauseRun(g);
  const raw = JSON.stringify(saveRun(g));
  const parsed = parseSavedRun(raw);
  assert.ok(parsed);
  const restored = restoreRun(parsed);
  assert.ok(restored);
  assert.equal(restored.status, "paused");
  assert.equal(restored.level, 4);
  assert.equal(restored.score, g.score);
  assert.equal(restored.lives, g.lives);
  assert.equal(parseSavedRun("{not json"), null);
  assert.equal(parseSavedRun(JSON.stringify({ status: "ready" })), null);
});
