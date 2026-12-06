import type { FallenSpec } from "./types";

export { defaultDesign, PAGE_PRESETS, FONTS, PALETTES, BORDERS, PATTERNS, paletteFor } from "../word-search/presets";

export const MIN_COLUMNS = 4;
export const MAX_COLUMNS = 20;
export const MAX_PHRASE_LENGTH = 1000;

/** Wide, short boards keep every column's fallen pile to a few letters. */
export const TARGET_ROWS = 4;

/** Longest run of letters/punctuation between spaces, so words are never split. */
export function longestWord(text: string): number {
  return normalizeFallenPhrase(text)
    .split(" ")
    .reduce((longest, word) => Math.max(longest, word.length), 0);
}

/**
 * Wraps the phrase into rows only between words, so a word is never cut across
 * two rows. A word too long for the board still splits, as a last resort.
 */
export function wrapFallenPhrase(phrase: string, columns: number): string[] {
  const width = Math.max(1, Math.floor(columns));
  const words = phrase.split(" ").filter(Boolean);
  const rows: string[] = [];
  let current = "";

  words.forEach((word) => {
    if (word.length > width) {
      if (current) {
        rows.push(current);
        current = "";
      }
      for (let start = 0; start < word.length; start += width) {
        rows.push(word.slice(start, start + width));
      }
      return;
    }

    if (!current) current = word;
    else if (current.length + 1 + word.length <= width) current = `${current} ${word}`;
    else {
      rows.push(current);
      current = word;
    }
  });

  if (current) rows.push(current);
  return rows.length > 0 ? rows : [""];
}

/**
 * The narrowest width that keeps the phrase to about four rows (and always fits
 * the longest word), so each column's pile is only a few letters deep.
 */
export function defaultColumns(phrase: string): number {
  const normalized = normalizeFallenPhrase(phrase);
  const narrowest = Math.max(MIN_COLUMNS, Math.min(longestWord(normalized), MAX_COLUMNS));
  for (let width = narrowest; width <= MAX_COLUMNS; width += 1) {
    if (wrapFallenPhrase(normalized, width).length <= TARGET_ROWS) return width;
  }
  return MAX_COLUMNS;
}

export function defaultFallenSpec(phrase = ""): FallenSpec {
  const normalized = normalizeFallenPhrase(phrase);
  return {
    title: "Fallen Phrase",
    subtitle: "",
    phrase: normalized,
    columns: defaultColumns(normalized),
    reveal: 0,
    // Fixed seed keeps server and first client render identical; the studio
    // randomises it after mount.
    seed: 11,
  };
}

/** Uppercase, straight quotes, single spaces, and only printable punctuation. */
export function normalizeFallenPhrase(input: string): string {
  return String(input ?? "")
    .toUpperCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^A-Z0-9 .,!?'":;()/&-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_PHRASE_LENGTH);
}

export type FallenPack = {
  id: string;
  name: string;
  phrases: string[];
};

/** Phrase packs long enough to make a real billboard. */
export const FALLEN_PACKS: FallenPack[] = [
  {
    id: "motivational",
    name: "Motivational",
    phrases: [
      "THE JOURNEY OF A THOUSAND MILES BEGINS WITH A SINGLE STEP",
      "BELIEVE YOU CAN AND YOU ARE HALFWAY THERE",
      "SMALL STEPS EVERY DAY LEAD TO BIG CHANGES",
      "THE BEST WAY TO PREDICT THE FUTURE IS TO CREATE IT",
      "EVERY DAY IS A FRESH START",
    ],
  },
  {
    id: "classroom",
    name: "Classroom",
    phrases: [
      "READING OPENS DOORS TO NEW WORLDS",
      "MISTAKES ARE PROOF THAT YOU ARE TRYING",
      "LEARNING IS A TREASURE THAT FOLLOWS ITS OWNER EVERYWHERE",
      "TODAY A READER TOMORROW A LEADER",
      "ASK QUESTIONS AND STAY CURIOUS",
    ],
  },
  {
    id: "nature",
    name: "Nature",
    phrases: [
      "THE EARTH LAUGHS IN FLOWERS",
      "SAVE WATER AND PROTECT THE OCEANS",
      "UNDER THE OCEAN THERE IS A WORLD OF WONDER",
      "PLANT A TREE AND WATCH THE FUTURE GROW",
      "EVERY LEAF IS A SMALL FACTORY OF LIFE",
    ],
  },
  {
    id: "space",
    name: "Space",
    phrases: [
      "THE UNIVERSE IS FULL OF MAGICAL THINGS",
      "SHOOT FOR THE MOON AND LAND AMONG THE STARS",
      "LOOK UP AT THE STARS AND WONDER",
      "SPACE IS NOT THAT FAR AWAY",
      "THE SKY IS NOT THE LIMIT",
    ],
  },
  {
    id: "holiday",
    name: "Holiday",
    phrases: [
      "SANTA CLAUS IS COMING TO TOWN",
      "MAY YOUR DAYS BE MERRY AND BRIGHT",
      "SNOWFLAKES ARE LITTLE MIRACLES OF WINTER",
      "THE BEST GIFT IS TIME WITH FAMILY",
      "WARM WISHES FOR A HAPPY NEW YEAR",
    ],
  },
];
