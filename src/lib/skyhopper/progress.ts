/**
 * Skyhopper 2030 — player profile stored in localStorage by the UI:
 * unlocked levels, stars, best score and time for each level, coins,
 * skins, achievements and the chosen hero colour.
 */

import {
  ACHIEVEMENTS,
  ACHIEVEMENTS_BY_ID,
  BONUS_LEVEL_COUNT,
  CASTLE_LEVEL,
  LEVELS,
  LEVEL_COUNT,
  SKINS,
  SKINS_BY_ID,
  STARTER_SKIN,
  TOTAL_STARS,
  isBonusLevel,
  type AchievementDef,
  type ModeId,
} from "./content";
import type { ClearInfo } from "./engine";

export type Progress = {
  /** Highest unlocked level, 1..41 (40 standard levels, then the Final Castle). Bonus rooms are not in this count. */
  maxLevel: number;
  /** Hidden bonus rooms found, one per world (index 0 = world 1). */
  bonus: boolean[];
  /** Best star rating 0..3 for each level (index 0 = level 1). Adventure only. */
  stars: number[];
  /** Best score for each level (any mode). */
  bestScore: number[];
  /** Best clear time in seconds for each level. 0 means no clear yet. */
  bestTime: number[];
  /** Levels cleared at least once. */
  cleared: boolean[];
  /** Star Coin found on each level: 0 or 1 (index 0 = level 1). */
  starCoins: number[];
  /** Coins collected across all runs. */
  coins: number;
  totalScore: number;
  /** Runs and cleared levels. */
  runs: number;
  enemiesDefeated: number;
  bossesBeaten: number;
  skins: string[];
  skin: string;
  achievements: string[];
};

function clampInt(value: unknown, lo: number, hi: number, fallback = lo): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

function clampNum(value: unknown, lo: number, hi: number, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
}

export function defaultProgress(): Progress {
  return {
    maxLevel: 1,
    bonus: new Array<boolean>(BONUS_LEVEL_COUNT).fill(false),
    stars: new Array<number>(LEVEL_COUNT).fill(0),
    bestScore: new Array<number>(LEVEL_COUNT).fill(0),
    bestTime: new Array<number>(LEVEL_COUNT).fill(0),
    cleared: new Array<boolean>(LEVEL_COUNT).fill(false),
    starCoins: new Array<number>(LEVEL_COUNT).fill(0),
    coins: 0,
    totalScore: 0,
    runs: 0,
    enemiesDefeated: 0,
    bossesBeaten: 0,
    skins: [STARTER_SKIN],
    skin: STARTER_SKIN,
    achievements: [],
  };
}

export function cloneProgress(p: Progress): Progress {
  return {
    ...p,
    bonus: p.bonus.slice(),
    stars: p.stars.slice(),
    bestScore: p.bestScore.slice(),
    bestTime: p.bestTime.slice(),
    cleared: p.cleared.slice(),
    starCoins: p.starCoins.slice(),
    skins: p.skins.slice(),
    achievements: p.achievements.slice(),
  };
}

export function totalStars(p: Progress): number {
  let sum = 0;
  for (const s of p.stars) sum += s;
  return sum;
}

/** Never trusts saved data: every field is checked and clamped. */
export function sanitizeProgress(raw: unknown): Progress {
  const base = defaultProgress();
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Record<string, unknown>;
  const savedMax = clampInt(src.maxLevel, 1, LEVEL_COUNT, 1);
  // Bonus room ids (42..49) are never part of the unlock chain: treat them as "castle unlocked".
  base.maxLevel = savedMax > CASTLE_LEVEL ? CASTLE_LEVEL : savedMax;
  if (Array.isArray(src.bonus)) {
    for (let i = 0; i < BONUS_LEVEL_COUNT; i++) base.bonus[i] = src.bonus[i] === true;
  }
  if (Array.isArray(src.stars)) {
    for (let i = 0; i < LEVEL_COUNT; i++) base.stars[i] = clampInt(src.stars[i], 0, 3, 0);
  }
  if (Array.isArray(src.bestScore)) {
    for (let i = 0; i < LEVEL_COUNT; i++) base.bestScore[i] = clampInt(src.bestScore[i], 0, 100_000_000, 0);
  }
  if (Array.isArray(src.bestTime)) {
    for (let i = 0; i < LEVEL_COUNT; i++) base.bestTime[i] = clampNum(src.bestTime[i], 0, 100_000, 0);
  }
  if (Array.isArray(src.cleared)) {
    for (let i = 0; i < LEVEL_COUNT; i++) base.cleared[i] = src.cleared[i] === true;
  }
  if (Array.isArray(src.starCoins)) {
    for (let i = 0; i < LEVEL_COUNT; i++) base.starCoins[i] = clampInt(src.starCoins[i], 0, 1, 0);
  }
  base.coins = clampInt(src.coins, 0, 100_000_000, 0);
  base.totalScore = clampInt(src.totalScore, 0, 1_000_000_000, 0);
  base.runs = clampInt(src.runs, 0, 10_000_000, 0);
  base.enemiesDefeated = clampInt(src.enemiesDefeated, 0, 10_000_000, 0);
  base.bossesBeaten = clampInt(src.bossesBeaten, 0, 10_000, 0);
  const owned: string[] = [STARTER_SKIN];
  if (Array.isArray(src.skins)) {
    for (const id of src.skins) {
      if (typeof id === "string" && SKINS_BY_ID[id] && !owned.includes(id)) owned.push(id);
    }
  }
  base.skins = owned;
  base.skin = typeof src.skin === "string" && owned.includes(src.skin) ? src.skin : STARTER_SKIN;
  if (Array.isArray(src.achievements)) {
    const seen: string[] = [];
    for (const id of src.achievements) {
      if (typeof id === "string" && ACHIEVEMENTS_BY_ID[id] && !seen.includes(id)) seen.push(id);
    }
    base.achievements = seen;
  }
  return base;
}

/* --------------------------------- skins ---------------------------------- */

/** Skins unlock with stars. There is no currency to spend; stars are the key. */
export type SkinRow = { def: (typeof SKINS)[number]; owned: boolean; canUnlock: boolean; equipped: boolean };

/** Skins unlock with stars. There is no currency to spend; stars are the key. */
export function skinList(p: Progress): SkinRow[] {
  const stars = totalStars(p);
  return SKINS.map((def) => {
    const owned = p.skins.includes(def.id) || def.needStars === 0;
    const equipped = p.skin === def.id;
    return { def, owned, canUnlock: !owned && stars >= def.needStars, equipped };
  });
}

/** Adds every skin whose star threshold is met. Returns the new progress and the names unlocked. */
export function refreshSkins(p: Progress): { progress: Progress; unlocked: string[] } {
  const next = cloneProgress(p);
  const stars = totalStars(next);
  const unlocked: string[] = [];
  for (const def of SKINS) {
    if (def.needStars > 0 && stars >= def.needStars && !next.skins.includes(def.id)) {
      next.skins.push(def.id);
      unlocked.push(def.name);
    }
  }
  if (!next.skins.includes(next.skin)) next.skin = STARTER_SKIN;
  return { progress: next, unlocked };
}

export function selectSkin(p: Progress, id: string): Progress {
  const def = SKINS_BY_ID[id];
  if (!def) return p;
  const stars = totalStars(p);
  if (!p.skins.includes(id) && stars < def.needStars) return p;
  const next = cloneProgress(p);
  if (!next.skins.includes(id)) next.skins.push(id);
  next.skin = id;
  return next;
}

/* ------------------------------- achievements ----------------------------- */

export type AchievementRow = { def: AchievementDef; earned: boolean };

export function achievementList(p: Progress): AchievementRow[] {
  return ACHIEVEMENTS.map((def) => ({ def, earned: p.achievements.includes(def.id) }));
}

/* --------------------------------- banking -------------------------------- */

export type BankResult = {
  progress: Progress;
  newBestScore: boolean;
  newBestTime: boolean;
  unlockedNext: boolean;
  unlockedSkins: string[];
  unlockedAchievements: AchievementDef[];
};

/** Records a cleared level: stars, best score, best time, unlocks, coins and achievements. */
export function bankClear(
  p: Progress,
  g: { mode: ModeId; levelId: number; coins: number; enemiesDefeated: number; bigCoin?: boolean },
  info: ClearInfo
): BankResult {
  const next = cloneProgress(p);
  const i = Math.max(0, Math.min(LEVEL_COUNT - 1, g.levelId - 1));
  const prevBestScore = next.bestScore[i];
  const prevBestTime = next.bestTime[i];
  const wasCleared = next.cleared[i];
  const newBestScore = info.score > prevBestScore;
  const newBestTime = prevBestTime === 0 || info.time < prevBestTime;
  if (newBestScore) next.bestScore[i] = info.score;
  if (newBestTime) next.bestTime[i] = info.time;

  let unlockedNext = false;
  if (g.mode === "campaign") {
    if (info.stars > next.stars[i]) next.stars[i] = info.stars;
    if (info.nextLevel && next.maxLevel < info.nextLevel) {
      next.maxLevel = Math.min(CASTLE_LEVEL, info.nextLevel);
      if (info.nextLevel <= CASTLE_LEVEL) unlockedNext = true;
    }
    if (info.bossDefeated && !wasCleared) next.bossesBeaten += 1;
  }
  next.cleared[i] = true;
  if (g.bigCoin === true) next.starCoins[i] = 1;
  next.runs += 1;
  next.coins += Math.max(0, Math.round(g.coins));
  next.totalScore += Math.max(0, Math.round(newBestScore ? info.score : 0));
  next.enemiesDefeated += Math.max(0, Math.round(g.enemiesDefeated));

  const unlockedAchievements: AchievementDef[] = [];
  const award = (id: string, cond: boolean): void => {
    if (cond && !next.achievements.includes(id)) {
      next.achievements.push(id);
      const def = ACHIEVEMENTS_BY_ID[id];
      if (def) unlockedAchievements.push(def);
    }
  };
  award("first-steps", i === 0);
  award("boss-breaker", info.bossDefeated);
  award("clean-run", info.hitsTaken === 0);
  award("speed-runner", info.timeBeat);
  award("star-collector", totalStars(next) >= Math.ceil(TOTAL_STARS / 2));
  award("star-coin", g.bigCoin === true);
  award("star-coin-hunter", next.starCoins.filter((n) => n > 0).length >= 16);
  award("bonus-hunter", next.bonus.every(Boolean));
  award("sky-champion", LEVELS.filter((m) => !m.bonus).every((m) => next.cleared[m.id - 1] === true));

  const skins = refreshSkins(next);
  return {
    progress: skins.progress,
    newBestScore,
    newBestTime,
    unlockedNext,
    unlockedSkins: skins.unlocked,
    unlockedAchievements,
  };
}

/** Marks a hidden bonus room as found (one per world) and awards the Bonus Hunter achievement. */
export function bankBonus(p: Progress, world: number): { progress: Progress; unlockedAchievements: AchievementDef[] } {
  const next = cloneProgress(p);
  const i = Math.max(0, Math.min(BONUS_LEVEL_COUNT - 1, Math.round(world)));
  next.bonus[i] = true;
  const unlockedAchievements: AchievementDef[] = [];
  if (next.bonus.every(Boolean) && !next.achievements.includes("bonus-hunter")) {
    next.achievements.push("bonus-hunter");
    const def = ACHIEVEMENTS_BY_ID["bonus-hunter"];
    if (def) unlockedAchievements.push(def);
  }
  return { progress: next, unlockedAchievements };
}

/** Records a finished run that did not clear the level. */
export function bankRun(p: Progress, run: { coins: number; enemiesDefeated: number }): Progress {
  const next = cloneProgress(p);
  next.runs += 1;
  next.coins += Math.max(0, Math.round(run.coins));
  next.enemiesDefeated += Math.max(0, Math.round(run.enemiesDefeated));
  return next;
}

/** Adds coins to the profile the moment they are collected, so a death never loses them. */
export function bankCoins(p: Progress, coins: number): Progress {
  const add = Number.isFinite(coins) ? Math.max(0, Math.round(coins)) : 0;
  if (add <= 0) return p;
  const next = cloneProgress(p);
  next.coins += add;
  return next;
}

export function levelUnlocked(p: Progress, levelId: number): boolean {
  return levelId >= 1 && levelId <= p.maxLevel && !isBonusLevel(levelId);
}

/* ------------------------------ share code ------------------------------- */

const SHARE_PREFIX = "SKY1-";

function toBase64Url(text: string): string | null {
  try {
    return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch {
    return null;
  }
}

function fromBase64Url(code: string): string | null {
  try {
    const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
    return atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  } catch {
    return null;
  }
}

/** Packs the whole profile into a short text code that can be pasted on another device. */
export function encodeProgress(p: Progress): string {
  const json = JSON.stringify(sanitizeProgress(p));
  const body = toBase64Url(json);
  return body ? SHARE_PREFIX + body : "";
}

/** Reads a share code back into a clean profile, or null when the code is bad. */
export function decodeProgress(code: string): Progress | null {
  if (typeof code !== "string") return null;
  const text = code.trim();
  if (!text.startsWith(SHARE_PREFIX)) return null;
  const json = fromBase64Url(text.slice(SHARE_PREFIX.length));
  if (!json) return null;
  try {
    const raw: unknown = JSON.parse(json);
    if (!raw || typeof raw !== "object") return null;
    return sanitizeProgress(raw);
  } catch {
    return null;
  }
}

/** Standard levels (1..40) grouped by world. Bonus rooms and the Final Castle are left out. */
export function levelsByWorld(): { world: number; levels: typeof LEVELS }[] {
  const groups: { world: number; levels: typeof LEVELS }[] = [];
  for (const meta of LEVELS) {
    if (meta.bonus || meta.castle) continue;
    const last = groups[groups.length - 1];
    if (!last || last.world !== meta.world) groups.push({ world: meta.world, levels: [meta] });
    else last.levels.push(meta);
  }
  return groups;
}
