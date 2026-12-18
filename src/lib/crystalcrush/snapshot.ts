/**
 * Crystal Crush 2030 — game snapshots.
 * Turns a live game into plain JSON so a run can survive a page reload.
 * No browser code lives here except the three localStorage helpers at the end.
 */

import { COLS, ROWS } from "./content";
import { mulberry32 } from "./rng";
import type { Cell, GameMode, GameState, GameStats, LevelDef, ObjectiveState } from "./types";

export type SavedGame = {
  v: 1;
  def: LevelDef;
  colors: number;
  rngState: number;
  nextUid: number;
  score: number;
  movesLeft: number;
  timeLeft: number;
  timeFrozen: number;
  boss: GameState["boss"];
  bossPhases: number;
  status: GameState["status"];
  stars: number;
  combo: number;
  turn: number;
  slimeTimer: number;
  darkTimer: number;
  objective: ObjectiveState;
  stats: GameStats;
  board: Cell[];
  portals: [number, number][];
  evolved: number[];
};

export type EndlessRun = {
  seed: number;
  depth: number;
  baseScore: number;
  baseCollected: Record<number, number>;
};

export type ResumeSave = {
  v: 1;
  kind: GameMode;
  dailyDate: string | null;
  endless: EndlessRun | null;
  savedAt: number;
  game: SavedGame;
};

const RESUME_KEY = "tt-crystal-crush-resume-v1";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Copies the live game to plain JSON. Call between turns, when fx is empty. */
export function serializeGame(g: GameState): SavedGame {
  const state = g.rng.state;
  const raw: SavedGame = {
    v: 1,
    def: g.def,
    colors: g.colors,
    rngState: Number.isFinite(state) ? state >>> 0 : 1,
    nextUid: g.nextUid,
    score: g.score,
    movesLeft: g.movesLeft,
    timeLeft: g.timeLeft,
    timeFrozen: g.timeFrozen,
    boss: g.boss,
    bossPhases: g.bossPhases,
    status: g.status,
    stars: g.stars,
    combo: g.combo,
    turn: g.turn,
    slimeTimer: g.slimeTimer,
    darkTimer: g.darkTimer,
    objective: g.objective,
    stats: g.stats,
    board: g.board,
    portals: g.portals,
    evolved: g.evolved,
  };
  return JSON.parse(JSON.stringify(raw)) as SavedGame;
}

function isMode(value: unknown): value is GameMode {
  return value === "campaign" || value === "endless" || value === "daily";
}

/** Rebuilds a live game from saved JSON. Returns null when the data is not valid. */
export function restoreGame(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object") return null;
  const src = raw as Partial<SavedGame>;
  if (src.v !== 1) return null;
  if (src.status !== "playing") return null;
  if (!src.def || typeof src.def !== "object" || !isMode(src.def.mode)) return null;
  if (!Number.isFinite(src.def.seed) || !Number.isFinite(src.def.number)) return null;
  if (!Array.isArray(src.board) || src.board.length !== COLS * ROWS) return null;
  if (src.board.some((cell) => !cell || typeof cell !== "object" || !Number.isFinite(cell.color))) return null;
  if (!src.objective || typeof src.objective !== "object" || !Array.isArray(src.objective.collect)) return null;
  if (!src.stats || typeof src.stats !== "object" || !src.stats.collected) return null;
  if (!Number.isFinite(src.score) || !Number.isFinite(src.movesLeft) || !Number.isFinite(src.timeLeft)) return null;

  const copy = JSON.parse(JSON.stringify(src)) as SavedGame;
  const rng = mulberry32(1);
  rng.state = Number.isFinite(copy.rngState) ? copy.rngState >>> 0 || 1 : 1;

  return {
    def: copy.def,
    rng,
    nextUid: Number.isFinite(copy.nextUid) ? copy.nextUid : 1,
    colors: Number.isFinite(copy.colors) ? copy.colors : 6,
    board: copy.board,
    portals: Array.isArray(copy.portals) ? copy.portals : [],
    score: Math.max(0, Math.floor(copy.score)),
    movesLeft: Math.floor(copy.movesLeft),
    timeLeft: copy.timeLeft,
    timeFrozen: Number.isFinite(copy.timeFrozen) ? Math.max(0, copy.timeFrozen) : 0,
    objective: copy.objective,
    boss: copy.boss ?? null,
    bossPhases: Number.isFinite(copy.bossPhases) ? copy.bossPhases : 0,
    status: "playing",
    stars: Number.isFinite(copy.stars) ? copy.stars : 0,
    combo: Number.isFinite(copy.combo) ? copy.combo : 0,
    turn: Number.isFinite(copy.turn) ? copy.turn : 0,
    slimeTimer: Number.isFinite(copy.slimeTimer) ? copy.slimeTimer : 0,
    darkTimer: Number.isFinite(copy.darkTimer) ? copy.darkTimer : 0,
    fx: [],
    stats: copy.stats,
    evolved: Array.isArray(copy.evolved) ? copy.evolved : [],
    lastSwap: null,
  };
}

/** Deep copy of plain data: objects and arrays are copied, other values are kept. */
function deepCopy<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => deepCopy(item)) as T;
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const copy: Record<string, unknown> = { ...source };
    for (const key in source) {
      if (source[key] !== null && typeof source[key] === "object") copy[key] = deepCopy(source[key]);
    }
    return copy as T;
  }
  return value;
}

/**
 * Fast in-memory copy of a live game for trying moves without changing the real
 * board. The bot test uses it to look one move ahead. Every plain field is deep
 * copied, so new fields on GameState need no change here. The level definition
 * is read-only and shared, the random generator is rebuilt with the same state,
 * and the visual effects start empty.
 */
export function cloneGame(g: GameState): GameState {
  const { def, rng, ...rest } = g;
  return { ...deepCopy(rest), def, rng: mulberry32(rng.state), fx: [] };
}

/** Reads the saved run. Invalid or old data is ignored. */
export function readResume(): ResumeSave | null {
  if (typeof window === "undefined") return null;
  try {
    const text = window.localStorage.getItem(RESUME_KEY);
    if (!text) return null;
    const raw = JSON.parse(text) as Partial<ResumeSave>;
    if (!raw || raw.v !== 1 || !isMode(raw.kind)) return null;
    if (!restoreGame(raw.game)) return null;
    const dailyDate = typeof raw.dailyDate === "string" && DATE_RE.test(raw.dailyDate) ? raw.dailyDate : null;
    if (raw.kind === "daily" && !dailyDate) return null;
    let endless: EndlessRun | null = null;
    if (raw.kind === "endless" && raw.endless && typeof raw.endless === "object") {
      const run = raw.endless;
      if (!Number.isFinite(run.seed) || !Number.isFinite(run.depth)) return null;
      endless = {
        seed: Math.floor(run.seed) || 1,
        depth: Math.max(1, Math.floor(run.depth)),
        baseScore: Number.isFinite(run.baseScore) ? Math.max(0, Math.floor(run.baseScore)) : 0,
        baseCollected: run.baseCollected && typeof run.baseCollected === "object" ? run.baseCollected : {},
      };
    }
    return {
      v: 1,
      kind: raw.kind,
      dailyDate,
      endless,
      savedAt: Number.isFinite(raw.savedAt) ? Number(raw.savedAt) : 0,
      game: raw.game as SavedGame,
    };
  } catch {
    return null;
  }
}

export function writeResume(save: ResumeSave): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RESUME_KEY, JSON.stringify(save));
  } catch {
    /* Storage may be full or blocked. The game still works for this visit. */
  }
}

export function clearResume(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(RESUME_KEY);
  } catch {
    /* Nothing to clear. */
  }
}
