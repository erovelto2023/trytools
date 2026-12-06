import type { LabCell, LabShape, LabSpec, LabToolConfig } from "../types";
import { figure, grid, makeRandom, sheet, shuffle, table, text } from "../sheet";

type Point = { r: number; c: number };
type NumberRule = { label: string; apply: (values: number[]) => number[]; description: string };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/* -------------------------------------------------------------- pathfinding */

const PATH_SIZE = 7;
const START: Point = { r: 0, c: 0 };
const EXIT: Point = { r: PATH_SIZE - 1, c: PATH_SIZE - 1 };

const pointKey = (point: Point) => `${point.r},${point.c}`;

function pathNeighbours(point: Point): Point[] {
  return [
    { r: point.r - 1, c: point.c },
    { r: point.r + 1, c: point.c },
    { r: point.r, c: point.c - 1 },
    { r: point.r, c: point.c + 1 },
  ].filter((next) => next.r >= 0 && next.r < PATH_SIZE && next.c >= 0 && next.c < PATH_SIZE);
}

function shortestPath(walls: Set<string>): Point[] | null {
  const queue: Point[] = [START];
  const previous = new Map<string, string | null>([[pointKey(START), null]]);
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    if (current.r === EXIT.r && current.c === EXIT.c) {
      const path: Point[] = [];
      let key: string | null = pointKey(current);
      while (key) {
        const [r, c] = key.split(",").map(Number);
        path.push({ r, c });
        key = previous.get(key) ?? null;
      }
      return path.reverse();
    }
    for (const next of pathNeighbours(current)) {
      const key = pointKey(next);
      if (walls.has(key) || previous.has(key)) continue;
      previous.set(key, pointKey(current));
      queue.push(next);
    }
  }
  return null;
}

function renderPathGrid(walls: Set<string>, path: Point[] = []): LabCell[][] {
  const onPath = new Set(path.map(pointKey));
  return Array.from({ length: PATH_SIZE }, (_, r) =>
    Array.from({ length: PATH_SIZE }, (_, c) => {
      const point = { r, c };
      const key = pointKey(point);
      if (r === START.r && c === START.c) return { text: "S", style: "circle" as const };
      if (r === EXIT.r && c === EXIT.c) return { text: "E", style: "circle" as const };
      if (walls.has(key)) return { text: "", style: "shaded" as const };
      if (onPath.has(key)) return { text: "•", style: "circle" as const };
      return { text: "" };
    })
  );
}

function directionsFor(path: Point[]): string {
  const moves: string[] = [];
  for (let index = 1; index < path.length; index += 1) {
    const previous = path[index - 1];
    const current = path[index];
    if (current.r === previous.r - 1) moves.push("U");
    else if (current.r === previous.r + 1) moves.push("D");
    else if (current.c === previous.c - 1) moves.push("L");
    else moves.push("R");
  }
  return moves.join(" ");
}

function pathfindingBuild(spec: LabSpec) {
  const wanted = clamp(Math.round(spec.number) || 18, 10, 24);
  let walls = new Set<string>();
  let path: Point[] | null = null;
  let best: { walls: Set<string>; path: Point[] } | null = null;

  for (let attempt = 0; attempt < 90; attempt += 1) {
    const attemptRandom = makeRandom(spec.seed + 401 + attempt * 7919);
    const candidates = shuffle(
      Array.from({ length: PATH_SIZE * PATH_SIZE }, (_, index) => ({ r: Math.floor(index / PATH_SIZE), c: index % PATH_SIZE }))
        .filter((point) => !(point.r === START.r && point.c === START.c) && !(point.r === EXIT.r && point.c === EXIT.c)),
      attemptRandom
    );
    const candidateWalls = new Set(candidates.slice(0, wanted).map(pointKey));
    let candidatePath = shortestPath(candidateWalls);
    while (!candidatePath && candidateWalls.size > 0) {
      const removable = [...candidateWalls];
      candidateWalls.delete(removable[Math.floor(attemptRandom() * removable.length)]);
      candidatePath = shortestPath(candidateWalls);
    }
    if (!candidatePath) continue;
    if (!best || candidatePath.length > best.path.length) best = { walls: candidateWalls, path: candidatePath };
    if (candidatePath.length - 1 >= 10) {
      walls = candidateWalls;
      path = candidatePath;
      break;
    }
  }

  if (!path) {
    if (best) {
      walls = best.walls;
      path = best.path;
    } else {
      walls = new Set();
      path = shortestPath(walls);
    }
  }
  const solution = path ?? [START];
  const steps = Math.max(0, solution.length - 1);
  const directions = directionsFor(solution);
  const wallCount = walls.size;

  return {
    puzzle: sheet([
      text("Find the shortest route from S (start) to E (exit). Shaded squares are walls; move up, down, left or right. Any shortest route is acceptable.", { size: "small" }),
      grid(renderPathGrid(walls), 1),
      text("Shortest route: ________ steps", { bold: true }),
      text("Directions (U = up, D = down, L = left, R = right):", { size: "small" }),
      text("____________________________________________________________", { size: "small" }),
      text(`Grid ${PATH_SIZE}×${PATH_SIZE} · ${wallCount} walls`, { size: "small" }),
    ]),
    answer: sheet([
      text(`Shortest route: ${steps} steps`, { bold: true }),
      grid(renderPathGrid(walls, solution), 1),
      text(`One shortest route: ${directions || "already at the exit"}.`, { size: "small" }),
      text(`Grid ${PATH_SIZE}×${PATH_SIZE} · ${wallCount} walls`, { size: "small" }),
    ]),
    stats: [
      { label: "Grid", value: `${PATH_SIZE}×${PATH_SIZE}` },
      { label: "Walls", value: wallCount },
      { label: "Shortest route", value: `${steps} steps` },
    ],
    answerNote: "Answer key — shortest route, directions and length",
  };
}

const pathfinding: LabToolConfig = {
  slug: "pathfinding",
  tagline: "Find the shortest route through a walled grid.",
  instructions:
    "Start at S and reach E. Move one square at a time, up, down, left or right. Shaded squares are walls. Write the number of steps and the directions; any shortest route is accepted.",
  fields: [{ key: "number", label: "Walls", min: 10, max: 24, hint: "More walls make a tighter route." }],
  defaults: { number: 18 },
  examples: [
    { label: "Standard route", spec: { number: 18 } },
    { label: "More walls", spec: { number: 22 } },
  ],
  build: pathfindingBuild,
};

/* ------------------------------------------------------------- paper folding */

type FoldCase = {
  title: string;
  fold: string;
  cut: string;
  holes: number;
  why: string;
  lines: [number, number, number, number][];
  holesAt: [number, number][];
  /** Square sheets are used for the diagonal folds; the default sheet is 20 x 36. */
  panel?: { w: number; h: number };
};

const FOLD_CASES: FoldCase[] = [
  {
    title: "One fold, one punch",
    fold: "Fold the left edge across to the right edge.",
    cut: "Punch one hole away from the folded edge.",
    holes: 2,
    why: "Two layers are punched, so the hole appears twice when unfolded.",
    lines: [[10, 0, 10, 36]],
    holesAt: [[15, 12]],
  },
  {
    title: "Quarter fold, one punch",
    fold: "Fold top to bottom, then left to right.",
    cut: "Punch one hole through all four layers.",
    holes: 4,
    why: "Four layers are punched, so the hole appears in four places.",
    lines: [
      [0, 18, 20, 18],
      [10, 0, 10, 36],
    ],
    holesAt: [[15, 24]],
  },
  {
    title: "Diagonal fold",
    fold: "Fold along the diagonal from the top-left corner to the bottom-right corner.",
    cut: "Punch one hole away from the diagonal fold.",
    holes: 2,
    why: "The diagonal fold makes two layers, and the hole is not on the fold.",
    lines: [[0, 0, 20, 20]],
    holesAt: [[7, 14]],
    panel: { w: 20, h: 20 },
  },
  {
    title: "Punch on the fold",
    fold: "Fold along the diagonal from the top-left corner to the bottom-right corner.",
    cut: "Punch one hole exactly on the folded edge.",
    holes: 1,
    why: "A punch centred on the fold opens into one hole, not two.",
    lines: [[0, 0, 20, 20]],
    holesAt: [[10, 10]],
    panel: { w: 20, h: 20 },
  },
  {
    title: "One fold, two punches",
    fold: "Fold the left edge across to the right edge.",
    cut: "Punch two separate holes away from the fold.",
    holes: 4,
    why: "Each punch goes through two layers, giving two holes each.",
    lines: [[10, 0, 10, 36]],
    holesAt: [
      [14, 24],
      [16, 30],
    ],
  },
  {
    title: "Quarter fold, two punches",
    fold: "Fold top to bottom, then left to right.",
    cut: "Punch two separate holes through all four layers.",
    holes: 8,
    why: "Each of the two punches passes through four layers, and the two sets of holes do not overlap.",
    lines: [
      [0, 18, 20, 18],
      [10, 0, 10, 36],
    ],
    holesAt: [
      [14, 24],
      [16, 30],
    ],
  },
  {
    title: "Diagonal, then half again",
    fold: "Fold corner to corner, then fold the triangle in half.",
    cut: "Punch one hole through the folded triangle.",
    holes: 4,
    why: "The second fold doubles the two layers to four; one punch gives four holes.",
    lines: [
      [0, 0, 20, 20],
      [0, 20, 10, 10],
    ],
    holesAt: [[8, 17]],
    panel: { w: 20, h: 20 },
  },
  {
    title: "Double fold, two punches",
    fold: "Fold corner to corner, then fold the triangle in half.",
    cut: "Punch two separate holes through the folded triangle.",
    holes: 8,
    why: "Two punches through four layers give eight holes when unfolded, and no two holes land on the same spot.",
    lines: [
      [0, 0, 20, 20],
      [0, 20, 10, 10],
    ],
    holesAt: [
      [8, 17],
      [14, 16],
    ],
    panel: { w: 20, h: 20 },
  },
];

function paperFoldFigure(count: number): LabShape[] {
  const shapes: LabShape[] = [];
  for (let index = 0; index < count; index += 1) {
    const column = index % 4;
    const row = Math.floor(index / 4);
    const x = 3 + column * 24;
    const y = 4 + row * 48;
    const panel = FOLD_CASES[index];
    const panelWidth = panel.panel?.w ?? 20;
    const panelHeight = panel.panel?.h ?? 36;
    shapes.push({ kind: "rect", x, y, w: panelWidth, h: panelHeight, fill: "white", stroke: "ink", width: 1 });
    shapes.push({ kind: "text", x: x + 2, y: y + 5, text: String(index + 1), size: 4, tone: "ink", bold: true });
    for (const [x1, y1, x2, y2] of panel.lines) {
      shapes.push({ kind: "line", x1: x + x1, y1: y + y1, x2: x + x2, y2: y + y2, stroke: "soft", width: 1.2 });
    }
    for (const [cx, cy] of panel.holesAt) {
      shapes.push({ kind: "circle", cx: x + cx, cy: y + cy, r: 2.4, fill: "ink", stroke: "ink", width: 0.8 });
    }
  }
  // Panels sit in 20 x 36 (or 20 x 20) cells inside the 100 x 100 figure box.
  return shapes;
}

function paperFoldingBuild(spec: LabSpec) {
  const count = clamp(Math.round(spec.number) || 6, 5, 8);
  const puzzleRows = FOLD_CASES.slice(0, count).map((item, index) => ({
    cells: [String(index + 1), item.fold, item.cut, ""],
    blanks: [false, false, false, true],
  }));
  const answerRows = FOLD_CASES.slice(0, count).map((item, index) => ({
    cells: [String(index + 1), String(item.holes), item.why],
  }));

  return {
    puzzle: sheet([
      text("Each numbered panel shows the fold lines. Count the holes after the paper is unfolded.", { size: "small" }),
      figure(paperFoldFigure(count), 1.35),
      table(puzzleRows, { header: ["Case", "Fold", "Cut", "Holes"], widths: [0.09, 0.34, 0.39, 0.18] }),
    ]),
    answer: sheet([
      table(answerRows, { header: ["Case", "Holes", "Why"], widths: [0.1, 0.1, 0.8] }),
    ]),
    stats: [
      { label: "Cases", value: count },
      { label: "Skill", value: "Fold and cut" },
    ],
    answerNote: "Answer key — hole counts and explanations",
  };
}

const paperFolding: LabToolConfig = {
  slug: "paper-folding",
  tagline: "Fold, punch and work out the pattern of holes.",
  instructions:
    "Study each fold and punch. Work out how many holes appear when the paper is opened completely. The soft lines are folds; the black dots are punches.",
  fields: [{ key: "number", label: "Cases", min: 5, max: 8 }],
  defaults: { number: 6 },
  examples: [
    { label: "Six cases", spec: { number: 6 } },
    { label: "All eight", spec: { number: 8 } },
  ],
  build: paperFoldingBuild,
};

/* ------------------------------------------------------------ match the clues */

type CluePair = { clue: string; answer: string };

const CLUE_PAIRS: CluePair[] = [
  { clue: "It has 88 keys but cannot open a door.", answer: "Piano" },
  { clue: "It has a face and two hands but no arms.", answer: "Clock" },
  { clue: "It has a neck but no head.", answer: "Bottle" },
  { clue: "It has cities but no houses.", answer: "Map" },
  { clue: "It has bark but no bite.", answer: "Tree" },
  { clue: "It has a bed but never sleeps.", answer: "River" },
  { clue: "It rings but has no finger.", answer: "Telephone" },
  { clue: "It has a spine and pages but no bones.", answer: "Book" },
  { clue: "It has a mouth and a roof but no floor.", answer: "Cave" },
  { clue: "It has a tail but no body.", answer: "Comet" },
  { clue: "It has an eye but cannot see.", answer: "Needle" },
  { clue: "It has a tongue but no mouth.", answer: "Shoe" },
  { clue: "It has a head but no brain, and it grows in a garden.", answer: "Cabbage" },
  { clue: "It has a foot but no legs.", answer: "Mountain" },
];

function matchCluesBuild(spec: LabSpec) {
  const count = clamp(Math.round(spec.number) || 8, 6, 10);
  const random = makeRandom(spec.seed + 613);
  const chosen = shuffle(CLUE_PAIRS, random).slice(0, count);
  const letters = "ABCDEFGHIJ".split("").slice(0, count);
  const shuffled = shuffle(chosen, random);
  const letterFor = new Map(chosen.map((pair) => [pair.answer, letters[shuffled.findIndex((item) => item.answer === pair.answer)]]));

  return {
    puzzle: sheet([
      text("Match each clue to the answer bank. Write the answer's letter beside the clue.", { size: "small" }),
      table(
        chosen.map((pair, index) => ({ cells: [String(index + 1), pair.clue, ""], blanks: [false, false, true] })),
        { header: ["#", "Clue", "Letter"], widths: [0.08, 0.7, 0.22] }
      ),
      text("Answer bank", { bold: true }),
      table(
        shuffled.map((pair, index) => ({ cells: [letters[index], pair.answer] })),
        { header: ["Letter", "Answer"], widths: [0.18, 0.82] }
      ),
    ]),
    answer: sheet([
      table(
        chosen.map((pair, index) => ({ cells: [String(index + 1), pair.clue, `${letterFor.get(pair.answer)} — ${pair.answer}`] })),
        { header: ["#", "Clue", "Answer"], widths: [0.08, 0.62, 0.3] }
      ),
    ]),
    stats: [
      { label: "Clues", value: count },
      { label: "Answer bank", value: count },
    ],
    answerNote: "Answer key — clue and answer pairings",
  };
}

const matchTheClues: LabToolConfig = {
  slug: "match-the-clues",
  tagline: "Pair each riddle clue with the right answer.",
  instructions: "Read each clue, choose an answer from the bank, and write its letter in the blank.",
  fields: [{ key: "number", label: "Clues", min: 6, max: 10 }],
  defaults: { number: 8 },
  examples: [
    { label: "Eight clues", spec: { number: 8 } },
    { label: "Ten clues", spec: { number: 10 } },
  ],
  build: matchCluesBuild,
};

/* --------------------------------------------------------- mathematical mystery */

type MathCase = {
  label: string;
  story: string;
  clues: string[];
  suspects: string[];
  question: string;
  answer: string;
  steps: string[];
};

const MATH_CASES: MathCase[] = [
  {
    label: "The locker room",
    story:
      "A trophy disappeared from the sports cupboard. Four students were in the corridor, and the culprit's locker number is printed on a tag found by the door.",
    clues: [
      "The locker number is between 20 and 30.",
      "It is a prime number.",
      "Its two digits add up to 5.",
    ],
    suspects: ["Milo — 23", "Nadia — 21", "Owen — 25", "Pia — 27"],
    question: "Whose locker is it?",
    answer: "Milo — locker 23",
    steps: [
      "The primes between 20 and 30 are 23 and 29.",
      "2 + 3 = 5, while 2 + 9 = 11.",
      "The only match is 23, which belongs to Milo.",
    ],
  },
  {
    label: "The vault code",
    story:
      "A three-digit code opens the archive vault. The archivist left three clues, but the code itself was wiped from the whiteboard.",
    clues: [
      "The hundreds digit is 4.",
      "The tens digit is 2 more than the hundreds digit.",
      "The ones digit is half of the tens digit.",
    ],
    suspects: [],
    question: "What is the three-digit code?",
    answer: "463",
    steps: [
      "Hundreds = 4.",
      "Tens = 4 + 2 = 6.",
      "Ones = 6 ÷ 2 = 3.",
      "The code is 463.",
    ],
  },
  {
    label: "The train seat",
    story:
      "A missing parcel was left under a train seat. Four passengers had seats in the same carriage, and the seat number is hidden in the conductor's notes.",
    clues: [
      "The seat number is odd.",
      "It is between 30 and 40.",
      "It is divisible by 7.",
    ],
    suspects: ["Lena — 35", "Marco — 31", "Nia — 33", "Omar — 37"],
    question: "Whose seat is it?",
    answer: "Lena — seat 35",
    steps: [
      "The multiples of 7 between 30 and 40 are 35 only.",
      "35 is odd and lies between 30 and 40.",
      "Seat 35 belongs to Lena.",
    ],
  },
];

function mathematicalMysteryBuild(spec: LabSpec) {
  const chosen = MATH_CASES.find((item, index) => spec.option === `case-${index + 1}`) ?? MATH_CASES[0];
  return {
    puzzle: sheet([
      text(chosen.story),
      text("Clues", { bold: true, size: "small" }),
      ...chosen.clues.map((clue, index) => text(`${index + 1}. ${clue}`, { size: "small" })),
      ...(chosen.suspects.length
        ? [table(chosen.suspects.map((suspect) => ({ cells: [suspect] })), { header: ["Suspect — number"], widths: [1] })]
        : []),
      text(chosen.question, { bold: true }),
      text("Answer: ______________________", { size: "small" }),
    ]),
    answer: sheet([
      text(chosen.answer, { bold: true }),
      text("Working", { bold: true, size: "small" }),
      ...chosen.steps.map((step, index) => text(`${index + 1}. ${step}`, { size: "small" })),
    ]),
    stats: [
      { label: "Case", value: chosen.label },
      { label: "Clues", value: chosen.clues.length },
    ],
    answerNote: "Answer key — the arithmetic and the final answer",
  };
}

const mathematicalMystery: LabToolConfig = {
  slug: "mathematical-mystery",
  tagline: "Use arithmetic clues to crack a code or catch a culprit.",
  instructions: "Read the case, test each clue against the suspects or digits, and write the final answer.",
  fields: [
    {
      key: "option",
      label: "Mystery",
      options: MATH_CASES.map((item, index) => ({ value: `case-${index + 1}`, label: item.label })),
    },
  ],
  defaults: { option: "case-1" },
  examples: [
    { label: "The locker room", spec: { option: "case-1" } },
    { label: "The vault code", spec: { option: "case-2" } },
  ],
  build: mathematicalMysteryBuild,
};

/* ------------------------------------------------------------ sequence mapping */

const NUMBER_RULES: NumberRule[] = [
  {
    label: "Add 3",
    apply: (values) => values.map((value) => value + 3),
    description: "Add 3 to every term.",
  },
  {
    label: "Multiply by 2",
    apply: (values) => values.map((value) => value * 2),
    description: "Double every term.",
  },
  {
    label: "Double and add 1",
    apply: (values) => values.map((value) => value * 2 + 1),
    description: "Double each term, then add 1.",
  },
  {
    label: "Add 1, 2, 3, 4",
    apply: (values) => values.map((value, index) => value + index + 1),
    description: "Add 1 to the first term, 2 to the second, and so on.",
  },
  {
    label: "Reverse",
    apply: (values) => [...values].reverse(),
    description: "Reverse the order of the terms.",
  },
  {
    label: "Cumulative sum",
    apply: (values) => values.map((_, index) => values.slice(0, index + 1).reduce((sum, value) => sum + value, 0)),
    description: "Each output is the running total of the inputs so far.",
  },
  {
    label: "Square",
    apply: (values) => values.map((value) => value * value),
    description: "Square every term.",
  },
  {
    label: "Add 5",
    apply: (values) => values.map((value) => value + 5),
    description: "Add 5 to every term.",
  },
];

function sequenceMappingBuild(spec: LabSpec) {
  const count = clamp(Math.round(spec.number) || 6, 5, 8);
  const random = makeRandom(spec.seed + 719);
  const rules = shuffle(NUMBER_RULES, random).slice(0, count);
  const rows: { rule: NumberRule; first: number[]; second: number[]; test: number[] }[] = [];

  for (const rule of rules) {
    let first: number[] = [];
    let second: number[] = [];
    let test: number[] = [];
    let valid = false;
    for (let attempt = 0; attempt < 120 && !valid; attempt += 1) {
      const make = () => Array.from({ length: 4 }, () => 1 + Math.floor(random() * 8));
      first = make();
      second = make();
      test = make();
      if (first.join() === second.join() || first.join() === test.join() || second.join() === test.join()) continue;
      const outputs = [...rule.apply(first), ...rule.apply(second), ...rule.apply(test)];
      if (!outputs.every((value) => value >= 0 && value <= 999)) continue;
      // Both examples must visibly change, or the rule cannot be told apart from "do nothing".
      if (rule.apply(first).join() === first.join() || rule.apply(second).join() === second.join()) continue;
      valid = true;
    }
    if (!valid) {
      first = [2, 3, 4, 5];
      second = [3, 1, 4, 2];
      test = [4, 2, 5, 1];
    }
    rows.push({ rule, first, second, test });
  }

  return {
    puzzle: sheet([
      text("Each row shows two examples of the same rule. Apply that rule to the new input.", { size: "small" }),
      table(
        rows.map((row, index) => ({
          cells: [
            String(index + 1),
            `${row.first.join(", ")} → ${row.rule.apply(row.first).join(", ")}`,
            `${row.second.join(", ")} → ${row.rule.apply(row.second).join(", ")}`,
            row.test.join(", "),
            "",
          ],
          blanks: [false, false, false, false, true],
        })),
        { header: ["#", "Example 1", "Example 2", "New input", "Output"], widths: [0.06, 0.27, 0.27, 0.2, 0.2] }
      ),
    ]),
    answer: sheet([
      table(
        rows.map((row, index) => ({
          cells: [String(index + 1), row.rule.description, row.rule.apply(row.test).join(", ")],
        })),
        { header: ["#", "Rule", "New output"], widths: [0.06, 0.64, 0.3] }
      ),
    ]),
    stats: [
      { label: "Mappings", value: count },
      { label: "Skill", value: "Pattern rules" },
    ],
    answerNote: "Answer key — the rule and the new output",
  };
}

const sequenceMapping: LabToolConfig = {
  slug: "sequence-mapping",
  tagline: "Work out the rule that maps each input sequence to its output.",
  instructions: "Compare the two examples in each row, state the rule to yourself, then fill in the output for the new input.",
  fields: [{ key: "number", label: "Mappings", min: 5, max: 8 }],
  defaults: { number: 6 },
  examples: [
    { label: "Six mappings", spec: { number: 6 } },
    { label: "Eight mappings", spec: { number: 8 } },
  ],
  build: sequenceMappingBuild,
};

/* ------------------------------------------------------------- chain reaction */

type Chain = { title: string; events: string[]; why: string };

const CHAINS: Chain[] = [
  {
    title: "The power cut",
    events: [
      "A storm brings down a tree.",
      "The tree falls across a power line.",
      "Electricity is cut off.",
      "Traffic lights stop working.",
      "Queues build at the junction.",
    ],
    why: "The storm causes the tree fall, which cuts power and stops the lights, so traffic queues.",
  },
  {
    title: "The bakery",
    events: [
      "Flour, water and yeast are mixed.",
      "The dough rises.",
      "The bread is baked.",
      "The smell drifts into the street.",
      "Customers come in to buy bread.",
    ],
    why: "Mixing starts the dough rising; baking releases the smell that draws customers.",
  },
  {
    title: "The melting ice",
    events: [
      "The sun comes out.",
      "The ice cream begins to melt.",
      "A puddle forms on the path.",
      "Ants find the sugary puddle.",
      "Birds swoop down to eat the ants.",
    ],
    why: "Heat melts the ice cream; the puddle attracts ants, which attract birds.",
  },
  {
    title: "The library fine",
    events: [
      "A book is returned after the due date.",
      "A late fee is added to the account.",
      "The library sends a reminder.",
      "The borrower pays the fee.",
      "The account is cleared.",
    ],
    why: "The late return triggers the fee, reminder, payment and cleared account in that order.",
  },
  {
    title: "The rocket launch",
    events: [
      "The fuel is ignited.",
      "Hot gas expands downward.",
      "The rocket lifts off.",
      "The first-stage fuel runs out.",
      "The empty stage separates.",
    ],
    why: "Ignition produces thrust, lift-off burns the first stage, and the empty stage is jettisoned.",
  },
  {
    title: "The thirsty plant",
    events: [
      "Rain stops for several days.",
      "The soil dries out.",
      "The roots cannot take up water.",
      "The leaves lose their stiffness.",
      "The plant wilts.",
    ],
    why: "Drought dries the soil, blocks water uptake, and the plant loses support and wilts.",
  },
  {
    title: "The morning rush",
    events: [
      "The alarm rings.",
      "The sleeper gets out of bed.",
      "Coffee is brewed.",
      "The commuter leaves the house.",
      "The train is caught on time.",
    ],
    why: "The alarm starts the routine; each step makes the next possible, ending with the train.",
  },
];

function chainReactionBuild(spec: LabSpec) {
  const count = clamp(Math.round(spec.number) || 5, 5, 7);
  const random = makeRandom(spec.seed + 821);
  const chosen = shuffle(CHAINS, random).slice(0, count);
  const letters = "ABCDE".split("");
  const shuffled = chosen.map((chain) => {
    const events = shuffle(chain.events, random);
    return { chain, events };
  });
  return {
    puzzle: sheet([
      text("Write the events' letters in cause-and-effect order, for example C → A → B → E → D. Each letter is used once per chain.", { size: "small" }),
      ...shuffled.flatMap(({ chain, events }, chainIndex) => [
        text(`${chainIndex + 1}. ${chain.title}`, { bold: true, size: "small" }),
        table(
          events.map((event, index) => ({ cells: [`${letters[index]}. ${event}`] })),
          { header: ["Event"], widths: [1] }
        ),
        text("Order: ______ → ______ → ______ → ______ → ______", { size: "small" }),
      ]),
    ]),
    answer: sheet([
      table(
        shuffled.map(({ chain, events }, index) => {
          const order = chain.events.map((event) => letters[events.indexOf(event)]).join(" → ");
          return { cells: [String(index + 1), chain.title, order, chain.why] };
        }),
        { header: ["#", "Chain", "Order", "Why"], widths: [0.06, 0.22, 0.2, 0.52] }
      ),
    ]),
    stats: [
      { label: "Chains", value: count },
      { label: "Events per chain", value: 5 },
    ],
    answerNote: "Answer key — causal order and explanation",
  };
}

const chainReaction: LabToolConfig = {
  slug: "chain-reaction",
  tagline: "Put cause-and-effect events into the right order.",
  instructions: "Read the events in each chain and number them so that each event causes the next.",
  fields: [{ key: "number", label: "Chains", min: 5, max: 7 }],
  defaults: { number: 5 },
  examples: [
    { label: "Five chains", spec: { number: 5 } },
    { label: "Seven chains", spec: { number: 7 } },
  ],
  build: chainReactionBuild,
};

/* ----------------------------------------------------------- recursive pattern */

type RecursiveRule = {
  label: string;
  next: (previous: number, index: number, values: number[]) => number;
  start: (random: () => number) => number;
  why: string;
};

const RECURSIVE_RULES: RecursiveRule[] = [
  {
    label: "Add 3",
    next: (previous) => previous + 3,
    start: (random) => 1 + Math.floor(random() * 5),
    why: "Each term is the previous term plus 3.",
  },
  {
    label: "Double",
    next: (previous) => previous * 2,
    start: (random) => 1 + Math.floor(random() * 3),
    why: "Each term is double the previous term.",
  },
  {
    label: "Double and add 1",
    next: (previous) => previous * 2 + 1,
    start: (random) => 1 + Math.floor(random() * 3),
    why: "Each term is double the previous term plus 1.",
  },
  {
    label: "Add an increasing amount",
    next: (previous, index) => previous + index,
    start: (random) => 2 + Math.floor(random() * 4),
    why: "The gaps grow by 1 each time: +1, +2, +3, +4.",
  },
  {
    label: "Add the previous two",
    next: (previous, index, values) => (index === 1 ? previous + 1 : previous + values[values.length - 2]),
    start: (random) => 1 + Math.floor(random() * 4),
    why: "After the first two terms, each term is the sum of the two terms before it.",
  },
  {
    label: "Subtract 4",
    next: (previous) => previous - 4,
    start: (random) => 20 + Math.floor(random() * 8),
    why: "Each term is the previous term minus 4.",
  },
  {
    label: "Multiply by 3, subtract 1",
    next: (previous) => previous * 3 - 1,
    start: (random) => 1 + Math.floor(random() * 3),
    why: "Each term is three times the previous term, minus 1.",
  },
  {
    label: "Alternate double and add 3",
    next: (previous, index) => (index % 2 === 1 ? previous * 2 : previous + 3),
    start: (random) => 1 + Math.floor(random() * 4),
    why: "The operations alternate: double, add 3, double, add 3.",
  },
];

function recursiveBuild(spec: LabSpec) {
  const count = clamp(Math.round(spec.number) || 8, 5, 10);
  const random = makeRandom(spec.seed + 907);
  const items: { values: number[]; missing: number; answer: number; rule: RecursiveRule }[] = [];
  const seen = new Set<string>();

  let ruleIndex = 0;
  for (let attempt = 0; items.length < count && attempt < 200; attempt += 1) {
    const rule = RECURSIVE_RULES[ruleIndex % RECURSIVE_RULES.length];
    ruleIndex += 1;
    // Seed the start from the generator so builds are reproducible.
    const start = rule.start(random);
    const values = [start];
    for (let index = 1; index < 5; index += 1) {
      values.push(rule.next(values[index - 1], index, values));
    }
    if (values.some((value) => value < 0 || value > 9999)) continue;
    const missing = 3;
    const key = values.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ values, missing, answer: values[missing], rule });
  }

  return {
    puzzle: sheet([
      text("Each sequence follows a rule from the terms before it. Find the missing term.", { size: "small" }),
      table(
        items.map((item, index) => ({
          cells: [String(index + 1), item.values.map((value, position) => (position === item.missing ? "?" : String(value))).join(", "), ""],
          blanks: [false, false, true],
        })),
        { header: ["#", "Sequence", "Missing term"], widths: [0.08, 0.7, 0.22] }
      ),
    ]),
    answer: sheet([
      table(
        items.map((item, index) => ({
          cells: [String(index + 1), item.values.join(", "), `${item.answer} — ${item.rule.why}`],
        })),
        { header: ["#", "Full sequence", "Missing term and rule"], widths: [0.07, 0.38, 0.55] }
      ),
    ]),
    stats: [
      { label: "Sequences", value: items.length },
      { label: "Missing terms", value: items.length },
    ],
    answerNote: "Answer key — full sequence and recurrence",
  };
}

const recursivePattern: LabToolConfig = {
  slug: "recursive-pattern",
  tagline: "Find the missing term in a sequence built from the term before.",
  instructions: "Work out how each term is made from the previous term, then fill in the missing value.",
  fields: [{ key: "number", label: "Sequences", min: 5, max: 10 }],
  defaults: { number: 8 },
  examples: [
    { label: "Eight sequences", spec: { number: 8 } },
    { label: "Five sequences", spec: { number: 5 } },
  ],
  build: recursiveBuild,
};

/* ---------------------------------------------------------- multi-stage puzzle */

type StageCase = {
  label: string;
  story: string;
  stages: { clue: string; answer: string; working: string }[];
  final: string;
};

const STAGE_CASES: StageCase[] = [
  {
    label: "The pentagon lock",
    story: "A five-stage lock opens only when every stage is completed in order. The answer to each stage becomes the starting number for the next.",
    stages: [
      { clue: "Start with the number of sides on a pentagon.", answer: "5", working: "A pentagon has 5 sides." },
      { clue: "Add the number of letters in BRAIN.", answer: "10", working: "5 + 5 = 10." },
      { clue: "Multiply by the number of vowels in PUZZLE.", answer: "20", working: "PUZZLE has 2 vowels (U, E), so 10 × 2 = 20." },
      { clue: "Subtract the number of days in a week.", answer: "13", working: "20 − 7 = 13." },
      { clue: "Add the number of corners on a square.", answer: "17", working: "13 + 4 = 17." },
    ],
    final: "17",
  },
  {
    label: "The escape code",
    story: "An escape-room door has five linked clues. Carry the answer from one stage into the next to reveal the final code.",
    stages: [
      { clue: "Start with the number of letters in ESCAPE.", answer: "6", working: "ESCAPE has 6 letters." },
      { clue: "Multiply by the number of vowels in CODE.", answer: "12", working: "CODE has 2 vowels (O, E), so 6 × 2 = 12." },
      { clue: "Add the number of sides on a hexagon.", answer: "18", working: "12 + 6 = 18." },
      { clue: "Divide by the number of letters in KEY.", answer: "6", working: "18 ÷ 3 = 6." },
      { clue: "Square the result.", answer: "36", working: "6² = 36." },
    ],
    final: "36",
  },
  {
    label: "The treasure total",
    story: "A treasure chest has five number locks. Each lock uses the answer from the lock before it.",
    stages: [
      { clue: "Start with the number of prime numbers less than 10.", answer: "4", working: "The primes are 2, 3, 5 and 7 — four in total." },
      { clue: "Add the number of letters in MYSTERY.", answer: "11", working: "MYSTERY has 7 letters: 4 + 7 = 11." },
      { clue: "Multiply by the number of vowels in TREASURE.", answer: "44", working: "TREASURE has 4 vowels (E, A, U, E): 11 × 4 = 44." },
      { clue: "Subtract the number of sides on a triangle.", answer: "41", working: "44 − 3 = 41." },
      { clue: "Add the number of letters in FINAL.", answer: "46", working: "41 + 5 = 46." },
    ],
    final: "46",
  },
];

function multiStageBuild(spec: LabSpec) {
  const chosen = STAGE_CASES.find((item, index) => spec.option === `case-${index + 1}`) ?? STAGE_CASES[0];
  return {
    puzzle: sheet([
      text(chosen.story),
      table(
        chosen.stages.map((stage, index) => ({
          cells: [String(index + 1), stage.clue, ""],
          blanks: [false, false, true],
        })),
        { header: ["Stage", "Clue", "Answer"], widths: [0.1, 0.68, 0.22] }
      ),
      text("Final answer: ______________________", { bold: true }),
    ]),
    answer: sheet([
      table(
        chosen.stages.map((stage, index) => ({
          cells: [String(index + 1), stage.working, stage.answer],
        })),
        { header: ["Stage", "Working", "Answer"], widths: [0.1, 0.68, 0.22] }
      ),
      text(`Final answer: ${chosen.final}`, { bold: true }),
    ]),
    stats: [
      { label: "Stages", value: chosen.stages.length },
      { label: "Case", value: chosen.label },
    ],
    answerNote: "Answer key — every stage and the final answer",
  };
}

const multiStageChallenge: LabToolConfig = {
  slug: "multi-stage-challenge",
  tagline: "Carry one answer through five linked stages to the final code.",
  instructions: "Complete the stages in order. Use the answer from each stage as the starting point for the next, then write the final answer.",
  fields: [
    {
      key: "option",
      label: "Challenge",
      options: STAGE_CASES.map((item, index) => ({ value: `case-${index + 1}`, label: item.label })),
    },
  ],
  defaults: { option: "case-1" },
  examples: [
    { label: "The pentagon lock", spec: { option: "case-1" } },
    { label: "The escape code", spec: { option: "case-2" } },
  ],
  build: multiStageBuild,
};

export const specialityBFamily: LabToolConfig[] = [
  pathfinding,
  paperFolding,
  matchTheClues,
  mathematicalMystery,
  sequenceMapping,
  chainReaction,
  recursivePattern,
  multiStageChallenge,
];
