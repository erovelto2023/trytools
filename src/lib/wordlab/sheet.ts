import { mulberry32 } from "../word-search/generator";
import type { LabBlock, LabCell, LabShape, LabSheet, LabSpec, LabTableRow } from "./types";

export const MAX_WORDS = 40;
export const MAX_LINES = 40;

export function parseWords(value: string, limit = MAX_WORDS): string[] {
  return String(value ?? "")
    .split(/\r?\n|,/)
    .map((word) => word.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .slice(0, limit);
}

export function parseLines(value: string, limit = MAX_LINES): string[] {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, limit);
}

export function lettersOnly(value: string): string {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

export function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/** Shuffles the letters, never returning the original order for longer words. */
export function scrambleWord(word: string, random: () => number): string {
  const letters = word.split("");
  if (letters.length < 2) return word;
  let shuffled = shuffle(letters, random).join("");
  for (let attempt = 0; attempt < 6 && shuffled === word; attempt += 1) {
    shuffled = shuffle(letters, random).join("");
  }
  if (shuffled === word) shuffled = letters.slice(1).join("") + letters[0];
  return shuffled;
}

export function makeRandom(seed: number): () => number {
  return mulberry32(((seed >>> 0) + 1201) >>> 0);
}

export function text(text: string, options: { size?: "small" | "body" | "large"; align?: "left" | "center"; bold?: boolean } = {}): LabBlock {
  return { type: "text", text, ...options };
}

export function grid(rows: LabCell[][], thickEvery?: number): LabBlock {
  return { type: "grid", rows, thickEvery };
}

export function table(rows: LabTableRow[], options: { widths?: number[]; header?: string[]; numbers?: boolean } = {}): LabBlock {
  return { type: "table", rows, ...options };
}

export function bank(words: string[], title?: string): LabBlock {
  return { type: "bank", words, title };
}

export const spacer = (): LabBlock => ({ type: "spacer" });

/** Shapes are drawn in a 100 x 100 box stretched to the figure's aspect ratio. */
export function figure(shapes: LabShape[], aspect = 1.35): LabBlock {
  return { type: "figure", shapes, aspect: Math.max(0.6, aspect) };
}

export function sheet(blocks: LabBlock[]): LabSheet {
  return { blocks };
}

/** A blank answer cell, e.g. for a fill-in table. */
export function blankRow(columns: number): LabTableRow {
  return { cells: Array.from({ length: columns }, () => ""), blank: true };
}

export function defaultLabSpec(): LabSpec {
  return {
    title: "",
    subtitle: "",
    words: "",
    lines: "",
    text: "",
    number: 0,
    option: "",
    option2: "",
    option3: "",
    option4: "",
    dots: "",
    flag: false,
    seed: 11,
  };
}

export function toUpper(value: string): string {
  return value.toUpperCase();
}
