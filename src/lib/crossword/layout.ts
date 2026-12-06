import type { DesignSpec } from "../word-search/types";
import type { CrosswordPuzzle } from "./types";
import { pageSizeFor } from "../word-search/layout";

export type Rect = { x: number; y: number; w: number; h: number };

export type ClueEntry = {
  number: number;
  answer: string;
  clue: string;
  lines: string[];
};

export type CrosswordLayout = {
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
  grid: Rect;
  cell: number;
  clues: { across: Rect; down: Rect } | null;
  clueFontSize: number;
  clueHeadingSize: number;
  clueLineHeight: number;
  across: ClueEntry[];
  down: ClueEntry[];
  footerY: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Greedy word wrap; long words are hard-split so nothing ever overflows. */
export function wrapClueText(text: string, maxChars: number): string[] {
  const limit = Math.max(6, Math.floor(maxChars));
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    let piece = word;
    while (piece.length > limit) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(piece.slice(0, limit));
      piece = piece.slice(limit);
    }
    if (!line) line = piece;
    else if (line.length + 1 + piece.length <= limit) line = `${line} ${piece}`;
    else {
      lines.push(line);
      line = piece;
    }
  }

  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function buildEntries(
  puzzle: CrosswordPuzzle,
  direction: "across" | "down",
  maxChars: number
): ClueEntry[] {
  return puzzle.placements
    .filter((placement) => placement.direction === direction)
    .map((placement) => {
      const label = placement.clue || "___";
      const text = `${placement.number}. ${label} (${placement.answer.length})`;
      return {
        number: placement.number,
        answer: placement.answer,
        clue: placement.clue,
        lines: wrapClueText(text, maxChars),
      };
    });
}

function entriesHeight(entries: ClueEntry[], headingSize: number, lineHeight: number, gap: number): number {
  return (
    headingSize * 1.7 +
    entries.reduce((total, entry) => total + entry.lines.length * lineHeight + gap, 0)
  );
}

export function crosswordLayout(
  puzzle: CrosswordPuzzle,
  design: DesignSpec,
  titleText: string,
  subtitleText: string
): CrosswordLayout {
  const { width: pageW, height: pageH } = pageSizeFor(design);
  const margin = clamp(Math.min(pageW, pageH) * 0.072, 0.26, 0.7);
  const contentW = pageW - margin * 2;
  const footerY = pageH - margin * 0.5;
  let cursor = margin;

  const headerHeight = design.headerImage ? clamp(design.headerImageHeight, 0.5, 2.2) : 0;
  const header: Rect | null = headerHeight
    ? { x: margin, y: cursor, w: contentW, h: headerHeight }
    : null;
  if (header) cursor += headerHeight + 0.14;

  const titleFontSize = clamp(pageW * 0.05, 0.16, 0.44) * (design.titleScale || 1);
  const titleChars = Math.max(10, Math.floor(contentW / (titleFontSize * 0.55)));
  const titleLines = Math.min(3, wrapClueText(titleText || "Crossword", titleChars).length);
  const titleHeight = titleLines * titleFontSize * 1.18;
  const title: Rect = { x: margin, y: cursor, w: contentW, h: titleHeight };
  cursor += titleHeight + 0.06;

  const subtitleFontSize = titleFontSize * 0.52;
  const subtitle: Rect | null = subtitleText.trim()
    ? { x: margin, y: cursor, w: contentW, h: subtitleFontSize * 1.35 }
    : null;
  if (subtitle) cursor += subtitleFontSize * 1.35 + 0.05;

  const instructionFontSize = clamp(pageW * 0.026, 0.07, 0.13);
  const instructions: Rect | null = design.showInstructions
    ? { x: margin, y: cursor, w: contentW, h: instructionFontSize * 1.45 * 2 }
    : null;
  if (instructions) cursor += instructions.h + 0.08;

  const rows = Math.max(1, puzzle.rows);
  const cols = Math.max(1, puzzle.cols);
  const areaTop = cursor;
  const areaH = Math.max(1.1, footerY - 0.25 - areaTop);
  const clueCount = puzzle.placements.length;
  const showClues = design.showWordList && clueCount > 0;

  const gap = 0.18;
  const clueShare = clamp(0.3 + clueCount * 0.006, 0.34, 0.55);
  const clueHeight = showClues ? areaH * clueShare : 0;
  const gridAreaH = areaH - clueHeight - (showClues ? gap : 0);

  const cell = Math.max(0.08, Math.min(contentW / cols, gridAreaH / rows));
  const gridW = cell * cols;
  const gridH = cell * rows;
  const grid: Rect = {
    x: margin + (contentW - gridW) / 2,
    y: areaTop + Math.max(0, (gridAreaH - gridH) / 2),
    w: gridW,
    h: gridH,
  };

  let clues: CrosswordLayout["clues"] = null;
  let clueFontSize = 0;
  let clueHeadingSize = 0;
  let clueLineHeight = 0;
  let across: ClueEntry[] = [];
  let down: ClueEntry[] = [];

  if (showClues) {
    const colW = (contentW - 0.28) / 2;
    const top = areaTop + gridAreaH + gap;

    for (let size = clamp(pageW * 0.027, 0.085, 0.14); size >= 0.055; size -= 0.004) {
      const headingSize = size * 1.25;
      const lineHeight = size * 1.34;
      const maxChars = Math.floor(colW / (size * 0.52));
      const acrossEntries = buildEntries(puzzle, "across", maxChars);
      const downEntries = buildEntries(puzzle, "down", maxChars);
      const fits =
        entriesHeight(acrossEntries, headingSize, lineHeight, size * 0.34) <= clueHeight &&
        entriesHeight(downEntries, headingSize, lineHeight, size * 0.34) <= clueHeight;

      clueFontSize = size;
      clueHeadingSize = headingSize;
      clueLineHeight = lineHeight;
      across = acrossEntries;
      down = downEntries;
      if (fits) break;
    }

    clues = {
      across: { x: margin, y: top, w: colW, h: clueHeight },
      down: { x: margin + colW + 0.28, y: top, w: colW, h: clueHeight },
    };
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
    grid,
    cell,
    clues,
    clueFontSize,
    clueHeadingSize,
    clueLineHeight,
    across,
    down,
    footerY,
  };
}
