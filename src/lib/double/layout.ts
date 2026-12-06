import type { DesignSpec } from "../word-search/types";
import type { DoublePuzzle } from "./types";
import { pageSizeFor } from "../word-search/layout";
import { wrapClueText } from "../crossword/layout";
import { keyIndex } from "./generator";

export type Rect = { x: number; y: number; w: number; h: number };

export type DoubleEntry = {
  index: number;
  word: DoublePuzzle["words"][number];
  x: number;
  y: number;
  w: number;
  h: number;
  wordFontSize: number;
  clueFontSize: number;
  clueLines: string[];
  /** Position of the circled letter in the scrambled word. */
  keyIndex: number;
  /** Position of the circled letter in the solved answer. */
  answerKeyIndex: number;
};

export type PhraseBlank = {
  x: number;
  y: number;
  size: number;
  number: number;
  letter: string;
  source: string | null;
};

export type PhraseLayout = {
  rect: Rect;
  headingSize: number;
  boxSize: number;
  numberSize: number;
  rows: { y: number; blanks: PhraseBlank[] }[];
};

export type DoubleLayout = {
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
  wordsArea: Rect;
  entries: DoubleEntry[];
  phrase: PhraseLayout | null;
  footerY: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

type PhraseShape = {
  headingSize: number;
  headingHeight: number;
  boxSize: number;
  numberSize: number;
  rows: { y: number; blanks: PhraseBlank[] }[];
  height: number;
};

function buildPhraseShape(puzzle: DoublePuzzle, contentW: number, pageW: number): PhraseShape | null {
  const groups = puzzle.phrase;
  const total = groups.reduce((sum, group) => sum + group.length, 0);
  if (total === 0) return null;

  const boxSize = clamp(contentW / Math.max(13, Math.min(20, total + 2)), 0.2, 0.34);
  const boxGap = boxSize * 0.18;
  const wordGap = boxSize * 0.6;
  const numberSize = boxSize * 0.32;
  const headingSize = clamp(pageW * 0.024, 0.075, 0.13);
  const headingHeight = headingSize * 1.85;
  const rowHeight = boxSize * 1.45;

  const rows: { y: number; blanks: PhraseBlank[] }[] = [];
  let x = 0;
  let rowY = headingHeight;
  let row: PhraseBlank[] = [];

  for (const group of groups) {
    const groupWidth = group.length * boxSize + Math.max(0, group.length - 1) * boxGap;
    if (row.length > 0 && x + groupWidth > contentW + 0.001) {
      rows.push({ y: rowY, blanks: row });
      rowY += rowHeight;
      x = 0;
      row = [];
    }
    group.forEach((letter, index) => {
      row.push({
        x: x + index * (boxSize + boxGap),
        y: rowY,
        size: boxSize,
        number: letter.number,
        letter: letter.letter,
        source: letter.source,
      });
    });
    x += groupWidth + wordGap;
  }
  if (row.length > 0) rows.push({ y: rowY, blanks: row });

  const height = headingHeight + rows.length * rowHeight;

  return { headingSize, headingHeight, boxSize, numberSize, rows, height };
}

export function doubleLayout(
  puzzle: DoublePuzzle,
  design: DesignSpec,
  titleText: string,
  subtitleText: string
): DoubleLayout {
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
  const titleLines = Math.min(3, wrapClueText(titleText || "Double Puzzle", titleChars).length);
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

  const phraseShape = buildPhraseShape(puzzle, contentW, pageW);
  const phraseHeight = phraseShape?.height ?? 0;
  const phraseTop = footerY - 0.18 - phraseHeight;

  const phrase: PhraseLayout | null = phraseShape
    ? {
        rect: { x: margin, y: phraseTop, w: contentW, h: phraseHeight },
        headingSize: phraseShape.headingSize,
        boxSize: phraseShape.boxSize,
        numberSize: phraseShape.numberSize,
        rows: phraseShape.rows.map((row) => ({
          y: row.y + phraseTop,
          blanks: row.blanks.map((blank) => ({ ...blank, x: blank.x + margin, y: blank.y + phraseTop })),
        })),
      }
    : null;

  const areaTop = cursor;
  const areaBottom = (phrase ? phraseTop : footerY) - 0.2;
  const wordsArea: Rect = { x: margin, y: areaTop, w: contentW, h: Math.max(0.5, areaBottom - areaTop) };

  const count = puzzle.words.length;
  const columns = count <= 5 ? 1 : count <= 12 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(count / columns));
  const rowHeight = clamp(wordsArea.h / rows, 0.3, 1.1);
  const columnWidth = contentW / columns;
  const wordFontSize = clamp(rowHeight * 0.3, 0.1, 0.24);
  const clueFontSize = clamp(wordFontSize * 0.55, 0.055, 0.13);
  const maxClueLines = Math.max(0, Math.floor((rowHeight - wordFontSize * 1.75) / (clueFontSize * 1.3)));
  const clueChars = Math.max(10, Math.floor((columnWidth - 0.14) / (clueFontSize * 0.5)));

  const entries: DoubleEntry[] = puzzle.words.map((word, index) => {
    const column = Math.floor(index / rows);
    const row = index % rows;
    const x = margin + column * columnWidth;
    const y = areaTop + row * rowHeight;
    const clueLines =
      maxClueLines > 0 && word.clue ? wrapClueText(word.clue, clueChars).slice(0, maxClueLines) : [];

    return {
      index,
      word,
      x,
      y,
      w: columnWidth - 0.14,
      h: rowHeight,
      wordFontSize,
      clueFontSize,
      clueLines,
      keyIndex: keyIndex(word.scrambled, word.keyLetter),
      answerKeyIndex: keyIndex(word.answer, word.keyLetter),
    };
  });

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
    wordsArea,
    entries,
    phrase,
    footerY,
  };
}
