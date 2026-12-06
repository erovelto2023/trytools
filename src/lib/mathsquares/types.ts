import type { DecorativePattern } from "../word-search/types";

export type MathOperator = "+" | "-" | "*" | "/";

export type MathSquareSpec = {
  title: string;
  subtitle: string;
  /** The board is size × size, 3–10. */
  size: number;
  /** Numbers are drawn from min..max. */
  min: number;
  max: number;
  /** Operators the equations may use; addition is always available as a fallback. */
  ops: MathOperator[];
  /** How many squares start filled in as clues. */
  hints: number;
  seed: number;
};

export type MathSquarePuzzle = {
  spec: MathSquareSpec;
  size: number;
  /** cells[row][column] — the solution values. */
  cells: number[][];
  /** rowOps[row][column] — operator between columns `column` and `column + 1`. */
  rowOps: MathOperator[][];
  /** colOps[column][row] — operator between rows `row` and `row + 1`. */
  colOps: MathOperator[][];
  rowTotals: number[];
  colTotals: number[];
  /** given[row][column] — printed as a clue. */
  given: boolean[][];
};

export type MathSquareSnapshot = {
  title: string;
  subtitle: string;
  spec: MathSquareSpec;
};

export type SavedMathSquareSet = {
  id: string;
  name: string;
  min: number;
  max: number;
  updatedAt?: string;
};

export type SavedMathSquarePuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
};

export type SavedMathSquareBook = {
  id: string;
  title: string;
  pages?: number;
  updatedAt?: string;
};

export type MathSquareBookPageKind =
  | "cover"
  | "title"
  | "toc"
  | "puzzle"
  | "solution"
  | "decorate"
  | "blank";

export type MathSquareBookPage = {
  id: string;
  kind: MathSquareBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: MathSquareSnapshot;
  pattern?: DecorativePattern;
  /** Links a puzzle page with its solution so they rename and move together. */
  pairId?: string;
};

export type MathSquareBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: MathSquareBookPage[];
};
