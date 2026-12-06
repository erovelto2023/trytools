import type { DesignSpec } from "../word-search/types";
import type { MathSquarePuzzle } from "./types";
import { pageSizeFor } from "../word-search/layout";
import { wrapClueText } from "../crossword/layout";

export type Rect = { x: number; y: number; w: number; h: number };

export type MathSquaresLayout = {
  pageW: number;
  pageH: number;
  margin: number;
  contentW: number;
  header: Rect | null;
  title: Rect;
  titleFontSize: number;
  subtitle: Rect | null;
  subtitleFontSize: number;
  instructions: Rect | null;
  instructionFontSize: number;
  /** Space reserved for the "one possible solution" note on the answer key. */
  answerNote: Rect | null;
  answerNoteFontSize: number;
  footerY: number;
  cell: number;
  gap: number;
  board: Rect;
  cells: Rect[][];
  /** rowGaps[row][column] sits between columns `column` and `column + 1`. */
  rowGaps: Rect[][];
  /** colGaps[column][row] sits between rows `row` and `row + 1`. */
  colGaps: Rect[][];
  rowTotals: Rect[];
  colTotals: Rect[];
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Width of an operator slot, as a fraction of a number square. */
const GAP_UNIT = 0.62;

export function mathSquaresLayout(
  puzzle: MathSquarePuzzle,
  design: DesignSpec,
  titleText: string,
  subtitleText: string,
  solution = false
): MathSquaresLayout {
  const { width: pageW, height: pageH } = pageSizeFor(design);
  const margin = clamp(Math.min(pageW, pageH) * 0.072, 0.26, 0.7);
  const contentW = pageW - margin * 2;
  const footerY = pageH - margin * 0.5;
  let cursor = margin;

  const headerHeight = design.headerImage ? clamp(design.headerImageHeight, 0.5, 2.2) : 0;
  const header: Rect | null = headerHeight ? { x: margin, y: cursor, w: contentW, h: headerHeight } : null;
  if (header) cursor += headerHeight + 0.14;

  const titleFontSize = clamp(pageW * 0.05, 0.16, 0.44) * (design.titleScale || 1);
  const titleChars = Math.max(10, Math.floor(contentW / (titleFontSize * 0.55)));
  const titleLines = Math.min(3, wrapClueText(titleText || "Math Squares", titleChars).length);
  const titleHeight = titleLines * titleFontSize * 1.18;
  const title: Rect = { x: margin, y: cursor, w: contentW, h: titleHeight };
  cursor += titleHeight + 0.06;

  const subtitleFontSize = titleFontSize * 0.5;
  const subtitle: Rect | null = subtitleText.trim()
    ? { x: margin, y: cursor, w: contentW, h: subtitleFontSize * 1.35 }
    : null;
  if (subtitle) cursor += subtitleFontSize * 1.35 + 0.05;

  const instructionFontSize = clamp(pageW * 0.026, 0.07, 0.13);
  const instructions: Rect | null = design.showInstructions
    ? { x: margin, y: cursor, w: contentW, h: instructionFontSize * 1.45 * 2 }
    : null;
  if (instructions) cursor += instructions.h + 0.08;

  const answerNoteFontSize = instructionFontSize * 0.9;
  const answerNote: Rect | null = solution
    ? { x: margin, y: cursor, w: contentW, h: answerNoteFontSize * 1.4 * 2 }
    : null;
  if (answerNote) cursor += answerNote.h + 0.04;

  const size = Math.max(3, puzzle.size);
  // size number squares, size operator slots across, then one total square.
  const units = size + size * GAP_UNIT + 1;
  const availableHeight = Math.max(1.6, footerY - 0.15 - cursor);
  const cell = clamp(Math.min(contentW / units, availableHeight / units), 0.12, 1.05);
  const gap = cell * GAP_UNIT;
  const boardSize = size * cell + size * gap + cell;
  const boardX = margin + (contentW - boardSize) / 2;
  const boardY = cursor;
  const step = cell + gap;

  const cells: Rect[][] = [];
  const rowGaps: Rect[][] = [];
  const colGaps: Rect[][] = [];
  const rowTotals: Rect[] = [];
  const colTotals: Rect[] = [];

  for (let row = 0; row < size; row += 1) {
    const cellLine: Rect[] = [];
    const gapLine: Rect[] = [];
    const y = boardY + row * step;
    for (let column = 0; column < size; column += 1) {
      const x = boardX + column * step;
      cellLine.push({ x, y, w: cell, h: cell });
      gapLine.push({ x: x + cell, y, w: gap, h: cell });
    }
    cells.push(cellLine);
    rowGaps.push(gapLine);
    rowTotals.push({ x: boardX + boardSize - cell, y, w: cell, h: cell });
  }

  for (let column = 0; column < size; column += 1) {
    const gapLine: Rect[] = [];
    const x = boardX + column * step;
    for (let row = 0; row < size; row += 1) {
      if (row === size - 1) break;
      gapLine.push({ x, y: boardY + row * step + cell, w: cell, h: gap });
    }
    colGaps.push(gapLine);
    colTotals.push({ x, y: boardY + boardSize - cell, w: cell, h: cell });
  }

  return {
    pageW,
    pageH,
    margin,
    contentW,
    header,
    title,
    titleFontSize,
    subtitle,
    subtitleFontSize,
    instructions,
    instructionFontSize,
    answerNote,
    answerNoteFontSize,
    footerY,
    cell,
    gap,
    board: { x: boardX, y: boardY, w: boardSize, h: boardSize },
    cells,
    rowGaps,
    colGaps,
    rowTotals,
    colTotals,
  };
}
