import type { DesignSpec } from "../word-search/types";
import type { FallenPuzzle } from "./types";
import { pageSizeFor } from "../word-search/layout";
import { wrapClueText } from "../crossword/layout";
import { largestPile } from "./generator";

export type Rect = { x: number; y: number; w: number; h: number };

export type FallenPileLayout = {
  column: number;
  letters: string[];
  centerX: number;
  top: number;
  fontSize: number;
  lineHeight: number;
};

export type FallenLayout = {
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
  grid: Rect & { cell: number };
  piles: FallenPileLayout[];
  footerY: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function fallenLayout(
  puzzle: FallenPuzzle,
  design: DesignSpec,
  titleText: string,
  subtitleText: string,
  solution = false
): FallenLayout {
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
  const titleLines = Math.min(3, wrapClueText(titleText || "Fallen Phrase", titleChars).length);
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

  const columns = Math.max(1, puzzle.columns);
  const rows = Math.max(1, puzzle.rows);
  const maxPile = solution ? 0 : largestPile(puzzle);
  const pileUnits = maxPile > 0 ? maxPile * 0.46 + 0.4 : 0;
  const availableHeight = Math.max(1.2, footerY - 0.15 - cursor);

  let cell = Math.min(contentW / columns, availableHeight / Math.max(1, rows + pileUnits));
  cell = clamp(cell, 0.1, 0.9);

  const gridWidth = cell * columns;
  const gridHeight = cell * rows;
  const gridX = margin + (contentW - gridWidth) / 2;
  const grid = { x: gridX, y: cursor, w: gridWidth, h: gridHeight, cell };

  const pileFontSize = cell * 0.42;
  const pileLineHeight = cell * 0.46;
  // Bottom-aligned: every pile ends on the same baseline, so the fallen letters
  // read as one tidy band instead of a ragged cascade.
  const pileBaseline =
    grid.y + gridHeight + 0.16 + Math.max(0, maxPile - 1) * pileLineHeight + pileFontSize;
  const piles: FallenPileLayout[] = solution
    ? []
    : puzzle.piles.map((pile) => ({
        column: pile.column,
        letters: pile.letters,
        centerX: gridX + (pile.column + 0.5) * cell,
        top: pileBaseline - Math.max(0, pile.letters.length - 1) * pileLineHeight,
        fontSize: pileFontSize,
        lineHeight: pileLineHeight,
      }));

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
    grid,
    piles,
    footerY,
  };
}
