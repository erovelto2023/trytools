import type { DesignSpec } from "../word-search/types";
import type { CryptogramPuzzle } from "./types";
import { pageSizeFor } from "../word-search/layout";
import { wrapClueText } from "../crossword/layout";

export type Rect = { x: number; y: number; w: number; h: number };

export type CryptogramCell = {
  /** The plain character, used directly for digits and punctuation. */
  char: string;
  /** The printed symbol, or null for digits and punctuation. */
  cipher: string | null;
  /** This letter is given to the solver. */
  given: boolean;
  x: number;
  /** Baseline of the cipher symbol. */
  y: number;
  box: Rect | null;
};

export type CryptogramKeyEntry = {
  letter: string;
  symbol: string;
  x: number;
  y: number;
};

export type CryptogramLayout = {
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
  cellW: number;
  cellGap: number;
  cipherFont: number;
  boxH: number;
  cells: CryptogramCell[];
  lineCount: number;
  /** The decoded message, only on the answer key. */
  phrase: Rect | null;
  phraseFontSize: number;
  keyLabel: Rect | null;
  key: { rect: Rect; fontSize: number; columns: number; entries: CryptogramKeyEntry[] } | null;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const ENTRY_FONT = 0.26;
const MIN_FONT = 0.07;

type CellText = { char: string; cipher: string | null; given: boolean };

function tokenize(puzzle: CryptogramPuzzle): CellText[][] {
  const given = new Set(puzzle.spec.giveAway.split(""));
  const tokens: CellText[][] = [];
  let current: CellText[] = [];
  for (const char of puzzle.phrase) {
    if (char === " ") {
      if (current.length) tokens.push(current);
      current = [];
      continue;
    }
    current.push({
      char,
      cipher: /[A-Z]/.test(char) ? puzzle.cipher[char] ?? null : null,
      given: given.has(char),
    });
  }
  if (current.length) tokens.push(current);
  return tokens;
}

function wrapTokens(tokens: CellText[][], cellW: number, cellGap: number, spaceW: number, contentW: number) {
  const wordWidth = (cells: CellText[]) => cells.length * cellW + Math.max(0, cells.length - 1) * cellGap;
  const maxCells = Math.max(1, Math.floor((contentW + cellGap) / (cellW + cellGap)));
  const lines: CellText[][][] = [];
  let line: CellText[][] = [];
  let width = 0;

  const pushLine = () => {
    if (line.length) lines.push(line);
    line = [];
    width = 0;
  };

  tokens.forEach((token) => {
    let remaining = token;
    while (remaining.length) {
      const chunk = remaining.slice(0, maxCells);
      remaining = remaining.slice(maxCells);
      const widthOfChunk = wordWidth(chunk);
      if (line.length && width + spaceW + widthOfChunk > contentW + 0.001) pushLine();
      if (line.length) width += spaceW;
      line.push(chunk);
      width += widthOfChunk;
      if (remaining.length) pushLine();
    }
  });
  pushLine();
  return lines;
}

const wordWidth = (cells: CellText[], cellW: number, cellGap: number) =>
  cells.length * cellW + Math.max(0, cells.length - 1) * cellGap;

export function cryptogramLayout(
  puzzle: CryptogramPuzzle,
  design: DesignSpec,
  titleText: string,
  subtitleText: string,
  solution = false
): CryptogramLayout {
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
  const titleLines = Math.min(3, wrapClueText(titleText || "Cryptogram", titleChars).length);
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

  const tokens = tokenize(puzzle);

  if (solution) {
    const phraseFontSize = clamp(titleFontSize * 0.42, 0.1, 0.16);
    const chars = Math.max(16, Math.floor(contentW / (phraseFontSize * 0.5)));
    const lines = wrapClueText(puzzle.phrase || "—", chars);
    const phrase: Rect = { x: margin, y: cursor, w: contentW, h: lines.length * phraseFontSize * 1.5 };
    cursor += phrase.h + 0.25;

    const keyFontSize = clamp(pageW * 0.024, 0.065, 0.12);
    const columns = 7;
    const colW = contentW / columns;
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const rows = Math.ceil(alphabet.length / columns);
    const keyLabel: Rect = { x: margin, y: cursor, w: contentW, h: keyFontSize * 1.4 };
    const keyTop = cursor + keyFontSize * 1.8;
    const entries: CryptogramKeyEntry[] = alphabet.map((letter, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      return {
        letter,
        symbol: puzzle.cipher[letter] ?? letter,
        x: margin + column * colW + colW / 2,
        y: keyTop + row * keyFontSize * 1.7 + keyFontSize * 0.9,
      };
    });
    const keyHeight = rows * keyFontSize * 1.7;
    const key = { rect: { x: margin, y: keyTop, w: contentW, h: keyHeight }, fontSize: keyFontSize, columns, entries };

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
      font: 0,
      cellW: 0,
      cellGap: 0,
      cipherFont: 0,
      boxH: 0,
      cells: [],
      lineCount: 0,
      phrase,
      phraseFontSize,
      keyLabel,
      key,
    };
  }

  const availableHeight = Math.max(1.8, footerY - 0.12 - cursor);

  let font = MIN_FONT;
  let cellW = 0;
  let cellGap = 0;
  let cipherFont = 0;
  let boxH = 0;
  let lineGap = 0;
  let lineH = 0;
  let wrapped: CellText[][][] = [];

  for (let candidate = ENTRY_FONT; candidate >= MIN_FONT; candidate -= 0.005) {
    const cCellW = candidate * 1.4;
    const cGap = candidate * 0.32;
    const cSpace = cCellW * 0.75;
    const cCipherFont = candidate * 0.66;
    const cBoxH = candidate * 0.72;
    const cLineGap = candidate * 0.55;
    const cLineH = cCipherFont * 1.15 + 0.02 + cBoxH;
    const lines = wrapTokens(tokens, cCellW, cGap, cSpace, contentW);
    const total = lines.length > 0 ? lines.length * cLineH + (lines.length - 1) * cLineGap : 0;

    font = candidate;
    cellW = cCellW;
    cellGap = cGap;
    cipherFont = cCipherFont;
    boxH = cBoxH;
    lineGap = cLineGap;
    lineH = cLineH;
    wrapped = lines;

    if (total <= availableHeight) break;
  }

  const spaceW = cellW * 0.75;
  const boxW = Math.max(0.04, cellW - cellGap);
  const cells: CryptogramCell[] = [];

  wrapped.forEach((words, lineIndex) => {
    let lineWidth = 0;
    words.forEach((word, wordIndex) => {
      lineWidth += wordWidth(word, cellW, cellGap) + (wordIndex > 0 ? spaceW : 0);
    });
    let x = margin + (contentW - lineWidth) / 2;
    const top = cursor + lineIndex * (lineH + lineGap);

    words.forEach((word) => {
      word.forEach((cell, cellIndex) => {
        const cellX = x + cellIndex * (cellW + cellGap);
        cells.push({
          ...cell,
          x: cellX,
          y: top + cipherFont * 0.88,
          box: cell.cipher
            ? { x: cellX, y: top + cipherFont * 1.14 + 0.02, w: boxW, h: boxH }
            : null,
        });
      });
      x += wordWidth(word, cellW, cellGap) + spaceW;
    });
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
    footerY,
    font,
    cellW,
    cellGap,
    cipherFont,
    boxH,
    cells,
    lineCount: wrapped.length,
    phrase: null,
    phraseFontSize: 0,
    keyLabel: null,
    key: null,
  };
}
