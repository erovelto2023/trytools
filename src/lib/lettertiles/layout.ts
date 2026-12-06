import type { DesignSpec } from "../word-search/types";
import type { LetterTilesPuzzle } from "./types";
import { pageSizeFor } from "../word-search/layout";
import { wrapClueText } from "../crossword/layout";

export type Rect = { x: number; y: number; w: number; h: number };

export type LetterTilesLayout = {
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
  font: number;
  charW: number;
  padX: number;
  gap: number;
  tileW: number;
  tileH: number;
  columns: number;
  /** One box per printed tile, in printing order. */
  tiles: Rect[];
  /** One empty box per tile, for the solver's answer. */
  answerTiles: Rect[] | null;
  answerCaption: Rect | null;
  answerCaptionFontSize: number;
  /** The completed message, only on the answer key. */
  phrase: Rect | null;
  phraseFontSize: number;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const ENTRY_FONT = 0.32;
const MIN_FONT = 0.08;

export function letterTilesLayout(
  puzzle: LetterTilesPuzzle,
  design: DesignSpec,
  titleText: string,
  subtitleText: string,
  solution = false
): LetterTilesLayout {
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
  const titleLines = Math.min(3, wrapClueText(titleText || "Letter Tiles", titleChars).length);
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
  if (instructions) cursor += instructions.h + 0.1;

  const count = puzzle.tiles.length;
  const tileSize = Math.max(2, puzzle.spec.tileSize);
  const availableHeight = Math.max(1.8, footerY - 0.12 - cursor);
  const phraseFontSize = clamp(titleFontSize * 0.42, 0.1, 0.16);
  const answerCaptionFontSize = instructionFontSize * 0.9;

  let font = MIN_FONT;
  let charW = font * 0.62;
  let padX = font * 0.32;
  let gap = font * 0.72;
  let tileW = tileSize * charW + padX * 2;
  let tileH = font * 1.55 + padX * 1.2;
  let columns = 1;
  let rows = 0;

  for (let candidate = ENTRY_FONT; candidate >= MIN_FONT; candidate -= 0.01) {
    const cChar = candidate * 0.62;
    const cPad = candidate * 0.32;
    const cGap = candidate * 0.72;
    const cTileW = tileSize * cChar + cPad * 2;
    const cTileH = candidate * 1.55 + cPad * 1.2;
    const cColumns = Math.max(1, Math.floor((contentW + cGap) / (cTileW + cGap)));
    const cRows = count > 0 ? Math.ceil(count / cColumns) : 0;
    const bankH = cRows > 0 ? cRows * cTileH + (cRows - 1) * cGap : 0;
    const bankW = cColumns * cTileW + Math.max(0, cColumns - 1) * cGap;

    const answerH =
      !solution && puzzle.spec.showAnswerArea && count > 0
        ? cGap * 1.6 + answerCaptionFontSize * 1.35 + bankH
        : 0;
    const phraseChars = Math.max(16, Math.floor(contentW / (phraseFontSize * 0.5)));
    const phraseH =
      solution && puzzle.phrase
        ? wrapClueText(puzzle.phrase, phraseChars).length * phraseFontSize * 1.5 + 0.08
        : 0;

    font = candidate;
    charW = cChar;
    padX = cPad;
    gap = cGap;
    tileW = cTileW;
    tileH = cTileH;
    columns = cColumns;
    rows = cRows;

    const fits = bankH + answerH + phraseH <= availableHeight && bankW <= contentW + 0.01;
    if (fits) break;
  }

  const countPerRow = columns;
  const gridW = countPerRow * tileW + Math.max(0, countPerRow - 1) * gap;
  const startX = margin + (contentW - gridW) / 2;
  const rowsUsed = count > 0 ? Math.ceil(count / countPerRow) : 0;

  const tiles: Rect[] = [];
  for (let index = 0; index < count; index += 1) {
    const row = Math.floor(index / countPerRow);
    const column = index % countPerRow;
    tiles.push({
      x: startX + column * (tileW + gap),
      y: cursor + row * (tileH + gap),
      w: tileW,
      h: tileH,
    });
  }

  const bankH = rowsUsed > 0 ? rowsUsed * tileH + (rowsUsed - 1) * gap : 0;
  let answerTiles: Rect[] | null = null;
  let answerCaption: Rect | null = null;

  if (!solution && puzzle.spec.showAnswerArea && count > 0) {
    const captionY = cursor + bankH + gap * 1.6;
    answerCaption = { x: margin, y: captionY, w: contentW, h: answerCaptionFontSize * 1.35 };
    const answerTop = captionY + answerCaptionFontSize * 1.35 + 0.02;
    answerTiles = tiles.map((rect) => ({
      x: rect.x,
      y: answerTop + (rect.y - cursor),
      w: rect.w,
      h: rect.h,
    }));
    cursor = answerTop + bankH;
  } else {
    cursor += bankH;
  }

  let phrase: Rect | null = null;
  if (solution && puzzle.phrase) {
    const phraseChars = Math.max(16, Math.floor(contentW / (phraseFontSize * 0.5)));
    const lines = wrapClueText(puzzle.phrase, phraseChars).length;
    const height = lines * phraseFontSize * 1.5;
    phrase = { x: margin, y: cursor + gap * 1.2, w: contentW, h: height };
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
    font,
    charW,
    padX,
    gap,
    tileW,
    tileH,
    columns: countPerRow,
    tiles,
    answerTiles,
    answerCaption,
    answerCaptionFontSize,
    phrase,
    phraseFontSize,
  };
}
