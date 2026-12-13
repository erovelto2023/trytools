/**
 * The player's record for each card game, kept in this browser. A win adds a
 * win and one to the streak; starting a new deal after an unfinished one
 * clears the streak, so a streak means wins in a row.
 */

export type GameStats = {
  wins: number;
  streak: number;
  bestTimeMs: number | null;
  bestMoves: number | null;
};

export const EMPTY_STATS: GameStats = {
  wins: 0,
  streak: 0,
  bestTimeMs: null,
  bestMoves: null,
};

const KEY = "tt-card-stats-v1";

type AllStats = Record<string, GameStats>;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function normalise(value: unknown): GameStats {
  if (!value || typeof value !== "object") return EMPTY_STATS;
  const record = value as Record<string, unknown>;

  return {
    wins: isCount(record.wins) ? Math.floor(record.wins) : 0,
    streak: isCount(record.streak) ? Math.floor(record.streak) : 0,
    bestTimeMs: isCount(record.bestTimeMs) ? record.bestTimeMs : null,
    bestMoves: isCount(record.bestMoves) ? Math.floor(record.bestMoves) : null,
  };
}

function readAll(): AllStats {
  if (typeof window === "undefined") return {};

  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object") return {};

    const result: AllStats = {};
    for (const [game, stats] of Object.entries(data as Record<string, unknown>)) {
      result[game] = normalise(stats);
    }
    return result;
  } catch {
    return {};
  }
}

function writeAll(all: AllStats): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* Stats are a convenience, never a reason to stop the game. */
  }
}

export function readStats(key: string): GameStats {
  return readAll()[key] ?? EMPTY_STATS;
}

/** Records a finished deal and returns the new record. */
export function recordWin(key: string, moves: number, timeMs: number): GameStats {
  const stats = readStats(key);
  const time = Number.isFinite(timeMs) && timeMs >= 0 ? Math.round(timeMs) : 0;

  const next: GameStats = {
    wins: stats.wins + 1,
    streak: stats.streak + 1,
    bestTimeMs: stats.bestTimeMs === null ? time : Math.min(stats.bestTimeMs, time),
    bestMoves:
      stats.bestMoves === null ? moves : Math.min(stats.bestMoves, Math.max(1, moves)),
  };

  const all = readAll();
  all[key] = next;
  writeAll(all);
  return next;
}

/** Clears the streak after a deal is left unfinished. */
export function breakStreak(key: string): GameStats {
  const stats = readStats(key);
  if (stats.streak === 0) return stats;

  const next: GameStats = { ...stats, streak: 0 };
  const all = readAll();
  all[key] = next;
  writeAll(all);
  return next;
}
