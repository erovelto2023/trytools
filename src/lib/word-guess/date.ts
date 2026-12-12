const DAY_MS = 86_400_000;

/** The UTC calendar date as YYYY-MM-DD. Local time never changes it. */
export function utcDateKey(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate()
  ).padStart(2, "0")}`;
}

/** Parse YYYY-MM-DD as a UTC midnight timestamp, or null. */
export function utcTimestamp(dateKey: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [year, month, day] = dateKey.split("-").map(Number);
  const stamp = Date.UTC(year, month - 1, day);
  const check = new Date(stamp);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return stamp;
}

export function addUtcDays(dateKey: string, days: number): string | null {
  const stamp = utcTimestamp(dateKey);
  if (stamp === null) return null;
  return utcDateKey(new Date(stamp + days * DAY_MS));
}

/** "Dec 12, 2026" in UTC. */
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

/** True for today or yesterday in UTC, which keeps a round that spans midnight valid. */
export function isRecentUtcDate(dateKey: string, now: Date = new Date()): boolean {
  const today = utcDateKey(now);
  const yesterday = addUtcDays(today, -1);
  return dateKey === today || dateKey === yesterday;
}
