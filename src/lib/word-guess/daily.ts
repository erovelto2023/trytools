import { utcDateKey } from "./date";
import { pickAnswer } from "./schedule";
import { DAILY_ANSWERS } from "./words";

/** Bump this when the answer list or mapping changes. */
export const ANSWER_SCHEDULE_VERSION = 1;
export const SCHEDULE_EPOCH = "2026-01-01";

/**
 * The answer for one Eastern date. The same date always gives the same word, and
 * the list repeats without a gap. This module is imported only by the API
 * route, so the answer list never reaches the browser bundle.
 */
export function answerForDate(dateKey: string): string | null {
  return pickAnswer(DAILY_ANSWERS, dateKey);
}

export function todayUtc(): string {
  return utcDateKey(new Date());
}
