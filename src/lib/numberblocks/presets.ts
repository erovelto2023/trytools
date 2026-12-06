import type { NumberBlocksSpec } from "./types";

export { defaultDesign, PAGE_PRESETS, FONTS, PALETTES, BORDERS, PATTERNS, paletteFor } from "../word-search/presets";

export const MIN_SIZE = 3;
export const MAX_SIZE = 10;
export const MIN_VALUE = -99;
export const MAX_VALUE = 999;

export const INSTRUCTIONS =
  "Fill in the missing numbers. The numbers in each row add up to the total on its right, and the numbers in each column add up to the total below it. Every number is between the smallest and largest values in the range.";

export const ANSWER_NOTE = "Answer key — every row and column adds up to its printed total.";

export function clampSize(value: unknown): number {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return 4;
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, number));
}

export function clampGiveaway(value: unknown, size: number): number {
  const cells = size * size;
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return Math.min(2, cells);
  return Math.min(cells, Math.max(0, number));
}

/** Integers with min < max, both inside the printable limits. */
export function clampRange(minValue: unknown, maxValue: unknown): { min: number; max: number } {
  let min = Math.round(Number(minValue));
  let max = Math.round(Number(maxValue));
  if (!Number.isFinite(min)) min = 0;
  if (!Number.isFinite(max)) max = 5;
  min = Math.min(MAX_VALUE - 1, Math.max(MIN_VALUE, min));
  max = Math.min(MAX_VALUE, Math.max(MIN_VALUE + 1, max));
  if (max <= min) max = min + 1;
  return { min, max };
}

export function defaultNumberBlocksSpec(): NumberBlocksSpec {
  return {
    title: "Number Blocks",
    subtitle: "",
    size: 4,
    min: 0,
    max: 5,
    giveaway: 2,
    // Fixed seed keeps server and first client render identical; the studio
    // randomises it after mount.
    seed: 11,
  };
}

export type NumberBlocksPreset = {
  id: string;
  name: string;
  min: number;
  max: number;
  size: number;
  giveaway: number;
  note: string;
};

/** Quick range and size combinations, easiest first. */
export const NUMBER_BLOCKS_PRESETS: NumberBlocksPreset[] = [
  { id: "starter", name: "Starter", min: 0, max: 5, size: 3, giveaway: 3, note: "3×3, 0–5, three cells shown" },
  { id: "easy", name: "Easy", min: 0, max: 5, size: 4, giveaway: 2, note: "4×4, 0–5, two cells shown" },
  { id: "classroom", name: "Classroom", min: 1, max: 9, size: 5, giveaway: 4, note: "5×5, 1–9, four cells shown" },
  { id: "addition", name: "Addition to 20", min: 1, max: 20, size: 6, giveaway: 5, note: "6×6, 1–20, five cells shown" },
  { id: "big", name: "Big numbers", min: 10, max: 99, size: 7, giveaway: 6, note: "7×7, 10–99, six cells shown" },
  { id: "challenge", name: "Challenge", min: 1, max: 50, size: 10, giveaway: 8, note: "10×10, 1–50, eight cells shown" },
];
