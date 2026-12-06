import type { LabCell, LabTableRow, LabToolConfig } from "../types";
import { grid, makeRandom, sheet, shuffle, table, text } from "../sheet";
import {
  countCageSolutions,
  countKakuroSolutions,
  countSudokuSolutions,
  type LabCageSpec,
  type LabKakuroRun,
} from "../solvers";

type Cell = [number, number];
type Cage = { cells: Cell[]; sum: number; op?: string; target?: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const letterFor = (index: number) => {
  let value = index;
  let label = "";
  do {
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return label;
};

function sudokuSolution(random: () => number): number[][] {
  const bands = shuffle([0, 1, 2], random);
  const stacks = shuffle([0, 1, 2], random);
  const rows = bands.flatMap((band) => shuffle([0, 1, 2], random).map((row) => band * 3 + row));
  const cols = stacks.flatMap((stack) => shuffle([0, 1, 2], random).map((col) => stack * 3 + col));
  const symbols = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  return rows.map((row) =>
    cols.map((col) => symbols[((row * 3 + Math.floor(row / 3) + col) % 9 + 9) % 9])
  );
}

function latinSolution(n: number, random: () => number): number[][] {
  const rows = shuffle(Array.from({ length: n }, (_, index) => index), random);
  const cols = shuffle(Array.from({ length: n }, (_, index) => index), random);
  const symbols = shuffle(Array.from({ length: n }, (_, index) => index + 1), random);
  return rows.map((row) => cols.map((col) => symbols[(row + col) % n]));
}

function allCells(n: number): Cell[] {
  const cells: Cell[] = [];
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) cells.push([row, col]);
  }
  return cells;
}

function neighbours(row: number, col: number, n: number): Cell[] {
  return [
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ].filter(([r, c]) => r >= 0 && c >= 0 && r < n && c < n) as Cell[];
}

function buildCages(n: number, maxSize: number, random: () => number, solution: number[][], withOps: boolean): Cage[] {
  const used = new Set<string>();
  const cages: Cage[] = [];
  const cells = shuffle(allCells(n), random);

  cells.forEach(([row, col]) => {
    const startKey = `${row},${col}`;
    if (used.has(startKey)) return;
    const size = withOps ? 1 + Math.floor(random() * maxSize) : 2 + Math.floor(random() * Math.max(1, maxSize - 1));
    const group: Cell[] = [[row, col]];
    used.add(startKey);

    while (group.length < Math.max(1, size)) {
      const candidates: Cell[] = [];
      const seen = new Set<string>();
      const valuesInGroup = new Set(group.map(([r, c]) => solution[r][c]));
      group.forEach(([r, c]) => {
        neighbours(r, c, n).forEach(([nr, nc]) => {
          const key = `${nr},${nc}`;
          if (used.has(key) || seen.has(key)) return;
          if (!withOps && valuesInGroup.has(solution[nr][nc])) return;
          seen.add(key);
          candidates.push([nr, nc]);
        });
      });
      if (!candidates.length) break;
      const next = candidates[Math.floor(random() * candidates.length)];
      used.add(`${next[0]},${next[1]}`);
      group.push(next);
    }

    const values = group.map(([r, c]) => solution[r][c]);
    const sum = values.reduce((total, value) => total + value, 0);
    const cage: Cage = { cells: group, sum };
    if (withOps) {
      if (values.length === 1) {
        cage.op = "";
        cage.target = values[0];
      } else if (values.length === 2) {
        const larger = Math.max(...values);
        const smaller = Math.min(...values);
        const options: { op: string; target: number }[] = [
          { op: "+", target: sum },
          { op: "x", target: values[0] * values[1] },
        ];
        if (larger !== smaller) options.push({ op: "-", target: larger - smaller });
        if (smaller > 0 && larger % smaller === 0) options.push({ op: "/", target: larger / smaller });
        const picked = options[Math.floor(random() * options.length)];
        cage.op = picked.op;
        cage.target = picked.target;
      } else {
        const product = values.reduce((total, value) => total * value, 1);
        cage.op = random() < 0.5 ? "+" : "x";
        cage.target = cage.op === "+" ? sum : product;
      }
    }
    cages.push(cage);
  });

  return cages;
}

function cageLegend(cages: Cage[], withOps: boolean): LabTableRow[] {
  const entries = cages.map((cage, index) =>
    withOps
      ? `${letterFor(index)}: ${cage.cells.length} ${cage.target ?? cage.sum}${cage.op ?? ""}`
      : `${letterFor(index)}: ${cage.cells.length} / ${cage.sum}`
  );
  const rows: LabTableRow[] = [];
  for (let index = 0; index < entries.length; index += 3) {
    rows.push({ cells: entries.slice(index, index + 3) });
  }
  return rows;
}

function numberCell(value: number | null, style: LabCell["style"] = "box"): LabCell {
  return { text: value === null ? "" : String(value), style };
}

function sudokuConfig(): LabToolConfig {
  return {
    slug: "sudoku",
    tagline: "A classic 9×9 sudoku with a matching answer grid.",
    instructions:
      "Fill every empty square so each row, each column and each 3×3 box contains the digits 1 to 9 exactly once.",
    fields: [
      {
        key: "number",
        label: "Squares to remove",
        min: 25,
        max: 60,
        hint: "More removed squares make the puzzle harder.",
      },
    ],
    defaults: { number: 40 },
    examples: [
      { label: "Gentle", spec: { number: 32 } },
      { label: "Tough", spec: { number: 52 } },
    ],
    build(spec) {
      const random = makeRandom(spec.seed);
      const solution = sudokuSolution(random);
      const blanks = clamp(Math.round(spec.number || 40), 25, 60);
      const puzzle = solution.map((row) => [...row]);
      let removed = 0;
      // Dig one square at a time, keeping it only while the grid stays unique.
      for (const [row, col] of shuffle(allCells(9), random)) {
        if (removed >= blanks) break;
        const backup = puzzle[row][col];
        puzzle[row][col] = 0;
        const unique =
          countSudokuSolutions(puzzle.map((line) => line.map((value) => (value ? value : null)))) === 1;
        if (unique) removed += 1;
        else puzzle[row][col] = backup;
      }

      const puzzleRows = puzzle.map((row) => row.map((value) => numberCell(value === 0 ? null : value)));
      const answerRows = solution.map((row) => row.map((value) => numberCell(value)));

      return {
        puzzle: sheet([grid(puzzleRows, 3)]),
        answer: sheet([grid(answerRows, 3)]),
        stats: [
          { label: "Given", value: 81 - removed },
          { label: "Blanks", value: removed },
          { label: "Grid", value: "9 × 9" },
        ],
        warning:
          removed < blanks
            ? `Kept ${81 - removed} starting digits — removing more would allow a second solution.`
            : undefined,
        answerNote: "Answer key — completed sudoku",
      };
    },
  };
}

function killerConfig(): LabToolConfig {
  return {
    slug: "killer-sudoku",
    tagline: "Sudoku with sum cages instead of extra starting digits.",
    instructions:
      "Fill the grid so every row, column and 3×3 box contains 1 to 9 once. The digits in each lettered cage must add up to the total shown in the cage key, and no digit repeats inside a cage.",
    fields: [
      {
        key: "option",
        label: "Cage size",
        options: [
          { value: "3", label: "Small (2-3 cells)" },
          { value: "4", label: "Large (2-4 cells)" },
        ],
      },
    ],
    defaults: { option: "3" },
    examples: [
      { label: "Small cages", spec: { option: "3" } },
      { label: "Large cages", spec: { option: "4" } },
    ],
    build(spec) {
      const maxSize = clamp(Number(spec.option) || 3, 2, 4);
      let solution: number[][] = [];
      let cages: Cage[] = [];
      let unique = false;
      for (let attempt = 0; attempt < 16 && !unique; attempt += 1) {
        const random = makeRandom(spec.seed + attempt * 7919);
        solution = sudokuSolution(random);
        cages = buildCages(9, maxSize, random, solution, false);
        if (!cages.length) continue;
        const specs: LabCageSpec[] = cages.map((cage) => ({
          cells: cage.cells,
          op: "sum",
          target: cage.sum,
        }));
        unique = countCageSolutions(9, specs, { boxes: true, distinct: true }) === 1;
      }
      if (!cages.length) {
        const random = makeRandom(spec.seed);
        solution = sudokuSolution(random);
        cages = buildCages(9, maxSize, random, solution, false);
      }

      const cageAt = new Map<string, { index: number; leader: boolean }>();
      cages.forEach((cage, index) => {
        cage.cells.forEach(([row, col], cellIndex) => {
          cageAt.set(`${row},${col}`, { index, leader: cellIndex === 0 });
        });
      });

      const puzzleRows = solution.map((row, r) =>
        row.map((_, c) => {
          const info = cageAt.get(`${r},${c}`);
          const sum = info ? cages[info.index].sum : 0;
          return {
            text: "",
            sub: info ? `${letterFor(info.index)}${info.leader ? sum : ""}` : "",
            style: "box" as const,
          };
        })
      );
      const answerRows = solution.map((row) => row.map((value) => numberCell(value)));

      return {
        puzzle: sheet([
          grid(puzzleRows, 3),
          text("Each cage's total is printed in its first square.", { size: "small" }),
        ]),
        answer: sheet([grid(answerRows, 3)]),
        stats: [
          { label: "Cages", value: cages.length },
          { label: "Largest cage", value: Math.max(...cages.map((cage) => cage.cells.length)) },
          { label: "Grid", value: "9 × 9" },
        ],
        warning: !unique ? "This cage layout has more than one solution — reshuffle for another." : undefined,
        answerNote: "Answer key — completed killer sudoku",
      };
    },
  };
}

function kakuroConfig(): LabToolConfig {
  return {
    slug: "kakuro",
    tagline: "Cross-sum puzzles with across and down totals.",
    instructions:
      "Fill every white square with a digit from 1 to 9. Each across run and each down run must add up to its clue, and a digit may not repeat within a run. Shaded squares are blocked.",
    fields: [
      {
        key: "number",
        label: "Blocked squares",
        min: 2,
        max: 10,
        hint: "More blocked squares create more, shorter runs.",
      },
    ],
    defaults: { number: 4 },
    examples: [
      { label: "Open grid", spec: { number: 2 } },
      { label: "Busy grid", spec: { number: 8 } },
    ],
    build(spec) {
      const n = 7;
      const blockedCount = clamp(Math.round(spec.number || 4), 2, 10);
      const solution = Array.from({ length: n }, (_, r) =>
        Array.from({ length: n }, (_, c) => ((2 * r + c) % 9) + 1)
      );

      type Run = { start: [number, number]; cells: [number, number][]; sum: number };
      const layout = (random: () => number) => {
        const blocked = new Set(
          shuffle(allCells(n), random)
            .filter(([row, col]) => !(row === 0 && col === 0))
            .slice(0, blockedCount)
            .map(([row, col]) => `${row},${col}`)
        );
        const open = (row: number, col: number) => !blocked.has(`${row},${col}`);
        const across: Run[] = [];
        const down: Run[] = [];

        for (let row = 0; row < n; row += 1) {
          let col = 0;
          while (col < n) {
            if (!open(row, col)) {
              col += 1;
              continue;
            }
            const cells: [number, number][] = [];
            let sum = 0;
            while (col + cells.length < n && open(row, col + cells.length)) {
              const cellCol = col + cells.length;
              cells.push([row, cellCol]);
              sum += solution[row][cellCol];
            }
            if (cells.length >= 2) across.push({ start: [row, col], cells, sum });
            col += cells.length;
          }
        }

        for (let col = 0; col < n; col += 1) {
          let row = 0;
          while (row < n) {
            if (!open(row, col)) {
              row += 1;
              continue;
            }
            const cells: [number, number][] = [];
            let sum = 0;
            while (row + cells.length < n && open(row + cells.length, col)) {
              const cellRow = row + cells.length;
              cells.push([cellRow, col]);
              sum += solution[cellRow][col];
            }
            if (cells.length >= 2) down.push({ start: [row, col], cells, sum });
            row += cells.length;
          }
        }

        const covered = new Set<string>();
        across.forEach((run) => run.cells.forEach(([row, col]) => covered.add(`${row},${col}`)));
        down.forEach((run) => run.cells.forEach(([row, col]) => covered.add(`${row},${col}`)));
        const givens: Run[] = [];
        for (let row = 0; row < n; row += 1) {
          for (let col = 0; col < n; col += 1) {
            if (!open(row, col) || covered.has(`${row},${col}`)) continue;
            givens.push({ start: [row, col], cells: [[row, col]], sum: solution[row][col] });
          }
        }

        return { blocked, open, across, down, givens };
      };

      let current = layout(makeRandom(spec.seed));
      let unique = false;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        current = layout(makeRandom(spec.seed + attempt * 7919));
        const runs: LabKakuroRun[] = [...current.across, ...current.down, ...current.givens].map((run) => ({
          cells: run.cells,
          sum: run.sum,
        }));
        unique = countKakuroSolutions(runs) === 1;
        if (unique) break;
      }

      const { open, across, down } = current;
      const acrossCells = new Set<string>();
      across.forEach((run) => run.cells.forEach(([row, col]) => acrossCells.add(`${row},${col}`)));
      const downCells = new Set<string>();
      down.forEach((run) => run.cells.forEach(([row, col]) => downCells.add(`${row},${col}`)));

      const puzzleRows = solution.map((row, r) =>
        row.map((value, c) => {
          const key = `${r},${c}`;
          if (!open(r, c)) return { text: "", style: "shaded" as const };
          if (!acrossCells.has(key) && !downCells.has(key)) return { text: String(value), style: "box" as const };
          return { text: "", style: "box" as const };
        })
      );
      const answerRows = solution.map((row) => row.map((value) => ({ text: String(value), style: "box" as const })));

      const clues = [
        ...across.map((run) => `R${run.start[0] + 1} across (${run.cells.length}): ${run.sum}`),
        ...down.map((run) => `C${run.start[1] + 1} down (${run.cells.length}): ${run.sum}`),
      ];

      const clueRows: LabTableRow[] = [];
      for (let index = 0; index < clues.length; index += 2) {
        clueRows.push({ cells: clues.slice(index, index + 2) });
      }

      return {
        puzzle: sheet([
          grid(puzzleRows, 0),
          text("Clues", { size: "small", bold: true }),
          table(clueRows, { widths: [0.5, 0.5] }),
        ]),
        answer: sheet([grid(answerRows)]),
        stats: [
          { label: "Runs", value: across.length + down.length },
          { label: "Blocked", value: blockedCount },
          { label: "Grid", value: "7 × 7" },
        ],
        warning: !unique
          ? "This clue layout has more than one solution — reshuffle for another."
          : clues.length < 4
            ? "Add fewer blocked squares to create more runs."
            : undefined,
        answerNote: "Answer key — completed kakuro",
      };
    },
  };
}

function kenkenLike(slug: "kenken" | "calcudoku"): LabToolConfig {
  const n = slug === "kenken" ? 6 : 5;
  return {
    slug,
    tagline:
      slug === "kenken"
        ? "Latin-square arithmetic puzzles with +, −, × and ÷ cages."
        : "A compact calcudoku with small sum and product cages.",
    instructions:
      "Fill every square so each row and column contains each digit once. The digits in every lettered cage must combine to the target shown, using the operation beside it. A single-cell cage is simply that digit.",
    fields: [
      {
        key: "number",
        label: "Largest cage",
        min: 2,
        max: 4,
        hint: "Cages can hold up to this many cells.",
      },
    ],
    defaults: { number: 3 },
    examples: [
      { label: "Friendly", spec: { number: 2 } },
      { label: "Challenging", spec: { number: 4 } },
    ],
    build(spec) {
      const maxSize = clamp(Math.round(spec.number || 3), 2, 4);
      let solution: number[][] = [];
      let cages: Cage[] = [];
      let unique = false;
      for (let attempt = 0; attempt < 16 && !unique; attempt += 1) {
        const random = makeRandom(spec.seed + attempt * 7919);
        solution = latinSolution(n, random);
        cages = buildCages(n, maxSize, random, solution, true);
        if (!cages.length) continue;
        const specs: LabCageSpec[] = cages.map((cage) => ({
          cells: cage.cells,
          op: (cage.op ?? "+") as LabCageSpec["op"],
          target: cage.target ?? cage.sum,
        }));
        unique = countCageSolutions(n, specs, { distinct: false }) === 1;
      }
      if (!cages.length) {
        const random = makeRandom(spec.seed);
        solution = latinSolution(n, random);
        cages = buildCages(n, maxSize, random, solution, true);
      }

      const cageAt = new Map<string, number>();
      cages.forEach((cage, index) => cage.cells.forEach(([row, col]) => cageAt.set(`${row},${col}`, index)));

      const puzzleRows = solution.map((row, r) =>
        row.map((_, c) => ({
          text: "",
          sub: letterFor(cageAt.get(`${r},${c}`) ?? 0),
          style: "box" as const,
        }))
      );
      const answerRows = solution.map((row) => row.map((value) => numberCell(value)));
      const legend = cageLegend(cages, true);

      return {
        puzzle: sheet([
          grid(puzzleRows),
          text("Cage key: letter — cells / target and operation", { size: "small", bold: true }),
          table(legend, { widths: [1 / 3, 1 / 3, 1 / 3] }),
        ]),
        answer: sheet([grid(answerRows)]),
        stats: [
          { label: "Cages", value: cages.length },
          { label: "Grid", value: `${n} × ${n}` },
          { label: "Largest cage", value: Math.max(...cages.map((cage) => cage.cells.length)) },
        ],
        warning: !cages.length
          ? "Cages could not be built; try reshaping the grid."
          : !unique
            ? "This cage layout has more than one solution — reshuffle for another."
            : undefined,
        answerNote: `Answer key — completed ${slug === "kenken" ? "KenKen" : "calcudoku"}`,
      };
    },
  };
}

export const sudokuFamily: LabToolConfig[] = [
  sudokuConfig(),
  killerConfig(),
  kakuroConfig(),
  kenkenLike("kenken"),
  kenkenLike("calcudoku"),
];
