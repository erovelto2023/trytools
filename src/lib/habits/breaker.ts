/** Pure date, streak and storage helpers for the 21-Day Habit Breaker. */

export const HABIT_BREAKER_KEY = "trytools-habit-breaker-v1";
export const HABIT_BREAKER_DAYS = 21;

export type BreakerState = {
  habitId: string;
  /** ISO date, YYYY-MM-DD. */
  startDate: string;
  /** One flag per day: true when the day is done. */
  days: boolean[];
};

/** A fresh 21-day list with every day open. */
export function emptyDays(): boolean[] {
  return Array.from({ length: HABIT_BREAKER_DAYS }, () => false);
}

/** The date on the device as YYYY-MM-DD, in local time. */
export function todayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Reads a YYYY-MM-DD date as a local date. Returns null when it is not a real date. */
export function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

/** Moves an ISO date by a number of days. Returns "" when the date is not valid. */
export function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  if (!date) return "";
  date.setDate(date.getDate() + days);
  return todayIso(date);
}

/** The 21 dates of the plan. An empty list when the start date is not valid. */
export function dayDates(startIso: string): string[] {
  if (!parseIsoDate(startIso)) return [];
  return Array.from({ length: HABIT_BREAKER_DAYS }, (_, index) => addDaysIso(startIso, index));
}

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG_DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** A short date such as "18 Dec". */
export function formatShortDate(iso: string): string {
  const date = parseIsoDate(iso);
  return date ? SHORT_DATE.format(date) : "";
}

/** A date with the year, such as "18 Dec 2026". */
export function formatLongDate(iso: string): string {
  const date = parseIsoDate(iso);
  return date ? LONG_DATE.format(date) : "";
}

/**
 * Days done, share done, and the streak of done days counted from Day 1.
 * `nextDay` is the first day that is not done, or 21 when all are done.
 */
export function breakerStats(days: boolean[]): {
  done: number;
  total: number;
  percent: number;
  streak: number;
  nextDay: number;
} {
  const total = HABIT_BREAKER_DAYS;
  const list = Array.from({ length: total }, (_, index) => Boolean(days[index]));
  const done = list.filter(Boolean).length;
  const percent = Math.round((done / total) * 100);
  let streak = 0;
  while (streak < total && list[streak]) streak += 1;
  const firstOpen = list.findIndex((value) => !value);
  const nextDay = firstOpen === -1 ? total : firstOpen + 1;
  return { done, total, percent, streak, nextDay };
}

/** Reads and checks a plan saved in the account. Bad values become an empty plan. */
export function parseBreakerState(value: unknown): BreakerState {
  const empty: BreakerState = { habitId: "", startDate: "", days: emptyDays() };
  if (!value || typeof value !== "object") return empty;
  const source = value as Partial<BreakerState>;
  const habitId = typeof source.habitId === "string" ? source.habitId : "";
  const startDate = typeof source.startDate === "string" ? source.startDate : "";
  const sourceDays = Array.isArray(source.days) ? source.days : [];
  const days = Array.from({ length: HABIT_BREAKER_DAYS }, (_, index) => Boolean(sourceDays[index]));
  return { habitId, startDate, days };
}

/** Reads and checks a saved plan. Returns null when the text is missing or broken. */
export function loadBreakerState(raw: string | null): BreakerState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<BreakerState> | null;
    if (!value || typeof value !== "object") return null;
    const habitId = typeof value.habitId === "string" ? value.habitId : "";
    if (!habitId) return null;
    const startDate = typeof value.startDate === "string" ? value.startDate : "";
    const source = Array.isArray(value.days) ? value.days : [];
    const days = Array.from({ length: HABIT_BREAKER_DAYS }, (_, index) => Boolean(source[index]));
    return { habitId, startDate, days };
  } catch {
    return null;
  }
}
