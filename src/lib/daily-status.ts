/**
 * The player's daily challenge status, saved in this browser.
 * It records which of the daily challenges are finished for each Eastern day,
 * so the carousel, the daily hub and the history can show streaks and sweeps.
 * The store is small and works for guests and signed-in players.
 */
import { addUtcDays, dayNumber, utcDayKey } from "./daily-date.ts";

export const DAILY_STATUS_KEY = "tt-daily-status-v1";
export const DAILY_STATUS_EVENT = "tt-daily-status-changed";

export type DailyResultMark = { won?: boolean; score?: number };
export type DailyDay = { done: string[]; won: string[]; scores: Record<string, number> };
export type DailyStore = { v: 1; days: Record<string, DailyDay> };

export function emptyDailyStore(): DailyStore {
  return { v: 1, days: {} };
}

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function cleanDay(value: unknown): DailyDay | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { done?: unknown; won?: unknown; scores?: unknown };
  const done = Array.isArray(raw.done)
    ? [...new Set(raw.done.filter((id): id is string => typeof id === "string"))]
    : [];
  if (done.length === 0) return null;
  const won = Array.isArray(raw.won)
    ? [...new Set(raw.won.filter((id): id is string => typeof id === "string" && done.includes(id)))]
    : [];
  const scores: Record<string, number> = {};
  if (raw.scores && typeof raw.scores === "object") {
    for (const [id, score] of Object.entries(raw.scores as Record<string, unknown>)) {
      if (done.includes(id) && typeof score === "number" && Number.isFinite(score)) {
        scores[id] = Math.max(0, Math.floor(score));
      }
    }
  }
  return { done, won, scores };
}

/** Read the saved status. A missing or bad store gives an empty store. */
export function readDailyStore(): DailyStore {
  const store = emptyDailyStore();
  const raw = storage()?.getItem(DAILY_STATUS_KEY);
  if (!raw) return store;

  try {
    const parsed = JSON.parse(raw) as { days?: Record<string, unknown> } | null;
    if (!parsed || typeof parsed !== "object" || !parsed.days || typeof parsed.days !== "object") {
      return store;
    }
    for (const [day, value] of Object.entries(parsed.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      const clean = cleanDay(value);
      if (clean) store.days[day] = clean;
    }
  } catch {
    /* A bad store is treated as empty. */
  }
  return store;
}

function saveDailyStore(store: DailyStore): void {
  try {
    storage()?.setItem(DAILY_STATUS_KEY, JSON.stringify(store));
  } catch {
    /* Storage may be blocked or full. */
  }
  try {
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof CustomEvent !== "undefined"
    ) {
      window.dispatchEvent(new CustomEvent(DAILY_STATUS_EVENT));
    }
  } catch {
    /* No window in tests. */
  }
}

/**
 * Save a daily challenge result for the Eastern day of `now`.
 * `won` is only changed when it is given. `score` keeps the best value of the day.
 */
export function markDailyResult(
  id: string,
  mark: DailyResultMark = {},
  now: Date = new Date()
): DailyStore {
  const day = utcDayKey(now);
  const store = readDailyStore();
  const current = store.days[day] ?? { done: [], won: [], scores: {} };
  const done = current.done.includes(id) ? current.done : [...current.done, id];
  let won = current.won.filter((item) => done.includes(item));
  if (mark.won === true && !won.includes(id)) won = [...won, id];
  if (mark.won === false) won = won.filter((item) => item !== id);
  const scores = { ...current.scores };
  if (typeof mark.score === "number" && Number.isFinite(mark.score)) {
    const score = Math.max(0, Math.floor(mark.score));
    scores[id] = scores[id] === undefined ? score : Math.max(scores[id], score);
  }
  store.days[day] = { done, won, scores };

  /* Keep about four months of history. */
  const limit = dayNumber(day) - 120;
  for (const key of Object.keys(store.days)) {
    if (dayNumber(key) < limit) delete store.days[key];
  }

  saveDailyStore(store);
  return store;
}

/** The saved record for one Eastern day, or null. */
export function dayRecord(store: DailyStore, day: string): DailyDay | null {
  return store.days[day] ?? null;
}

export type DailyProgress = { done: number; total: number; allDone: boolean; won: number };

/** How many of `ids` are finished, won and complete for the day. */
export function dailyProgress(store: DailyStore, day: string, ids: string[]): DailyProgress {
  const record = store.days[day];
  const doneSet = new Set(record?.done ?? []);
  const wonSet = new Set(record?.won ?? []);
  const done = ids.filter((id) => doneSet.has(id)).length;
  const won = ids.filter((id) => wonSet.has(id)).length;
  return { done, total: ids.length, allDone: ids.length > 0 && done === ids.length, won };
}

/** Days in a row with at least one finished daily, ending today or yesterday. */
export function currentDailyStreak(store: DailyStore, day: string): number {
  let cursor: string | null = day;
  if (!store.days[day]?.done.length) {
    cursor = addUtcDays(day, -1);
    if (!cursor || !store.days[cursor]?.done.length) return 0;
  }
  let streak = 0;
  while (cursor && store.days[cursor]?.done.length) {
    streak += 1;
    cursor = addUtcDays(cursor, -1);
  }
  return streak;
}

/** Longest run of days with at least one finished daily. */
export function bestDailyStreak(store: DailyStore): number {
  const numbers = Object.keys(store.days)
    .filter((key) => store.days[key]?.done.length)
    .map(dayNumber)
    .sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const value of numbers) {
    run = prev !== null && value === prev + 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = value;
  }
  return best;
}

/** How many days finished every challenge in `ids`: a full sweep. */
export function fullSweepDays(store: DailyStore, ids: string[]): number {
  if (ids.length === 0) return 0;
  return Object.values(store.days).filter((record) => ids.every((id) => record.done.includes(id)))
    .length;
}

/** Eastern day keys from oldest to newest, ending on `day`. */
export function recentDayKeys(day: string, count: number): string[] {
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const key = addUtcDays(day, -offset);
    if (key) keys.push(key);
  }
  return keys;
}
