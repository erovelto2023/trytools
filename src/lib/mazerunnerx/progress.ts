/**
 * Maze Runner X 2030 — player profile: stars, coins, XP, upgrades, skins,
 * achievements and per-mode best results. Stored in localStorage by the UI.
 */

import {
  ACHIEVEMENTS,
  ACHIEVEMENTS_BY_ID,
  CAMPAIGN_LEVELS,
  CHALLENGES_BY_ID,
  SKINS,
  SKINS_BY_ID,
  UPGRADES,
  UPGRADES_BY_ID,
  type AchievementDef,
  type ModeId,
  type RunState,
  type UpgradeId,
} from "./content";

export type Progress = {
  xp: number;
  coins: number;
  /** Best star rating 0..3 for each campaign level (index 0 = level 1). */
  stars: number[];
  /** Highest unlocked campaign level, 1..250. */
  maxLevel: number;
  upgrades: Record<UpgradeId, number>;
  skins: string[];
  skin: string;
  achievements: string[];
  best: Partial<Record<ModeId, number>>;
  bestTime: Partial<Record<ModeId, number>>;
  bestMaze: Partial<Record<ModeId, number>>;
  dailyDate: string;
  dailyBest: number;
  dailyTime: number;
  challenges: string[];
  bossesDefeated: number[];
  clearedLevels: number;
  relicsFound: number;
  speedRuns: number;
  cleanLevels: number;
  totalStars: number;
  bestSurvivalTime: number;
};

const MODE_IDS: ModeId[] = ["campaign", "classic", "time", "survival", "endless", "challenge", "bossrush", "daily"];
const UPGRADE_IDS = UPGRADES.map((u) => u.id);

function clampInt(value: unknown, lo: number, hi: number, fallback = lo): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

export function defaultProgress(): Progress {
  const upgrades = {} as Record<UpgradeId, number>;
  for (const id of UPGRADE_IDS) upgrades[id] = 0;
  return {
    xp: 0,
    coins: 0,
    stars: new Array<number>(CAMPAIGN_LEVELS).fill(0),
    maxLevel: 1,
    upgrades,
    skins: ["rex"],
    skin: "rex",
    achievements: [],
    best: {},
    bestTime: {},
    bestMaze: {},
    dailyDate: "",
    dailyBest: 0,
    dailyTime: 0,
    challenges: [],
    bossesDefeated: [],
    clearedLevels: 0,
    relicsFound: 0,
    speedRuns: 0,
    cleanLevels: 0,
    totalStars: 0,
    bestSurvivalTime: 0,
  };
}

export function cloneProgress(p: Progress): Progress {
  return {
    ...p,
    stars: p.stars.slice(),
    upgrades: { ...p.upgrades },
    skins: p.skins.slice(),
    achievements: p.achievements.slice(),
    best: { ...p.best },
    bestTime: { ...p.bestTime },
    bestMaze: { ...p.bestMaze },
    challenges: p.challenges.slice(),
    bossesDefeated: p.bossesDefeated.slice(),
  };
}

/** Never trusts saved data: every field is checked and clamped. */
export function sanitizeProgress(raw: unknown): Progress {
  const base = defaultProgress();
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Record<string, unknown>;
  base.xp = clampInt(src.xp, 0, 100_000_000, 0);
  base.coins = clampInt(src.coins, 0, 100_000_000, 0);
  if (Array.isArray(src.stars)) {
    for (let i = 0; i < CAMPAIGN_LEVELS; i++) base.stars[i] = clampInt(src.stars[i], 0, 3, 0);
  }
  base.maxLevel = clampInt(src.maxLevel, 1, CAMPAIGN_LEVELS, 1);
  if (src.upgrades && typeof src.upgrades === "object") {
    const up = src.upgrades as Record<string, unknown>;
    for (const def of UPGRADES) base.upgrades[def.id] = clampInt(up[def.id], 0, def.max, 0);
  }
  const owned: string[] = ["rex"];
  if (Array.isArray(src.skins)) {
    for (const id of src.skins) {
      if (typeof id === "string" && SKINS_BY_ID[id] && !owned.includes(id)) owned.push(id);
    }
  }
  base.skins = owned;
  base.skin = typeof src.skin === "string" && SKINS_BY_ID[src.skin] && owned.includes(src.skin) ? src.skin : "rex";
  if (Array.isArray(src.achievements)) {
    base.achievements = src.achievements.filter((id): id is string => typeof id === "string" && Boolean(ACHIEVEMENTS_BY_ID[id]));
  }
  for (const mode of MODE_IDS) {
    if (src.best && typeof src.best === "object") {
      const value = (src.best as Record<string, unknown>)[mode];
      if (Number.isFinite(Number(value)) && Number(value) >= 0) base.best[mode] = Math.round(Number(value));
    }
    if (src.bestTime && typeof src.bestTime === "object") {
      const value = (src.bestTime as Record<string, unknown>)[mode];
      if (Number.isFinite(Number(value)) && Number(value) > 0) base.bestTime[mode] = Number(value);
    }
    if (src.bestMaze && typeof src.bestMaze === "object") {
      const value = (src.bestMaze as Record<string, unknown>)[mode];
      if (Number.isFinite(Number(value)) && Number(value) >= 0) base.bestMaze[mode] = Math.round(Number(value));
    }
  }
  base.dailyDate = typeof src.dailyDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(src.dailyDate) ? src.dailyDate : "";
  base.dailyBest = clampInt(src.dailyBest, 0, 100_000_000, 0);
  base.dailyTime = Number.isFinite(Number(src.dailyTime)) && Number(src.dailyTime) > 0 ? Number(src.dailyTime) : 0;
  if (Array.isArray(src.challenges)) {
    base.challenges = Array.from(new Set(src.challenges.filter((id): id is string => typeof id === "string" && Boolean(CHALLENGES_BY_ID[id]))));
  }
  if (Array.isArray(src.bossesDefeated)) {
    base.bossesDefeated = Array.from(
      new Set(src.bossesDefeated.filter((n): n is number => Number.isInteger(n) && Number(n) >= 0 && Number(n) < 10).map(Number))
    );
  }
  base.clearedLevels = clampInt(src.clearedLevels, 0, 1_000_000, 0);
  base.relicsFound = clampInt(src.relicsFound, 0, 1_000_000, 0);
  base.speedRuns = clampInt(src.speedRuns, 0, 1_000_000, 0);
  base.cleanLevels = clampInt(src.cleanLevels, 0, 1_000_000, 0);
  base.bestSurvivalTime = Number.isFinite(Number(src.bestSurvivalTime)) && Number(src.bestSurvivalTime) > 0 ? Number(src.bestSurvivalTime) : 0;
  base.totalStars = base.stars.reduce((sum, s) => sum + s, 0);
  return base;
}

function pilotLevel(xp: number): number {
  return 1 + Math.floor(Math.max(0, xp) / 120);
}

export function xpProgress(xp: number): { level: number; into: number; need: number; pct: number } {
  const level = pilotLevel(xp);
  const into = Math.max(0, xp) % 120;
  return { level, into, need: 120, pct: Math.round((into / 120) * 100) };
}

export function totalStars(stars: number[]): number {
  return stars.reduce((sum, s) => sum + s, 0);
}

/** Cost to buy the next level of an upgrade (level is the current level, 0..max-1). */
export function upgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADES_BY_ID[id];
  if (!def) return 0;
  return def.baseCost * (Math.max(0, currentLevel) + 1);
}

export function buyUpgrade(progress: Progress, id: UpgradeId): { ok: boolean; progress: Progress; message: string } {
  const def = UPGRADES_BY_ID[id];
  if (!def) return { ok: false, progress, message: "Unknown upgrade." };
  const level = progress.upgrades[id] ?? 0;
  if (level >= def.max) return { ok: false, progress, message: `${def.name} is already at max level.` };
  const cost = upgradeCost(id, level);
  if (progress.coins < cost) return { ok: false, progress, message: `Need ${cost - progress.coins} more coins.` };
  const next = cloneProgress(progress);
  next.coins -= cost;
  next.upgrades[id] = level + 1;
  return { ok: true, progress: next, message: `${def.name} upgraded to level ${level + 1}.` };
}

export function buySkin(progress: Progress, id: string): { ok: boolean; progress: Progress; message: string } {
  const def = SKINS_BY_ID[id];
  if (!def) return { ok: false, progress, message: "Unknown skin." };
  if (progress.skins.includes(id)) return { ok: false, progress, message: `${def.name} is already yours.` };
  const stars = totalStars(progress.stars);
  if (stars < def.needStars) return { ok: false, progress, message: `Need ${def.needStars} stars to unlock ${def.name}.` };
  if (progress.coins < def.cost) return { ok: false, progress, message: `Need ${def.cost - progress.coins} more coins.` };
  const next = cloneProgress(progress);
  next.coins -= def.cost;
  next.skins.push(id);
  next.skin = id;
  return { ok: true, progress: next, message: `${def.name} unlocked and equipped.` };
}

export function selectSkin(progress: Progress, id: string): Progress {
  if (!SKINS_BY_ID[id] || !progress.skins.includes(id)) return progress;
  const next = cloneProgress(progress);
  next.skin = id;
  return next;
}

function bumpBest(map: Partial<Record<ModeId, number>>, mode: ModeId, value: number): void {
  if (!Number.isFinite(value)) return;
  const prev = map[mode];
  if (prev === undefined || value > prev) map[mode] = value;
}

function lowerBest(map: Partial<Record<ModeId, number>>, mode: ModeId, value: number): void {
  if (!Number.isFinite(value) || value <= 0) return;
  const prev = map[mode];
  if (prev === undefined || value < prev) map[mode] = value;
}

export type BankResult = {
  progress: Progress;
  unlocked: AchievementDef[];
  xpEarned: number;
  coinsEarned: number;
};

/**
 * Applies a finished (or failed) run to the profile.
 * Safe to call once per RunState; the UI guards against double banking.
 */
export function bankRun(progress: Progress, g: RunState): BankResult {
  const p = cloneProgress(progress);
  const unlocked: AchievementDef[] = [];
  const cleared = g.status === "level-clear" || g.status === "victory";
  const lc = g.lastClear;
  let xpEarned = 5;
  const coinsEarned = Math.max(0, g.coinsTaken);
  p.coins += coinsEarned;

  if (cleared && lc) {
    p.clearedLevels += 1;
    xpEarned = 30 + lc.stars * 15;
    p.xp += xpEarned;
    if (g.relicFound) p.relicsFound += 1;
    if (lc.speedBonus > 0) p.speedRuns += 1;
    if (g.damageTaken === 0) p.cleanLevels += 1;
    for (const world of g.defeatedBosses) {
      if (!p.bossesDefeated.includes(world)) p.bossesDefeated.push(world);
    }
    if (g.mode === "campaign") {
      const idx = Math.max(0, Math.min(CAMPAIGN_LEVELS - 1, g.level - 1));
      if (lc.stars > p.stars[idx]) p.stars[idx] = lc.stars;
      if (g.level >= p.maxLevel && g.level < CAMPAIGN_LEVELS) p.maxLevel = g.level + 1;
      if (g.level >= CAMPAIGN_LEVELS) p.maxLevel = CAMPAIGN_LEVELS;
    }
    if (g.mode === "challenge" && g.challengeId) {
      if (!p.challenges.includes(g.challengeId)) p.challenges.push(g.challengeId);
    }
    if (g.mode === "daily" && g.dailyDate) {
      if (p.dailyDate !== g.dailyDate) {
        p.dailyDate = g.dailyDate;
        p.dailyBest = 0;
        p.dailyTime = 0;
      }
      if (g.score > p.dailyBest) p.dailyBest = g.score;
      if (p.dailyTime <= 0 || g.elapsed < p.dailyTime) p.dailyTime = g.elapsed;
    }
    if (g.mode === "time") lowerBest(p.bestTime, "time", lc.time);
  } else {
    p.xp += xpEarned;
  }

  bumpBest(p.best, g.mode, g.score);
  if (g.mode === "survival") {
    if (g.elapsed > p.bestSurvivalTime) p.bestSurvivalTime = g.elapsed;
  }
  if (g.mode === "classic" || g.mode === "endless") {
    const done = Math.max(g.clearedMazes + (cleared ? 1 : 0), g.mazeIndex);
    const prev = p.bestMaze[g.mode] ?? 0;
    if (done > prev) p.bestMaze[g.mode] = done;
  }
  if (g.mode === "bossrush" && cleared) {
    const done = Math.max(1, g.bossRushIndex + 1);
    const prev = p.bestMaze.bossrush ?? 0;
    if (done > prev) p.bestMaze.bossrush = done;
  }
  p.totalStars = totalStars(p.stars);

  const check = (id: string, ok: boolean): void => {
    if (!ok) return;
    if (p.achievements.includes(id)) return;
    const def = ACHIEVEMENTS_BY_ID[id];
    if (!def) return;
    p.achievements.push(id);
    unlocked.push(def);
  };
  check("first-escape", p.clearedLevels >= 1);
  check("maze-master", p.totalStars >= 100);
  check("speed-demon", p.speedRuns >= 25);
  check("treasure-hunter", p.relicsFound >= 50);
  check("untouchable", p.cleanLevels >= 10);
  check("world-conqueror", p.bossesDefeated.length >= 10);
  check("perfect-runner", p.stars.length === CAMPAIGN_LEVELS && p.stars.every((s) => s === 3));

  return { progress: p, unlocked, xpEarned, coinsEarned };
}

/** All achievements with their earned flag, for the profile panel. */
export function achievementList(progress: Progress): { def: AchievementDef; earned: boolean }[] {
  return ACHIEVEMENTS.map((def) => ({ def, earned: progress.achievements.includes(def.id) }));
}

/** Skin list with ownership and star requirement state. */
export function skinList(progress: Progress): { def: (typeof SKINS)[number]; owned: boolean; canBuy: boolean; equipped: boolean }[] {
  const stars = totalStars(progress.stars);
  return SKINS.map((def) => {
    const owned = progress.skins.includes(def.id);
    return {
      def,
      owned,
      canBuy: !owned && progress.coins >= def.cost && stars >= def.needStars,
      equipped: progress.skin === def.id,
    };
  });
}
