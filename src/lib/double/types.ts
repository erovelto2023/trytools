import type { DecorativePattern } from "../word-search/types";

export type DoubleWord = {
  answer: string;
  clue: string;
};

export type DoubleSpec = {
  title: string;
  subtitle: string;
  /** The final phrase, e.g. "ANIMAL PLANET". Spaces split it into words. */
  phrase: string;
  words: DoubleWord[];
  seed: number;
};

export type DoublePlacement = {
  answer: string;
  clue: string;
  scrambled: string;
  /** The circled letter that fills a blank in the final phrase. */
  keyLetter: string | null;
  /** 1-based blank number in the phrase, or null when the word is not a key word. */
  slot: number | null;
};

export type DoublePhraseLetter = {
  letter: string;
  number: number;
  /** Answer word the circled letter comes from, if one was found. */
  source: string | null;
};

export type DoublePuzzle = {
  spec: DoubleSpec;
  words: DoublePlacement[];
  /** The phrase split into words, then letters. */
  phrase: DoublePhraseLetter[][];
  /** Blank numbers with no circled letter to fill them. */
  missing: number[];
  /** Words that got no circled letter because the phrase ran out of letters. */
  unusedWords: string[];
};

export type DoubleSnapshot = {
  title: string;
  subtitle: string;
  spec: DoubleSpec;
};

export type SavedDoubleList = {
  id: string;
  name: string;
  words: DoubleWord[];
  phrase?: string;
  updatedAt?: string;
};

export type SavedDoublePuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
};

export type SavedDoubleBook = {
  id: string;
  title: string;
  pages?: number;
  updatedAt?: string;
};

export type DoubleBookPageKind = "cover" | "title" | "toc" | "puzzle" | "solution" | "decorate" | "blank";

export type DoubleBookPage = {
  id: string;
  kind: DoubleBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: DoubleSnapshot;
  pattern?: DecorativePattern;
  /** Links a puzzle page with its solution so they rename and move together. */
  pairId?: string;
};

export type DoubleBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: DoubleBookPage[];
};
