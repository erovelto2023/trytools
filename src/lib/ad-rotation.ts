/**
 * Pure helpers for rotating sponsored offers. Each ad slot remembers which
 * offer it showed last, so a page refresh moves on to the next one.
 */

/** Browser storage keys start with this text, then the slot name. */
export const AD_ROTATION_KEY_PREFIX = "trytools-ad-rotation-";

export type AdRotationSlot = "floating" | "inline";

export function adRotationKey(slot: AdRotationSlot): string {
  return `${AD_ROTATION_KEY_PREFIX}${slot}`;
}

/** Reads a saved offer position. Missing, blank or bad text gives null. */
export function parseLastShownIndex(raw: string | null | undefined): number | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!/^-?\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

/** The next offer position after the last one shown. A missing value starts at 0. */
export function nextAdIndex(lastShown: number | null | undefined, count: number): number {
  if (!Number.isFinite(count) || count < 1) return 0;
  const total = Math.floor(count);
  if (lastShown === null || lastShown === undefined || !Number.isFinite(lastShown)) return 0;
  return (((Math.floor(lastShown) + 1) % total) + total) % total;
}
