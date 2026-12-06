import type { DesignSpec } from "../word-search/types";
import type { NumberBlocksPuzzle } from "./types";
import { pageSizeFor } from "../word-search/layout";
import { wrapClueText } from "../crossword/layout";

export type Rect = { x: number; y: number; w: number; h: number };

export type NumberBlocksLayout = {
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
  footerY: number;
  cell: number;
  gridX: number;
  gridY: number;
  cells: Rect[][];
  rowTotals: Rect[];
  colTotals: Rect[];
  corner: Rect;
  numberFont: number;
  totalFont: number;
  /** Printed under the completed grid on the answer key. */
  solutionNote: Rect | null;
  solutionNoteFont: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function numberBlocksLayout(
  puzzle: NumberBlocksPuzzle,
  design: DesignSpec,
  titleText: string,
  subtitleText: string,
  solution = false
): NumberBlocksLayout {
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
  const titleLines = Math.min(3, wrapClueText(titleText || "Number Blocks", titleChars).length);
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
  if (instructions) cursor += instructions.h + 0.12;

  const solutionNoteFont = instructionFontSize * 0.92;
  const noteReserve = solution ? solutionNoteFont * 1.8 : 0;
  const availableHeight = Math.max(1.8, footerY - 0.15 - cursor - noteReserve);
  const availableWidth = contentW;
  const size = Math.max(2, puzzle.spec.size);

  const cell = Math.min(availableWidth / (size + 1.02), availableHeight / (size + 1.02), 1.5);
  const blockW = cell * (size + 1);
  const gridX = margin + (contentW - blockW) / 2;
  const gridY = cursor + Math.max(0, (availableHeight - blockW) / 2);

  const cells: Rect[][] = [];
  for (let row = 0; row < size; row += 1) {
    const line: Rect[] = [];
    for (let column = 0; column < size; column += 1) {
      line.push({ x: gridX + column * cell, y: gridY + row * cell, w: cell, h: cell });
    }
    cells.push(line);
  }

  const rowTotals = Array.from({ length: size }, (_, row) => ({
    x: gridX + size * cell,
    y: gridY + row * cell,
    w: cell,
    h: cell,
  }));
  const colTotals = Array.from({ length: size }, (_, column) => ({
    x: gridX + column * cell,
    y: gridY + size * cell,
    w: cell,
    h: cell,
  }));
  const corner: Rect = { x: gridX + size * cell, y: gridY + size * cell, w: cell, h: cell };

  let solutionNote: Rect | null = null;
  if (solution) {
    const noteTop = gridY + blockW + 0.18;
    solutionNote = { x: margin, y: noteTop, w: contentW, h: solutionNoteFont * 1.5 };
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
    footerY,
    cell,
    gridX,
    gridY,
    cells,
    rowTotals,
    colTotals,
    corner,
    numberFont: cell * 0.34,
    totalFont: cell * 0.28,
    solutionNote,
    solutionNoteFont,
  };
}
