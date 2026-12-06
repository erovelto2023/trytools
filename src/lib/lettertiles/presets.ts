import type { LetterTilesSpec } from "./types";

export { defaultDesign, PAGE_PRESETS, FONTS, PALETTES, BORDERS, PATTERNS, paletteFor } from "../word-search/presets";

export const TILE_SIZES = [2, 3, 4];
export const MIN_TILE_SIZE = 2;
export const MAX_TILE_SIZE = 4;
export const MAX_PHRASE_LENGTH = 300;

export function clampTileSize(value: number): number {
  if (!Number.isFinite(value)) return 3;
  const rounded = Math.round(value);
  return Math.min(MAX_TILE_SIZE, Math.max(MIN_TILE_SIZE, rounded));
}

/** Uppercase, straight quotes, single spaces, and only printable punctuation. */
export function normalizeLetterTilesPhrase(input: string): string {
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

export function defaultLetterTilesSpec(phrase = ""): LetterTilesSpec {
  const normalized = normalizeLetterTilesPhrase(phrase);
  return {
    title: "Letter Tiles",
    subtitle: "",
    phrase: normalized,
    tileSize: 3,
    showAnswerArea: true,
    // Fixed seed keeps server and first client render identical; the studio
    // randomises it after mount.
    seed: 11,
  };
}

export type LetterTilesPack = {
  id: string;
  name: string;
  phrases: string[];
};

/** Ready-made messages, the tile equivalent of a word list. */
export const LETTER_TILES_PACKS: LetterTilesPack[] = [
  {
    id: "kindness",
    name: "Kindness",
    phrases: [
      "A LITTLE KINDNESS MAKES A BIG DIFFERENCE",
      "BE THE REASON SOMEONE SMILES TODAY",
      "KIND WORDS ARE FREE TO GIVE AND PRICELESS TO RECEIVE",
      "HELPING HANDS ARE HAPPIER HANDS",
      "THE BEST DAYS ARE THE ONES YOU MAKE BRIGHTER FOR SOMEONE ELSE",
    ],
  },
  {
    id: "classroom",
    name: "Classroom",
    phrases: [
      "READING OPENS DOORS TO NEW WORLDS",
      "EVERY MISTAKE IS A STEP TOWARD LEARNING",
      "ASK QUESTIONS AND STAY CURIOUS",
      "TODAY A READER TOMORROW A LEADER",
      "GREAT WORK TAKES TIME AND A LITTLE COURAGE",
    ],
  },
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
    id: "nature",
    name: "Nature",
    phrases: [
      "THE EARTH LAUGHS IN FLOWERS",
      "SAVE WATER AND PROTECT THE OCEANS",
      "PLANT A TREE AND WATCH THE FUTURE GROW",
      "EVERY LEAF IS A SMALL FACTORY OF LIFE",
      "UNDER THE OCEAN THERE IS A WORLD OF WONDER",
    ],
  },
  {
    id: "space",
    name: "Space",
    phrases: [
      "THE UNIVERSE IS FULL OF MAGICAL THINGS",
      "SHOOT FOR THE MOON AND LAND AMONG THE STARS",
      "LOOK UP AT THE STARS AND WONDER",
      "THE SKY IS NOT THE LIMIT",
      "SPACE IS NOT THAT FAR AWAY",
    ],
  },
];
