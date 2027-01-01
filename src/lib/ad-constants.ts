import { easternDayKey, utcDayStamp } from "./daily-date";

export const AD_DURATIONS = [1, 3, 6, 9, 12] as const;

export type AdDurationMonths = (typeof AD_DURATIONS)[number];

export const AD_DURATION_LABELS: Record<AdDurationMonths, string> = {
  1: "1 month",
  3: "3 months",
  6: "6 months",
  9: "9 months",
  12: "12 months",
};

/**
 * Prepaid campaign prices in USD, by run length. Both placements are included
 * in every booking. Keep these in sync with the GrooveSell products.
 */
export const AD_PRICES: Record<AdDurationMonths, number> = {
  1: 199,
  3: 529,
  6: 949,
  9: 1299,
  12: 1599,
};

export const AD_CURRENCY = "USD";

export const AD_PLACEMENTS = ["floating", "inline", "both"] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number];

export const AD_PLACEMENT_LABELS: Record<AdPlacement, string> = {
  floating: "Floating card on tool pages",
  inline: "Featured card in blog posts",
  both: "Floating card + blog posts",
};

export function isAdDuration(value: unknown): value is AdDurationMonths {
  return typeof value === "number" && (AD_DURATIONS as readonly number[]).includes(value);
}

export function isAdPlacement(value: unknown): value is AdPlacement {
  return typeof value === "string" && (AD_PLACEMENTS as readonly string[]).includes(value);
}

export function adDurationLabel(months: number): string {
  return AD_DURATION_LABELS[months as AdDurationMonths] ?? `${months} months`;
}

export function adPrice(months: number): number | null {
  return (AD_PRICES as Record<number, number>)[months] ?? null;
}

/** The price divided across the months of the run, rounded to whole dollars. */
export function adMonthlyPrice(months: number): number | null {
  const total = adPrice(months);
  if (total === null || months < 1) return null;
  return Math.round(total / months);
}

/** How much a longer run saves against paying the one-month rate every month. */
export function adSavingsPercent(months: number): number | null {
  const total = adPrice(months);
  if (total === null || months < 2) return null;
  return Math.round((1 - total / (AD_PRICES[1] * months)) * 100);
}

export function formatAdPrice(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: AD_CURRENCY,
    maximumFractionDigits: 0,
  }).format(value);
}

/** UTC midnight of today's Eastern calendar date. Ad dates are stored as date-only values. */
export function startOfEasternDay(value: Date = new Date()): Date {
  const stamp = utcDayStamp(easternDayKey(value));
  return new Date(stamp ?? 0);
}

export function formatDateInput(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function parseDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function addMonthsClamped(value: Date, months: number): Date {
  const result = new Date(value.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/** The inclusive last day of a run that begins on `start` and lasts `months` full months. */
export function adEndDate(start: Date | string, months: number): Date | null {
  const startDate = typeof start === "string" ? parseDateInput(start) : start;
  if (!startDate || !Number.isFinite(months) || months < 1) return null;
  const end = addMonthsClamped(startDate, months);
  end.setUTCDate(end.getUTCDate() - 1);
  return end;
}

export function formatAdDate(value: Date | string): string {
  const date = typeof value === "string" ? parseDateInput(value) ?? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}