/**
 * The one day helper for every daily challenge and daily open.
 * A new day opens at midnight Eastern time (America/New_York): 00:00 EST in
 * winter (05:00 UTC) and 00:00 EDT in summer (04:00 UTC). Local time on the
 * visitor's device never changes the day.
 */
const DAY_MS = 86_400_000;

export const DAILY_TIME_ZONE = "America/New_York";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: DAILY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type PartType = "year" | "month" | "day" | "hour" | "minute" | "second";

type LocalParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function pad(value: number, length = 2): string {
  return String(value).padStart(length, "0");
}

function localParts(date: Date): LocalParts {
  const parts = partsFormatter.formatToParts(date);
  const read = (type: PartType) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

function keyFromParts(parts: { year: number; month: number; day: number }): string {
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}`;
}

/** How far Eastern local time is from UTC at one instant, in milliseconds (negative). */
function zoneOffsetMs(instantMs: number): number {
  const parts = localParts(new Date(instantMs));
  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
    instantMs
  );
}

/** The Eastern calendar date as YYYY-MM-DD. */
export function easternDayKey(date: Date = new Date()): string {
  return keyFromParts(localParts(date));
}

/** Old name kept so existing daily code also follows the Eastern day. */
export const utcDayKey = easternDayKey;

/** Parse YYYY-MM-DD as a UTC midnight timestamp, or null when it is not a real date. Pure calendar math. */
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

/**
 * The timestamp when a YYYY-MM-DD day starts in Eastern time
 * (00:00 EST or 00:00 EDT), or null for a bad key.
 */
export function easternDayStart(dateKey: string): number | null {
  const wall = utcDayStamp(dateKey);
  if (wall === null) return null;
  const [year, month, day] = dateKey.split("-").map(Number);

  /* Try the offsets on both sides of the date, so a DST change day still lands on midnight. */
  const offsets = new Set([zoneOffsetMs(wall), zoneOffsetMs(wall + 6 * 3_600_000)]);
  for (const offset of offsets) {
    const instant = wall - offset;
    const parts = localParts(new Date(instant));
    if (
      parts.year === year &&
      parts.month === month &&
      parts.day === day &&
      parts.hour === 0 &&
      parts.minute === 0 &&
      parts.second === 0
    ) {
      return instant;
    }
  }
  return null;
}

/** Whole days since 1970-01-01 for a YYYY-MM-DD key. */
export function dayNumber(dateKey: string): number {
  const stamp = utcDayStamp(dateKey);
  return stamp === null ? 0 : Math.floor(stamp / DAY_MS);
}

/** Add or subtract days to a YYYY-MM-DD key. Returns null for a bad key. Pure calendar math. */
export function addUtcDays(dateKey: string, days: number): string | null {
  const stamp = utcDayStamp(dateKey);
  if (stamp === null || !Number.isFinite(days)) return null;
  const next = new Date(stamp + Math.trunc(days) * DAY_MS);
  return keyFromParts({
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  });
}

/** Milliseconds until the next midnight Eastern time. */
export function msToNextEasternDay(now: Date = new Date()): number {
  const nextKey = addUtcDays(easternDayKey(now), 1);
  const next = nextKey === null ? null : easternDayStart(nextKey);
  return next === null ? 0 : Math.max(0, next - now.getTime());
}

/** Old name kept for existing callers. It follows the Eastern day too. */
export const msToNextUtcDay = msToNextEasternDay;

/** "4 h 20 m" or "35 m": the time left until the next Eastern day. Rounds up. */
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
