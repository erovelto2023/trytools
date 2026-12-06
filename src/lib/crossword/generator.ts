import type {
  CrosswordCell,
  CrosswordDirection,
  CrosswordPlacement,
  CrosswordPuzzle,
  CrosswordSpec,
  CrosswordWord,
} from "./types";
import { mulberry32, normalizeWord } from "../word-search/generator";

export function prepareCrosswordWords(words: CrosswordWord[]): CrosswordWord[] {
  const seen = new Set<string>();
  const prepared: CrosswordWord[] = [];

  for (const raw of words) {
    const answer = normalizeWord(raw?.answer ?? "");
    if (answer.length < 2 || answer.length > 20 || seen.has(answer)) continue;
    seen.add(answer);
    prepared.push({ answer, clue: String(raw?.clue ?? "").replace(/\s+/g, " ").trim().slice(0, 220) });
  }

  return prepared;
}

type Working = {
  answer: string;
  clue: string;
  row: number;
  col: number;
  direction: CrosswordDirection;
  cells: [number, number][];
};

type Candidate = Working & { intersections: number; score: number };

function keyOf(row: number, col: number): string {
  return `${row},${col}`;
}

function inside(row: number, col: number, rows: number, cols: number): boolean {
  return row >= 0 && row < rows && col >= 0 && col < cols;
}

/**
 * A placement is legal when it stays inside the grid, does not extend an
 * existing word at either end, matches every letter it crosses, and never runs
 * alongside another word (which would create accidental two-letter answers).
 */
function canPlace(
  map: Map<string, string>,
  answer: string,
  row: number,
  col: number,
  direction: CrosswordDirection,
  maxRows: number,
  maxCols: number
): { intersections: number; cells: [number, number][] } | null {
  const stepRow = direction === "down" ? 1 : 0;
  const stepCol = direction === "across" ? 1 : 0;
  const endRow = row + stepRow * (answer.length - 1);
  const endCol = col + stepCol * (answer.length - 1);

  if (!inside(row, col, maxRows, maxCols) || !inside(endRow, endCol, maxRows, maxCols)) return null;

  if (map.has(keyOf(row - stepRow, col - stepCol))) return null;
  if (map.has(keyOf(endRow + stepRow, endCol + stepCol))) return null;

  // Neighbours across the candidate's axis: occupied by the crossing word only.
  const sideRow = direction === "across" ? 1 : 0;
  const sideCol = direction === "across" ? 0 : 1;

  let intersections = 0;
  let fresh = 0;
  const cells: [number, number][] = [];

  for (let index = 0; index < answer.length; index += 1) {
    const cellRow = row + stepRow * index;
    const cellCol = col + stepCol * index;
    const existing = map.get(keyOf(cellRow, cellCol));

    if (existing) {
      if (existing !== answer[index]) return null;
      intersections += 1;
    } else {
      if (map.has(keyOf(cellRow - sideRow, cellCol - sideCol))) return null;
      if (map.has(keyOf(cellRow + sideRow, cellCol + sideCol))) return null;
      fresh += 1;
    }

    cells.push([cellRow, cellCol]);
  }

  if (intersections === 0 || fresh === 0) return null;
  return { intersections, cells };
}

function attempt(
  spec: CrosswordSpec,
  seed: number
): { placements: Working[]; unplaced: CrosswordWord[] } {
  const random = mulberry32(seed);
  const maxRows = Math.max(4, Math.round(spec.maxRows));
  const maxCols = Math.max(4, Math.round(spec.maxCols));
  const map = new Map<string, string>();

  const ordered = [...spec.words].sort((a, b) => b.answer.length - a.answer.length);
  // Nudge the order between attempts so a bad early choice is not repeated.
  if (ordered.length > 2 && seed % 3 !== 0) {
    const head = ordered.shift()!;
    ordered.splice(Math.min(ordered.length, seed % 4), 0, head);
  }

  const placements: Working[] = [];
  const unplaced: CrosswordWord[] = [];

  // The anchor word has to fit the grid on its own; pick the longest that does.
  const first = ordered.find((word) => word.answer.length <= maxCols) ?? ordered.find((word) => word.answer.length <= maxRows);
  if (!first) return { placements, unplaced: ordered };

  const firstDirection: CrosswordDirection = first.answer.length <= maxCols ? "across" : "down";
  const firstRow =
    firstDirection === "across" ? Math.floor(maxRows / 2) : Math.max(0, Math.floor((maxRows - first.answer.length) / 2));
  const firstCol =
    firstDirection === "across" ? Math.max(0, Math.floor((maxCols - first.answer.length) / 2)) : Math.floor(maxCols / 2);
  const firstCells: [number, number][] = [];
  for (let index = 0; index < first.answer.length; index += 1) {
    const cellRow = firstRow + (firstDirection === "down" ? index : 0);
    const cellCol = firstCol + (firstDirection === "across" ? index : 0);
    map.set(keyOf(cellRow, cellCol), first.answer[index]);
    firstCells.push([cellRow, cellCol]);
  }
  placements.push({
    answer: first.answer,
    clue: first.clue,
    row: firstRow,
    col: firstCol,
    direction: firstDirection,
    cells: firstCells,
  });

  for (const word of ordered.filter((candidate) => candidate !== first)) {
    const candidates: Candidate[] = [];
    const seen = new Set<string>();

    for (const [cellKey, letter] of map) {
      const [cellRow, cellCol] = cellKey.split(",").map(Number);
      for (let index = 0; index < word.answer.length; index += 1) {
        if (word.answer[index] !== letter) continue;

        for (const direction of ["across", "down"] as CrosswordDirection[]) {
          const row = direction === "across" ? cellRow : cellRow - index;
          const col = direction === "across" ? cellCol - index : cellCol;
          const placementKey = `${row},${col},${direction}`;
          if (seen.has(placementKey)) continue;
          seen.add(placementKey);

          const result = canPlace(map, word.answer, row, col, direction, maxRows, maxCols);
          if (!result) continue;

          const midRow = (row + (direction === "down" ? word.answer.length - 1 : 0)) / 2;
          const midCol = (col + (direction === "across" ? word.answer.length - 1 : 0)) / 2;
          const centre = Math.hypot(midRow - maxRows / 2, midCol - maxCols / 2);

          candidates.push({
            answer: word.answer,
            clue: word.clue,
            row,
            col,
            direction,
            cells: result.cells,
            intersections: result.intersections,
            score: result.intersections * 5 - centre * 0.35 + random() * 1.2,
          });
        }
      }
    }

    if (candidates.length === 0) {
      unplaced.push(word);
      continue;
    }

    candidates.sort((a, b) => b.score - a.score);
    const pick = candidates[0];

    pick.cells.forEach(([cellRow, cellCol], index) => {
      map.set(keyOf(cellRow, cellCol), word.answer[index]);
    });

    placements.push({
      answer: pick.answer,
      clue: pick.clue,
      row: pick.row,
      col: pick.col,
      direction: pick.direction,
      cells: pick.cells,
    });
  }

  return { placements, unplaced };
}

function buildPuzzle(spec: CrosswordSpec, placements: Working[], unplaced: CrosswordWord[]): CrosswordPuzzle {
  if (placements.length === 0) {
    return {
      spec,
      rows: 0,
      cols: 0,
      cells: [],
      placements: [],
      unplaced,
    };
  }

  let minRow = Infinity;
  let minCol = Infinity;
  let maxRow = -Infinity;
  let maxCol = -Infinity;
  for (const placement of placements) {
    for (const [row, col] of placement.cells) {
      minRow = Math.min(minRow, row);
      minCol = Math.min(minCol, col);
      maxRow = Math.max(maxRow, row);
      maxCol = Math.max(maxCol, col);
    }
  }

  const rows = maxRow - minRow + 1;
  const cols = maxCol - minCol + 1;
  const cells: CrosswordCell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ letter: null, number: null }))
  );

  const shifted: CrosswordPlacement[] = placements.map((placement) => {
    const row = placement.row - minRow;
    const col = placement.col - minCol;
    placement.cells.forEach(([cellRow, cellCol], index) => {
      cells[cellRow - minRow][cellCol - minCol].letter = placement.answer[index];
    });
    return {
      answer: placement.answer,
      clue: placement.clue,
      row,
      col,
      direction: placement.direction,
      number: 0,
    };
  });

  let next = 0;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cell = cells[row][col];
      if (!cell.letter) continue;
      const acrossStart = !cells[row]?.[col - 1]?.letter && Boolean(cells[row]?.[col + 1]?.letter);
      const downStart = !cells[row - 1]?.[col]?.letter && Boolean(cells[row + 1]?.[col]?.letter);
      if (acrossStart || downStart) {
        next += 1;
        cell.number = next;
      }
    }
  }

  for (const placement of shifted) {
    placement.number = cells[placement.row][placement.col].number ?? 0;
  }

  shifted.sort((a, b) => a.number - b.number || (a.direction === b.direction ? 0 : a.direction === "across" ? -1 : 1));

  return { spec, rows, cols, cells, placements: shifted, unplaced };
}

/** Deterministic for a given spec and seed. */
export function generateCrossword(spec: CrosswordSpec): CrosswordPuzzle {
  const words = prepareCrosswordWords(spec.words);
  const normalized: CrosswordSpec = {
    ...spec,
    maxRows: Math.max(4, Math.round(spec.maxRows)),
    maxCols: Math.max(4, Math.round(spec.maxCols)),
    words,
  };

  if (words.length === 0) return buildPuzzle(normalized, [], []);

  let best: { placements: Working[]; unplaced: CrosswordWord[] } | null = null;
  let bestScore = -Infinity;

  for (let attemptIndex = 0; attemptIndex < 30; attemptIndex += 1) {
    const seed = (spec.seed + attemptIndex * 7919) >>> 0;
    const result = attempt(normalized, seed);
    const placed = result.placements.length;
    const letters = result.placements.reduce((sum, placement) => sum + placement.answer.length, 0);
    const score = placed * 1000 + letters - result.unplaced.length * 500;
    if (score > bestScore) {
      bestScore = score;
      best = result;
    }
    if (result.unplaced.length === 0) break;
  }

  return buildPuzzle(normalized, best?.placements ?? [], best?.unplaced ?? words);
}

export function crosswordFromSnapshot(snapshot: { title: string; subtitle: string; spec: CrosswordSpec }): CrosswordPuzzle {
  const puzzle = generateCrossword(snapshot.spec);
  return { ...puzzle, spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle } };
}

/** A cell is a block when no answer covers it. */
export function isBlock(puzzle: CrosswordPuzzle, row: number, col: number): boolean {
  return !puzzle.cells[row]?.[col]?.letter;
}
