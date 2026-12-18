/**
 * Crystal Crush 2030 — player progress, collection book and Keeper levels.
 * Progress is saved in the browser. All functions are pure except the two
 * localStorage helpers at the end.
 */

import {
  BOOSTER_IDS,
  COLLECTION,
  COLLECTION_BY_ID,
  CRYSTALS,
  EVOLVE_AT,
  KEEPER_TITLES,
  WORLDS,
  crystalDef,
  type BoosterId,
  type CollectionEntry,
  type SpecialKind,
} from "./content";
import { previousDateKey } from "./levels";
import { clamp } from "./rng";
import type {
  BoosterReward,
  CrystalCrushProgress,
  ProgressResult,
  ProgressUpdate,
} from "./types";

const PROGRESS_KEY = "tt-crystal-crush-progress-v1";

const START_BOOSTERS: Record<BoosterId, number> = {
  hammer: 2,
  row: 1,
  column: 1,
  bomb: 1,
  rainbow: 1,
  collector: 1,
  shuffle: 2,
  moves: 1,
  time: 1,
};

const BOSS_IDS = WORLDS.map((world) => world.boss.id);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function defaultProgress(): CrystalCrushProgress {
  return {
    v: 1,
    unlocked: 1,
    levels: {},
    xp: 0,
    boosters: { ...START_BOOSTERS },
    collection: {},
    evolved: [],
    bossKills: [],
    bestEndless: 0,
    bestEndlessScore: 0,
    dailyStreak: 0,
    lastDaily: null,
    dailyBest: {},
    stats: {
      cleared: 0,
      specials: 0,
      combos: 0,
      bosses: 0,
      games: 0,
      levelsCleared: 0,
      threeStars: 0,
    },
  };
}

type KeeperLevel = {
  level: number;
  current: number;
  next: number;
  progress: number;
  title: string;
};

export function keeperLevelFor(xp: number): KeeperLevel {
  const safe = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  const level = Math.min(99, 1 + Math.floor(Math.sqrt(safe / 80)));
  const lo = 80 * (level - 1) * (level - 1);
  const hi = 80 * level * level;
  const current = safe - lo;
  const next = Math.max(1, hi - lo);
  const titleIndex = Math.min(KEEPER_TITLES.length - 1, Math.floor((level - 1) / 2));
  return {
    level,
    current,
    next,
    progress: Math.min(1, current / next),
    title: KEEPER_TITLES[titleIndex],
  };
}

export function countStars(progress: CrystalCrushProgress): number {
  let total = 0;
  for (const rec of Object.values(progress.levels)) total += rec?.stars ?? 0;
  return total;
}

export function countClearedLevels(progress: CrystalCrushProgress): number {
  let total = 0;
  for (const rec of Object.values(progress.levels)) {
    if ((rec?.stars ?? 0) > 0) total += 1;
  }
  return total;
}

/** True when a collection entry is unlocked in the book. */
export function isCollected(entry: CollectionEntry, progress: CrystalCrushProgress): boolean {
  if (entry.kind === "evolved") return entry.color !== undefined && progress.evolved.includes(entry.color);
  return (progress.collection[entry.id] ?? 0) > 0;
}

export function countDiscovered(progress: CrystalCrushProgress): number {
  return COLLECTION.filter((entry) => isCollected(entry, progress)).length;
}

/** Boosters earned for clearing a campaign level. */
export function boosterReward(level: number, starsInput: number): BoosterReward {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const stars = clamp(Math.floor(starsInput), 1, 3);
  const reward: BoosterReward = { hammer: 1 };
  const bonusId = BOOSTER_IDS[(safeLevel * 2) % BOOSTER_IDS.length];
  reward[bonusId] = (reward[bonusId] ?? 0) + (stars >= 3 ? 2 : 1);
  if (stars >= 2) {
    const extra = BOOSTER_IDS[(safeLevel * 3 + 1) % BOOSTER_IDS.length];
    reward[extra] = (reward[extra] ?? 0) + 1;
  }
  return reward;
}

/** Cleans any saved data so bad input cannot break the game. */
export function sanitizeProgress(raw: unknown): CrystalCrushProgress {
  const base = defaultProgress();
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Record<string, unknown>;
  const num = (value: unknown, fallback: number, min: number, max: number): number => {
    const n = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(n)) return fallback;
    return clamp(Math.floor(n), min, max);
  };

  base.unlocked = num(src.unlocked, 1, 1, 250);
  base.xp = num(src.xp, 0, 0, 100_000_000);

  if (src.levels && typeof src.levels === "object") {
    for (const [key, value] of Object.entries(src.levels as Record<string, unknown>)) {
      const level = Number(key);
      if (!Number.isInteger(level) || level < 1 || level > 250) continue;
      if (!value || typeof value !== "object") continue;
      const rec = value as Record<string, unknown>;
      base.levels[String(level)] = {
        stars: num(rec.stars, 0, 0, 3),
        best: num(rec.best, 0, 0, 100_000_000),
      };
    }
  }

  if (src.boosters && typeof src.boosters === "object") {
    const boosters = src.boosters as Record<string, unknown>;
    for (const id of BOOSTER_IDS) base.boosters[id] = num(boosters[id], base.boosters[id], 0, 99);
  }

  if (src.collection && typeof src.collection === "object") {
    for (const [id, value] of Object.entries(src.collection as Record<string, unknown>)) {
      if (!COLLECTION_BY_ID[id]) continue;
      base.collection[id] = num(value, 0, 0, 10_000_000);
    }
  }

  if (Array.isArray(src.evolved)) {
    base.evolved = Array.from(
      new Set(
        src.evolved
          .map((value) => Number(value))
          .filter((color) => Number.isInteger(color) && color >= 0 && color < CRYSTALS.length)
      )
    ).sort((a, b) => a - b);
  }

  if (Array.isArray(src.bossKills)) {
    base.bossKills = Array.from(
      new Set(src.bossKills.filter((value): value is string => typeof value === "string" && BOSS_IDS.includes(value)))
    );
  }

  base.bestEndless = num(src.bestEndless, 0, 0, 100000);
  base.bestEndlessScore = num(src.bestEndlessScore, 0, 0, 100_000_000);
  base.dailyStreak = num(src.dailyStreak, 0, 0, 100000);
  base.lastDaily = typeof src.lastDaily === "string" && DATE_RE.test(src.lastDaily) ? src.lastDaily : null;

  if (src.dailyBest && typeof src.dailyBest === "object") {
    const entries = Object.entries(src.dailyBest as Record<string, unknown>)
      .filter(([key]) => DATE_RE.test(key))
      .map(([key, value]) => [key, num(value, 0, 0, 100_000_000)] as const)
      .sort((a, b) => a[0].localeCompare(b[0]));
    for (const [key, value] of entries.slice(-120)) base.dailyBest[key] = value;
  }

  if (src.stats && typeof src.stats === "object") {
    const stats = src.stats as Record<string, unknown>;
    base.stats = {
      cleared: num(stats.cleared, 0, 0, 100_000_000),
      specials: num(stats.specials, 0, 0, 100_000_000),
      combos: num(stats.combos, 0, 0, 100_000_000),
      bosses: num(stats.bosses, 0, 0, 10000),
      games: num(stats.games, 0, 0, 10_000_000),
      levelsCleared: num(stats.levelsCleared, 0, 0, 250),
      threeStars: num(stats.threeStars, 0, 0, 250),
    };
  }

  return base;
}

const SPECIAL_ORDER: SpecialKind[] = ["lightning", "bomb", "nova", "chaos"];

/**
 * Applies the result of one campaign level, endless depth or daily run.
 * Returns new progress plus what changed, so the UI can show rewards.
 */
export function applyProgress(progress: CrystalCrushProgress, result: ProgressResult): ProgressUpdate {
  const before = sanitizeProgress(progress);
  const next: CrystalCrushProgress = {
    ...before,
    levels: { ...before.levels },
    boosters: { ...before.boosters },
    collection: { ...before.collection },
    evolved: [...before.evolved],
    bossKills: [...before.bossKills],
    dailyBest: { ...before.dailyBest },
    stats: { ...before.stats },
  };
  const keeperBefore = keeperLevelFor(before.xp);
  const discovered: string[] = [];
  const evolvedNow: string[] = [];
  const rewards: BoosterReward = {};
  let xpGained = 0;
  let newBest = false;
  let stars = 0;

  const discover = (id: string): void => {
    if (!COLLECTION_BY_ID[id]) return;
    const prev = next.collection[id] ?? 0;
    if (prev <= 0) discovered.push(id);
    next.collection[id] = Math.max(1, prev);
  };

  const collected = result.collected ?? {};
  for (const key of Object.keys(collected)) {
    const color = Number(key);
    const count = Math.max(0, Math.floor(collected[color] ?? 0));
    if (!Number.isInteger(color) || color < 0 || color >= CRYSTALS.length || count <= 0) continue;
    const id = crystalDef(color).id;
    const prev = next.collection[id] ?? 0;
    if (prev <= 0) discovered.push(id);
    next.collection[id] = prev + count;
    next.stats.cleared += count;
  }

  const made = result.specialsMade ?? {};
  for (const kind of SPECIAL_ORDER) {
    const count = Math.max(0, Math.floor(made[kind] ?? 0));
    if (count <= 0) continue;
    const prev = next.collection[kind] ?? 0;
    if (prev <= 0) discovered.push(kind);
    next.collection[kind] = prev + count;
    next.stats.specials += count;
  }

  for (const crystal of CRYSTALS) {
    if ((next.collection[crystal.id] ?? 0) >= EVOLVE_AT && !next.evolved.includes(crystal.color)) {
      next.evolved.push(crystal.color);
      next.evolved.sort((a, b) => a - b);
      evolvedNow.push(crystal.id);
      discover(`${crystal.id}-evolved`);
    }
  }

  if (result.mode === "campaign") {
    if (result.won) {
      const level = clamp(Math.floor(result.level ?? 1), 1, 250);
      stars = clamp(Math.floor(result.stars ?? 1), 1, 3);
      const key = String(level);
      const prev = next.levels[key] ?? { stars: 0, best: 0 };
      const score = Math.max(0, Math.floor(result.score));
      newBest = score > prev.best;
      next.levels[key] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, score) };
      next.unlocked = Math.max(next.unlocked, Math.min(250, level + 1));
      if (prev.stars === 0) {
        next.stats.levelsCleared += 1;
        xpGained += 60;
      } else {
        xpGained += 25;
      }
      if (prev.stars < 3 && stars === 3) next.stats.threeStars += 1;
      xpGained += stars * 25;
      const bossId = result.bossDefeated ?? null;
      if (bossId && BOSS_IDS.includes(bossId) && !next.bossKills.includes(bossId)) {
        next.bossKills.push(bossId);
        next.stats.bosses += 1;
        xpGained += 80;
      }
      const reward = boosterReward(level, stars);
      for (const id of BOOSTER_IDS) {
        const add = reward[id] ?? 0;
        if (add <= 0) continue;
        rewards[id] = (rewards[id] ?? 0) + add;
        next.boosters[id] = Math.min(99, next.boosters[id] + add);
      }
    }
  } else if (result.mode === "endless") {
    const depth = clamp(Math.floor(result.level ?? 0), 0, 9999);
    const score = Math.max(0, Math.floor(result.score));
    if (score > next.bestEndlessScore) {
      next.bestEndlessScore = score;
      newBest = true;
    }
    if (result.won) {
      const prevDepth = next.bestEndless;
      next.bestEndless = Math.max(next.bestEndless, depth);
      if (depth > prevDepth) {
        newBest = true;
        xpGained += 25 + Math.min(150, depth * 5);
        rewards.hammer = (rewards.hammer ?? 0) + 1;
        next.boosters.hammer = Math.min(99, next.boosters.hammer + 1);
      } else {
        xpGained += 10;
      }
    }
  } else if (result.mode === "daily" && result.date && DATE_RE.test(result.date)) {
    const date = result.date;
    const score = Math.max(0, Math.floor(result.score));
    const prevBest = next.dailyBest[date] ?? 0;
    if (score > prevBest) {
      next.dailyBest[date] = score;
      newBest = true;
    }
    if (next.lastDaily !== date) {
      next.dailyStreak = next.lastDaily === previousDateKey(date) ? next.dailyStreak + 1 : 1;
      next.lastDaily = date;
    }
    if (result.won) {
      xpGained += 50 + (newBest ? 20 : 0);
      rewards.shuffle = (rewards.shuffle ?? 0) + 1;
      next.boosters.shuffle = Math.min(99, next.boosters.shuffle + 1);
    } else {
      xpGained += 10;
    }
    const keys = Object.keys(next.dailyBest).sort();
    for (const key of keys.slice(0, Math.max(0, keys.length - 120))) delete next.dailyBest[key];
  }

  next.stats.games += 1;
  xpGained = Math.max(0, Math.min(2000, xpGained));
  next.xp = Math.min(100_000_000, next.xp + xpGained);

  const keeperAfter = keeperLevelFor(next.xp);
  if (keeperAfter.level >= 5) discover("rainbow");
  if (next.dailyStreak >= 3) discover("time");
  if (next.bestEndless >= 5) discover("gravity");
  if (next.bossKills.includes("fire-dragon")) discover("dragon");
  if (next.stats.levelsCleared >= 50) discover("phantom");
  if (next.bossKills.includes("void")) discover("ancient-core");

  return {
    progress: next,
    xpGained,
    keeperLevelBefore: keeperBefore.level,
    keeperLevelAfter: keeperAfter.level,
    stars,
    newBest,
    rewards,
    evolvedNow,
    discovered: Array.from(new Set(discovered)),
  };
}

export function readProgress(): CrystalCrushProgress {
  if (typeof window === "undefined") return defaultProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return defaultProgress();
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return defaultProgress();
  }
}

export function writeProgress(progress: CrystalCrushProgress): CrystalCrushProgress {
  const safe = sanitizeProgress(progress);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(safe));
    } catch {
      /* Storage may be full or blocked. The game still works for this visit. */
    }
  }
  return safe;
}
