import type { LabCell, LabToolConfig } from "../types";
import { grid, makeRandom, sheet, shuffle, table, text } from "../sheet";
import {
  countLatinSolutions,
  countNonogramSolutions,
  hitoriSolutions,
  isValidHitori,
  type LabInequalitySpec,
} from "../solvers";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value || min)));

const cell = (value: string | number, style: LabCell["style"] = "box"): LabCell => ({
  text: String(value),
  style,
});

const emptyBox = (): LabCell => ({ text: "", style: "box" });

const allCells = (size: number): [number, number][] => {
  const cells: [number, number][] = [];
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) cells.push([row, column]);
  }
  return cells;
};

const orthogonal = (row: number, column: number, size: number): [number, number][] =>
  (
    [
      [row - 1, column],
      [row + 1, column],
      [row, column - 1],
      [row, column + 1],
    ] as [number, number][]
  ).filter(([r, c]) => r >= 0 && c >= 0 && r < size && c < size);

const latinGrid = (size: number, random: () => number): number[][] => {
  const rows = shuffle(Array.from({ length: size }, (_, index) => index), random);
  const columns = shuffle(Array.from({ length: size }, (_, index) => index), random);
  const symbols = shuffle(Array.from({ length: size }, (_, index) => index + 1), random);
  return rows.map((row) => columns.map((column) => symbols[(row + column) % size]));
};

const connectedUnshaded = (size: number, shaded: boolean[][]): boolean => {
  let start: [number, number] | null = null;
  let open = 0;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (shaded[row][column]) continue;
      open += 1;
      if (!start) start = [row, column];
    }
  }
  if (!start) return false;
  const seen = Array.from({ length: size }, () => Array.from({ length: size }, () => false));
  const queue: [number, number][] = [start];
  seen[start[0]][start[1]] = true;
  let reached = 0;
  while (queue.length) {
    const [row, column] = queue.pop() as [number, number];
    reached += 1;
    orthogonal(row, column, size).forEach(([r, c]) => {
      if (!shaded[r][c] && !seen[r][c]) {
        seen[r][c] = true;
        queue.push([r, c]);
      }
    });
  }
  return reached === open;
};

const hitori: LabToolConfig = {
  slug: "hitori",
  tagline: "Shade cells until no row or column repeats a number.",
  instructions:
    "Shade some cells so that no row or column contains the same number twice. Shaded cells may not touch edge-to-edge, and the unshaded cells must stay connected.",
  fields: [{ key: "number", label: "Grid size", min: 5, max: 10, hint: "A larger grid makes a harder puzzle." }],
  defaults: { number: 8 },
  examples: [
    { label: "6 × 6", spec: { number: 6 } },
    { label: "9 × 9", spec: { number: 9 } },
  ],
  build(spec) {
    const size = clamp(spec.number || 8, 5, 10);
    let puzzle: number[][] = [];
    let shaded: boolean[][] = [];
    let unique = false;

    const attempts = size >= 9 ? 12 : 24;
    for (let attempt = 0; attempt < attempts && !unique; attempt += 1) {
      const random = makeRandom(spec.seed + attempt * 7919);
      const base = latinGrid(size, random);
      const candidate = Array.from({ length: size }, () => Array.from({ length: size }, () => false));
      for (const [row, column] of shuffle(allCells(size), random)) {
        if (random() > 0.42) continue;
        if (orthogonal(row, column, size).some(([r, c]) => candidate[r][c])) continue;
        candidate[row][column] = true;
      }
      if (!candidate.flat().some(Boolean)) {
        candidate[Math.floor(random() * size)][Math.floor(random() * size)] = true;
      }
      if (!connectedUnshaded(size, candidate)) continue;

      // Copies of neighbouring values create the duplicates the solver must shade out.
      const values = base.map((row) => [...row]);
      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          if (!candidate[row][column]) continue;
          const replacements: number[] = [];
          for (let c = 0; c < size; c += 1) {
            if (c !== column && !candidate[row][c]) replacements.push(base[row][c]);
          }
          for (let r = 0; r < size; r += 1) {
            if (r !== row && !candidate[r][column]) replacements.push(base[r][column]);
          }
          values[row][column] = replacements[Math.floor(random() * replacements.length)];
        }
      }

      puzzle = values;
      shaded = candidate;

      const intendedState = new Uint8Array(size * size);
      for (let cell = 0; cell < size * size; cell += 1) {
        intendedState[cell] = candidate[Math.floor(cell / size)][cell % size] ? 2 : 1;
      }
      if (!isValidHitori(values, intendedState)) continue;

      // Keep a valid shading as the answer while changing a shaded square's
      // value to rule out each extra solution the checker finds.
      for (let repair = 0; repair < 60; repair += 1) {
        const { boards, complete } = hitoriSolutions(values, 2, intendedState);
        if (!boards.length) {
          if (complete) unique = true;
          break;
        }
        const alternative = boards[0];

        // A larger shading is just another valid answer, so adopt it and then
        // rule out the smaller alternative.
        let superset = true;
        for (let cell = 0; cell < size * size && superset; cell += 1) {
          const row = Math.floor(cell / size);
          const column = cell % size;
          if (candidate[row][column] && alternative[cell] !== 2) superset = false;
        }
        if (superset) {
          for (let cell = 0; cell < size * size; cell += 1) {
            candidate[Math.floor(cell / size)][cell % size] = alternative[cell] === 2;
            intendedState[cell] = alternative[cell];
          }
          shaded = candidate;
          continue;
        }

        const choices: [number, number][] = [];
        for (let cell = 0; cell < size * size; cell += 1) {
          const row = Math.floor(cell / size);
          const column = cell % size;
          if (!candidate[row][column] || alternative[cell] !== 1) continue;
          for (let step = 0; step < size; step += 1) {
            const rowCell = row * size + step;
            if (rowCell !== cell && alternative[rowCell] === 1 && values[row][step] !== values[row][column]) {
              choices.push([cell, rowCell]);
            }
            const columnCell = step * size + column;
            if (columnCell !== cell && alternative[columnCell] === 1 && values[step][column] !== values[row][column]) {
              choices.push([cell, columnCell]);
            }
          }
        }
        if (!choices.length) break;
        const [source, target] = choices[Math.floor(random() * choices.length)];
        values[Math.floor(source / size)][source % size] = values[Math.floor(target / size)][target % size];
      }
    }

    if (!puzzle.length) {
      const base = latinGrid(size, makeRandom(spec.seed));
      shaded = Array.from({ length: size }, (_, row) =>
        Array.from({ length: size }, (_, column) => row % 2 === 1 && column % 2 === 1)
      );
      puzzle = base.map((row) => [...row]);
      for (let row = 1; row < size; row += 2) {
        for (let column = 1; column < size; column += 2) {
          puzzle[row][column] = base[row][(column + 1) % size];
        }
      }
    }

    const puzzleRows = puzzle.map((row) => row.map((value) => cell(value, "box")));
    const answerRows = puzzle.map((row, rowIndex) =>
      row.map((value, columnIndex) =>
        shaded[rowIndex][columnIndex] ? ({ text: "", style: "shaded" } as LabCell) : cell(value, "plain")
      )
    );
    const shadedCount = shaded.flat().filter(Boolean).length;

    return {
      puzzle: sheet([grid(puzzleRows)]),
      answer: sheet([grid(answerRows)]),
      stats: [
        { label: "Grid", value: `${size} × ${size}` },
        { label: "Shaded cells", value: shadedCount },
        { label: "Digits", value: size },
      ],
      warning: !unique ? "This grid has more than one valid shading — reshuffle for a new layout." : undefined,
      answerNote: "Answer key — shaded cells are removed",
    };
  },
};

const hidato: LabToolConfig = {
  slug: "hidato",
  tagline: "Fill the grid with a path of consecutive numbers.",
  instructions:
    "Fill every square with the numbers 1 to the last number, moving one square at a time in any direction, including diagonally. The numbers already printed show part of the path.",
  fields: [{ key: "number", label: "Starting numbers", min: 4, max: 16, hint: "How many numbers are given away." }],
  defaults: { number: 8 },
  examples: [
    { label: "Easy", spec: { number: 12 } },
    { label: "Challenge", spec: { number: 5 } },
  ],
  build(spec) {
    const size = 7;
    const count = size * size;
    const given = clamp(spec.number || 8, 4, 16);

    // A serpentine path visits every cell exactly once and always moves to a neighbour.
    const order: { row: number; column: number }[] = [];
    for (let row = 0; row < size; row += 1) {
      for (let step = 0; step < size; step += 1) {
        const column = row % 2 === 0 ? step : size - 1 - step;
        order.push({ row, column });
      }
    }

    const solution: number[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
    order.forEach((position, index) => {
      solution[position.row][position.column] = index + 1;
    });

    const visible = new Set<number>();
    for (let index = 0; index < given; index += 1) {
      visible.add(Math.round((index * (count - 1)) / Math.max(1, given - 1)) + 1);
    }
    visible.add(1);
    visible.add(count);

    const puzzleRows = solution.map((row) => row.map((value) => (visible.has(value) ? cell(value) : emptyBox())));
    const answerRows = solution.map((row) => row.map((value) => cell(value, "plain")));

    return {
      puzzle: sheet([
        text("Move horizontally, vertically or diagonally.", { size: "small", align: "center" }),
        grid(puzzleRows),
      ]),
      answer: sheet([grid(answerRows)]),
      stats: [
        { label: "Grid", value: `${size} × ${size}` },
        { label: "Numbers", value: count },
        { label: "Givens", value: visible.size },
      ],
      answerNote: "Answer key — the completed path",
    };
  },
};

const futoshiki: LabToolConfig = {
  slug: "futoshiki",
  tagline: "Fill a Latin square while obeying the inequality signs.",
  instructions:
    "Place the numbers so that every row and column contains each number once. The signs between squares tell you which neighbouring number is larger.",
  fields: [
    {
      key: "option",
      label: "Grid size",
      options: [
        { value: "4", label: "4 × 4 (easy)" },
        { value: "5", label: "5 × 5 (medium)" },
        { value: "6", label: "6 × 6 (hard)" },
      ],
    },
  ],
  defaults: { option: "5" },
  examples: [
    { label: "4 × 4", spec: { option: "4" } },
    { label: "6 × 6", spec: { option: "6" } },
  ],
  build(spec) {
    const size = clamp(Number(spec.option) || 5, 4, 6);
    const random = makeRandom(spec.seed);
    const solution = latinGrid(size, random);

    const inequalities: LabInequalitySpec[] = [];
    const seen = new Set<string>();
    const target = Math.min(10, size * 2);
    for (let attempt = 0; attempt < size * size * 4 && inequalities.length < target; attempt += 1) {
      const row = Math.floor(random() * size);
      const column = Math.floor(random() * (size - 1));
      const left = solution[row][column];
      const right = solution[row][column + 1];
      if (left === right) continue;
      const key = `${row},${column}`;
      if (seen.has(key)) continue;
      seen.add(key);
      inequalities.push({ a: [row, column], b: [row, column + 1], less: left < right });
    }

    const wanted = Math.max(size, Math.round(size * size * 0.4));
    const givens: (number | null)[][] = solution.map((row) => [...row]);
    let remaining = size * size;
    for (const index of shuffle(Array.from({ length: size * size }, (_, value) => value), random)) {
      if (remaining <= wanted) break;
      const row = Math.floor(index / size);
      const column = index % size;
      const backup = givens[row][column];
      givens[row][column] = null;
      if (countLatinSolutions(size, givens, inequalities) === 1) remaining -= 1;
      else givens[row][column] = backup;
    }

    const puzzleRows = givens.map((row) => row.map((value) => (value ? cell(value) : emptyBox())));
    const clues = inequalities.map(
      (clue) =>
        `R${clue.a[0] + 1}C${clue.a[1] + 1} ${clue.less ? "<" : ">"} R${clue.b[0] + 1}C${clue.b[1] + 1}`
    );

    return {
      puzzle: sheet([
        grid(puzzleRows),
        ...(clues.length ? [text(clues.join("   ·   "), { size: "small" })] : []),
      ]),
      answer: sheet([grid(solution.map((row) => row.map((value) => cell(value, "plain"))))]),
      stats: [
        { label: "Grid", value: `${size} × ${size}` },
        { label: "Starting numbers", value: remaining },
        { label: "Inequalities", value: clues.length },
      ],
      warning:
        remaining > wanted
          ? `Kept ${remaining} starting numbers — fewer would allow a second solution.`
          : undefined,
      answerNote: "Answer key — the completed Latin square",
    };
  },
};

const nonogram: LabToolConfig = {
  slug: "nonogram",
  tagline: "Reveal a pixel picture from the row and column clues.",
  instructions:
    "Each number tells you the length of a run of filled squares in that row or column, in order, with at least one empty square between runs. Shade the squares to reveal the picture.",
  fields: [{ key: "number", label: "Grid size", min: 5, max: 12, hint: "Larger grids hide a more detailed picture." }],
  defaults: { number: 10 },
  examples: [
    { label: "8 × 8", spec: { number: 8 } },
    { label: "12 × 12", spec: { number: 12 } },
  ],
  build(spec) {
    const size = clamp(spec.number || 10, 5, 12);
    const runs = (values: boolean[]): number[] => {
      const result: number[] = [];
      let current = 0;
      values.forEach((value) => {
        if (value) current += 1;
        else if (current) {
          result.push(current);
          current = 0;
        }
      });
      if (current) result.push(current);
      return result.length ? result : [0];
    };

    let filled: boolean[][] = [];
    let rowClues: number[][] = [];
    let columnClues: number[][] = [];
    let unique = false;

    for (let attempt = 0; attempt < 24 && !unique; attempt += 1) {
      const random = makeRandom(spec.seed + attempt * 7919);
      const picture = Array.from({ length: size }, () =>
        Array.from({ length: size }, () => random() < 0.45)
      );

      // Every row and column needs at least one run, otherwise its clue is empty.
      for (let row = 0; row < size; row += 1) {
        if (!picture[row].some(Boolean)) picture[row][Math.floor(random() * size)] = true;
      }
      for (let column = 0; column < size; column += 1) {
        if (!picture.some((row) => row[column])) picture[Math.floor(random() * size)][column] = true;
      }

      rowClues = picture.map(runs);
      columnClues = Array.from({ length: size }, (_, column) => runs(picture.map((row) => row[column])));
      filled = picture;
      unique = countNonogramSolutions(rowClues, columnClues) === 1;
    }
    const clueText = (clues: number[]) => clues.join(" ");

    const puzzleRows: LabCell[][] = [
      [{ text: "", style: "plain" }, ...columnClues.map((clue) => ({ text: clueText(clue), style: "plain" as const }))],
      ...filled.map((row, rowIndex) => [
        { text: clueText(rowClues[rowIndex]), style: "plain" as const },
        ...row.map(() => emptyBox()),
      ]),
    ];
    const answerRows: LabCell[][] = [
      ...puzzleRows.slice(0, 1),
      ...filled.map((row, rowIndex) => [
        { text: clueText(rowClues[rowIndex]), style: "plain" as const },
        ...row.map((value) => (value ? { text: "", style: "shaded" as const } : emptyBox())),
      ]),
    ];

    return {
      puzzle: sheet([grid(puzzleRows), text("Row clues run down the left; column clues run across the top.", { size: "small" })]),
      answer: sheet([grid(answerRows)]),
      stats: [
        { label: "Grid", value: `${size} × ${size}` },
        { label: "Filled squares", value: filled.flat().filter(Boolean).length },
        { label: "Runs", value: rowClues.reduce((total, clue) => total + clue.length, 0) },
      ],
      warning: !unique ? "These clues describe more than one picture — reshuffle for a new one." : undefined,
      answerNote: "Answer key — the completed picture",
    };
  },
};

const numberlink: LabToolConfig = {
  slug: "numberlink",
  tagline: "Connect matching numbers without crossing paths.",
  instructions:
    "Draw a path connecting each pair of matching numbers. Paths run horizontally or vertically, never cross or share a square, and every square may be used at most once.",
  fields: [{ key: "number", label: "Grid size", min: 5, max: 7 }],
  defaults: { number: 6 },
  examples: [
    { label: "5 × 5", spec: { number: 5 } },
    { label: "7 × 7", spec: { number: 7 } },
  ],
  build(spec) {
    const size = clamp(spec.number || 6, 5, 7);
    const random = makeRandom(spec.seed);
    const used = new Set<string>();
    const key = (row: number, column: number) => `${row},${column}`;
    const paths: { id: number; cells: { row: number; column: number }[] }[] = [];
    const directions = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (let attempt = 0; attempt < 260 && paths.length < 4; attempt += 1) {
      const startRow = Math.floor(random() * size);
      const startColumn = Math.floor(random() * size);
      if (used.has(key(startRow, startColumn))) continue;
      const cells = [{ row: startRow, column: startColumn }];
      const length = 2 + Math.floor(random() * 2);
      for (let step = 0; step < length; step += 1) {
        const last = cells[cells.length - 1];
        const options = directions
          .map(([dRow, dColumn]) => ({ row: last.row + dRow, column: last.column + dColumn }))
          .filter((next) => next.row >= 0 && next.row < size && next.column >= 0 && next.column < size)
          .filter((next) => !used.has(key(next.row, next.column)) && !cells.some((item) => item.row === next.row && item.column === next.column));
        if (!options.length) break;
        cells.push(options[Math.floor(random() * options.length)]);
      }
      if (cells.length < 3) continue;
      cells.forEach((item) => used.add(key(item.row, item.column)));
      paths.push({ id: paths.length + 1, cells });
    }

    const endpoint = new Map<string, number>();
    paths.forEach((path) => {
      const first = path.cells[0];
      const last = path.cells[path.cells.length - 1];
      endpoint.set(key(first.row, first.column), path.id);
      endpoint.set(key(last.row, last.column), path.id);
    });
    const pathAt = new Map<string, number>();
    paths.forEach((path) => path.cells.forEach((item) => pathAt.set(key(item.row, item.column), path.id)));

    const puzzleRows = Array.from({ length: size }, (_, row) =>
      Array.from({ length: size }, (_, column) => {
        const id = endpoint.get(key(row, column));
        return id ? cell(id) : emptyBox();
      })
    );
    const answerRows = Array.from({ length: size }, (_, row) =>
      Array.from({ length: size }, (_, column) => {
        const id = pathAt.get(key(row, column));
        return id ? cell(id, "plain") : emptyBox();
      })
    );

    return {
      puzzle: sheet([grid(puzzleRows)]),
      answer: sheet([grid(answerRows)]),
      stats: [
        { label: "Grid", value: `${size} × ${size}` },
        { label: "Pairs", value: paths.length },
        { label: "Path squares", value: used.size },
      ],
      warning: paths.length < 3 ? "Only a few paths fitted — reshuffle for a fuller grid." : undefined,
      answerNote: "Answer key — each number marks one path",
    };
  },
};

export const gridFamily: LabToolConfig[] = [hitori, hidato, futoshiki, nonogram, numberlink];
