import type { DesignSpec } from "./types";
import { presetFor } from "./presets";

export type Rect = { x: number; y: number; w: number; h: number };

export type PageLayout = {
  pageW: number;
  pageH: number;
  margin: number;
  contentW: number;
  header: Rect | null;
  title: Rect | null;
  subtitle: Rect | null;
  instructions: Rect | null;
  /** Area the square grid is centred inside. */
  gridArea: Rect;
  /** The drawn grid itself (square cells). */
  grid: Rect;
  cell: number;
  wordList: Rect | null;
  /** Line above the word list — used for the mystery words note. */
  wordListNote: Rect | null;
  wordListColumns: number;
  wordListFontSize: number;
  footer: Rect | null;
  titleFontSize: number;
  subtitleFontSize: number;
};

export type LayoutArgs = {
  design: DesignSpec;
  rows: number;
  cols: number;
  words: string[];
  title: string;
  subtitle: string;
  /** Reserve a line above the word list (mystery words note). */
  listNote?: boolean;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function pageSizeFor(design: DesignSpec) {
  const preset = presetFor(design.pagePreset);
  return {
    width: design.landscape ? preset.height : preset.width,
    height: design.landscape ? preset.width : preset.height,
  };
}

/** Everything is measured in inches so the PDF and the on-screen preview agree. */
export function layoutFor({ design, rows, cols, words, title, subtitle, listNote = false }: LayoutArgs): PageLayout {
  const { width: pageW, height: pageH } = pageSizeFor(design);
  const margin = clamp(Math.min(pageW, pageH) * 0.072, 0.26, 0.65);
  const contentW = pageW - margin * 2;
  const gap = clamp(pageH * 0.014, 0.06, 0.18);

  let cursor = margin;

  let header: Rect | null = null;
  if (design.headerImage) {
    const headerHeight = clamp(design.headerImageHeight, 0.4, pageH * 0.24);
    header = { x: margin, y: cursor, w: contentW, h: headerHeight };
    cursor += headerHeight + gap;
  }

  const titleFontSize = clamp(pageW * 0.072, 0.15, 0.52) * clamp(design.titleScale, 0.7, 1.6);
  const fittedTitle = (title || "").trim();
  let titleRect: Rect | null = null;
  if (fittedTitle) {
    const charsPerLine = Math.max(6, contentW / (titleFontSize * 0.58));
    const lines = clamp(Math.ceil(fittedTitle.length / charsPerLine), 1, 3);
    const height = titleFontSize * 1.18 * lines;
    titleRect = { x: margin, y: cursor, w: contentW, h: height };
    cursor += height + gap * 0.5;
  }

  const subtitleFontSize = titleFontSize * 0.44;
  const fittedSubtitle = (subtitle || "").trim();
  let subtitleRect: Rect | null = null;
  if (fittedSubtitle) {
    const charsPerLine = Math.max(8, contentW / (subtitleFontSize * 0.62));
    const lines = clamp(Math.ceil(fittedSubtitle.length / charsPerLine), 1, 2);
    const height = subtitleFontSize * 1.3 * lines;
    subtitleRect = { x: margin, y: cursor, w: contentW, h: height };
    cursor += height + gap * 0.4;
  }

  const instructionsFontSize = clamp(pageW * 0.026, 0.07, 0.13);
  let instructionsRect: Rect | null = null;
  const instructions = design.showInstructions ? design.instructionsText.trim() : "";
  if (instructions) {
    const charsPerLine = Math.max(20, contentW / (instructionsFontSize * 0.58));
    const lines = clamp(Math.ceil(instructions.length / charsPerLine), 1, 3);
    const height = instructionsFontSize * 1.35 * lines + gap * 0.3;
    instructionsRect = { x: margin, y: cursor, w: contentW, h: height };
    cursor += height + gap * 0.4;
  }

  const footerHeight = design.footerText || design.pageNumbers ? clamp(pageH * 0.034, 0.2, 0.4) : 0;
  const footer: Rect | null = footerHeight
    ? { x: margin, y: pageH - margin - footerHeight, w: contentW, h: footerHeight }
    : null;

  const listWords = design.showWordList ? words.filter(Boolean) : [];
  const baseFontSize = clamp(pageW * 0.031, 0.075, 0.15);
  const longest = listWords.reduce((max, word) => Math.max(max, word.length), 1);
  const wordWidth = longest * baseFontSize * 0.66 + 0.22;
  const autoColumns = clamp(Math.floor(contentW / Math.max(0.9, wordWidth)), 1, 4);
  const wordListColumns = design.wordListColumns > 0 ? clamp(design.wordListColumns, 1, 4) : autoColumns;
  const bottom = footer ? footer.y - gap * 0.5 : pageH - margin;

  // The word list always keeps a usable grid above it: shrink the list type
  // until the words fit, rather than letting the list grow into the puzzle.
  const maxListHeight = Math.max(0.7, bottom - cursor - Math.min(1.35, pageH * 0.22));
  const noteFontSize = clamp(pageW * 0.026, 0.07, 0.13);
  let wordListFontSize = baseFontSize;
  let listHeight = 0;
  let noteHeight = 0;
  if (listWords.length > 0) {
    const rowsUsed = Math.ceil(listWords.length / wordListColumns);
    for (let step = 0; step < 24; step += 1) {
      const size = Math.max(0.06, baseFontSize - step * 0.004);
      const note = listNote ? noteFontSize * 1.9 : 0;
      const height = rowsUsed * size * 1.85 + note + gap * 1.6;
      wordListFontSize = size;
      noteHeight = note;
      listHeight = height;
      if (height <= maxListHeight || size <= 0.06) break;
    }
    listHeight = Math.min(listHeight, Math.max(maxListHeight, 0.7));
  }

  let wordList: Rect | null = null;
  let wordListNote: Rect | null = null;
  if (listWords.length > 0) {
    wordList = {
      x: margin,
      y: bottom - listHeight,
      w: contentW,
      h: listHeight,
    };
    if (listNote) {
      wordListNote = {
        x: margin,
        y: listHeight > noteHeight ? wordList.y + gap * 0.6 : wordList.y,
        w: contentW,
        h: noteHeight || noteFontSize * 1.9,
      };
    }
  }

  const gridBottom = wordList ? wordList.y - gap : footer ? footer.y - gap : pageH - margin;
  const gridArea: Rect = {
    x: margin,
    y: cursor,
    w: contentW,
    h: Math.max(0.8, gridBottom - cursor),
  };

  const cell = Math.max(
    0.02,
    Math.min(gridArea.w / Math.max(1, cols), gridArea.h / Math.max(1, rows)) * 0.985
  );
  const gridW = cell * cols;
  const gridH = cell * rows;

  return {
    pageW,
    pageH,
    margin,
    contentW,
    header,
    title: titleRect,
    subtitle: subtitleRect,
    instructions: instructionsRect,
    gridArea,
    grid: {
      x: gridArea.x + (gridArea.w - gridW) / 2,
      y: gridArea.y + (gridArea.h - gridH) / 2,
      w: gridW,
      h: gridH,
    },
    cell,
    wordList,
    wordListNote,
    wordListColumns,
    wordListFontSize,
    footer,
    titleFontSize,
    subtitleFontSize,
  };
}

export function letterFor(letter: string, design: DesignSpec): string {
  return design.letterCase === "lower" ? letter.toLowerCase() : letter.toUpperCase();
}
