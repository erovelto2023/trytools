import { mulberry32 } from "../word-search/generator";
import { clampGiveaway, clampRange, clampSize } from "./presets";
import type { NumberBlocksPuzzle, NumberBlocksSpec } from "./types";

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

/** Deterministic for a given spec and seed. */
export function generateNumberBlocks(spec: NumberBlocksSpec): NumberBlocksPuzzle {
  const size = clampSize(spec.size);
  const { min, max } = clampRange(spec.min, spec.max);
  const giveaway = clampGiveaway(spec.giveaway, size);
  const random = mulberry32(((spec.seed >>> 0) + 911) >>> 0);

  const grid: number[][] = [];
  for (let row = 0; row < size; row += 1) {
    const line: number[] = [];
    for (let column = 0; column < size; column += 1) {
      line.push(min + Math.floor(random() * (max - min + 1)));
    }
    grid.push(line);
  }

  const positions = shuffle(
    Array.from({ length: size * size }, (_, index) => index),
    random
  );
  const revealed = new Set(positions.slice(0, giveaway));
  const given: boolean[][] = grid.map((line, row) => line.map((_, column) => revealed.has(row * size + column)));

  const rowSums = grid.map((line) => line.reduce((total, value) => total + value, 0));
  const colSums = grid[0].map((_, column) => grid.reduce((total, line) => total + line[column], 0));

  return {
    spec: { ...spec, size, min, max, giveaway },
    grid,
    given,
    rowSums,
    colSums,
  };
}

export function numberBlocksFromSnapshot(snapshot: {
  title: string;
  subtitle: string;
  spec: NumberBlocksSpec;
}): NumberBlocksPuzzle {
  const puzzle = generateNumberBlocks(snapshot.spec);
  return { ...puzzle, spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle } };
}

/** How many cells are blank in the printed puzzle. */
export function blankCount(puzzle: NumberBlocksPuzzle): number {
  const cells = puzzle.spec.size * puzzle.spec.size;
  return cells - puzzle.spec.giveaway;
}
