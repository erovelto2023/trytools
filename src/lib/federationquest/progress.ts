/**
 * Federation Quest — player profile stored in localStorage by the UI:
 * unlocked levels, stars, best score and time, Stellar Cores, galaxy
 * components, shards and whether Earth has been saved.
 */

import {
  FINALE_LEVEL,
  LEVEL_COUNT,
  LEVELS_PER_WORLD,
  PLANET_LEVELS,
  TOTAL_STARS,
  WORLD_COUNT,
  WORLDS,
  emptyComponents,
  levelMeta,
} from "./content";
import type { ClearInfo } from "./engine";

export type Progress = {
  /** Highest unlocked level, 1..12. */
  maxLevel: number;
  /** One per galaxy (index 0 = The Outer Frontier). True after meeting its commander. */
  components: boolean[];
  /** Stellar Core found on each level, 0 or 1 (index 0 = level 1). */
  cores: number[];
  /** Best star rating 0..3 for each level. */
  stars: number[];
  bestScore: number[];
  bestTime: number[];
  cleared: boolean[];
  /** Shards collected across all runs. */
  shards: number;
  totalScore: number;
  runs: number;
  enemiesDefeated: number;
  earthSaved: boolean;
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
    components: emptyComponents(),
    cores: new Array<number>(LEVEL_COUNT).fill(0),
    stars: new Array<number>(LEVEL_COUNT).fill(0),
    bestScore: new Array<number>(LEVEL_COUNT).fill(0),
    bestTime: new Array<number>(LEVEL_COUNT).fill(0),
    cleared: new Array<boolean>(LEVEL_COUNT).fill(false),
    shards: 0,
    totalScore: 0,
    runs: 0,
    enemiesDefeated: 0,
    earthSaved: false,
  };
}

export function cloneProgress(p: Progress): Progress {
  return {
    ...p,
    components: p.components.slice(),
    cores: p.cores.slice(),
    stars: p.stars.slice(),
    bestScore: p.bestScore.slice(),
    bestTime: p.bestTime.slice(),
    cleared: p.cleared.slice(),
  };
}

export function componentCount(p: Progress): number {
  let n = 0;
  for (const c of p.components) if (c) n += 1;
  return n;
}

export function allComponents(p: Progress): boolean {
  return p.components.length >= WORLD_COUNT && p.components.slice(0, WORLD_COUNT).every(Boolean);
}

export function totalStars(p: Progress): number {
  let sum = 0;
  for (const s of p.stars) sum += s;
  return sum;
}

export function clearedPlanetLevels(p: Progress): number {
  let n = 0;
  for (let i = 0; i < PLANET_LEVELS; i++) if (p.cleared[i]) n += 1;
  return n;
}

export function coreCount(p: Progress): number {
  let n = 0;
  for (const c of p.cores) if (c > 0) n += 1;
  return n;
}

/** True when a level can be played. Level 12 opens after level 11 is cleared. */
export function levelUnlocked(p: Progress, levelId: number): boolean {
  if (!Number.isFinite(levelId)) return false;
  const id = Math.round(levelId);
  if (id < 1 || id > FINALE_LEVEL) return false;
  return id <= Math.min(PLANET_LEVELS, p.maxLevel);
}

/** Every field from saved data is checked and clamped. */
export function sanitizeProgress(raw: unknown): Progress {
  const base = defaultProgress();
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Record<string, unknown>;

  if (Array.isArray(src.components)) {
    for (let i = 0; i < WORLD_COUNT; i++) base.components[i] = src.components[i] === true;
  }
  if (Array.isArray(src.cores)) {
    for (let i = 0; i < LEVEL_COUNT; i++) base.cores[i] = clampInt(src.cores[i], 0, 1, 0);
  }
  if (Array.isArray(src.stars)) {
    for (let i = 0; i < LEVEL_COUNT; i++) {
      base.stars[i] = clampInt(src.stars[i], 0, 3, 0);
    }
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
  base.maxLevel = clampInt(src.maxLevel, 1, FINALE_LEVEL, 1);
  base.shards = clampInt(src.shards, 0, 100_000_000, 0);
  base.totalScore = clampInt(src.totalScore, 0, 2_000_000_000, 0);
  base.runs = clampInt(src.runs, 0, 10_000_000, 0);
  base.enemiesDefeated = clampInt(src.enemiesDefeated, 0, 100_000_000, 0);
  base.earthSaved = src.earthSaved === true && base.cleared[FINALE_LEVEL - 1] === true;
  return base;
}

/* --------------------------------- banking -------------------------------- */

export type BankResult = {
  progress: Progress;
  newBestScore: boolean;
  newBestTime: boolean;
  unlockedNext: boolean;
  /** True the first time this planet's component is collected. */
  newComponent: boolean;
  componentName: string;
  /** True the first time the finale is won. */
  earthSavedNow: boolean;
  allComponentsNow: boolean;
};

/**
 * Records a cleared level: best score and time, stars, core, component from a
 * planet leader, the next unlock and the Earth-saved flag for the finale.
 */
export function bankClear(
  p: Progress,
  g: { levelId: number; shards: number; enemiesDefeated: number; core?: boolean },
  info: ClearInfo
): BankResult {
  const next = cloneProgress(p);
  const i = Math.max(0, Math.min(LEVEL_COUNT - 1, Math.round(g.levelId) - 1));
  const prevBestScore = next.bestScore[i];
  const prevBestTime = next.bestTime[i];
  const prevMax = next.maxLevel;
  const newBestScore = info.score > prevBestScore;
  const newBestTime = prevBestTime === 0 || info.time < prevBestTime;
  if (newBestScore) next.bestScore[i] = info.score;
  if (newBestTime) next.bestTime[i] = info.time;
  next.cleared[i] = true;
  if (g.core === true) next.cores[i] = 1;
  if (info.stars > next.stars[i]) next.stars[i] = Math.min(3, info.stars);

  let newComponent = false;
  if (info.leader && i < PLANET_LEVELS) {
    const world = Math.floor(i / LEVELS_PER_WORLD);
    if (world >= 0 && world < WORLD_COUNT && !next.components[world]) {
      next.components[world] = true;
      newComponent = true;
    }
  }

  let unlockedNext = false;
  if (info.nextLevel != null) {
    const want = Math.max(1, Math.min(FINALE_LEVEL, info.nextLevel));
    if (next.maxLevel < want) {
      next.maxLevel = want;
      unlockedNext = next.maxLevel > prevMax;
    }
  }

  next.runs += 1;
  next.shards += Math.max(0, Math.round(g.shards));
  next.enemiesDefeated += Math.max(0, Math.round(g.enemiesDefeated));
  if (newBestScore) next.totalScore += Math.max(0, Math.round(info.score));

  const earthSavedNow = info.won && !p.earthSaved;
  if (info.won) {
    next.earthSaved = true;
    next.cleared[FINALE_LEVEL - 1] = true;
  }

  return {
    progress: next,
    newBestScore,
    newBestTime,
    unlockedNext,
    newComponent,
    componentName: newComponent ? info.componentName : "",
    earthSavedNow,
    allComponentsNow: allComponents(next),
  };
}

/** Records a run that ended without a clear, keeping shards and knockouts. */
export function bankRun(p: Progress, run: { shards: number; enemiesDefeated: number }): Progress {
  const next = cloneProgress(p);
  next.runs += 1;
  next.shards += Math.max(0, Math.round(run.shards));
  next.enemiesDefeated += Math.max(0, Math.round(run.enemiesDefeated));
  return next;
}

/* ------------------------------- achievements ------------------------------ */

export type AchievementDef = { id: string; name: string; desc: string };

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first-landing", name: "First Contact", desc: "Clear level 1 on the Outer Frontier." },
  { id: "new-friend", name: "New Ally", desc: "Meet your first galaxy commander." },
  { id: "half-fleet", name: "Half the Galaxy", desc: "Collect 2 of the 4 components." },
  { id: "ten-of-ten", name: "All Four Parts", desc: "Collect all 4 components." },
  { id: "core-hunter", name: "Core Hunter", desc: "Find Stellar Cores on 8 different levels." },
  { id: "galaxy-guard", name: "Galaxy Guard", desc: "Clear all 12 levels." },
  { id: "earths-shield", name: "Earth's Shield", desc: "Defeat the Galactic Overlord and save Earth." },
];

export function achievementEarned(id: string, p: Progress): boolean {
  switch (id) {
    case "first-landing":
      return p.cleared[0] === true;
    case "new-friend":
      return componentCount(p) >= 1;
    case "half-fleet":
      return componentCount(p) >= 2;
    case "ten-of-ten":
      return allComponents(p);
    case "core-hunter":
      return coreCount(p) >= 8;
    case "galaxy-guard":
      return clearedPlanetLevels(p) >= PLANET_LEVELS;
    case "earths-shield":
      return p.earthSaved === true;
    default:
      return false;
  }
}

export type AchievementRow = { def: AchievementDef; earned: boolean };

export function achievementList(p: Progress): AchievementRow[] {
  return ACHIEVEMENTS.map((def) => ({ def, earned: achievementEarned(def.id, p) }));
}

/* --------------------------------- planets -------------------------------- */

export type PlanetSummary = {
  world: number;
  name: string;
  leader: string;
  component: string;
  levelsCleared: number;
  stars: number;
  maxStars: number;
  componentOwned: boolean;
  unlocked: boolean;
  firstLevel: number;
};

export function planetSummaries(p: Progress): PlanetSummary[] {
  return WORLDS.map((wd) => {
    const firstLevel = wd.world * LEVELS_PER_WORLD + 1;
    let levelsCleared = 0;
    let stars = 0;
    for (let li = 0; li < LEVELS_PER_WORLD; li++) {
      const idx = firstLevel - 1 + li;
      if (p.cleared[idx]) levelsCleared += 1;
      stars += p.stars[idx] ?? 0;
    }
    return {
      world: wd.world,
      name: wd.name,
      leader: wd.leader.name,
      component: wd.component.name,
      levelsCleared,
      stars,
      maxStars: LEVELS_PER_WORLD * 3,
      componentOwned: p.components[wd.world] === true,
      unlocked: levelUnlocked(p, firstLevel),
      firstLevel,
    };
  });
}

/** The first level of the planet to open when its chip is clicked: the last unlocked level there. */
export function planetEntryLevel(p: Progress, world: number): number {
  const first = world * LEVELS_PER_WORLD + 1;
  const last = first + LEVELS_PER_WORLD - 1;
  return Math.max(first, Math.min(last, p.maxLevel));
}

/** Star display helper shared by the UI. */
export function starsForLevel(p: Progress, levelId: number): number {
  return p.stars[levelId - 1] ?? 0;
}

/** Level name lookup kept here so the UI imports one progress module. */
export function levelName(levelId: number): string {
  return levelMeta(levelId).name;
}

/** Highest number of stars a player can earn: 12 levels x 3. */
export const BEST_STARS = TOTAL_STARS;
