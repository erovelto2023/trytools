/** Shared types for Crystal Crush 2030. No runtime code lives here. */

import type {
  BlockerKind,
  BoosterId,
  EventId,
  OverlayKind,
  SpecialDir,
  SpecialKind,
} from "./content";
import type { Rng } from "./rng";

export type GameMode = "campaign" | "endless" | "daily";

export type ObjectiveDef =
  | { type: "score"; target: number }
  | { type: "collect"; items: { color: number; count: number }[] }
  | { type: "obstacles"; count: number }
  | { type: "treasure"; count: number }
  | { type: "rescue"; count: number }
  | { type: "boss"; bossId: string; name: string; mechanic: string; hp: number };

export type ObjectiveType = ObjectiveDef["type"];

export type ObstacleDef = {
  kind: BlockerKind | OverlayKind;
  count: number;
  hp: number;
};

export type LevelDef = {
  id: string;
  mode: GameMode;
  /** Campaign level number (1..250), endless depth, or 1 for daily. */
  number: number;
  world: number;
  worldName: string;
  seed: number;
  colors: number;
  /** Allowed moves. 0 means the level is timed. */
  moves: number;
  /** Time limit in seconds. 0 means the level uses moves. */
  seconds: number;
  objective: ObjectiveDef;
  stars: [number, number, number];
  event: EventId | null;
  boss: { id: string; name: string; mechanic: string; hp: number } | null;
  obstacles: ObstacleDef[];
  portals: number;
  treasures: number;
};

export type Cell = {
  /** Crystal color index, or -1 when the cell holds no crystal. */
  color: number;
  special: SpecialKind | null;
  dir: SpecialDir | null;
  overlay: OverlayKind | null;
  overlayHp: number;
  blocker: BlockerKind | null;
  blockerHp: number;
  treasure: boolean;
  portal: number;
  /** Unique crystal id. Used by the renderer to animate falls. */
  uid: number;
};

export type ObjectiveState = {
  type: ObjectiveType;
  scoreTarget: number;
  collect: { color: number; need: number; have: number }[];
  obstaclesNeed: number;
  obstaclesHave: number;
  treasureNeed: number;
  treasureHave: number;
  rescueNeed: number;
  rescueHave: number;
  bossNeed: number;
  bossHave: number;
};

export type GameStats = {
  collected: Record<number, number>;
  specialsMade: Record<SpecialKind, number>;
  specialsUsed: Record<SpecialKind, number>;
  obstaclesCleared: number;
  rescued: number;
  treasures: number;
  bossDamage: number;
  moves: number;
  boostersUsed: number;
};

export type FxEvent =
  | { type: "clear"; cells: { idx: number; color: number; special: SpecialKind | null }[]; via: "match" | "blast" | "booster" }
  | { type: "spawn"; idx: number; kind: SpecialKind; dir: SpecialDir | null; color: number }
  | { type: "detonate"; idx: number; kind: SpecialKind | "combo"; label: string }
  | { type: "combo"; value: number }
  | { type: "score"; value: number; cascade: number; idx: number }
  | { type: "boss"; damage: number; hp: number; maxHp: number }
  | { type: "message"; text: string }
  | { type: "obstacle"; idx: number; kind: BlockerKind | OverlayKind; broken: boolean }
  | { type: "treasure"; idx: number };

export type GameState = {
  def: LevelDef;
  rng: Rng;
  nextUid: number;
  colors: number;
  board: Cell[];
  portals: [number, number][];
  score: number;
  /** Remaining moves, or -1 on a timed level. */
  movesLeft: number;
  /** Remaining seconds, or -1 on a move level. */
  timeLeft: number;
  timeFrozen: number;
  objective: ObjectiveState;
  boss: { id: string; name: string; mechanic: string; hp: number; maxHp: number } | null;
  bossPhases: number;
  status: "playing" | "won" | "lost";
  stars: number;
  combo: number;
  turn: number;
  slimeTimer: number;
  darkTimer: number;
  fx: FxEvent[];
  stats: GameStats;
  evolved: number[];
  lastSwap: [number, number] | null;
};

export type CreateGameOptions = {
  /** Score carried from a previous endless depth. */
  score?: number;
  /** Collected crystals carried from a previous endless depth. */
  collected?: Record<number, number>;
  /** Evolved color indexes from the player's collection. */
  evolved?: number[];
};

export type Cluster = {
  cells: number[];
  runs: { cells: number[]; horiz: boolean; len: number }[];
  maxH: number;
  maxV: number;
  kind: SpecialKind | null;
  dir: SpecialDir | null;
  points: number;
};

export type Run = { cells: number[]; horiz: boolean; len: number };

export type SwapResult = { ok: boolean; reason?: string };

export type BoosterReward = Partial<Record<BoosterId, number>>;

export type LevelRecord = { stars: number; best: number };

export type CrystalCrushProgress = {
  v: 1;
  unlocked: number;
  levels: Record<string, LevelRecord>;
  xp: number;
  boosters: Record<BoosterId, number>;
  collection: Record<string, number>;
  evolved: number[];
  bossKills: string[];
  bestEndless: number;
  bestEndlessScore: number;
  dailyStreak: number;
  lastDaily: string | null;
  dailyBest: Record<string, number>;
  stats: {
    cleared: number;
    specials: number;
    combos: number;
    bosses: number;
    games: number;
    levelsCleared: number;
    threeStars: number;
  };
};

export type ProgressResult = {
  mode: GameMode;
  won: boolean;
  score: number;
  stars?: number;
  /** Campaign level, or endless depth cleared. */
  level?: number;
  /** Daily date key (YYYY-MM-DD). */
  date?: string;
  collected: Record<number, number>;
  specialsMade?: Partial<Record<SpecialKind, number>>;
  bossDefeated?: string | null;
};

export type ProgressUpdate = {
  progress: CrystalCrushProgress;
  xpGained: number;
  keeperLevelBefore: number;
  keeperLevelAfter: number;
  stars: number;
  newBest: boolean;
  rewards: BoosterReward;
  evolvedNow: string[];
  discovered: string[];
};
