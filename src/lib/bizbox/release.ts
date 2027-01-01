/**
 * Release rules for the daily Business in a Box offer.
 * One box unlocks each day at midnight Eastern time, starting on the configured start date.
 * This file is pure, so pages, APIs and tests can share it.
 */
import { addUtcDays, dayNumber, easternDayStart, utcDayKey, utcDayStamp } from "../daily-date";
import { isPlanId, planRank, plans, type PlanId } from "../plans";
import { BIZBOX_DAYS, type BizBoxBase } from "./calendar";
import { BIZBOX_PLR_DAYS } from "./calendar-plr";

export const BIZBOX_SETTINGS_KEY = "bizbox";
export const BIZBOX_FIRST_DAY = 1;
export const BIZBOX_LAST_DAY = Math.min(BIZBOX_DAYS.length, BIZBOX_PLR_DAYS.length);
export const BIZBOX_DAY_MS = 86_400_000;

/** Which 2027 calendar feeds the daily boxes. */
export type BizBoxCalendarId = "niche" | "plr";

export const BIZBOX_CALENDARS: Record<BizBoxCalendarId, BizBoxBase[]> = {
  niche: BIZBOX_DAYS,
  plr: BIZBOX_PLR_DAYS,
};

export function isBizBoxCalendarId(value: unknown): value is BizBoxCalendarId {
  return value === "niche" || value === "plr";
}

export function calendarDays(calendar: BizBoxCalendarId): BizBoxBase[] {
  return BIZBOX_CALENDARS[calendar] ?? BIZBOX_CALENDARS.plr;
}

export type BizBoxSettings = {
  /** Date key of day 1, YYYY-MM-DD. */
  startDate: string;
  /** Cheapest plan that can open a released box. "pro" means paid members only. */
  minPlan: PlanId;
  /** Calendar that fills the 365 days: the PLR calendar or the original niche calendar. */
  calendar: BizBoxCalendarId;
};

export const DEFAULT_BIZBOX_SETTINGS: BizBoxSettings = {
  startDate: "2027-01-01",
  minPlan: "pro",
  calendar: "plr",
};

export const BIZBOX_MIN_PLAN_OPTIONS: { id: PlanId; label: string }[] = [
  { id: "free", label: "Any registered member (signed in, free plan included)" },
  { id: "pro", label: "Pro and Premium members only" },
  { id: "premium", label: "Premium members only" },
];

export type BizBoxViewer = { signedIn: boolean; plan: PlanId; admin?: boolean } | null;

export function isValidStartDate(value: unknown): value is string {
  return typeof value === "string" && utcDayStamp(value) !== null;
}

export function normalizeSettings(raw: {
  startDate?: unknown;
  minPlan?: unknown;
  calendar?: unknown;
} | null | undefined): BizBoxSettings {
  const startDate = isValidStartDate(raw?.startDate)
    ? raw.startDate
    : DEFAULT_BIZBOX_SETTINGS.startDate;
  const minPlan = isPlanId(raw?.minPlan) ? raw.minPlan : DEFAULT_BIZBOX_SETTINGS.minPlan;
  const calendar = isBizBoxCalendarId(raw?.calendar)
    ? raw.calendar
    : DEFAULT_BIZBOX_SETTINGS.calendar;
  return { startDate, minPlan, calendar };
}

export function isValidBizBoxDay(day: number): boolean {
  return Number.isInteger(day) && day >= BIZBOX_FIRST_DAY && day <= BIZBOX_LAST_DAY;
}

export function getBaseDay(
  day: number,
  calendar: BizBoxCalendarId = DEFAULT_BIZBOX_SETTINGS.calendar
): BizBoxBase | null {
  if (!isValidBizBoxDay(day)) return null;
  const days = calendarDays(calendar);
  return days[day - 1] ?? null;
}

export function getBaseBySlug(
  slug: string,
  calendar: BizBoxCalendarId = DEFAULT_BIZBOX_SETTINGS.calendar
): BizBoxBase | null {
  return calendarDays(calendar).find((item) => item.slug === slug) ?? null;
}

/** The date key on which a day unlocks. */
export function unlockDateFor(day: number, settings: BizBoxSettings): string {
  return addUtcDays(settings.startDate, day - 1) ?? settings.startDate;
}

/** True once midnight Eastern time on the unlock date has passed. */
export function isUnlocked(day: number, settings: BizBoxSettings, now: Date = new Date()): boolean {
  const today = utcDayKey(now);
  return today >= unlockDateFor(day, settings);
}

/**
 * The day number that unlocks today, or null when the calendar has not started
 * yet or has finished.
 */
export function currentDayNumber(settings: BizBoxSettings, now: Date = new Date()): number | null {
  const today = utcDayKey(now);
  if (today < settings.startDate) return null;
  const day = dayNumber(today) - dayNumber(settings.startDate) + 1;
  if (day < BIZBOX_FIRST_DAY || day > BIZBOX_LAST_DAY) return null;
  return day;
}

/** The most recent day that is unlocked, or 0 before the start date. */
export function latestUnlockedDay(settings: BizBoxSettings, now: Date = new Date()): number {
  const today = utcDayKey(now);
  if (today < settings.startDate) return 0;
  const day = dayNumber(today) - dayNumber(settings.startDate) + 1;
  return Math.max(0, Math.min(BIZBOX_LAST_DAY, day));
}

export type NextUnlock = {
  day: number;
  /** Date key of the unlock, YYYY-MM-DD. */
  dateKey: string;
  /** Milliseconds until midnight Eastern time on that date. */
  ms: number;
};

/** The next box that will unlock, or null when all 365 boxes are out. */
export function nextUnlock(settings: BizBoxSettings, now: Date = new Date()): NextUnlock | null {
  const today = utcDayKey(now);
  if (utcDayStamp(settings.startDate) === null) return null;

  let unlockDay: number;
  if (today < settings.startDate) {
    unlockDay = BIZBOX_FIRST_DAY;
  } else {
    unlockDay = dayNumber(today) - dayNumber(settings.startDate) + 2;
  }
  if (unlockDay > BIZBOX_LAST_DAY) return null;

  const dateKey = addUtcDays(settings.startDate, unlockDay - 1);
  const at = dateKey === null ? null : easternDayStart(dateKey);
  if (dateKey === null || at === null) return null;
  return {
    day: unlockDay,
    dateKey,
    ms: Math.max(0, at - now.getTime()),
  };
}

/** True when this viewer can read the full box. Admins always can. */
export function canOpenBox(viewer: BizBoxViewer, settings: BizBoxSettings): boolean {
  if (!viewer || !viewer.signedIn) return false;
  if (viewer.admin) return true;
  return planRank(viewer.plan) >= planRank(settings.minPlan);
}

/** Short label for the plan a locked box needs, or "" when any member can open it. */
export function requiredPlanLabel(settings: BizBoxSettings): string {
  return settings.minPlan === "free" ? "Registered members" : `${plans[settings.minPlan].name} members`;
}

export function prevDay(day: number): number | null {
  return day > BIZBOX_FIRST_DAY ? day - 1 : null;
}

export function nextDay(day: number): number | null {
  return day < BIZBOX_LAST_DAY ? day + 1 : null;
}

/** "Mon, Jan 5, 2027" for a YYYY-MM-DD key. */
export function formatDayKey(dateKey: string): string {
  const stamp = utcDayStamp(dateKey);
  if (stamp === null) return dateKey;
  return new Date(stamp).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "4 h 20 m": plain time left. */
export function formatTimeLeft(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "less than a minute";
  const minutes = Math.ceil(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days} d ${hours} h`;
  if (hours > 0) return `${hours} h ${mins} m`;
  return `${mins} m`;
}
