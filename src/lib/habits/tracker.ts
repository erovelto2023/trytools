/** Pure week, grid, total and storage helpers for the Weekly Eating Habits Tracker. */

import { habitById } from "./habits";
import { addDaysIso, parseIsoDate, todayIso } from "./breaker";

export const HABIT_TRACKER_KEY = "trytools-habit-tracker-v1";
export const TRACKER_DAY_COUNT = 7;

/** The habits offered in the tracker, in the order they are shown. */
export const TRACKER_HABIT_IDS = [
  "sugary-drinks",
  "skipping-breakfast",
  "fast-food",
  "no-vegetables",
  "constant-snacking",
  "sweets-after-every-meal",
  "eating-from-the-packet",
  "late-night-snacking",
  "eating-when-bored",
  "eating-in-front-of-the-tv",
  "eating-at-the-desk",
  "takeout-most-evenings",
];

export const TRACKER_DAYS: { short: string; long: string }[] = [
  { short: "Mon", long: "Monday" },
  { short: "Tue", long: "Tuesday" },
  { short: "Wed", long: "Wednesday" },
  { short: "Thu", long: "Thursday" },
  { short: "Fri", long: "Friday" },
  { short: "Sat", long: "Saturday" },
  { short: "Sun", long: "Sunday" },
];

/** The habits tracked when there is no saved week yet. */
export const DEFAULT_TRACKED: string[] = TRACKER_HABIT_IDS.slice(0, 4);

export type TrackerState = {
  /** ISO date of the Monday that starts the week. */
  weekStart: string;
  tracked: string[];
  /** Seven flags per habit id: true when the day is ticked. */
  checks: Record<string, boolean[]>;
};

/** The Monday of the week that holds this date. Returns "" for a broken date. */
export function mondayOf(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) return "";
  const offset = (date.getDay() + 6) % 7; // Monday is 0, Sunday is 6.
  return addDaysIso(iso, -offset);
}

/** The Monday of this week, in local time. */
export function todayWeekStart(now: Date = new Date()): string {
  return mondayOf(todayIso(now));
}

/** The seven dates of the week, Monday first. */
export function weekDates(weekStart: string): string[] {
  if (!parseIsoDate(weekStart)) return [];
  return Array.from({ length: TRACKER_DAY_COUNT }, (_, index) => addDaysIso(weekStart, index));
}

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** A short date such as "18 Dec". */
export function formatDayDate(iso: string): string {
  const date = parseIsoDate(iso);
  return date ? SHORT_DATE.format(date) : "";
}

/** The week as a short range, such as "14 Dec – 20 Dec". */
export function formatWeekRange(weekStart: string): string {
  const dates = weekDates(weekStart);
  if (!dates.length) return "";
  const start = parseIsoDate(dates[0]);
  const end = parseIsoDate(dates[6]);
  return start && end ? `${SHORT_DATE.format(start)} – ${SHORT_DATE.format(end)}` : "";
}

/** A date with the year, such as "14 December 2026". */
export function formatFullDate(iso: string): string {
  const date = parseIsoDate(iso);
  return date ? LONG_DATE.format(date) : "";
}

/** One row of seven ticks for a habit. */
export function ensureRow(row: boolean[] | undefined): boolean[] {
  return Array.from({ length: TRACKER_DAY_COUNT }, (_, index) => Boolean(row?.[index]));
}

/** Totals for the whole table: per habit, per day, and the busiest habit and day. */
export function trackerTotals(state: TrackerState): {
  perHabit: { id: string; title: string; count: number }[];
  perDay: number[];
  total: number;
  bestHabit: string;
  bestDay: string;
} {
  const perHabit = state.tracked.map((id) => {
    const row = ensureRow(state.checks[id]);
    return {
      id,
      title: habitById(id)?.title ?? id,
      count: row.filter(Boolean).length,
    };
  });
  const perDay = Array.from({ length: TRACKER_DAY_COUNT }, (_, day) =>
    state.tracked.reduce((sum, id) => sum + (ensureRow(state.checks[id])[day] ? 1 : 0), 0)
  );
  const total = perHabit.reduce((sum, item) => sum + item.count, 0);
  const topHabitCount = perHabit.length ? Math.max(...perHabit.map((item) => item.count)) : 0;
  const bestHabit =
    topHabitCount > 0
      ? perHabit.reduce((best, item) => (item.count > best.count ? item : best)).title
      : "—";
  const topDayCount = Math.max(...perDay);
  const bestDay = topDayCount > 0 ? TRACKER_DAYS[perDay.indexOf(topDayCount)].long : "—";
  return { perHabit, perDay, total, bestHabit, bestDay };
}

/** Reads and checks a week saved in the account. Bad values become an empty week. */
export function parseTrackerState(value: unknown): TrackerState {
  if (!value || typeof value !== "object") {
    return { weekStart: "", tracked: [...DEFAULT_TRACKED], checks: {} };
  }
  const source = value as Partial<TrackerState>;
  const trackedSource = Array.isArray(source.tracked) ? source.tracked : DEFAULT_TRACKED;
  const tracked = TRACKER_HABIT_IDS.filter((id) => trackedSource.includes(id));
  const checks: Record<string, boolean[]> = {};
  const rows =
    source.checks && typeof source.checks === "object"
      ? (source.checks as Record<string, unknown>)
      : {};
  for (const id of TRACKER_HABIT_IDS) {
    const row = rows[id];
    if (Array.isArray(row)) checks[id] = ensureRow(row.map(Boolean));
  }
  const weekStart = typeof source.weekStart === "string" ? mondayOf(source.weekStart) : "";
  return { weekStart, tracked, checks };
}

/** Reads and checks a saved week. Returns null when the text is missing or broken. */
export function loadTrackerState(raw: string | null): TrackerState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<TrackerState> | null;
    if (!value || typeof value !== "object") return null;
    const trackedSource = Array.isArray(value.tracked) ? value.tracked : [];
    const tracked = TRACKER_HABIT_IDS.filter((id) => trackedSource.includes(id));
    const checks: Record<string, boolean[]> = {};
    const source =
      value.checks && typeof value.checks === "object"
        ? (value.checks as Record<string, unknown>)
        : {};
    for (const id of TRACKER_HABIT_IDS) {
      const row = source[id];
      if (Array.isArray(row)) checks[id] = ensureRow(row.map(Boolean));
    }
    const weekStart =
      typeof value.weekStart === "string" ? mondayOf(value.weekStart) : "";
    return { weekStart, tracked, checks };
  } catch {
    return null;
  }
}
