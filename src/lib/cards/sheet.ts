import { mulberry32 } from "../word-search/generator";
import type { CardSpec } from "./types";

export function defaultCardSpec(): CardSpec {
  return {
    title: "",
    subtitle: "",
    lines: "",
    text: "",
    number: 1,
    option: "",
    choice: "",
    flag: false,
    seed: 17,
  };
}

export function cardRandom(seed: number): () => number {
  return mulberry32(((seed >>> 0) + 7919) >>> 0);
}

export function shuffleCards<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export function parseCardLines(value: string, limit = 60): string[] {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, limit);
}

/** Splits “Name | 3 | 4 | Ability” into trimmed parts. */
export function splitCardLine(line: string, parts: number): string[] {
  const values = line.split("|").map((value) => value.trim());
  while (values.length < parts) values.push("");
  return values.slice(0, parts);
}

export function cardNumber(index: number, total: number): string {
  const width = String(total).length;
  return String(index + 1).padStart(Math.max(2, width), "0");
}

const ROMAN: [number, string][] = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function romanNumeral(value: number): string {
  let remaining = Math.max(1, Math.round(value));
  let result = "";
  ROMAN.forEach(([amount, glyph]) => {
    while (remaining >= amount) {
      result += glyph;
      remaining -= amount;
    }
  });
  return result;
}

export function cleanTitle(value: string, fallback: string): string {
  const title = String(value ?? "").trim();
  return title || fallback;
}
