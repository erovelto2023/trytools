import type { DecorativePattern } from "../word-search/types";

export type NumberBlocksSpec = {
  title: string;
  subtitle: string;
  /** Grid size, 3 to 10. */
  size: number;
  /** Smallest number a cell can hold. */
  min: number;
  /** Largest number a cell can hold. */
  max: number;
  /** How many cells print their number as a head start. */
  giveaway: number;
  seed: number;
};

export type NumberBlocksPuzzle = {
  spec: NumberBlocksSpec;
  /** The completed grid, row by row. */
  grid: number[][];
  /** true where the number is printed. */
  given: boolean[][];
  rowSums: number[];
  colSums: number[];
};

export type NumberBlocksSnapshot = {
  title: string;
  subtitle: string;
  spec: NumberBlocksSpec;
};

export type SavedNumberBlocksPuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
};

export type SavedNumberBlocksBook = {
  id: string;
  title: string;
  pages?: number;
  updatedAt?: string;
};

export type NumberBlocksBookPageKind =
  | "cover"
  | "title"
  | "toc"
  | "puzzle"
  | "solution"
  | "decorate"
  | "blank";

export type NumberBlocksBookPage = {
  id: string;
  kind: NumberBlocksBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: NumberBlocksSnapshot;
  pattern?: DecorativePattern;
  /** Links a puzzle page with its solution so they rename and move together. */
  pairId?: string;
};

export type NumberBlocksBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: NumberBlocksBookPage[];
};
