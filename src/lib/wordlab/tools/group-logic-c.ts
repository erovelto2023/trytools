import type { LabShape, LabSpec, LabToolConfig } from "../types";
import { figure, makeRandom, sheet, shuffle, table, text } from "../sheet";

/* -------------------------------------------------------------- balance scale */

const SHAPE_NAMES = ["A", "B", "C", "D"];

type BalanceEquation = {
  coeffs: number[];
  rhs: number;
  text: string;
};

function balanceText(coeffs: number[], rhs: number): string {
  const terms = coeffs.flatMap((coefficient, index) =>
    coefficient === 0 ? [] : [`${coefficient === 1 ? "" : coefficient}${SHAPE_NAMES[index]}`]
  );
  return `${terms.join(" + ")} = ${rhs}`;
}

/** Rank of a small rational matrix, used to guarantee a unique weight solution. */
function matrixRank(rows: number[][]): number {
  const matrix = rows.map((row) => [...row]);
  let rank = 0;
  for (let column = 0; column < 4 && rank < matrix.length; column += 1) {
    let pivot = -1;
    for (let row = rank; row < matrix.length; row += 1) {
      if (Math.abs(matrix[row][column]) > 1e-9) {
        pivot = row;
        break;
      }
    }
    if (pivot < 0) continue;
    [matrix[rank], matrix[pivot]] = [matrix[pivot], matrix[rank]];
    const divisor = matrix[rank][column];
    for (let index = column; index < 4; index += 1) matrix[rank][index] /= divisor;
    for (let row = 0; row < matrix.length; row += 1) {
      if (row === rank || Math.abs(matrix[row][column]) < 1e-9) continue;
      const factor = matrix[row][column];
      for (let index = column; index < 4; index += 1) {
        matrix[row][index] -= factor * matrix[rank][index];
      }
    }
    rank += 1;
  }
  return rank;
}

function balancePool(weights: number[]): BalanceEquation[] {
  const pool: BalanceEquation[] = [];
  const seen = new Set<string>();

  const add = (coeffs: number[]) => {
    const key = coeffs.join(",");
    if (seen.has(key)) return;
    seen.add(key);
    const rhs = coeffs.reduce((total, coefficient, index) => total + coefficient * weights[index], 0);
    pool.push({ coeffs, rhs, text: balanceText(coeffs, rhs) });
  };

  for (let first = 0; first < 4; first += 1) {
    for (let second = first + 1; second < 4; second += 1) {
      for (let left = 1; left <= 2; left += 1) {
        for (let right = 1; right <= 2; right += 1) {
          const coeffs = [0, 0, 0, 0];
          coeffs[first] = left;
          coeffs[second] = right;
          add(coeffs);
        }
      }
    }
  }

  for (let first = 0; first < 4; first += 1) {
    for (let second = first + 1; second < 4; second += 1) {
      for (let third = second + 1; third < 4; third += 1) {
        for (let a = 1; a <= 2; a += 1) {
          for (let b = 1; b <= 2; b += 1) {
            for (let c = 1; c <= 2; c += 1) {
              const coeffs = [0, 0, 0, 0];
              coeffs[first] = a;
              coeffs[second] = b;
              coeffs[third] = c;
              add(coeffs);
            }
          }
        }
      }
    }
  }

  return pool;
}

const shapeLegend: LabShape[] = [
  { kind: "line", x1: 6, y1: 84, x2: 94, y2: 84, stroke: "soft", width: 1.2 },
  ...SHAPE_NAMES.map((label, index) => ({
    kind: "text" as const,
    x: 16 + index * 23,
    y: 78,
    text: label,
    size: 5,
    tone: "ink" as const,
    align: "center" as const,
    bold: true,
  })),
];

const balanceScale: LabToolConfig = {
  slug: "balance-scale",
  tagline: "Balance the scales and work out what each shape weighs.",
  instructions:
    "Every balance below is true. Each shape has the same whole-number weight everywhere on the page. Use the balances together to work out the weight of A, B, C and D.",
  fields: [
    { key: "number", label: "Balance equations", min: 4, max: 8, hint: "At least four equations are needed to pin down all four weights." },
  ],
  defaults: { number: 6 },
  examples: [
    { label: "Six balances", spec: { number: 6 } },
    { label: "Four balances", spec: { number: 4 } },
  ],
  build(spec) {
    const random = makeRandom(spec.seed + 19);
    const values = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random).slice(0, 4);
    const pool = shuffle(balancePool(values), random);
    const chosen: BalanceEquation[] = [];

    for (const equation of pool) {
      if (chosen.length >= 4) break;
      const nextRank = matrixRank([...chosen.map((row) => row.coeffs), equation.coeffs]);
      if (nextRank > chosen.length) chosen.push(equation);
    }

    // A fixed full-rank fallback keeps the generator total even if a seed is unlucky.
    if (chosen.length < 4) {
      for (const coeffs of [
        [1, 1, 0, 0],
        [1, 0, 1, 0],
        [1, 0, 0, 1],
        [0, 1, 1, 0],
      ]) {
        if (chosen.length >= 4) break;
        if (matrixRank([...chosen.map((row) => row.coeffs), coeffs]) > chosen.length) {
          const rhs = coeffs.reduce((total, coefficient, index) => total + coefficient * values[index], 0);
          chosen.push({ coeffs, rhs, text: balanceText(coeffs, rhs) });
        }
      }
    }

    const count = Math.max(4, Math.min(8, Math.round(spec.number) || 6));
    const shown = [...chosen];
    for (const equation of pool) {
      if (shown.length >= count) break;
      if (!shown.some((row) => row.text === equation.text)) shown.push(equation);
    }

    const puzzleRows = shown.map((equation, index) => ({
      cells: [String(index + 1), equation.text],
    }));
    const weightRows = SHAPE_NAMES.map((name) => ({ cells: [name, ""], blanks: [false, true] }));
    const weights = `A = ${values[0]}   B = ${values[1]}   C = ${values[2]}   D = ${values[3]}`;
    const check = (equation: BalanceEquation) =>
      `${equation.coeffs
        .flatMap((coefficient, index) =>
          coefficient === 0 ? [] : [`${coefficient === 1 ? "" : `${coefficient}×`}${values[index]}`]
        )
        .join(" + ")} = ${equation.rhs}`;

    return {
      puzzle: sheet([
        figure(
          [
            ...shapeLegend,
            { kind: "line", x1: 50, y1: 20, x2: 50, y2: 60, stroke: "ink", width: 1.4 },
            { kind: "line", x1: 14, y1: 30, x2: 86, y2: 22, stroke: "ink", width: 1.4 },
            { kind: "circle", cx: 24, cy: 44, r: 8, fill: "light", stroke: "ink", width: 1 },
            { kind: "text", x: 24, y: 56, text: "A", size: 4.5, tone: "ink", align: "center", bold: true },
            { kind: "rect", x: 37, y: 36, w: 14, h: 14, fill: "light", stroke: "ink", width: 1 },
            { kind: "text", x: 44, y: 56, text: "B", size: 4.5, tone: "ink", align: "center", bold: true },
            { kind: "polygon", points: [[65, 44], [58, 32], [72, 32]], fill: "light", stroke: "ink", width: 1 },
            { kind: "text", x: 65, y: 52, text: "C", size: 4.5, tone: "ink", align: "center", bold: true },
            { kind: "circle", cx: 82, cy: 42, r: 5, fill: "ink", stroke: "ink", width: 1 },
            { kind: "text", x: 82, y: 54, text: "D", size: 4.5, tone: "ink", align: "center", bold: true },
          ],
          1.5
        ),
        text("Weights are whole numbers from 1 to 9. Every shape has a different weight.", { size: "small", align: "center" }),
        table(puzzleRows, { widths: [0.08, 0.92], header: ["#", "Balance"] }),
        text("Shape weights", { bold: true }),
        table(weightRows, { widths: [0.3, 0.7], header: ["Shape", "Weight"] }),
      ]),
      answer: sheet([
        text(weights, { bold: true, align: "center" }),
        table(
          shown.map((equation) => ({ cells: [equation.text, check(equation)] })),
          { widths: [0.48, 0.52], header: ["Balance", "With weights"] }
        ),
      ]),
      stats: [
        { label: "Equations", value: shown.length },
        { label: "Shapes", value: 4 },
      ],
      answerNote: "Answer key — shape weights and every balance",
    };
  },
};

/* --------------------------------------------------------------- river crossing */

type Crossing = { name: string; intro: string; rules: string; steps: string[][] };

const CROSSINGS: Crossing[] = [
  {
    name: "Wolf, goat and cabbage",
    intro:
      "A farmer must carry a wolf, a goat and a cabbage across a river. The boat holds the farmer and one item.",
    rules:
      "The wolf cannot be left alone with the goat, and the goat cannot be left alone with the cabbage. The farmer must be on a bank for it to be safe.",
    steps: [
      ["1", "Take the goat across", "Left: Wolf, Cabbage | Right: Farmer, Goat"],
      ["2", "Return alone", "Left: Farmer, Wolf, Cabbage | Right: Goat"],
      ["3", "Take the wolf across", "Left: Cabbage | Right: Farmer, Wolf, Goat"],
      ["4", "Bring the goat back", "Left: Farmer, Goat, Cabbage | Right: Wolf"],
      ["5", "Take the cabbage across", "Left: Goat | Right: Farmer, Wolf, Cabbage"],
      ["6", "Return alone", "Left: Farmer, Goat | Right: Wolf, Cabbage"],
      ["7", "Take the goat across", "Left: — | Right: Farmer, Wolf, Goat, Cabbage"],
    ],
  },
  {
    name: "Missionaries and cannibals",
    intro:
      "Three missionaries and three cannibals must cross a river. The boat carries at most two people and needs someone to row it.",
    rules: "On either bank, cannibals must never outnumber missionaries while missionaries are present.",
    steps: [
      ["1", "Two cannibals cross", "Left: 3M, 1C | Right: 0M, 2C"],
      ["2", "One cannibal returns", "Left: 3M, 2C | Right: 0M, 1C"],
      ["3", "Two cannibals cross", "Left: 3M, 0C | Right: 0M, 3C"],
      ["4", "One cannibal returns", "Left: 3M, 1C | Right: 0M, 2C"],
      ["5", "Two missionaries cross", "Left: 1M, 1C | Right: 2M, 2C"],
      ["6", "A missionary and a cannibal return", "Left: 2M, 2C | Right: 1M, 1C"],
      ["7", "Two missionaries cross", "Left: 0M, 2C | Right: 3M, 1C"],
      ["8", "One cannibal returns", "Left: 0M, 3C | Right: 3M, 0C"],
      ["9", "Two cannibals cross", "Left: 0M, 1C | Right: 3M, 2C"],
      ["10", "One cannibal returns", "Left: 0M, 2C | Right: 3M, 1C"],
      ["11", "Two cannibals cross", "Left: 0M, 0C | Right: 3M, 3C"],
    ],
  },
  {
    name: "Bridge and torch",
    intro:
      "Four people must cross a bridge at night with one torch. At most two people cross at once, and a pair moves at the slower person's pace.",
    rules: "The torch must be carried on every crossing. Crossing times: 1, 2, 5 and 10 minutes.",
    steps: [
      ["1", "1 and 2 cross (2 min)", "Left: 5, 10 | Right: 1, 2 | Torch: right | Time: 2 min"],
      ["2", "1 returns (1 min)", "Left: 1, 5, 10 | Right: 2 | Torch: left | Time: 3 min"],
      ["3", "5 and 10 cross (10 min)", "Left: 1 | Right: 2, 5, 10 | Torch: right | Time: 13 min"],
      ["4", "2 returns (2 min)", "Left: 1, 2 | Right: 5, 10 | Torch: left | Time: 15 min"],
      ["5", "1 and 2 cross (2 min)", "Left: — | Right: 1, 2, 5, 10 | Torch: right | Time: 17 min"],
    ],
  },
];

const riverCrossing: LabToolConfig = {
  slug: "river-crossing",
  tagline: "Print a classic river-crossing puzzle with a step-by-step solution.",
  instructions:
    "Read the rules, then write each safe crossing in order and the exact position of every traveller afterwards. Show the boat or torch on the correct side at every step.",
  fields: [
    {
      key: "option",
      label: "Scenario",
      options: [
        { value: "wolf", label: "Wolf, goat and cabbage" },
        { value: "missionaries", label: "Missionaries and cannibals" },
        { value: "bridge", label: "Bridge and torch" },
      ],
    },
  ],
  defaults: { option: "wolf" },
  examples: [
    { label: "Wolf, goat, cabbage", spec: { option: "wolf" } },
    { label: "Bridge and torch", spec: { option: "bridge" } },
  ],
  build(spec) {
    const crossing = CROSSINGS.find((item) => item.name.toLowerCase().startsWith(spec.option)) ?? CROSSINGS[0];
    const steps = crossing.steps;
    const blankRows = Array.from({ length: Math.max(8, steps.length) }, (_, index) => ({
      cells: [String(index + 1), "", ""],
      blanks: [false, true, true],
    }));
    return {
      puzzle: sheet([
        text(crossing.name, { bold: true, size: "large" }),
        text(crossing.intro),
        text(`Rules: ${crossing.rules}`, { size: "small" }),
        table(blankRows, { widths: [0.08, 0.3, 0.62], header: ["Step", "Crossing", "Banks after (left | right)"] }),
      ]),
      answer: sheet([
        text(crossing.name, { bold: true, size: "large" }),
        table(steps.map((step) => ({ cells: step })), {
          widths: [0.08, 0.3, 0.62],
          header: ["Step", "Crossing", "Banks after (left | right)"],
        }),
        text(
          crossing.name === "Bridge and torch"
            ? `Fastest time: ${steps[steps.length - 1][2].split("Time: ")[1]} (optimal).`
            : `Solved in ${steps.length} crossings.`,
          { bold: true }
        ),
      ]),
      stats: [
        { label: "Crossings", value: steps.length },
        { label: "Scenario", value: crossing.name },
      ],
      answerNote: "Answer key — every crossing and the exact bank positions",
    };
  },
};

/* ----------------------------------------------------------------- scheduling */

const SCHEDULE_SLOTS = [
  "Monday 9:00",
  "Monday 10:00",
  "Tuesday 9:00",
  "Tuesday 10:00",
  "Wednesday 9:00",
  "Wednesday 10:00",
];
const SCHEDULE_ACTIVITIES = ["Maths", "Art", "Science", "Music", "Reading", "PE"];
const SCHEDULE_DAYS = ["Monday", "Tuesday", "Wednesday"];

const schedule: LabToolConfig = {
  slug: "scheduling",
  tagline: "Place activities into a timetable using a set of logic clues.",
  instructions:
    "Write each activity in one timetable slot. Every activity is used once, and every clue must be true.",
  fields: [
    { key: "number", label: "Clues to show", min: 5, max: 6, hint: "Five clues are enough; a sixth adds a true cross-check." },
  ],
  defaults: { number: 6 },
  examples: [
    { label: "Six lessons", spec: { number: 6 } },
    { label: "Five clues", spec: { number: 5 } },
  ],
  build(spec) {
    const random = makeRandom(spec.seed + 31);
    const order = shuffle(SCHEDULE_ACTIVITIES, random);
    const scheduleRows = SCHEDULE_SLOTS.map((slot, index) => ({ slot, activity: order[index] }));

    const anchorSlots = shuffle([0, 1, 2, 3, 4, 5], random).slice(0, 3).sort((a, b) => a - b);
    const anchors = new Set(anchorSlots);
    const clues = anchorSlots.map((index) => `The ${SCHEDULE_SLOTS[index]} lesson is ${order[index]}.`);
    const remainingSlots = [0, 1, 2, 3, 4, 5].filter((index) => !anchors.has(index));
    const remaining = remainingSlots.map((index) => order[index]);
    clues.push(`${remaining[0]} comes before ${remaining[1]}.`);
    clues.push(`${remaining[1]} comes before ${remaining[2]}.`);

    const count = Math.max(5, Math.min(6, Math.round(spec.number) || 6));
    if (count === 6) {
      const day = Math.floor(random() * SCHEDULE_DAYS.length);
      const first = order[day * 2];
      const second = order[day * 2 + 1];
      clues.push(`The two ${SCHEDULE_DAYS[day]} lessons are ${first} and ${second}.`);
    }

    const shown = shuffle(clues.slice(0, count), random);

    return {
      puzzle: sheet([
        text("Clues", { bold: true }),
        ...shown.map((clue, index) => text(`${index + 1}. ${clue}`, { size: "small" })),
        table(
          scheduleRows.map((row) => ({ cells: [row.slot, ""], blanks: [false, true] })),
          { widths: [0.38, 0.62], header: ["Time", "Activity"] }
        ),
      ]),
      answer: sheet([
        table(
          scheduleRows.map((row) => ({ cells: [row.slot, row.activity] })),
          { widths: [0.38, 0.62], header: ["Time", "Activity"] }
        ),
      ]),
      stats: [
        { label: "Activities", value: SCHEDULE_ACTIVITIES.length },
        { label: "Clues", value: shown.length },
      ],
      answerNote: "Answer key — completed timetable",
    };
  },
};

/* ---------------------------------------------------------------- island bridge */

type Point = [number, number];

const ISLAND_POINTS: Point[] = [
  [14, 22],
  [50, 12],
  [82, 26],
  [24, 62],
  [58, 52],
  [86, 70],
];
const ISLAND_NAMES = ["A", "B", "C", "D", "E", "F"];
const ISLAND_EDGES: [number, number][] = [];
for (let first = 0; first < ISLAND_POINTS.length; first += 1) {
  for (let second = first + 1; second < ISLAND_POINTS.length; second += 1) {
    ISLAND_EDGES.push([first, second]);
  }
}

function orientation(a: Point, b: Point, c: Point): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function between(a: number, b: number, value: number): boolean {
  return value >= Math.min(a, b) - 1e-9 && value <= Math.max(a, b) + 1e-9;
}

function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (Math.abs(o1) < 1e-9 && between(a[0], b[0], c[0]) && between(a[1], b[1], c[1])) return true;
  if (Math.abs(o2) < 1e-9 && between(a[0], b[0], d[0]) && between(a[1], b[1], d[1])) return true;
  if (Math.abs(o3) < 1e-9 && between(c[0], d[0], a[0]) && between(c[1], d[1], a[1])) return true;
  if (Math.abs(o4) < 1e-9 && between(c[0], d[0], b[0]) && between(c[1], d[1], b[1])) return true;
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function pointOnEdge(point: Point, a: Point, b: Point): boolean {
  if (point === a || point === b) return false;
  if (Math.abs(orientation(a, b, point)) > 1e-9) return false;
  return between(a[0], b[0], point[0]) && between(a[1], b[1], point[1]);
}

/** Keeps a bridge from clipping an island that is not one of its endpoints. */
function pointNearEdge(point: Point, a: Point, b: Point): boolean {
  if (point === a || point === b) return false;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return false;
  const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared));
  const nearestX = a[0] + t * dx;
  const nearestY = a[1] + t * dy;
  return Math.hypot(point[0] - nearestX, point[1] - nearestY) < 7.8;
}

function isConnected(edges: [number, number][]): boolean {
  const seen = new Set<number>([0]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [a, b] of edges) {
      if (seen.has(a) && !seen.has(b)) {
        seen.add(b);
        changed = true;
      } else if (seen.has(b) && !seen.has(a)) {
        seen.add(a);
        changed = true;
      }
    }
  }
  return seen.size === ISLAND_POINTS.length;
}

let PLANAR_SETS: Map<number, [number, number][][]> | null = null;

function planarBridgeSets(): Map<number, [number, number][][]> {
  if (PLANAR_SETS) return PLANAR_SETS;
  const bySize = new Map<number, [number, number][][]>();
  for (let size = 5; size <= 9; size += 1) bySize.set(size, []);

  for (let mask = 0; mask < 1 << ISLAND_EDGES.length; mask += 1) {
    const edges: [number, number][] = [];
    for (let index = 0; index < ISLAND_EDGES.length; index += 1) {
      if (mask & (1 << index)) edges.push(ISLAND_EDGES[index]);
    }
    if (edges.length < 5 || edges.length > 9) continue;

    let crossing = false;
    for (let first = 0; first < edges.length && !crossing; first += 1) {
      for (let second = first + 1; second < edges.length; second += 1) {
        const [a, b] = edges[first];
        const [c, d] = edges[second];
        if (a === c || a === d || b === c || b === d) continue;
        if (segmentsCross(ISLAND_POINTS[a], ISLAND_POINTS[b], ISLAND_POINTS[c], ISLAND_POINTS[d])) {
          crossing = true;
          break;
        }
      }
    }
    if (crossing) continue;

    for (const [a, b] of edges) {
      for (let point = 0; point < ISLAND_POINTS.length; point += 1) {
        if (
          pointOnEdge(ISLAND_POINTS[point], ISLAND_POINTS[a], ISLAND_POINTS[b]) ||
          pointNearEdge(ISLAND_POINTS[point], ISLAND_POINTS[a], ISLAND_POINTS[b])
        ) {
          crossing = true;
          break;
        }
      }
      if (crossing) break;
    }
    if (crossing || !isConnected(edges)) continue;
    bySize.get(edges.length)!.push(edges);
  }

  PLANAR_SETS = bySize;
  return bySize;
}

const islandBridge: LabToolConfig = {
  slug: "island-bridge",
  tagline: "Count the bridges on a clean island map and spot the odd-degree islands.",
  instructions:
    "Each line is a bridge. Count how many bridges meet at each island, write the counts in the table, then circle every island with an odd number of bridges.",
  fields: [{ key: "number", label: "Bridges on the map", min: 5, max: 9 }],
  defaults: { number: 7 },
  examples: [{ label: "Seven bridges", spec: { number: 7 } }],
  build(spec) {
    const wanted = Math.max(5, Math.min(9, Math.round(spec.number) || 7));
    const random = makeRandom(spec.seed + 77);
    const candidates = planarBridgeSets().get(wanted) ?? [];
    const fallback: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 5],
      [5, 3],
      [3, 0],
    ];
    const chosen = candidates.length
      ? candidates[Math.floor(random() * candidates.length)]
      : fallback;
    const degrees = ISLAND_NAMES.map(
      (_, index) => chosen.filter(([a, b]) => a === index || b === index).length
    );
    const odd = ISLAND_NAMES.filter((_, index) => degrees[index] % 2 === 1);

    const islandShapes = (): LabShape[] => [
      ...chosen.map(([a, b]) => ({
        kind: "line" as const,
        x1: ISLAND_POINTS[a][0],
        y1: ISLAND_POINTS[a][1],
        x2: ISLAND_POINTS[b][0],
        y2: ISLAND_POINTS[b][1],
        stroke: "ink" as const,
        width: 2.2,
      })),
      ...ISLAND_POINTS.map(([x, y]) => ({
        kind: "circle" as const,
        cx: x,
        cy: y,
        r: 7,
        fill: "white" as const,
        stroke: "ink" as const,
        width: 1.4,
      })),
      ...ISLAND_POINTS.map(([x, y], index) => ({
        kind: "text" as const,
        x,
        y,
        text: ISLAND_NAMES[index],
        size: 5,
        tone: "ink" as const,
        align: "center" as const,
        bold: true,
      })),
    ];

    const tableWidths = [0.16, 0.14, 0.14, 0.14, 0.14, 0.14, 0.14];
    const countRow = (blank: boolean) => ({
      cells: ["Bridges", ...degrees.map((degree) => (blank ? "" : String(degree)))],
      blanks: [false, ...degrees.map(() => blank)],
    });

    return {
      puzzle: sheet([
        figure(islandShapes(), 1.4),
        text("Each line is one bridge. Count the bridges touching each island.", { size: "small" }),
        table([countRow(true)], { header: ["Island", ...ISLAND_NAMES], widths: tableWidths }),
        text("Circle the islands with an odd number of bridges.", { size: "small" }),
      ]),
      answer: sheet([
        figure(islandShapes(), 1.4),
        table([countRow(false)], { header: ["Island", ...ISLAND_NAMES], widths: tableWidths }),
        text(`Bridges: ${chosen.map(([a, b]) => `${ISLAND_NAMES[a]}–${ISLAND_NAMES[b]}`).join(", ")}.`, {
          size: "small",
        }),
        text(
          `Total bridges: ${chosen.length}. Odd-degree islands: ${odd.length ? odd.join(", ") : "none"}.`,
          { bold: true }
        ),
      ]),
      stats: [
        { label: "Islands", value: ISLAND_POINTS.length },
        { label: "Bridges", value: chosen.length },
      ],
      answerNote: "Answer key — bridge counts, edge list and odd-degree islands",
    };
  },
};

/* ----------------------------------------------------------- deductive reasoning */

const DEDUCTIONS: { question: string; answer: string; why: string }[] = [
  { question: "If all Bloops are Razzies and all Razzies are Lazzies, are all Bloops Lazzies?", answer: "Yes", why: "The two statements chain together." },
  { question: "Mia is taller than Jo. Jo is taller than Sam. Who is shortest?", answer: "Sam", why: "Mia > Jo > Sam." },
  { question: "A number is even and greater than 10 but less than 14. What is it?", answer: "12", why: "12 is the only even number in the range." },
  { question: "If today is Wednesday, what day is it three days after tomorrow?", answer: "Sunday", why: "Tomorrow is Thursday; three days later is Sunday." },
  { question: "All roses are flowers. Some flowers fade quickly. Can we conclude some roses fade quickly?", answer: "No", why: "The quick-fading flowers may be other flowers." },
  { question: "A red box is left of a blue box. The blue box is left of a green box. Which box is in the middle?", answer: "Blue", why: "Red, blue, green." },
  { question: "If 5 machines make 5 widgets in 5 minutes, how long do 100 machines take to make 100 widgets?", answer: "5 minutes", why: "Each machine makes one widget in five minutes." },
  { question: "Sam is twice as old as Ali. Ali is 6. How old is Sam?", answer: "12", why: "2 × 6 = 12." },
  { question: "A cube has how many edges?", answer: "12", why: "Four top, four bottom and four vertical edges." },
  { question: "If no cats like water and some pets are cats, do some pets dislike water?", answer: "Yes", why: "Those cats are pets that dislike water." },
];

const deductiveReasoning: LabToolConfig = {
  slug: "deductive-reasoning",
  tagline: "A mixed page of short deduction questions with explained answers.",
  instructions: "Read each question carefully and write your answer on the line. Explain your reasoning in the answer key.",
  fields: [{ key: "number", label: "Questions", min: 5, max: 10 }],
  defaults: { number: 8 },
  examples: [{ label: "Quick five", spec: { number: 5 } }],
  build(spec) {
    const count = Math.max(5, Math.min(DEDUCTIONS.length, Math.round(spec.number) || 8));
    const chosen = shuffle(DEDUCTIONS, makeRandom(spec.seed + 53)).slice(0, count);
    return {
      puzzle: sheet([
        table(
          chosen.map((item, index) => ({ cells: [String(index + 1), item.question, ""], blanks: [false, false, true] })),
          { widths: [0.08, 0.68, 0.24] }
        ),
      ]),
      answer: sheet([
        table(chosen.map((item, index) => ({ cells: [String(index + 1), item.answer, item.why] })), {
          widths: [0.07, 0.2, 0.73],
          header: ["#", "Answer", "Reasoning"],
        }),
      ]),
      stats: [
        { label: "Questions", value: chosen.length },
        { label: "Skill", value: "Deduction" },
      ],
      answerNote: "Answer key — answers and reasoning",
    };
  },
};

export const logicCFamily: LabToolConfig[] = [
  balanceScale,
  riverCrossing,
  schedule,
  islandBridge,
  deductiveReasoning,
];
