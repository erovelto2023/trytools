/**
 * Pure helpers for the Wedding Budget Calculator.
 * No DOM or React code here, so the math can be tested in Node.
 * Amounts are rough US averages in US dollars, for a ballpark only.
 */

export type WeddingStyleId = "simple" | "classic" | "luxury";

export type WeddingStyle = {
  id: WeddingStyleId;
  label: string;
  /** Scales the typical classic cost up or down. */
  factor: number;
};

export const WEDDING_STYLES: WeddingStyle[] = [
  { id: "simple", label: "Simple and small", factor: 0.65 },
  { id: "classic", label: "Classic", factor: 1 },
  { id: "luxury", label: "Luxury", factor: 1.65 },
];

export type WeddingCategory = {
  key: string;
  label: string;
  /** Typical fixed cost for this category at the classic level, in dollars. */
  fixed: number;
  /** Typical cost for each guest at the classic level, in dollars. */
  perGuest: number;
};

/** Typical classic-level costs for a 100-guest US wedding. */
export const WEDDING_CATEGORIES: WeddingCategory[] = [
  { key: "venue", label: "Venue and site fee", fixed: 4000, perGuest: 20 },
  { key: "catering", label: "Catering, bar and service", fixed: 0, perGuest: 95 },
  { key: "cake", label: "Cake and desserts", fixed: 0, perGuest: 8 },
  { key: "photo", label: "Photography and video", fixed: 3200, perGuest: 0 },
  { key: "florals", label: "Florals and greenery", fixed: 1000, perGuest: 10 },
  { key: "decor", label: "Decor and rentals", fixed: 1300, perGuest: 0 },
  { key: "attire", label: "Attire and beauty", fixed: 1800, perGuest: 0 },
  { key: "music", label: "Music and entertainment", fixed: 1600, perGuest: 0 },
  { key: "stationery", label: "Invitations and stationery", fixed: 500, perGuest: 3 },
  { key: "transport", label: "Transport", fixed: 500, perGuest: 2 },
  { key: "gifts", label: "Gifts and favors", fixed: 0, perGuest: 6 },
  { key: "rings", label: "Rings", fixed: 1500, perGuest: 0 },
  { key: "planner", label: "Planner and day-of coordinator", fixed: 1000, perGuest: 0 },
];

export const MIN_GUESTS = 1;
export const MAX_GUESTS = 2000;
export const MAX_BUFFER_PERCENT = 50;

export function styleFor(id: string): WeddingStyle {
  return WEDDING_STYLES.find((style) => style.id === id) ?? WEDDING_STYLES[1]!;
}

/** Suggested cost for one category, rounded to the nearest $10. */
export function suggestedAmount(category: WeddingCategory, guests: number, styleId: string): number {
  const factor = styleFor(styleId).factor;
  const raw = (category.fixed + category.perGuest * Math.max(0, guests)) * factor;
  return Math.max(0, Math.round(raw / 10) * 10);
}

export type WeddingBudgetInput = {
  guests: number;
  style: string;
  /** Optional category amounts that replace the suggested figures. */
  amounts?: Record<string, number>;
  bufferPercent: number;
};

export type WeddingBudgetRow = {
  key: string;
  label: string;
  amount: number;
  suggested: number;
  /** True when the amount comes from the user, not the suggestion. */
  edited: boolean;
  /** Share of the subtotal, 0–1. */
  share: number;
};

export type WeddingBudgetResult = {
  error: string;
  guests: number;
  style: WeddingStyle;
  rows: WeddingBudgetRow[];
  subtotal: number;
  bufferPercent: number;
  buffer: number;
  total: number;
  perGuest: number;
};

export function calculateWeddingBudget(input: WeddingBudgetInput): WeddingBudgetResult {
  const style = styleFor(input.style);
  const guests = input.guests;
  const bufferPercent = input.bufferPercent;
  const empty: WeddingBudgetResult = {
    error: "",
    guests: 0,
    style,
    rows: [],
    subtotal: 0,
    bufferPercent: 0,
    buffer: 0,
    total: 0,
    perGuest: 0,
  };

  if (!Number.isFinite(guests) || guests < MIN_GUESTS || guests > MAX_GUESTS) {
    return { ...empty, error: `Enter a guest count from ${MIN_GUESTS} to ${MAX_GUESTS}.` };
  }
  if (!Number.isFinite(bufferPercent) || bufferPercent < 0 || bufferPercent > MAX_BUFFER_PERCENT) {
    return { ...empty, error: `Enter a buffer from 0 to ${MAX_BUFFER_PERCENT} percent.` };
  }
  if (input.amounts) {
    for (const category of WEDDING_CATEGORIES) {
      const value = input.amounts[category.key];
      if (value === undefined) continue;
      if (!Number.isFinite(value) || value < 0) {
        return { ...empty, error: `Enter an amount of zero or more for ${category.label}.` };
      }
    }
  }

  const rows: WeddingBudgetRow[] = WEDDING_CATEGORIES.map((category) => {
    const suggested = suggestedAmount(category, guests, style.id);
    const override = input.amounts?.[category.key];
    const edited = override !== undefined;
    return {
      key: category.key,
      label: category.label,
      amount: edited ? override : suggested,
      suggested,
      edited,
      share: 0,
    };
  });

  const subtotal = rows.reduce((sum, row) => sum + row.amount, 0);
  for (const row of rows) row.share = subtotal > 0 ? row.amount / subtotal : 0;
  const buffer = subtotal * (bufferPercent / 100);
  const total = subtotal + buffer;

  return {
    error: "",
    guests,
    style,
    rows,
    subtotal,
    bufferPercent,
    buffer,
    total,
    perGuest: total / guests,
  };
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

/** Short plain-text version of the breakdown, for copying. */
export function weddingBudgetSummary(result: WeddingBudgetResult): string {
  if (result.error) return "";
  const lines = [
    `Wedding budget estimate: ${result.guests} guests, ${result.style.label.toLowerCase()}`,
    ...result.rows.map(
      (row) => `${row.label}: ${formatUsd(row.amount)}${row.edited ? " (my figure)" : ""}`
    ),
    `Subtotal: ${formatUsd(result.subtotal)}`,
    `Buffer (${result.bufferPercent}%): ${formatUsd(result.buffer)}`,
    `Total: ${formatUsd(result.total)}`,
    `Cost per guest: ${formatUsd(result.perGuest)}`,
    "Rough US averages. Get quotes to confirm.",
  ];
  return lines.join("\n");
}
