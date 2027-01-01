import { addUtcDays as addDayKeys, utcDayKey, utcDayStamp } from "../daily-date.ts";

/** The Eastern calendar date as YYYY-MM-DD. Local time on the device never changes it. */
export function utcDateKey(date: Date = new Date()): string {
  return utcDayKey(date);
}

/** Parse YYYY-MM-DD as a calendar date timestamp, or null. Pure calendar math. */
export function utcTimestamp(dateKey: string): number | null {
  return utcDayStamp(dateKey);
}

/** Add or subtract days on a YYYY-MM-DD key. */
export function addUtcDays(dateKey: string, days: number): string | null {
  return addDayKeys(dateKey, days);
}

/** "Dec 12, 2026" for a YYYY-MM-DD key. */
export function formatUtcDate(dateKey: string): string {
  const stamp = utcTimestamp(dateKey);
  if (stamp === null) return dateKey;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(stamp));
}

/** True for today or yesterday in Eastern time, which keeps a round that spans midnight valid. */
export function isRecentUtcDate(dateKey: string, now: Date = new Date()): boolean {
  const today = utcDateKey(now);
  const yesterday = addUtcDays(today, -1);
  return dateKey === today || dateKey === yesterday;
}
