import type { MathOperator, MathSquareSpec } from "./types";

export { defaultDesign, PAGE_PRESETS, FONTS, PALETTES, BORDERS, PATTERNS, paletteFor } from "../word-search/presets";

/** Printed on the answer key, because a board can have more than one filling. */
export const ANSWER_NOTE = "One possible solution — other number grids can satisfy the same totals.";

export const MIN_SIZE = 3;
export const MAX_SIZE = 10;
export const MAX_TITLE_LENGTH = 49;
export const MIN_NUMBER = 1;
export const MAX_NUMBER = 99;

export const OPERATORS: { value: MathOperator; label: string; symbol: string }[] = [
  { value: "+", label: "Addition", symbol: "+" },
  { value: "-", label: "Subtraction", symbol: "−" },
  { value: "*", label: "Multiplication", symbol: "×" },
  { value: "/", label: "Division", symbol: "÷" },
];

export type NumberSet = {
  id: string;
  name: string;
  min: number;
  max: number;
};

/** Ready-made number ranges, the math-squares answer to a word list. */
export const NUMBER_SETS: NumberSet[] = [
  { id: "digits", name: "Digits 1–9", min: 1, max: 9 },
  { id: "teens", name: "Numbers 1–12", min: 1, max: 12 },
  { id: "twenty", name: "Numbers 1–20", min: 1, max: 20 },
  { id: "tens", name: "Numbers 10–20", min: 10, max: 20 },
];

export function clampSize(value: number): number {
  if (!Number.isFinite(value)) return MIN_SIZE;
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(value)));
}

export function clampHints(value: number, size: number): number {
  const max = Math.max(0, clampSize(size) * clampSize(size) - 1);
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value)));
}

export function clampNumber(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(MAX_NUMBER, Math.max(MIN_NUMBER, Math.round(value)));
}

export function clampRange(min: number, max: number): { min: number; max: number } {
  const low = clampNumber(min, 1);
  const high = clampNumber(max, 9);
  return low <= high ? { min: low, max: high } : { min: high, max: low };
}

/** The symbol printed between squares. */
export function operatorGlyph(op: MathOperator): string {
  if (op === "*") return "\u00d7";
  if (op === "/") return "\u00f7";
  return op;
}

/** Deduped operators, always at least addition. */
export function normalizeOps(ops: MathOperator[] | undefined): MathOperator[] {
  const valid = (ops ?? []).filter((op): op is MathOperator => op === "+" || op === "-" || op === "*" || op === "/");
  const unique = Array.from(new Set(valid));
  return unique.length > 0 ? unique : ["+"];
}

/** A board of about four clues for every six squares. */
export function defaultHints(size: number): number {
  return Math.min(clampSize(size) * clampSize(size) - 1, Math.max(2, Math.round((clampSize(size) * clampSize(size)) / 6)));
}

export function defaultMathSquareSpec(): MathSquareSpec {
  const size = 4;
  return {
    title: "Math Squares",
    subtitle: "",
    size,
    min: 1,
    max: 9,
    ops: ["+", "-"],
    hints: defaultHints(size),
    // Fixed seed keeps server and first client render identical; the studio
    // randomises it after mount.
    seed: 11,
  };
}

/** Every whole number from min to max, in order. */
export function numbersInRange(min: number, max: number): number[] {
  const range = clampRange(min, max);
  const numbers: number[] = [];
  for (let value = range.min; value <= range.max; value += 1) numbers.push(value);
  return numbers;
}
