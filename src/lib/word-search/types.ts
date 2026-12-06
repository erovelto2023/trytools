import type { CardDeckSnapshot } from "../cards/types";
import type { BoardSnapshot } from "../boards/types";

export type PagePresetId = "5x6" | "6x9" | "8x8" | "8x10" | "letter" | "a4" | "a5";

export type PagePreset = {
  id: PagePresetId;
  label: string;
  width: number;
  height: number;
};

export type SolutionStyle = "highlight" | "circle" | "none";

export type BorderStyle =
  | "none"
  | "frame"
  | "double"
  | "rounded"
  | "dots"
  | "waves"
  | "chevrons";

export type DecorativePattern =
  | "mandala"
  | "bubbles"
  | "confetti"
  | "stars"
  | "waves"
  | "petals";

export type PaletteId = "pastel" | "vivid" | "ocean" | "sunset" | "forest" | "mono";

export type ShapeKind =
  | "rectangle"
  | "circle"
  | "diamond"
  | "heart"
  | "star"
  | "tree"
  | "santa"
  | "present"
  | "snowman"
  | "stocking"
  | "pumpkin"
  | "egg"
  | "custom";

export type ShapeSpec = {
  kind: ShapeKind;
  /** File name of an uploaded SVG shape. */
  name?: string;
  /** Silhouette of an uploaded SVG, one row of "0"/"1" per stored row. */
  mask?: string[];
};

export type PuzzleSpec = {
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  words: string[];
  /** Words printed in the list but deliberately left out of the grid. */
  mysteryWords: string[];
  /** Which cells of the grid may hold letters. */
  shape: ShapeSpec;
  allowReverse: boolean;
  allowDiagonals: boolean;
  allowSharedLetters: boolean;
  seed: number;
};

export type Placement = {
  word: string;
  row: number;
  col: number;
  dRow: number;
  dCol: number;
  colorIndex: number;
};

export type Puzzle = {
  spec: PuzzleSpec;
  grid: string[][];
  /** Cells that are part of the shape; everything else stays blank. */
  mask: boolean[][];
  placements: Placement[];
  /** Answer words that did not fit and are left out of the printed list. */
  unplaced: string[];
  /** Mystery words: listed for the solver, never hidden in the grid. */
  mystery: string[];
  /** Extra unintended appearances of puzzle words after filling. */
  accidental: number;
};

export type PuzzleSnapshot = {
  title: string;
  subtitle: string;
  spec: PuzzleSpec;
};

export type DesignSpec = {
  pagePreset: PagePresetId;
  landscape: boolean;
  background: string;
  backgroundImage: string;
  backgroundImageOpacity: number;
  palette: PaletteId;
  border: BorderStyle;
  borderColor: string;
  font: "helvetica" | "times" | "courier";
  titleColor: string;
  gridColor: string;
  gridLines: boolean;
  letterCase: "upper" | "lower";
  solutionStyle: SolutionStyle;
  colorizeWordList: boolean;
  watermarkText: string;
  watermarkOpacity: number;
  watermarkImage: string;
  headerImage: string;
  headerImageHeight: number;
  footerText: string;
  pageNumbers: boolean;
  showWordList: boolean;
  wordListColumns: number;
  titleScale: number;
  showInstructions: boolean;
  instructionsText: string;
  /** Print the mystery words on solution pages so the key is complete. */
  showMysteryAnswers: boolean;
};

export type BookPageKind =
  | "cover"
  | "title"
  | "toc"
  | "puzzle"
  | "solution"
  | "decorate"
  | "mystery"
  | "answers"
  | "cards"
  | "backs"
  | "board"
  | "blank";

export type BookPage = {
  id: string;
  kind: BookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: PuzzleSnapshot;
  pattern?: DecorativePattern;
  /** Card deck pages carry their own deck snapshot. */
  card?: CardDeckSnapshot;
  /** Board pages carry their own board snapshot. */
  board?: BoardSnapshot;
  /** Zero-based sheet index for cards/backs and multi-page boards. */
  sheet?: number;
};

export type BookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: BookPage[];
  /** The final phrase solvers reveal by collecting the mystery words. */
  mysteryAnswer: string;
};

export type SavedList = {
  id: string;
  name: string;
  words: string[];
  updatedAt?: string;
};

export type SavedPuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
  spec?: PuzzleSpec;
  design?: DesignSpec;
};

export type SavedBook = {
  id: string;
  title: string;
  updatedAt?: string;
  book?: BookSpec;
  design?: DesignSpec;
};

export const MAX_GRID = 40;
export const MIN_GRID = 5;
export const MAX_WORDS = 120;

export function clampGrid(value: number): number {
  if (!Number.isFinite(value)) return 10;
  return Math.min(MAX_GRID, Math.max(MIN_GRID, Math.round(value)));
}
