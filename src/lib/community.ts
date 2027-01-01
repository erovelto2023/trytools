/**
 * Weekly community challenges. Weeks run Monday to Sunday (Eastern time),
 * like the daily boards. Every helper here is pure, so a test or a page can call it.
 */

import { utcDayKey } from "./daily-date";

export { utcDayKey };

export type WeeklyChallenge = {
  id: string;
  name: string;
  blurb: string;
  /** How a day counts, in one or two lines. */
  how: string;
  /** Days needed in the week to finish the challenge. */
  goal: number;
  /** The tool that fits the challenge. */
  toolSlug: string;
  toolLabel: string;
};

export const WEEKLY_CHALLENGES: WeeklyChallenge[] = [
  {
    id: "self-care-streak",
    name: "7-day self-care streak",
    blurb: "Pick one small action for yourself each day and mark it done.",
    how: "Open the Self-Care Plan Builder, pick an action you can do, then mark each day you do one.",
    goal: 7,
    toolSlug: "self-care-plan-builder",
    toolLabel: "Open Self-Care Plan Builder",
  },
  {
    id: "calm-days",
    name: "3 calm days",
    blurb: "Take a quiet minute to breathe or check in with yourself.",
    how: "Use the Grounding Reset or the Stress Check-in, then mark the day.",
    goal: 3,
    toolSlug: "grounding-54321",
    toolLabel: "Open Grounding Reset",
  },
  {
    id: "planner-week",
    name: "5-day planner",
    blurb: "Plan the day before it starts.",
    how: "Open the Daily Planner, set out your day, then mark each day you plan.",
    goal: 5,
    toolSlug: "daily-planner",
    toolLabel: "Open Daily Planner",
  },
];

export function getChallenge(id: string): WeeklyChallenge | undefined {
  return WEEKLY_CHALLENGES.find((item) => item.id === id);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Monday of the week that holds the day key, also as YYYY-MM-DD. */
export function weekKeyFor(dayKey: string): string {
  const date = new Date(`${dayKey}T00:00:00.000Z`);
  const offset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

/** The seven Eastern day keys from Monday to Sunday. */
export function weekDayKeys(weekKey: string): string[] {
  const start = new Date(`${weekKey}T00:00:00.000Z`).getTime();
  return Array.from({ length: 7 }, (_, index) =>
    new Date(start + index * DAY_MS).toISOString().slice(0, 10)
  );
}

/** How many days of the week are left, counting today. Zero for a past week. */
export function daysLeftInWeek(weekKey: string, todayKey: string): number {
  const index = weekDayKeys(weekKey).indexOf(todayKey);
  return index === -1 ? 0 : 7 - index;
}

/** Marks that fall on days of the week, without repeats. */
export function doneDaysInWeek(weekKey: string, days: string[]): string[] {
  const week = new Set(weekDayKeys(weekKey));
  return [...new Set(days)].filter((day) => week.has(day));
}

export function isChallengeDone(weekKey: string, days: string[], goal: number): boolean {
  return doneDaysInWeek(weekKey, days).length >= goal;
}

/** The date range of the week, such as "Dec 28 – Jan 3, 2027". */
export function weekRangeLabel(weekKey: string): string {
  const days = weekDayKeys(weekKey);
  const fmt = (key: string, withYear: boolean) =>
    new Date(`${key}T00:00:00.000Z`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      ...(withYear ? { year: "numeric" } : {}),
      timeZone: "UTC",
    });
  return `${fmt(days[0], false)} – ${fmt(days[6], true)}`;
}
