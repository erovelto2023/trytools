"use client";

import { addUtcDays, utcDateKey } from "./date";

/**
 * The Eastern dates of finished daily rounds, oldest first. It stays in this
 * browser only, like the rest of the game state.
 */
const STREAK_KEY = "tt-word-guess-streak-v1";
const MAX_DATES = 400;

export type DailyProgress = {
  playedToday: boolean;
  streak: number;
};

function isDateKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function readDates(): string[] {
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { dates?: unknown };
    if (!parsed || !Array.isArray(parsed.dates)) return [];
    return [...new Set(parsed.dates.filter(isDateKey))].sort();
  } catch {
    return [];
  }
}

function writeDates(dates: string[]): void {
  try {
    window.localStorage.setItem(
      STREAK_KEY,
      JSON.stringify({ dates: dates.slice(-MAX_DATES) })
    );
  } catch {
    /* Private mode may block writes; the game still works. */
  }
}

/** Add one finished daily date. Writing the same date again changes nothing. */
export function recordDailyFinished(dateKey: string): void {
  if (!isDateKey(dateKey)) return;
  const dates = readDates();
  if (dates.includes(dateKey)) return;
  dates.push(dateKey);
  writeDates(dates);
}

/**
 * The played mark and the live streak. The count runs back from today, or
 * from yesterday when today's round is not finished yet, so a streak stays
 * alive until today ends.
 */
export function readDailyProgress(today: string = utcDateKey()): DailyProgress {
  const dates = new Set(readDates());
  const playedToday = dates.has(today);

  let cursor: string | null = playedToday ? today : addUtcDays(today, -1);
  let streak = 0;

  while (cursor && dates.has(cursor)) {
    streak += 1;
    cursor = addUtcDays(cursor, -1);
  }

  return { playedToday, streak };
}
