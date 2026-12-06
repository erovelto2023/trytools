import type { DecorativePattern } from "../word-search/types";

export type CrosswordDirection = "across" | "down";

export type CrosswordWord = {
  answer: string;
  clue: string;
};

export type CrosswordSpec = {
  title: string;
  subtitle: string;
  /** Upper bounds the layout may grow to before words are left out. */
  maxRows: number;
  maxCols: number;
  words: CrosswordWord[];
  seed: number;
};

export type CrosswordPlacement = {
  answer: string;
  clue: string;
  row: number;
  col: number;
  direction: CrosswordDirection;
  number: number;
};

export type CrosswordCell = {
  /** null means a block (black square or paper). */
  letter: string | null;
  number: number | null;
};

export type CrosswordPuzzle = {
  spec: CrosswordSpec;
  rows: number;
  cols: number;
  cells: CrosswordCell[][];
  placements: CrosswordPlacement[];
  /** Words that could not be interlocked inside the grid. */
  unplaced: CrosswordWord[];
};

export type CrosswordSnapshot = {
  title: string;
  subtitle: string;
  spec: CrosswordSpec;
};

export type SavedCrosswordList = {
  id: string;
  name: string;
  words: CrosswordWord[];
  updatedAt?: string;
};

export type SavedCrossword = {
  id: string;
  title: string;
  updatedAt?: string;
};

export type SavedCrosswordBook = {
  id: string;
  title: string;
  pages?: number;
  updatedAt?: string;
};

export type CrosswordBookPageKind =
  | "cover"
  | "title"
  | "toc"
  | "puzzle"
  | "solution"
  | "decorate"
  | "blank";

export type CrosswordBookPage = {
  id: string;
  kind: CrosswordBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: CrosswordSnapshot;
  pattern?: DecorativePattern;
  /** Links a puzzle page with its solution so they rename and move together. */
  pairId?: string;
};

export type CrosswordBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: CrosswordBookPage[];
};
