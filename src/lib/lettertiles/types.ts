import type { DecorativePattern } from "../word-search/types";

export type LetterTilesSpec = {
  title: string;
  subtitle: string;
  /** The message, cut into tiles. */
  phrase: string;
  /** Characters per tile: 2, 3 or 4. */
  tileSize: number;
  /** Print blank tiles below the scrambled ones for the solver's answer. */
  showAnswerArea: boolean;
  seed: number;
};

export type LetterTilesPuzzle = {
  spec: LetterTilesSpec;
  phrase: string;
  /** Tiles in their correct order. */
  tiles: string[];
  /** Indices into `tiles`, in the scrambled order they are printed. */
  order: number[];
};

export type LetterTilesSnapshot = {
  title: string;
  subtitle: string;
  spec: LetterTilesSpec;
};

export type SavedLetterTilesList = {
  id: string;
  name: string;
  phrases: string[];
  updatedAt?: string;
};

export type SavedLetterTilesPuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
};

export type SavedLetterTilesBook = {
  id: string;
  title: string;
  pages?: number;
  updatedAt?: string;
};

export type LetterTilesBookPageKind =
  | "cover"
  | "title"
  | "toc"
  | "puzzle"
  | "solution"
  | "decorate"
  | "blank";

export type LetterTilesBookPage = {
  id: string;
  kind: LetterTilesBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: LetterTilesSnapshot;
  pattern?: DecorativePattern;
  /** Links a puzzle page with its solution so they rename and move together. */
  pairId?: string;
};

export type LetterTilesBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: LetterTilesBookPage[];
};
