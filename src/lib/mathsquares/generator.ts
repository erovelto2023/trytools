import { mulberry32 } from "../word-search/generator";
import { clampHints, clampRange, clampSize, defaultHints, normalizeOps, numbersInRange } from "./presets";
import type { MathOperator, MathSquarePuzzle, MathSquareSpec } from "./types";

/** Keeps multiplication from producing totals a printed square cannot hold. */
const MAX_TOTAL = 99999;

function tryApply(value: number, op: MathOperator, next: number): number | null {
  let result: number;
  if (op === "+") result = value + next;
  else if (op === "-") result = value - next;
  else if (op === "*") result = value * next;
  else {
    if (next === 0 || value % next !== 0) return null;
    result = value / next;
  }
  if (result < 0 || result > MAX_TOTAL) return null;
  return result;
}

/**
 * Picks the next operator so the running total stays whole and non-negative.
 * Addition is always a candidate, as the reference puzzle maker does.
 */
function chooseOperator(value: number, next: number, allowed: MathOperator[], random: () => number): MathOperator {
  const candidates = allowed.filter((op) => tryApply(value, op, next) !== null);
  if (candidates.length === 0 || random() < 0.08) return "+";
  return candidates[Math.floor(random() * candidates.length)];
}

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

/** Deterministic for a given spec and seed. */
export function generateMathSquares(spec: MathSquareSpec): MathSquarePuzzle {
  const size = clampSize(spec.size);
  const range = clampRange(spec.min, spec.max);
  const pool = numbersInRange(range.min, range.max);
  // Addition stays in the pool even when it is not ticked, as the reference
  // puzzle maker notes.
  const allowed = Array.from(new Set<MathOperator>([...normalizeOps(spec.ops), "+"]));
  const hints = clampHints(spec.hints, size);
  const random = mulberry32(spec.seed >>> 0);

  const cells: number[][] = [];
  for (let row = 0; row < size; row += 1) {
    const line: number[] = [];
    for (let column = 0; column < size; column += 1) {
      line.push(pool[Math.floor(random() * pool.length)]);
    }
    cells.push(line);
  }

  // Each row and each column is an equation read left to right (or top to bottom).
  const rowOps: MathOperator[][] = [];
  const rowTotals: number[] = [];
  for (let row = 0; row < size; row += 1) {
    const ops: MathOperator[] = [];
    let total = cells[row][0];
    for (let column = 1; column < size; column += 1) {
      const op = chooseOperator(total, cells[row][column], allowed, random);
      ops.push(op);
      total = tryApply(total, op, cells[row][column]) ?? total + cells[row][column];
    }
    rowOps.push(ops);
    rowTotals.push(total);
  }

  const colOps: MathOperator[][] = [];
  const colTotals: number[] = [];
  for (let column = 0; column < size; column += 1) {
    const ops: MathOperator[] = [];
    let total = cells[0][column];
    for (let row = 1; row < size; row += 1) {
      const op = chooseOperator(total, cells[row][column], allowed, random);
      ops.push(op);
      total = tryApply(total, op, cells[row][column]) ?? total + cells[row][column];
    }
    colOps.push(ops);
    colTotals.push(total);
  }

  // Clues are scattered through the board.
  const given: boolean[][] = cells.map((line) => line.map(() => false));
  const positions = shuffle(
    cells.flatMap((line, row) => line.map((_, column) => ({ row, column }))),
    mulberry32((spec.seed >>> 0) + 977)
  );
  positions.slice(0, hints).forEach(({ row, column }) => {
    given[row][column] = true;
  });

  return {
    spec: {
      ...spec,
      title: spec.title,
      size,
      min: range.min,
      max: range.max,
      ops: allowed,
      hints,
    },
    size,
    cells,
    rowOps,
    colOps,
    rowTotals,
    colTotals,
    given,
  };
}

export function mathSquaresFromSnapshot(snapshot: {
  title: string;
  subtitle: string;
  spec: MathSquareSpec;
}): MathSquarePuzzle {
  const puzzle = generateMathSquares(snapshot.spec);
  return { ...puzzle, spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle } };
}

/** How many clue squares the board prints. */
export function clueCount(puzzle: MathSquarePuzzle): number {
  return puzzle.given.reduce((total, line) => total + line.filter(Boolean).length, 0);
}

/** The operators actually used, for the studio summary. */
export function usedOperators(puzzle: MathSquarePuzzle): MathOperator[] {
  const used = new Set<MathOperator>();
  puzzle.rowOps.forEach((ops) => ops.forEach((op) => used.add(op)));
  puzzle.colOps.forEach((ops) => ops.forEach((op) => used.add(op)));
  return Array.from(used);
}

/** Default clue count, re-exported so screens and the studio agree. */
export { defaultHints };
