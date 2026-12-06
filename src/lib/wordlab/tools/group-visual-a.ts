import type { LabShape, LabToolConfig } from "../types";
import { figure, makeRandom, sheet, shuffle, table, text } from "../sheet";

const line = (x1: number, y1: number, x2: number, y2: number, stroke: "ink" | "soft" | "light" | "accent" | "white" = "ink", width = 1): LabShape => ({
  kind: "line",
  x1,
  y1,
  x2,
  y2,
  stroke,
  width,
});

const label = (x: number, y: number, value: string, size = 4, align: "left" | "center" | "right" = "left", tone: "ink" | "soft" | "accent" = "ink"): LabShape => ({
  kind: "text",
  x,
  y,
  text: value,
  size,
  align,
  tone,
  bold: true,
});

const panel = (x: number, y: number, w: number, h: number, title: string): LabShape[] => [
  { kind: "rect", x, y, w, h, fill: "white", stroke: "soft", width: 0.8 },
  label(x + w / 2, y + 5, title, 4.5, "center"),
];

/* ------------------------------------------------------------------ maze */

function carveMaze(n: number, random: () => number) {
  const cells = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => ({ right: true, bottom: true, visited: false }))
  );
  const stack: [number, number][] = [[0, 0]];
  cells[0][0].visited = true;

  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const options: { r: number; c: number; dir: "R" | "D" | "L" | "U" }[] = [];
    if (c + 1 < n && !cells[r][c + 1].visited) options.push({ r, c: c + 1, dir: "R" });
    if (r + 1 < n && !cells[r + 1][c].visited) options.push({ r: r + 1, c, dir: "D" });
    if (c - 1 >= 0 && !cells[r][c - 1].visited) options.push({ r, c: c - 1, dir: "L" });
    if (r - 1 >= 0 && !cells[r - 1][c].visited) options.push({ r: r - 1, c, dir: "U" });
    if (!options.length) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(random() * options.length)];
    if (next.dir === "R") cells[r][c].right = false;
    if (next.dir === "D") cells[r][c].bottom = false;
    if (next.dir === "L") cells[next.r][next.c].right = false;
    if (next.dir === "U") cells[next.r][next.c].bottom = false;
    cells[next.r][next.c].visited = true;
    stack.push([next.r, next.c]);
  }
  return cells;
}

function mazePath(n: number, cells: ReturnType<typeof carveMaze>) {
  const queue: [number, number][] = [[0, 0]];
  const previous = new Map<string, string>();
  const seen = new Set<string>(["0,0"]);
  while (queue.length) {
    const [r, c] = queue.shift()!;
    if (r === n - 1 && c === n - 1) break;
    const moves: [number, number][] = [];
    if (!cells[r][c].right && c + 1 < n) moves.push([r, c + 1]);
    if (!cells[r][c].bottom && r + 1 < n) moves.push([r + 1, c]);
    if (c > 0 && !cells[r][c - 1].right) moves.push([r, c - 1]);
    if (r > 0 && !cells[r - 1][c].bottom) moves.push([r - 1, c]);
    for (const [nr, nc] of moves) {
      const key = `${nr},${nc}`;
      if (seen.has(key)) continue;
      seen.add(key);
      previous.set(key, `${r},${c}`);
      queue.push([nr, nc]);
    }
  }
  const path: [number, number][] = [];
  let key = `${n - 1},${n - 1}`;
  const guard = new Set<string>();
  while (key && !guard.has(key)) {
    guard.add(key);
    const [r, c] = key.split(",").map(Number);
    path.push([r, c]);
    key = previous.get(key) ?? "";
  }
  return path.reverse();
}

const mazeConfig: LabToolConfig = {
  slug: "maze",
  tagline: "A printable maze with a complete solution path.",
  instructions: "Start at the top-left entrance and find a way through the maze to the bottom-right exit. Draw your route in pencil so you can rub out dead ends.",
  fields: [{ key: "number", label: "Maze size", min: 6, max: 18, hint: "A larger grid makes a harder maze." }],
  defaults: { number: 12 },
  examples: [{ label: "12 × 12", spec: { number: 12 } }, { label: "16 × 16", spec: { number: 16 } }],
  build(spec) {
    const n = Math.max(6, Math.min(18, Math.round(spec.number) || 12));
    const random = makeRandom(spec.seed);
    const cells = carveMaze(n, random);
    const path = mazePath(n, cells);
    const margin = 6;
    const span = 88;
    const cell = span / n;
    const at = (value: number) => margin + value * cell;

    const base: LabShape[] = [];
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (cells[r][c].right) base.push(line(at(c + 1), at(r), at(c + 1), at(r + 1), "ink", 1.1));
        if (cells[r][c].bottom) base.push(line(at(c), at(r + 1), at(c + 1), at(r + 1), "ink", 1.1));
      }
    }
    base.push(line(at(0), at(0), at(n), at(0), "ink", 1.6));
    base.push(line(at(0), at(0), at(0), at(n), "ink", 1.6));
    base.push(line(at(n), at(0), at(n), at(n), "ink", 1.6));
    base.push(line(at(0), at(n), at(n), at(n), "ink", 1.6));
    // Open the entrance and exit.
    base.splice(0, 0, { kind: "rect", x: at(0) - 0.6, y: at(0) + 0.5, w: 1.2, h: cell - 1, fill: "white" });
    base.push({ kind: "rect", x: at(n - 1) + 0.6, y: at(n) - cell + 0.5, w: 1.2, h: cell - 1, fill: "white" });
    base.push(label(at(0) + cell / 2, at(0) - 2.5, "START", 3.4, "center", "soft"));
    base.push(label(at(n) - cell / 2, at(n) + 3.6, "FINISH", 3.4, "center", "soft"));

    const answerShapes = [...base];
    path.forEach(([r, c], index) => {
      if (index === 0) return;
      const [pr, pc] = path[index - 1];
      answerShapes.push(line(at(pc + 0.5), at(pr + 0.5), at(c + 0.5), at(r + 0.5), "accent", 2.3));
    });

    return {
      puzzle: sheet([figure(base, 1)]),
      answer: sheet([figure(answerShapes, 1), text(`Shortest route: ${path.length} squares.`, { size: "small" })]),
      stats: [
        { label: "Grid", value: `${n} × ${n}` },
        { label: "Route", value: `${path.length} squares` },
        { label: "Dead ends", value: "Plenty" },
      ],
      warning: undefined,
      answerNote: "Answer key — solution route",
    };
  },
};

/* -------------------------------------------------------- spot difference */

type Diff = { x: number; y: number; note: string };

const SCENE_W = 42;
const SCENE_H = 68;

function gardenScene(x: number, y: number, variant: boolean, diffs: number): LabShape[] {
  const shapes: LabShape[] = [];
  const active = (index: number) => variant && diffs > index;

  shapes.push({ kind: "rect", x, y, w: SCENE_W, h: SCENE_H, fill: "white", stroke: "soft", width: 0.5 });
  // sun
  if (!active(4)) {
    shapes.push({ kind: "circle", cx: x + 8, cy: y + 9, r: 5, fill: "light", stroke: "soft", width: 0.5 });
  } else {
    shapes.push({ kind: "circle", cx: x + 31, cy: y + 9, r: 3.4, fill: "light", stroke: "soft", width: 0.5 });
  }
  // ground
  shapes.push({ kind: "rect", x, y: y + 48, w: SCENE_W, h: SCENE_H - 48, fill: "light", stroke: "none" });
  // house
  shapes.push({ kind: "rect", x: x + 9, y: y + 28, w: 24, h: 22, fill: "white", stroke: "ink", width: 0.7 });
  shapes.push({
    kind: "polygon",
    points: [
      [x + 6, y + 28],
      [x + 21, y + 17],
      [x + 36, y + 28],
    ],
    fill: active(1) ? "accent" : "soft",
    stroke: "ink",
    width: 0.7,
  });
  // door
  shapes.push({ kind: "rect", x: x + 18, y: y + 38, w: active(3) ? 3 : 6, h: 12, fill: "light", stroke: "ink", width: 0.6 });
  // window
  if (!active(0)) {
    shapes.push({ kind: "rect", x: x + 11, y: y + 32, w: 5, h: 5, fill: "white", stroke: "ink", width: 0.6 });
  }
  // tree
  shapes.push({ kind: "rect", x: x + 33, y: y + 40, w: 2.5, h: active(5) ? 15 : 10, fill: "soft", stroke: "ink", width: 0.5 });
  shapes.push({ kind: "circle", cx: x + 34.2, cy: y + 36, r: 6, fill: "light", stroke: "ink", width: 0.6 });
  // flowers
  const flowers = active(2) ? 4 : 3;
  for (let index = 0; index < flowers; index += 1) {
    const fx = x + 5 + index * 8;
    shapes.push(line(fx, y + 49, fx, y + 55, "ink", 0.5));
    shapes.push({ kind: "circle", cx: fx, cy: y + 48, r: 1.8, fill: "accent", stroke: "none" });
  }
  return shapes;
}

const spotConfig: LabToolConfig = {
  slug: "spot-difference",
  tagline: "Two garden scenes with a handful of hidden differences.",
  instructions: "Compare the two pictures carefully. Circle every difference you can find, then write what changed on the lines below.",
  fields: [
    {
      key: "option",
      label: "Differences",
      options: [
        { value: "5", label: "5 differences" },
        { value: "6", label: "6 differences" },
      ],
    },
  ],
  defaults: { option: "6" },
  examples: [{ label: "5 differences", spec: { option: "5" } }, { label: "6 differences", spec: { option: "6" } }],
  build(spec) {
    const diffs = spec.option === "5" ? 5 : 6;
    const notes = [
      "The window is missing",
      "The roof is a different colour",
      "There is one extra flower",
      "The door is narrower",
      "The sun has moved and shrunk",
      "The tree trunk is taller",
    ];
    const spots: Diff[] = [
      { x: 13.5, y: 34.5, note: notes[0] },
      { x: 21, y: 22, note: notes[1] },
      { x: 34, y: 48, note: notes[2] },
      { x: 21.5, y: 44, note: notes[3] },
      { x: 31, y: 9, note: notes[4] },
      { x: 33.5, y: 47, note: notes[5] },
    ].slice(0, diffs);

    const scene = (): LabShape[] => [
      ...panel(3, 6, SCENE_W, SCENE_H, "A"),
      ...gardenScene(3, 6, false, diffs),
      ...panel(55, 6, SCENE_W, SCENE_H, "B"),
      ...gardenScene(55, 6, true, diffs),
    ];

    const answer = scene();
    spots.forEach((spot, index) => {
      const cx = 55 + spot.x;
      answer.push({ kind: "circle", cx, cy: 6 + spot.y, r: 5.5, fill: "none", stroke: "accent", width: 1.2 });
      answer.push(label(cx, 6 + spot.y - 7, String(index + 1), 3.4, "center", "accent"));
    });

    return {
      puzzle: sheet([figure(scene(), 1.5)]),
      answer: sheet([
        figure(answer, 1.5),
        text("Differences: " + spots.map((spot, index) => `${index + 1}. ${spot.note}`).join(" · "), { size: "small" }),
      ]),
      stats: [
        { label: "Differences", value: spots.length },
        { label: "Panels", value: 2 },
        { label: "Answer key", value: "Circled" },
      ],
      warning: undefined,
      answerNote: "Answer key — differences circled",
    };
  },
};

/* ------------------------------------------------------------ hidden object */

const TARGETS = [
  { name: "star", kind: "star" },
  { name: "diamond", kind: "diamond" },
  { name: "triangle", kind: "triangle" },
  { name: "ring", kind: "ring" },
  { name: "square", kind: "square" },
  { name: "crescent", kind: "crescent" },
  { name: "arrow", kind: "arrow" },
  { name: "cross", kind: "cross" },
] as const;

function targetShape(kind: string, cx: number, cy: number, r: number): LabShape {
  if (kind === "star") {
    const points: [number, number][] = [];
    for (let index = 0; index < 10; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI) / 5;
      const radius = index % 2 === 0 ? r : r * 0.45;
      points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
    }
    return { kind: "polygon", points, fill: "light", stroke: "soft", width: 0.6 };
  }
  if (kind === "diamond") {
    return { kind: "polygon", points: [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], fill: "light", stroke: "soft", width: 0.6 };
  }
  if (kind === "triangle") {
    return { kind: "polygon", points: [[cx, cy - r], [cx + r, cy + r], [cx - r, cy + r]], fill: "light", stroke: "soft", width: 0.6 };
  }
  if (kind === "ring") {
    return { kind: "circle", cx, cy, r, fill: "none", stroke: "soft", width: 1.1 };
  }
  if (kind === "square") {
    return { kind: "rect", x: cx - r, y: cy - r, w: r * 2, h: r * 2, fill: "light", stroke: "soft", width: 0.6 };
  }
  if (kind === "crescent") {
    return { kind: "circle", cx, cy, r, fill: "light", stroke: "soft", width: 0.6 };
  }
  if (kind === "arrow") {
    return {
      kind: "polygon",
      points: [[cx - r, cy], [cx, cy - r], [cx + r, cy], [cx + r * 0.35, cy], [cx + r * 0.35, cy + r], [cx - r * 0.35, cy + r], [cx - r * 0.35, cy]],
      fill: "light",
      stroke: "soft",
      width: 0.6,
    };
  }
  return {
    kind: "polygon",
    points: [
      [cx - r, cy - r * 0.3], [cx - r * 0.3, cy - r * 0.3], [cx - r * 0.3, cy - r],
      [cx + r * 0.3, cy - r], [cx + r * 0.3, cy - r * 0.3], [cx + r, cy - r * 0.3],
      [cx + r, cy + r * 0.3], [cx + r * 0.3, cy + r * 0.3], [cx + r * 0.3, cy + r],
      [cx - r * 0.3, cy + r], [cx - r * 0.3, cy + r * 0.3], [cx - r, cy + r * 0.3],
    ],
    fill: "light",
    stroke: "soft",
    width: 0.6,
  };
}

const hiddenConfig: LabToolConfig = {
  slug: "hidden-object",
  tagline: "A busy picture with eight small objects tucked inside it.",
  instructions: "Look closely at the picture. Find each object listed below and circle it. The objects may be turned around or partly covered.",
  fields: [{ key: "number", label: "Objects to hide", min: 5, max: 8 }],
  defaults: { number: 8 },
  examples: [{ label: "Eight objects", spec: { number: 8 } }, { label: "Five objects", spec: { number: 5 } }],
  build(spec) {
    const count = Math.max(5, Math.min(8, Math.round(spec.number) || 8));
    const random = makeRandom(spec.seed);
    const targets = TARGETS.slice(0, count);
    const shapes: LabShape[] = [{ kind: "rect", x: 2, y: 4, w: 96, h: 70, fill: "white", stroke: "soft", width: 0.6 }];

    for (let index = 0; index < 38; index += 1) {
      const cx = 5 + random() * 90;
      const cy = 8 + random() * 62;
      const r = 2 + random() * 6;
      const variant = Math.floor(random() * 4);
      if (variant === 0) shapes.push({ kind: "circle", cx, cy, r, fill: "light", stroke: "soft", width: 0.5 });
      else if (variant === 1) shapes.push({ kind: "rect", x: cx - r, y: cy - r, w: r * 2, h: r * 1.4, fill: "light", stroke: "soft", width: 0.5 });
      else if (variant === 2) shapes.push(line(cx - r, cy + r, cx + r, cy - r, "soft", 0.6));
      else shapes.push({ kind: "polygon", points: [[cx, cy - r], [cx + r, cy + r], [cx - r, cy + r]], fill: "light", stroke: "soft", width: 0.5 });
    }

    const positions: { x: number; y: number; name: string }[] = [];
    targets.forEach((target, index) => {
      const x = 12 + (index * 78) / Math.max(1, count - 1) + (random() - 0.5) * 4;
      const y = 12 + random() * 50;
      positions.push({ x, y, name: target.name });
      shapes.push(targetShape(target.kind, x, y, 4.2));
      if (target.kind === "crescent") {
        shapes.push({ kind: "circle", cx: x + 1.8, cy: y - 1.2, r: 2.8, fill: "white", stroke: "none" });
      }
    });

    const answerShapes = [...shapes];
    positions.forEach((position) => {
      answerShapes.push({ kind: "circle", cx: position.x, cy: position.y, r: 6.5, fill: "none", stroke: "accent", width: 1.1 });
      answerShapes.push(label(position.x, position.y - 8, position.name, 2.8, "center", "accent"));
    });

    return {
      puzzle: sheet([
        text("Find: " + positions.map((position) => position.name).join(", "), { size: "small", bold: true }),
        figure(shapes, 1.35),
      ]),
      answer: sheet([figure(answerShapes, 1.35), text("Every object is circled and named.", { size: "small" })]),
      stats: [
        { label: "Objects", value: positions.length },
        { label: "Scene shapes", value: shapes.length },
        { label: "Answer key", value: "Circled" },
      ],
      warning: undefined,
      answerNote: "Answer key — objects circled",
    };
  },
};

/* --------------------------------------------------------- picture matching */

function cardArt(x: number, y: number, design: number): LabShape[] {
  const shapes: LabShape[] = [
    { kind: "rect", x, y, w: 17, h: 24, fill: "white", stroke: "soft", width: 0.6 },
  ];
  const cx = x + 8.5;
  if (design === 0) {
    shapes.push({ kind: "polygon", points: [[cx, y + 4], [x + 15, y + 12], [x + 2, y + 12]], fill: "light", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "rect", x: x + 4, y: y + 12, w: 9, h: 8, fill: "white", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "rect", x: cx - 1.5, y: y + 15, w: 3, h: 5, fill: "soft", stroke: "ink", width: 0.4 });
  } else if (design === 1) {
    shapes.push({ kind: "polygon", points: [[cx, y + 3], [cx, y + 15], [x + 3, y + 15]], fill: "light", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "polygon", points: [[cx + 1, y + 6], [x + 15, y + 15], [cx + 1, y + 15]], fill: "light", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "polygon", points: [[x + 2, y + 17], [x + 15, y + 17], [x + 12, y + 21], [x + 5, y + 21]], fill: "soft", stroke: "ink", width: 0.5 });
  } else if (design === 2) {
    shapes.push({ kind: "rect", x: cx - 1, y: y + 12, w: 2, h: 8, fill: "soft", stroke: "ink", width: 0.4 });
    shapes.push({ kind: "circle", cx, cy: y + 9, r: 6, fill: "light", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "circle", cx: cx - 3, cy: y + 10, r: 1.5, fill: "soft", stroke: "none" });
    shapes.push({ kind: "circle", cx: cx + 3, cy: y + 11, r: 1.5, fill: "soft", stroke: "none" });
  } else if (design === 3) {
    shapes.push({ kind: "polygon", points: [[cx, y + 3], [x + 14, y + 9], [x + 13, y + 18], [cx, y + 22], [x + 3, y + 18], [x + 2, y + 9]], fill: "light", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "circle", cx, cy: y + 11, r: 2.2, fill: "white", stroke: "ink", width: 0.5 });
  } else {
    shapes.push({ kind: "rect", x: x + 3, y: y + 14, w: 11, h: 5, fill: "soft", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "polygon", points: [[cx, y + 4], [x + 13, y + 13], [x + 4, y + 13]], fill: "light", stroke: "ink", width: 0.5 });
    shapes.push({ kind: "circle", cx: cx, cy: y + 16.5, r: 1.2, fill: "white", stroke: "ink", width: 0.4 });
  }
  return shapes;
}

const matchingConfig: LabToolConfig = {
  slug: "picture-matching",
  tagline: "Match ten pictures into five identical pairs.",
  instructions: "Look at each picture card. Find the two cards that show exactly the same picture, then write each pair on the lines below.",
  fields: [{ key: "number", label: "Cards", min: 6, max: 10, step: 2 }],
  defaults: { number: 10 },
  examples: [{ label: "10 cards", spec: { number: 10 } }, { label: "6 cards", spec: { number: 6 } }],
  build(spec) {
    const total = Math.max(6, Math.min(10, Math.round(spec.number) || 10));
    const pairs = total / 2;
    const random = makeRandom(spec.seed);
    const designs = shuffle([0, 1, 2, 3, 4, 5].slice(0, pairs).flatMap((value) => [value, value]), random);
    const letters = "ABCDEFGHIJ".split("");
    const shapes: LabShape[] = [];
    const positions: { x: number; y: number; letter: string; design: number }[] = [];
    const columns = 5;
    const rows = Math.ceil(designs.length / columns);

    designs.forEach((design, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = 4 + column * 19;
      const y = 4 + row * 36;
      shapes.push(...cardArt(x, y, design));
      shapes.push(label(x + 8.5, y + 29, letters[index], 4, "center", "ink"));
      positions.push({ x, y, letter: letters[index], design });
    });
    const aspect = rows > 1 ? 1.5 : 2.8;

    const answerShapes = [...shapes];
    positions.forEach((position) => {
      answerShapes.push({ kind: "rect", x: position.x - 0.8, y: position.y - 0.8, w: 18.6, h: 33.6, fill: "none", stroke: "accent", width: 1.2 });
    });

    const names = ["a house", "a sailing boat", "a tree", "a rocket", "a train"];
    const pairRows = Array.from({ length: pairs }, (_, design) => {
      const cards = positions.filter((position) => position.design === design).map((position) => position.letter);
      return { cells: [cards.join(" and "), names[design] ?? "a shape picture"] };
    });

    return {
      puzzle: sheet([figure(shapes, aspect)]),
      answer: sheet([
        figure(answerShapes, aspect),
        table(pairRows, { widths: [0.3, 0.7], header: ["Matching cards", "Picture"] }),
      ]),
      stats: [
        { label: "Cards", value: designs.length },
        { label: "Pairs", value: pairs },
        { label: "Answer key", value: "Included" },
      ],
      warning: designs.length % 2 ? "An even number of cards gives complete pairs." : undefined,
      answerNote: "Answer key — matching pairs",
    };
  },
};

/* --------------------------------------------------------------- tangram */

const trayPieces: LabShape[] = [
  { kind: "polygon", points: [[4, 8], [24, 8], [14, 18]], fill: "light", stroke: "ink", width: 0.8 },
  { kind: "polygon", points: [[27, 8], [45, 8], [36, 17]], fill: "soft", stroke: "ink", width: 0.8 },
  { kind: "polygon", points: [[4, 22], [18, 22], [4, 36]], fill: "light", stroke: "ink", width: 0.8 },
  { kind: "rect", x: 21, y: 22, w: 9, h: 9, fill: "soft", stroke: "ink", width: 0.8 },
  { kind: "polygon", points: [[33, 21], [45, 21], [39, 30]], fill: "light", stroke: "ink", width: 0.8 },
  { kind: "polygon", points: [[4, 41], [14, 41], [9, 50]], fill: "soft", stroke: "ink", width: 0.8 },
  { kind: "polygon", points: [[18, 41], [30, 41], [30, 50], [22, 50]], fill: "light", stroke: "ink", width: 0.8 },
];

const boatPieces: LabShape[] = [
  { kind: "polygon", points: [[55, 48], [90, 48], [84, 60], [61, 60]], fill: "soft", stroke: "ink", width: 0.8 },
  { kind: "rect", x: 70, y: 24, w: 2.4, h: 24, fill: "light", stroke: "ink", width: 0.6 },
  { kind: "polygon", points: [[73, 27], [73, 46], [88, 46]], fill: "light", stroke: "ink", width: 0.8 },
  { kind: "polygon", points: [[69, 30], [69, 46], [58, 46]], fill: "light", stroke: "ink", width: 0.8 },
  { kind: "polygon", points: [[66, 18], [76, 24], [66, 24]], fill: "accent", stroke: "ink", width: 0.7 },
  { kind: "polygon", points: [[55, 62], [65, 62], [61, 68]], fill: "soft", stroke: "ink", width: 0.6 },
  { kind: "polygon", points: [[70, 62], [80, 62], [75, 68]], fill: "soft", stroke: "ink", width: 0.6 },
];

const tangramConfig: LabToolConfig = {
  slug: "tangram",
  tagline: "Seven tangram pieces and a silhouette to build.",
  instructions: "Cut out the seven tangram pieces. Arrange all of them, without gaps or overlaps, to make the boat silhouette. The answer shows one possible arrangement.",
  fields: [{ key: "number", label: "Pieces to show", min: 4, max: 7, hint: "Use seven for a complete tangram." }],
  defaults: { number: 7 },
  examples: [{ label: "Full tangram", spec: { number: 7 } }, { label: "Five pieces", spec: { number: 5 } }],
  build(spec) {
    const count = Math.max(4, Math.min(7, Math.round(spec.number) || 7));
    const puzzleShapes: LabShape[] = [
      ...panel(2, 4, 46, 58, "Pieces"),
      ...trayPieces.slice(0, count),
      ...panel(52, 4, 46, 68, "Boat"),
      { kind: "polygon", points: [[54, 42], [96, 42], [88, 60], [60, 60]], fill: "light", stroke: "soft", width: 0.8 },
      { kind: "polygon", points: [[69, 14], [69, 40], [92, 40]], fill: "light", stroke: "soft", width: 0.8 },
      { kind: "polygon", points: [[67, 20], [67, 40], [52, 40]], fill: "light", stroke: "soft", width: 0.8 },
    ];

    const answerShapes: LabShape[] = [
      ...panel(2, 4, 96, 68, "One possible arrangement"),
      ...boatPieces,
    ];

    return {
      puzzle: sheet([figure(puzzleShapes, 1.5)]),
      answer: sheet([figure(answerShapes, 1.5), text("Each tone is one of the seven tangram pieces.", { size: "small" })]),
      stats: [
        { label: "Pieces", value: count },
        { label: "Targets", value: 1 },
        { label: "Answer key", value: "Arrangement" },
      ],
      warning: count < 7 ? "A classic tangram uses all seven pieces; this sheet shows only part of the set." : undefined,
      answerNote: "Answer key — assembled tangram",
    };
  },
};

export const visualAFamily: LabToolConfig[] = [mazeConfig, spotConfig, hiddenConfig, matchingConfig, tangramConfig];
