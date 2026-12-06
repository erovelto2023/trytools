import type { DecorativePattern } from "../word-search/types";

export type FallenSpec = {
  title: string;
  subtitle: string;
  /** The hidden phrase. Letters keep their row-major order in the grid. */
  phrase: string;
  /** Billboard width in squares. */
  columns: number;
  /** How many letters start pre-filled to make the puzzle easier. */
  reveal: number;
  seed: number;
};

export type FallenCellKind = "letter" | "punct" | "space" | "empty";

export type FallenCell = {
  kind: FallenCellKind;
  char: string;
  row: number;
  column: number;
  /** Pre-filled hint (or simply given, on the answer key). */
  revealed: boolean;
  /** Position in the phrase, or -1 for padding. */
  index: number;
};

export type FallenPile = {
  column: number;
  letters: string[];
};

export type FallenPuzzle = {
  spec: FallenSpec;
  phrase: string;
  columns: number;
  rows: number;
  /** Row-major billboard cells. */
  cells: FallenCell[];
  /** Fallen letters per column, shuffled, with pre-filled letters removed. */
  piles: FallenPile[];
  /** Cell indices printed as hint letters. */
  revealed: number[];
  letterCount: number;
};

export type FallenSnapshot = {
  title: string;
  subtitle: string;
  spec: FallenSpec;
};

export type SavedFallenList = {
  id: string;
  name: string;
  phrases: string[];
  updatedAt?: string;
};

export type SavedFallenPuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
};

export type SavedFallenBook = {
  id: string;
  title: string;
  pages?: number;
  updatedAt?: string;
};

export type FallenBookPageKind = "cover" | "title" | "toc" | "puzzle" | "solution" | "decorate" | "blank";

export type FallenBookPage = {
  id: string;
  kind: FallenBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: FallenSnapshot;
  pattern?: DecorativePattern;
  /** Links a puzzle page with its solution so they rename and move together. */
  pairId?: string;
};

export type FallenBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: FallenBookPage[];
};
