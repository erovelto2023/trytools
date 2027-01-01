/**
 * The shared daily game. Every player gets the same card deal for a Eastern date,
 * so the deal can be compared and put on a board. The word game already picks
 * one answer per date; this file gives the card game the same rule.
 */

import { utcDayKey } from "./daily-date.ts";

export const DAILY_WORD_GAME = "word-guess";
export const DAILY_CARD_GAME = "freecell";

/** A stable deal number for a day, from 0 to 999999. */
export function dailyDealNumber(day: string = utcDayKey()): number {
  let hash = 2166136261;
  for (const character of `freecell:${day}`) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 1_000_000;
}

/** True when a saved game seed is today's daily deal. */
export function isDailyDeal(seed: string | number, day: string = utcDayKey()): boolean {
  if (typeof seed === "string") return isDailyDeal(Number(seed), day);
  return Number.isFinite(seed) && Math.abs(Math.floor(seed)) % 1_000_000 === dailyDealNumber(day);
}
