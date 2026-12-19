/**
 * Space Defender 2030 — pilot profile helpers.
 * Credits, XP, ship unlocks, upgrades, best scores and achievements.
 * Pure functions so the profile logic can be tested with Node.
 */

import {
  ACHIEVEMENTS,
  CAMPAIGN_MISSIONS,
  SHIPS,
  UPGRADES,
  WEAPONS,
  type AchievementDef,
  type ModeId,
  type RunState,
  type ShipId,
  type UpgradeId,
  type WeaponId,
} from "./content";
import { galaxyForMission, missionInGalaxy, sanitizeUpgrades } from "./engine";

export type Progress = {
  credits: number;
  xp: number;
  best: Record<ModeId, number>;
  dailyDate: string | null;
  dailyBest: number;
  maxMission: number;
  ships: ShipId[];
  ship: ShipId;
  weapon: WeaponId;
  upgrades: Record<UpgradeId, number>;
  achievements: string[];
  kills: number;
  bosses: number;
  missions: number;
  perfectMissions: number;
  bestWave: number;
  bestEndlessWave: number;
  bestSurvival: number;
  bestScore: number;
  favoriteShip: ShipId | null;
  shots: number;
  hits: number;
  playTime: number;
  voidSlain: boolean;
};

const MODE_IDS: ModeId[] = ["campaign", "endless", "bossrush", "survival", "time", "defense", "daily"];

function emptyBest(): Record<ModeId, number> {
  return { campaign: 0, endless: 0, bossrush: 0, survival: 0, time: 0, defense: 0, daily: 0 };
}

export function defaultProgress(): Progress {
  return {
    credits: 0,
    xp: 0,
    best: emptyBest(),
    dailyDate: null,
    dailyBest: 0,
    maxMission: 1,
    ships: ["falcon"],
    ship: "falcon",
    weapon: "laser",
    upgrades: sanitizeUpgrades({}),
    achievements: [],
    kills: 0,
    bosses: 0,
    missions: 0,
    perfectMissions: 0,
    bestWave: 0,
    bestEndlessWave: 0,
    bestSurvival: 0,
    bestScore: 0,
    favoriteShip: null,
    shots: 0,
    hits: 0,
    playTime: 0,
    voidSlain: false,
  };
}

function finiteNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function intAtLeast(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): number {
  return Math.max(min, Math.min(max, Math.round(finiteNumber(value, min))));
}

export function sanitizeProgress(raw: unknown): Progress {
  const base = defaultProgress();
  if (!raw || typeof raw !== "object") return base;
  const source = raw as Record<string, unknown>;
  const bestRaw = source.best && typeof source.best === "object" ? (source.best as Record<string, unknown>) : {};
  const best = emptyBest();
  for (const id of MODE_IDS) best[id] = intAtLeast(bestRaw[id], 0);

  const ships = Array.isArray(source.ships)
    ? SHIPS.filter((ship) => ship.id === "falcon" || (source.ships as unknown[]).includes(ship.id)).map((ship) => ship.id)
    : (["falcon"] as ShipId[]);
  if (!ships.includes("falcon")) ships.unshift("falcon");
  const ship = SHIPS.some((item) => item.id === source.ship && ships.includes(item.id))
    ? (source.ship as ShipId)
    : ships[0];
  const weapon = WEAPONS.some((item) => item.id === source.weapon) ? (source.weapon as WeaponId) : "laser";
  const achievements = Array.isArray(source.achievements)
    ? ACHIEVEMENTS.filter((item) => (source.achievements as unknown[]).includes(item.id)).map((item) => item.id)
    : [];
  const favoriteShip =
    SHIPS.some((item) => item.id === source.favoriteShip) && typeof source.favoriteShip === "string"
      ? (source.favoriteShip as ShipId)
      : null;

  return {
    credits: intAtLeast(source.credits, 0),
    xp: intAtLeast(source.xp, 0),
    best,
    dailyDate: typeof source.dailyDate === "string" ? source.dailyDate : null,
    dailyBest: intAtLeast(source.dailyBest, 0),
    maxMission: intAtLeast(source.maxMission, 1, CAMPAIGN_MISSIONS),
    ships,
    ship,
    weapon,
    upgrades: sanitizeUpgrades(source.upgrades),
    achievements,
    kills: intAtLeast(source.kills, 0),
    bosses: intAtLeast(source.bosses, 0),
    missions: intAtLeast(source.missions, 0),
    perfectMissions: intAtLeast(source.perfectMissions, 0),
    bestWave: intAtLeast(source.bestWave, 0),
    bestEndlessWave: intAtLeast(source.bestEndlessWave, 0),
    bestSurvival: intAtLeast(source.bestSurvival, 0),
    bestScore: intAtLeast(source.bestScore, 0),
    favoriteShip,
    shots: intAtLeast(source.shots, 0),
    hits: intAtLeast(source.hits, 0),
    playTime: intAtLeast(source.playTime, 0),
    voidSlain: Boolean(source.voidSlain),
  };
}

export function pilotLevelFor(xp: number): number {
  return 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 600));
}

export function xpForLevel(level: number): number {
  return 600 * (Math.max(1, level) - 1) * (Math.max(1, level) - 1);
}

export function xpProgress(xp: number): { level: number; pct: number; into: number; need: number } {
  const level = pilotLevelFor(xp);
  const start = xpForLevel(level);
  const end = xpForLevel(level + 1);
  const need = Math.max(1, end - start);
  return { level, pct: Math.min(1, Math.max(0, (xp - start) / need)), into: Math.max(0, xp - start), need };
}

export function upgradeCost(id: UpgradeId, currentLevel: number): number | null {
  const def = UPGRADES.find((upgrade) => upgrade.id === id);
  if (!def || currentLevel >= def.costs.length) return null;
  return def.costs[Math.max(0, currentLevel)];
}

export function buyUpgrade(progress: Progress, id: UpgradeId): Progress | null {
  const current = progress.upgrades[id] ?? 0;
  const cost = upgradeCost(id, current);
  if (cost === null || progress.credits < cost) return null;
  return {
    ...progress,
    credits: progress.credits - cost,
    upgrades: { ...progress.upgrades, [id]: current + 1 },
  };
}

export type ShipChoice = { progress: Progress; bought: boolean } | null;

export function chooseShip(progress: Progress, id: ShipId): ShipChoice {
  const def = SHIPS.find((ship) => ship.id === id);
  if (!def) return null;
  if (progress.ships.includes(id)) {
    return { progress: { ...progress, ship: id }, bought: false };
  }
  if (progress.credits < def.cost) return null;
  return {
    progress: { ...progress, credits: progress.credits - def.cost, ships: [...progress.ships, id], ship: id },
    bought: true,
  };
}

export function chooseWeapon(progress: Progress, id: WeaponId): Progress {
  if (!WEAPONS.some((weapon) => weapon.id === id)) return progress;
  return { ...progress, weapon: id };
}

export type BankResult = {
  progress: Progress;
  unlocked: AchievementDef[];
};

/** Merge a finished (or paused) run into the pilot profile. Call once per run result. */
export function bankRun(progress: Progress, g: RunState): BankResult {
  const next: Progress = {
    ...progress,
    credits: progress.credits + Math.max(0, g.creditsEarned),
    xp: progress.xp + Math.floor(g.score / 20) + g.stats.kills * 2 + g.stats.bossKills * 120,
    best: { ...progress.best },
    upgrades: { ...progress.upgrades },
    achievements: [...progress.achievements],
    ships: [...progress.ships],
  };
  const score = Math.round(g.score);
  next.best[g.mode] = Math.max(next.best[g.mode] ?? 0, score);
  next.kills += g.stats.kills;
  next.bosses += g.stats.bossKills;
  next.shots += g.stats.shotsFired;
  next.hits += g.stats.shotsHit;
  next.playTime += Math.round(g.time);

  const previousBest = progress.bestScore;
  if (score > previousBest) {
    next.bestScore = score;
    next.favoriteShip = g.shipId;
  }

  if (g.mode === "daily") {
    const date = g.dailyDate ?? progress.dailyDate;
    if (progress.dailyDate !== date) {
      next.dailyDate = date;
      next.dailyBest = score;
    } else {
      next.dailyBest = Math.max(progress.dailyBest, score);
    }
  }

  if (g.mode === "campaign" && g.lastClear && g.missionClear) {
    next.missions += 1;
    if (g.lastClear.perfect) next.perfectMissions += 1;
    const reached = g.lastClear.nextMission ?? CAMPAIGN_MISSIONS;
    next.maxMission = Math.max(progress.maxMission, reached);
    if (g.level >= CAMPAIGN_MISSIONS) next.voidSlain = true;
  }
  if (g.mode === "endless") {
    next.bestEndlessWave = Math.max(progress.bestEndlessWave, g.wave);
    next.bestWave = Math.max(progress.bestWave, g.wave);
  }
  if (g.mode === "daily" || g.mode === "defense") {
    next.bestWave = Math.max(progress.bestWave, g.wave);
  }
  if (g.mode === "survival") {
    const waves = g.wave;
    next.bestSurvival = Math.max(progress.bestSurvival, waves);
  }
  if (g.mode === "bossrush" && g.status === "victory") {
    next.voidSlain = true;
  }

  // Achievements
  const has = (id: string) => next.achievements.includes(id);
  const grant = (id: string) => {
    if (!has(id)) next.achievements.push(id);
  };
  if (next.kills >= 1) grant("first-contact");
  if (next.kills >= 100) grant("ace-pilot");
  if (next.kills >= 1000) grant("fleet-breaker");
  if (next.bosses >= 5) grant("boss-hunter");
  if (next.bestEndlessWave >= 25) grant("survivor");
  if (next.perfectMissions >= 1) grant("perfect-defense");
  if (next.maxMission > 50) grant("galactic-hero");
  if (next.voidSlain) grant("void-slayer");

  const unlocked = ACHIEVEMENTS.filter((item) => next.achievements.includes(item.id) && !progress.achievements.includes(item.id));
  return { progress: next, unlocked };
}

export function upgradeTierName(level: number): string {
  const names = ["Standard", "Enhanced", "Advanced", "Elite", "Legendary", "Mythic"];
  return names[Math.max(0, Math.min(names.length - 1, level))];
}

export function nextMissionUnlocked(g: RunState): number | null {
  if (g.mode !== "campaign") return null;
  return g.level < CAMPAIGN_MISSIONS ? g.level + 1 : null;
}

export function missionHeading(level: number): string {
  const galaxy = galaxyForMission(level);
  const m = missionInGalaxy(level);
  const names = [
    "Solar Frontier",
    "Orion Sector",
    "Crimson Nebula",
    "Frozen Expanse",
    "Titan Reach",
    "Shadow Galaxy",
    "Quantum Rift",
    "Cyber Nexus",
    "Dragon Nebula",
    "Void Territory",
    "Omega Sector",
    "Final Frontier",
  ];
  return `${names[galaxy]} · Mission ${m}/10`;
}
