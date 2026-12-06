import type { LabCell, LabShape, LabToolConfig } from "../types";
import { figure, grid, makeRandom, sheet, shuffle, table, text } from "../sheet";
import { countShikakuSolutions } from "../solvers";

const binaryValue = (value: number) => value.toString(2);
const subscript = (value: string) => `${value}\u2082`;

const binaryConfig: LabToolConfig = {
  slug: "binary",
  tagline: "Practise binary place value, conversions and simple binary addition.",
  instructions:
    "Use the place values 32, 16, 8, 4, 2 and 1 to convert each number. Write binary answers with only 0s and 1s, then add the final binary sums.",
  fields: [
    { key: "number", label: "Conversion questions", min: 6, max: 20 },
    {
      key: "option",
      label: "Conversion direction",
      options: [
        { value: "both", label: "Both directions" },
        { value: "d2b", label: "Decimal to binary" },
        { value: "b2d", label: "Binary to decimal" },
      ],
    },
  ],
  defaults: { number: 12, option: "both" },
  examples: [
    { label: "Mixed practice", spec: { number: 12, option: "both" } },
    { label: "Decimal to binary", spec: { number: 10, option: "d2b" } },
    { label: "Binary to decimal", spec: { number: 10, option: "b2d" } },
  ],
  build(spec) {
    const count = Math.max(6, Math.min(20, Math.round(spec.number) || 12));
    const random = makeRandom(spec.seed);
    const used = new Set<number>();
    const values: number[] = [];
    while (values.length < count) {
      const value = 1 + Math.floor(random() * 63);
      if (!used.has(value)) {
        used.add(value);
        values.push(value);
      }
    }

    const direction = spec.option === "d2b" || spec.option === "b2d" ? spec.option : "both";
    const rows = values.map((value, index) => {
      const toBinary = direction === "both" ? random() < 0.5 : direction === "d2b";
      return {
        number: index + 1,
        prompt: toBinary ? `${value} =` : `${subscript(binaryValue(value))} =`,
        answer: toBinary ? `${subscript(binaryValue(value))} (${value})` : `${value}`,
      };
    });

    const sums = Array.from({ length: 4 }, () => {
      const a = 3 + Math.floor(random() * 13);
      const b = 3 + Math.floor(random() * (16 - Math.max(3, a > 12 ? 15 : 13)));
      const left = Math.min(a, 15);
      const right = Math.max(1, Math.min(15, b));
      return { left, right, total: left + right };
    });

    const reminder = "Place values: 32 · 16 · 8 · 4 · 2 · 1";
    return {
      puzzle: sheet([
        text(reminder, { size: "small", bold: true }),
        table(
          rows.map((row) => ({ cells: [String(row.number), row.prompt, ""], blanks: [false, false, true] })),
          { widths: [0.09, 0.53, 0.38] }
        ),
        text("Binary addition — write each answer in binary.", { size: "small", bold: true }),
        table(
          sums.map((sum) => ({ cells: [`${subscript(binaryValue(sum.left))} + ${subscript(binaryValue(sum.right))}`, ""], blanks: [false, true] })),
          { widths: [0.55, 0.45] }
        ),
      ]),
      answer: sheet([
        table(
          rows.map((row) => ({ cells: [String(row.number), row.prompt, row.answer] })),
          { widths: [0.09, 0.43, 0.48] }
        ),
        text("Binary addition", { size: "small", bold: true }),
        table(
          sums.map((sum) => ({
            cells: [`${subscript(binaryValue(sum.left))} + ${subscript(binaryValue(sum.right))}`, `${subscript(binaryValue(sum.total))} (${sum.total})`],
          })),
          { widths: [0.55, 0.45] }
        ),
      ]),
      stats: [
        { label: "Conversions", value: rows.length },
        { label: "Additions", value: sums.length },
        { label: "Largest value", value: Math.max(...values) },
      ],
      warning: undefined,
      answerNote: "Answer key — binary and decimal forms",
    };
  },
};

type Maze = {
  n: number;
  values: number[][];
  path: Set<string>;
  step: number;
};

function buildMaze(n: number, random: () => number): Maze {
  const moves = [
    ...Array.from({ length: n - 1 }, () => "R"),
    ...Array.from({ length: n - 1 }, () => "D"),
  ];
  const ordered = shuffle(moves, random);
  let row = 0;
  let column = 0;
  const path = new Set<string>(["0,0"]);
  ordered.forEach((move) => {
    if (move === "R") column += 1;
    else row += 1;
    path.add(`${row},${column}`);
  });

  const step = 3 + Math.floor(random() * 4);
  const values = Array.from({ length: n }, () => Array.from({ length: n }, () => 0));
  let next = step;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (path.has(`${r},${c}`)) {
        values[r][c] = next;
        next += step;
      }
    }
  }
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (path.has(`${r},${c}`)) continue;
      let filler = 1 + Math.floor(random() * 99);
      while (filler % step === 0 || filler === step) filler = 1 + Math.floor(random() * 99);
      values[r][c] = filler;
    }
  }
  return { n, values, path, step };
}

const mazeConfig: LabToolConfig = {
  slug: "math-maze",
  tagline: "Colour a path of multiples from the start to the finish.",
  instructions:
    "Begin at S and finish at F. Move up, down, left or right through squares that follow the same number rule. Colour the whole path — there is only one route.",
  fields: [{ key: "number", label: "Maze size", min: 5, max: 9, hint: "A larger grid makes a longer path." }],
  defaults: { number: 6 },
  examples: [
    { label: "6 × 6", spec: { number: 6 } },
    { label: "8 × 8", spec: { number: 8 } },
  ],
  build(spec) {
    const n = Math.max(5, Math.min(9, Math.round(spec.number) || 6));
    const random = makeRandom(spec.seed);
    const maze = buildMaze(n, random);

    const cellRows = (solution: boolean): LabCell[][] =>
      maze.values.map((row, r) =>
        row.map((value, c) => {
          const onPath = maze.path.has(`${r},${c}`);
          const start = r === 0 && c === 0;
          const finish = r === n - 1 && c === n - 1;
          return {
            text: String(value),
            sub: start ? "S" : finish ? "F" : undefined,
            style: onPath ? (solution ? ("shaded" as const) : ("box" as const)) : ("box" as const),
          };
        })
      );

    return {
      puzzle: sheet([text(`Rule: follow the multiples of ${maze.step}, adding ${maze.step} each step.`, { size: "small" }), grid(cellRows(false))]),
      answer: sheet([
        grid(cellRows(true)),
        text(`The path is ${Array.from({ length: 2 * n - 1 }, (_, index) => maze.step * (index + 1)).join(" → ")}.`, { size: "small" }),
      ]),
      stats: [
        { label: "Grid", value: `${n} × ${n}` },
        { label: "Path length", value: 2 * n - 1 },
        { label: "Rule", value: `Multiples of ${maze.step}` },
      ],
      warning: undefined,
      answerNote: "Answer key — path coloured",
    };
  },
};

type LogicPuzzle = { givens: string; answer: string; note: string };

function arithmeticPuzzle(kind: number, random: () => number): LogicPuzzle {
  const a = 2 + Math.floor(random() * 9);
  const b = 2 + Math.floor(random() * 9);
  const c = 2 + Math.floor(random() * 9);
  if (kind % 4 === 0) {
    return {
      givens: `A + A = ${a + a}   ·   A + B = ${a + b}`,
      answer: `B = ${b}`,
      note: `A = ${a}`,
    };
  }
  if (kind % 4 === 1) {
    const high = Math.max(a, b);
    const low = Math.min(a, b);
    return {
      givens: `A + B = ${high + low}   ·   A − B = ${high - low}`,
      answer: `A = ${high}, B = ${low}`,
      note: "Add the two equations, then divide by two.",
    };
  }
  if (kind % 4 === 2) {
    return {
      givens: `2 × A = ${a * 2}   ·   A + B = ${a + b}`,
      answer: `B = ${b}`,
      note: `A = ${a}`,
    };
  }
  return {
    givens: `A = ${a}   ·   B = ${b}   ·   A + B + C = ${a + b + c}`,
    answer: `C = ${c}`,
    note: "Subtract A and B from the total.",
  };
}

const arithmeticConfig: LabToolConfig = {
  slug: "arithmetic-logic",
  tagline: "Use balance equations to work out the hidden values.",
  instructions:
    "Each row gives two or three true statements. Use them together to find the value of the letter asked for. Write the value on the line.",
  fields: [{ key: "number", label: "Puzzles", min: 4, max: 12 }],
  defaults: { number: 8 },
  examples: [{ label: "Mixed equations", spec: { number: 8 } }, { label: "Long set", spec: { number: 12 } }],
  build(spec) {
    const count = Math.max(4, Math.min(12, Math.round(spec.number) || 8));
    const random = makeRandom(spec.seed);
    const puzzles = Array.from({ length: count }, (_, index) => arithmeticPuzzle(index, random));

    return {
      puzzle: sheet([
        table(
          puzzles.map((puzzle, index) => ({
            cells: [String(index + 1), puzzle.givens, ""],
            blanks: [false, false, true],
          })),
          { widths: [0.08, 0.66, 0.26] }
        ),
        text("Write the value of the letter asked for in each row.", { size: "small" }),
      ]),
      answer: sheet([
        table(
          puzzles.map((puzzle, index) => ({ cells: [String(index + 1), puzzle.givens, puzzle.answer] })),
          { widths: [0.08, 0.55, 0.37] }
        ),
        text("Working: " + puzzles.map((puzzle) => puzzle.note).join(" · "), { size: "small" }),
      ]),
      stats: [
        { label: "Puzzles", value: puzzles.length },
        { label: "Letters used", value: "A, B, C" },
        { label: "Answer key", value: "Included" },
      ],
      warning: undefined,
      answerNote: "Answer key — values and working",
    };
  },
};

type Rectangle = { r: number; c: number; w: number; h: number };

function tileGrid(n: number, random: () => number): Rectangle[] {
  const owner = Array.from({ length: n }, () => Array.from({ length: n }, () => -1));
  const rectangles: Rectangle[] = [];

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (owner[r][c] !== -1) continue;
      let maxW = 0;
      while (c + maxW < n) {
        let free = true;
        for (let y = r; y < n && free; y += 1) {
          if (owner[y][c + maxW] !== -1) free = false;
        }
        if (!free) break;
        maxW += 1;
      }
      let maxH = 0;
      while (r + maxH < n) {
        let free = true;
        for (let x = c; x < c + maxW && free; x += 1) {
          if (owner[r + maxH][x] !== -1) free = false;
        }
        if (!free) break;
        maxH += 1;
      }

      const options: { w: number; h: number; weight: number }[] = [];
      for (let w = 1; w <= Math.min(3, maxW); w += 1) {
        for (let h = 1; h <= Math.min(3, maxH); h += 1) {
          const area = w * h;
          options.push({ w, h, weight: area * area });
        }
      }
      const total = options.reduce((sum, option) => sum + option.weight, 0);
      let pick = random() * total;
      let chosen = options[options.length - 1];
      for (const option of options) {
        pick -= option.weight;
        if (pick <= 0) {
          chosen = option;
          break;
        }
      }

      const index = rectangles.length;
      for (let y = r; y < r + chosen.h; y += 1) {
        for (let x = c; x < c + chosen.w; x += 1) owner[y][x] = index;
      }
      rectangles.push({ r, c, w: chosen.w, h: chosen.h });
    }
  }
  return rectangles;
}

const labelFor = (index: number) =>
  index < 26 ? String.fromCharCode(65 + index) : `${String.fromCharCode(65 + (index % 26))}${Math.floor(index / 26) + 1}`;

const shikakuConfig: LabToolConfig = {
  slug: "shikaku",
  tagline: "Divide the grid into rectangles that match each area clue.",
  instructions:
    "Draw straight lines on the grid to divide it into rectangles. Every rectangle must contain exactly one number, and that number is the rectangle's area in squares.",
  fields: [{ key: "number", label: "Grid size", min: 5, max: 9 }],
  defaults: { number: 7 },
  examples: [{ label: "7 × 7", spec: { number: 7 } }, { label: "9 × 9", spec: { number: 9 } }],
  build(spec) {
    const n = Math.max(5, Math.min(9, Math.round(spec.number) || 7));
    let rectangles: Rectangle[] = [];
    let cluePositions: { r: number; c: number; area: number }[] = [];
    let unique = false;

    for (let attempt = 0; attempt < 20 && !unique; attempt += 1) {
      const random = makeRandom(spec.seed + attempt * 7919);
      const layout = tileGrid(n, random);
      const clues = layout.map((rect) => ({
        r: rect.r + Math.floor(random() * rect.h),
        c: rect.c + Math.floor(random() * rect.w),
        area: rect.w * rect.h,
      }));
      rectangles = layout;
      cluePositions = clues;
      unique = countShikakuSolutions(n, clues) === 1;
    }

    const clueCells = new Map<string, string>();
    const answerLetters = new Map<string, string>();

    rectangles.forEach((rect, index) => {
      const clue = cluePositions[index];
      clueCells.set(`${clue.r},${clue.c}`, String(clue.area));
      for (let r = rect.r; r < rect.r + rect.h; r += 1) {
        for (let c = rect.c; c < rect.c + rect.w; c += 1) {
          answerLetters.set(`${r},${c}`, labelFor(index));
        }
      }
    });

    const rows = (solution: boolean): LabCell[][] =>
      Array.from({ length: n }, (_, r) =>
        Array.from({ length: n }, (_, c) => ({
          text: solution ? answerLetters.get(`${r},${c}`) ?? "" : clueCells.get(`${r},${c}`) ?? "",
          style: "box" as const,
        }))
      );

    return {
      puzzle: sheet([grid(rows(false))]),
      answer: sheet([grid(rows(true)), text("Cells with the same letter belong to one rectangle.", { size: "small" })]),
      stats: [
        { label: "Grid", value: `${n} × ${n}` },
        { label: "Rectangles", value: rectangles.length },
        { label: "Largest area", value: Math.max(...rectangles.map((rect) => rect.w * rect.h)) },
      ],
      warning: !unique ? "This grid has more than one way to divide it — reshuffle for another." : undefined,
      answerNote: "Answer key — rectangles lettered",
    };
  },
};

type Edge = { x1: number; y1: number; x2: number; y2: number };

function boundaryLoop(n: number, random: () => number): { edges: Edge[]; cells: Set<string> } {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const target = Math.max(6, Math.round(n * n * (0.32 + random() * 0.18)));
    const cells = new Set<string>([`${Math.floor(n / 2)},${Math.floor(n / 2)}`]);
    while (cells.size < target) {
      const choices: [number, number][] = [];
      cells.forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && !cells.has(`${nr},${nc}`)) choices.push([nr, nc]);
        }
      });
      if (!choices.length) break;
      const [r, c] = choices[Math.floor(random() * choices.length)];
      cells.add(`${r},${c}`);
    }

    const edges: Edge[] = [];
    const seen = new Set<string>();
    cells.forEach((key) => {
      const [r, c] = key.split(",").map(Number);
      const add = (id: string, x1: number, y1: number, x2: number, y2: number) => {
        if (seen.has(id)) return;
        seen.add(id);
        edges.push({ x1, y1, x2, y2 });
      };
      if (r === 0 || !cells.has(`${r - 1},${c}`)) add(`h-${r}-${c}`, c, r, c + 1, r);
      if (r === n - 1 || !cells.has(`${r + 1},${c}`)) add(`h-${r + 1}-${c}`, c, r + 1, c + 1, r + 1);
      if (c === 0 || !cells.has(`${r},${c - 1}`)) add(`v-${r}-${c}`, c, r, c, r + 1);
      if (c === n - 1 || !cells.has(`${r},${c + 1}`)) add(`v-${r}-${c + 1}`, c + 1, r, c + 1, r + 1);
    });

    const degree = new Map<string, number>();
    edges.forEach((edge) => {
      for (const key of [`${edge.x1},${edge.y1}`, `${edge.x2},${edge.y2}`]) {
        degree.set(key, (degree.get(key) ?? 0) + 1);
      }
    });
    if ([...degree.values()].every((value) => value === 2)) return { edges, cells };
  }

  // Fallback: a rectangular loop inset from the edge.
  const cells = new Set<string>();
  for (let r = 1; r < n - 1; r += 1) {
    for (let c = 1; c < n - 1; c += 1) cells.add(`${r},${c}`);
  }
  const edges: Edge[] = [];
  const left = 1;
  const right = n - 1;
  const top = 1;
  const bottom = n - 1;
  for (let c = left; c < right; c += 1) {
    edges.push({ x1: c, y1: top, x2: c + 1, y2: top });
    edges.push({ x1: c, y1: bottom, x2: c + 1, y2: bottom });
  }
  for (let r = top; r < bottom; r += 1) {
    edges.push({ x1: left, y1: r, x2: left, y2: r + 1 });
    edges.push({ x1: right, y1: r, x2: right, y2: r + 1 });
  }
  return { edges, cells };
}

const slitherlinkConfig: LabToolConfig = {
  slug: "slitherlink",
  tagline: "Join the dots into one closed loop that matches every number.",
  instructions:
    "Draw one continuous loop along the grid lines. The loop never crosses itself or branches. A number in a cell tells how many of its four sides are part of the loop.",
  fields: [{ key: "number", label: "Grid size", min: 5, max: 8 }],
  defaults: { number: 6 },
  examples: [{ label: "6 × 6", spec: { number: 6 } }, { label: "8 × 8", spec: { number: 8 } }],
  build(spec) {
    const n = Math.max(5, Math.min(8, Math.round(spec.number) || 6));
    const random = makeRandom(spec.seed);
    const loop = boundaryLoop(n, random);
    const edgeSet = new Set<string>();
    loop.edges.forEach((edge) => {
      if (edge.y1 === edge.y2) {
        edgeSet.add(`h:${edge.y1}:${Math.min(edge.x1, edge.x2)}`);
      } else {
        edgeSet.add(`v:${edge.x1}:${Math.min(edge.y1, edge.y2)}`);
      }
    });

    const clues: number[][] = Array.from({ length: n }, (_, r) =>
      Array.from({ length: n }, (_, c) => {
        let total = 0;
        if (edgeSet.has(`h:${r}:${c}`)) total += 1;
        if (edgeSet.has(`h:${r + 1}:${c}`)) total += 1;
        if (edgeSet.has(`v:${c}:${r}`)) total += 1;
        if (edgeSet.has(`v:${c + 1}:${r}`)) total += 1;
        return total;
      })
    );

    const pad = 12;
    const span = 76;
    const cell = span / n;
    const xAt = (x: number) => pad + x * cell;
    const yAt = (y: number) => pad + y * cell;

    const baseShapes = (): LabShape[] => {
      const shapes: LabShape[] = [];
      for (let r = 0; r <= n; r += 1) {
        shapes.push({ kind: "line", x1: pad, y1: yAt(r), x2: pad + span, y2: yAt(r), stroke: "soft", width: 0.35 });
      }
      for (let c = 0; c <= n; c += 1) {
        shapes.push({ kind: "line", x1: xAt(c), y1: pad, x2: xAt(c), y2: pad + span, stroke: "soft", width: 0.35 });
      }
      for (let r = 0; r <= n; r += 1) {
        for (let c = 0; c <= n; c += 1) {
          shapes.push({ kind: "circle", cx: xAt(c), cy: yAt(r), r: 0.85, fill: "ink" });
        }
      }
      clues.forEach((row, r) => {
        row.forEach((value, c) => {
          if (!value) return;
          shapes.push({
            kind: "text",
            x: xAt(c + 0.5),
            y: yAt(r + 0.5),
            text: String(value),
            size: Math.min(5, 34 / n),
            align: "center",
            tone: "ink",
            bold: true,
          });
        });
      });
      return shapes;
    };

    const answerShapes = baseShapes();
    loop.edges.forEach((edge) => {
      answerShapes.push({
        kind: "line",
        x1: xAt(edge.x1),
        y1: yAt(edge.y1),
        x2: xAt(edge.x2),
        y2: yAt(edge.y2),
        stroke: "accent",
        width: 2.4,
      });
    });

    return {
      puzzle: sheet([figure(baseShapes(), 1)]),
      answer: sheet([figure(answerShapes, 1), text("The thick line is one closed loop.", { size: "small" })]),
      stats: [
        { label: "Grid", value: `${n} × ${n}` },
        { label: "Loop segments", value: loop.edges.length },
        { label: "Enclosed cells", value: loop.cells.size },
      ],
      warning: undefined,
      answerNote: "Answer key — loop drawn",
    };
  },
};

export const mathGridFamily: LabToolConfig[] = [
  binaryConfig,
  mazeConfig,
  arithmeticConfig,
  shikakuConfig,
  slitherlinkConfig,
];
