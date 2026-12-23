/**
 * The one UTC day helper for every daily challenge.
 * A new daily challenge opens at 00:00 UTC, so local time never changes the day.
 */
const DAY_MS = 86_400_000;

/** The UTC calendar date as YYYY-MM-DD. */
export function utcDayKey(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate()
  ).padStart(2, "0")}`;
}

/** Parse YYYY-MM-DD as a UTC midnight timestamp, or null when it is not a real date. */
export function utcDayStamp(dateKey: string): number | null {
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

/** Whole days since 1970-01-01 for a YYYY-MM-DD key. */
export function dayNumber(dateKey: string): number {
  const stamp = utcDayStamp(dateKey);
  return stamp === null ? 0 : Math.floor(stamp / DAY_MS);
}

/** Add or subtract days to a YYYY-MM-DD key. Returns null for a bad key. */
export function addUtcDays(dateKey: string, days: number): string | null {
  const stamp = utcDayStamp(dateKey);
  if (stamp === null) return null;
  return utcDayKey(new Date(stamp + days * DAY_MS));
}

/** Milliseconds until the next 00:00 UTC. */
export function msToNextUtcDay(now: Date = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(0, next - now.getTime());
}

/** "4 h 20 m" or "35 m": the time left until the next UTC day. Rounds up. */
export function formatResetCountdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "less than a minute";
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 1) return "less than a minute";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} d`);
  if (hours > 0 && parts.length < 2) parts.push(`${hours} h`);
  if (mins > 0 && parts.length < 2) parts.push(`${mins} m`);
  return parts.join(" ") || "less than a minute";
}
