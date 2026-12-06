import type { FallenCell, FallenCellKind, FallenPile, FallenPuzzle, FallenSpec } from "./types";
import { MAX_COLUMNS, MIN_COLUMNS, defaultColumns, longestWord, normalizeFallenPhrase, wrapFallenPhrase } from "./presets";

export { wrapFallenPhrase } from "./presets";
import { mulberry32 } from "../word-search/generator";

function classify(char: string): FallenCellKind {
  if (!char) return "empty";
  if (/[A-Z0-9]/.test(char)) return "letter";
  if (char === " ") return "space";
  return "punct";
}

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

export function clampColumns(value: number): number {
  if (!Number.isFinite(value)) return MIN_COLUMNS;
  return Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, Math.round(value)));
}

/** Deterministic for a given spec and seed. */
export function generateFallen(spec: FallenSpec): FallenPuzzle {
  const phrase = normalizeFallenPhrase(spec.phrase);
  const requested = clampColumns(spec.columns || defaultColumns(phrase));
  // A board narrower than the longest word would cut it in half, so widen it.
  const columns = Math.max(requested, Math.min(longestWord(phrase), MAX_COLUMNS));
  const rowTexts = wrapFallenPhrase(phrase, columns);
  const rows = rowTexts.length;

  const cells: FallenCell[] = [];
  let cursor = 0;
  rowTexts.forEach((text, row) => {
    for (let column = 0; column < columns; column += 1) {
      const char = text[column] ?? "";
      const kind = classify(char);
      cells.push({
        kind,
        char: kind === "space" ? "" : char,
        row,
        column,
        revealed: false,
        index: char ? cursor++ : -1,
      });
    }
  });

  const letterCells = cells.filter((cell) => cell.kind === "letter");
  const maxReveal = Math.max(0, letterCells.length - 1);
  const revealCount = Math.max(0, Math.min(Math.round(spec.reveal) || 0, maxReveal));

  const revealRandom = mulberry32((spec.seed >>> 0) + 1237);
  const revealOrder = shuffle(
    letterCells.map((cell) => cell.index),
    revealRandom
  );
  const revealed = revealOrder.slice(0, revealCount).sort((a, b) => a - b);
  const revealSet = new Set(revealed);
  cells.forEach((cell) => {
    if (cell.kind === "letter" && revealSet.has(cell.index)) cell.revealed = true;
  });

  // Every column's remaining letters drop straight down into a shuffled pile.
  const piles: FallenPile[] = [];
  for (let column = 0; column < columns; column += 1) {
    const letters = cells
      .filter((cell) => cell.column === column && cell.kind === "letter" && !cell.revealed)
      .map((cell) => cell.char);
    shuffle(letters, mulberry32((spec.seed >>> 0) + column * 7919 + 29));
    piles.push({ column, letters });
  }

  return {
    spec: { ...spec, phrase, columns },
    phrase,
    columns,
    rows,
    cells,
    piles,
    revealed,
    letterCount: letterCells.length,
  };
}

export function fallenFromSnapshot(snapshot: { title: string; subtitle: string; spec: FallenSpec }): FallenPuzzle {
  const puzzle = generateFallen(snapshot.spec);
  return { ...puzzle, spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle } };
}

export function cellAt(puzzle: FallenPuzzle, row: number, column: number): FallenCell | null {
  if (row < 0 || row >= puzzle.rows || column < 0 || column >= puzzle.columns) return null;
  return puzzle.cells[row * puzzle.columns + column] ?? null;
}

/** The largest pile, which decides how much room the page has to reserve. */
export function largestPile(puzzle: FallenPuzzle): number {
  return puzzle.piles.reduce((max, pile) => Math.max(max, pile.letters.length), 0);
}
