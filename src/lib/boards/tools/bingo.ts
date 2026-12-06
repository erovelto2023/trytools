import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, cellText, clamp, finishBoardPages, gridCell, parseLines, shuffle, boardRandom, type Rect } from "../layout";

export type BingoCell = { label: string; free: boolean };

export function bingoBoardCells(spec: { lines: string; option: string; seed: number }, boardIndex: number): { cells: BingoCell[]; warning?: string } {
  const size = spec.option === "3" ? 3 : spec.option === "4" ? 4 : 5;
  const total = size * size;
  const freeIndex = size % 2 === 1 ? Math.floor(total / 2) : -1;
  const needed = total - (freeIndex >= 0 ? 1 : 0);
  const random = boardRandom(spec.seed + boardIndex * 977 + 13);

  let pool: string[];
  if (spec.option === "numbers") {
    pool = shuffle(Array.from({ length: 75 }, (_, index) => String(index + 1)), random).slice(0, needed);
  } else {
    const entries = parseLines(spec.lines, 120);
    pool = shuffle(entries, random).slice(0, needed);
    while (pool.length < needed) pool.push("");
  }

  const cells: BingoCell[] = [];
  let cursor = 0;
  for (let index = 0; index < total; index += 1) {
    if (index === freeIndex) cells.push({ label: "FREE", free: true });
    else cells.push({ label: pool[cursor++] ?? "", free: false });
  }
  return {
    cells,
    warning:
      spec.option !== "numbers" && parseLines(spec.lines, 120).length < needed
        ? `A ${size}×${size} board needs ${needed} entries; empty spaces were left.`
        : undefined,
  };
}

export function bingoSheet(spec: { title: string; subtitle: string; text: string; lines: string; option: string; seed: number }, design: DesignSpec, boardIndexes: number[]) {
  const { page, content } = boardPage(design, {
    title: spec.title || "Bingo night",
    subtitle: spec.subtitle || "Five in a row wins",
    rules: spec.text || "Call a square. Mark it. The first player to complete a row, column or diagonal calls bingo.",
    eyebrow: "Bingo board",
  });
  const size = spec.option === "3" ? 3 : spec.option === "4" ? 4 : 5;
  const landscape = page.pageW > page.pageH;
  const columns = landscape ? 2 : 1;
  const gap = 0.18;
  // Always size cards for a two-slot page so a final odd card prints at the
  // same size as the rest of the set, then centre it in the free space.
  const cellW = (content.w - gap * (columns - 1)) / columns;
  const cellH = (content.h - gap) / 2;
  const boardSize = Math.min(cellW, cellH);
  const usedColumns = Math.min(boardIndexes.length, columns);
  const usedRows = Math.ceil(boardIndexes.length / columns);
  const offsetX = usedColumns === 1 ? (content.w - boardSize) / 2 : 0;
  const offsetY = usedRows === 1 ? (content.h - boardSize) / 2 : 0;

  boardIndexes.forEach((boardIndex, position) => {
    const col = position % columns;
    const row = Math.floor(position / columns);
    const x = content.x + offsetX + col * (cellW + gap) + (cellW - boardSize) / 2;
    const y = content.y + offsetY + row * (cellH + gap) + (cellH - boardSize) / 2;
    const boardRect: Rect = { x, y, w: boardSize, h: boardSize };
    const { cells } = bingoBoardCells(spec, boardIndex);
    const headerH = size === 5 ? boardSize * 0.09 : 0;
    const grid: Rect = { x: boardRect.x, y: boardRect.y + headerH, w: boardRect.w, h: boardRect.h - headerH };

    page.ops.push({ kind: "rect", x: boardRect.x, y: boardRect.y, w: boardRect.w, h: boardRect.h, fill: "white", stroke: "ink", width: 0.012, rx: 0.08 });
    if (headerH) {
      const letters = ["B", "I", "N", "G", "O"];
      letters.forEach((letter, index) => {
        const cell = gridCell({ x: boardRect.x, y: boardRect.y, w: boardRect.w, h: headerH }, 1, 5, 0, index);
        page.ops.push({ kind: "rect", x: cell.x, y: cell.y, w: cell.w, h: cell.h, fill: "accent" });
        page.ops.push({ kind: "text", x: cell.x + cell.w / 2, y: cell.y + cell.h * 0.72, text: letter, size: headerH * 0.6, align: "center", bold: true, tone: "white" });
      });
    }

    for (let rowIndex = 0; rowIndex < size; rowIndex += 1) {
      for (let colIndex = 0; colIndex < size; colIndex += 1) {
        const cell = gridCell(grid, size, size, rowIndex, colIndex);
        const value = cells[rowIndex * size + colIndex];
        page.ops.push({ kind: "rect", x: cell.x, y: cell.y, w: cell.w, h: cell.h, fill: value?.free ? "panel" : "none", stroke: "ink", width: 0.008 });
        if (value?.free) {
          cellText(page.ops, "FREE", cell, design, { max: Math.min(cell.w, cell.h) * 0.2, min: 0.06, bold: true, tone: "accent", pad: 0.04 });
        } else if (value?.label) {
          cellText(page.ops, value.label, cell, design, { max: Math.min(cell.w, cell.h) * 0.18, min: 0.05, tone: "ink", pad: 0.05 });
        }
      }
    }

    page.ops.push({ kind: "text", x: boardRect.x + 0.04, y: boardRect.y - 0.06, text: `Card ${boardIndex + 1}`, size: 0.065, tone: "soft" });
  });

  return page;
}

export const bingoBoard = {
  slug: "bingo-board-maker",
  randomize: true,
  tagline: "5×5 bingo cards from your own word or number list.",
  instructions: "One entry per line. Each card is shuffled separately, so a table of players never gets the same board. Use numbers for a classic 1–75 bingo, or words for a custom party or classroom game.",
  fields: [
    { key: "lines", label: "Squares", placeholder: "Pizza\nTacos\nSushi\n…", hint: "One per line. A 5×5 board needs 24 entries plus the free centre.", rows: 9 },
    { key: "text", label: "Rules line", placeholder: "Call a square. Mark it. Five in a row wins.", rows: 2 },
    { key: "option", label: "Square set", options: [{ value: "5", label: "Words · 5×5" }, { value: "4", label: "Words · 4×4" }, { value: "3", label: "Words · 3×3" }, { value: "numbers", label: "Numbers · 1–75" }] },
    { key: "number", label: "Bingo cards", min: 1, max: 8, hint: "Printed two per page." },
  ],
  defaults: {
    title: "Bingo night",
    subtitle: "Five in a row wins",
    lines: "Pizza\nTacos\nSushi\nPasta\nBurgers\nSalad\nIce cream\nCoffee\nTea\nLemonade\nPopcorn\nNachos\nFries\nCake\nCookies\nSoup\nSandwich\nPancakes\nWaffles\nDonuts\nSmoothie\nMilkshake\nFruit\nCheese",
    text: "Call a square. Mark it. The first player to complete a row, column or diagonal calls bingo.",
    option: "5",
    number: 2,
  },
  build(spec: { title: string; subtitle: string; text: string; lines: string; option: string; seed: number; number: number }, design: DesignSpec) {
    const count = clamp(Math.round(spec.number) || 2, 1, 8);
    const size = spec.option === "3" ? 3 : spec.option === "4" ? 4 : 5;
    const needed = size * size - (size % 2 === 1 ? 1 : 0);
    const warning = spec.option === "numbers" ? undefined : parseLines(spec.lines, 120).length < needed ? `A ${size}×${size} board needs ${needed} entries; empty squares were left.` : undefined;
    const sheets: BoardSheet[] = [];
    for (let index = 0; index < count; index += 2) {
      sheets.push(bingoSheet(spec, design, [index, ...(index + 1 < count ? [index + 1] : [])]));
    }
    return {
      sheets: finishBoardPages(sheets, design),
      stats: [
        { label: "Cards", value: count },
        { label: "Squares", value: `${size} × ${size}` },
        { label: "Pages", value: sheets.length },
      ],
      warning,
    };
  },
} satisfies BoardToolConfig;
