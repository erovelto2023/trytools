import type { LabShape, LabToolConfig, LabTone } from "../types";
import { figure, makeRandom, sheet, shuffle, table, text } from "../sheet";

const SYMBOLS = ["circle", "square", "triangle", "diamond", "star", "cross"] as const;
type SymbolName = (typeof SYMBOLS)[number];

const TONES: LabTone[] = ["accent", "soft", "ink", "light"];

function symbolShapes(symbol: SymbolName, cx: number, cy: number, size: number, tone: LabTone = "ink"): LabShape[] {
  const stroke: LabTone = "ink";
  const fill: LabTone = tone === "ink" ? "light" : tone;
  if (symbol === "circle") return [{ kind: "circle", cx, cy, r: size * 0.7, fill, stroke, width: 1.4 }];
  if (symbol === "square") return [{ kind: "rect", x: cx - size * 0.65, y: cy - size * 0.65, w: size * 1.3, h: size * 1.3, fill, stroke, width: 1.4 }];
  if (symbol === "triangle") {
    return [
      {
        kind: "polygon",
        points: [
          [cx, cy - size * 0.8],
          [cx + size * 0.75, cy + size * 0.6],
          [cx - size * 0.75, cy + size * 0.6],
        ],
        fill,
        stroke,
        width: 1.4,
      },
    ];
  }
  if (symbol === "diamond") {
    return [
      {
        kind: "polygon",
        points: [
          [cx, cy - size * 0.8],
          [cx + size * 0.7, cy],
          [cx, cy + size * 0.8],
          [cx - size * 0.7, cy],
        ],
        fill,
        stroke,
        width: 1.4,
      },
    ];
  }
  if (symbol === "star") {
    const points: [number, number][] = [];
    for (let index = 0; index < 10; index += 1) {
      const radius = index % 2 === 0 ? size * 0.85 : size * 0.38;
      const angle = -Math.PI / 2 + (index * Math.PI) / 5;
      points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
    }
    return [{ kind: "polygon", points, fill, stroke, width: 1.2 }];
  }
  return [
    { kind: "line", x1: cx - size * 0.65, y1: cy - size * 0.65, x2: cx + size * 0.65, y2: cy + size * 0.65, stroke, width: 2 },
    { kind: "line", x1: cx + size * 0.65, y1: cy - size * 0.65, x2: cx - size * 0.65, y2: cy + size * 0.65, stroke, width: 2 },
  ];
}

type PatternStrip = { symbols: SymbolName[]; rule: string; blank: number; answer: SymbolName };

function makeStrip(kind: string, index: number, random: () => number): PatternStrip {
  const pool = shuffle([...SYMBOLS], random);
  const count = kind === "AABB" ? 4 : kind === "ABC" ? 3 : 2;
  const cycle = pool.slice(0, count);
  const rule =
    kind === "AABB"
      ? `AABB repeat: ${cycle.map((symbol) => `${symbol}-${symbol}`).join(", ")}`
      : kind === "ABC"
        ? `ABC repeat: ${cycle.join(", ")}`
        : `AB repeat: ${cycle.join(", ")}`;
  const length = kind === "AABB" ? 8 : 6;
  const blank = kind === "AABB" ? 6 : 4;
  const symbols = Array.from({ length }, (_, position) =>
    kind === "AABB" ? cycle[Math.floor(position / 2) % cycle.length] : cycle[position % cycle.length]
  );
  const answer = kind === "AABB" ? cycle[Math.floor(blank / 2) % cycle.length] : cycle[blank % cycle.length];
  return { symbols, rule, blank, answer };
}

const patternConfig: LabToolConfig = {
  slug: "pattern-recognition",
  tagline: "Work out the repeating rule and draw the missing shape.",
  instructions:
    "Each row follows a repeating pattern. Look at the shapes and colours before the question mark, work out the rule, then draw the shape that comes next.",
  fields: [
    { key: "number", label: "Pattern strips", min: 2, max: 4 },
    {
      key: "option",
      label: "Pattern type",
      options: [
        { value: "mixed", label: "Mixed" },
        { value: "AB", label: "AB" },
        { value: "ABC", label: "ABC" },
        { value: "AABB", label: "AABB" },
      ],
    },
  ],
  defaults: { number: 3, option: "mixed" },
  examples: [
    { label: "Mixed patterns", spec: { number: 3, option: "mixed" } },
    { label: "AABB only", spec: { number: 3, option: "AABB" } },
  ],
  build(spec) {
    const count = Math.max(2, Math.min(4, Math.round(spec.number) || 3));
    const kinds = spec.option === "mixed" ? ["AB", "ABC", "AABB"] : [spec.option || "AB"];
    const random = makeRandom(spec.seed);
    const strips = Array.from({ length: count }, (_, index) => makeStrip(kinds[index % kinds.length], index, random));

    const draw = (solution: boolean): LabShape[] => {
      const shapes: LabShape[] = [];
      strips.forEach((strip, row) => {
        const y = 16 + row * (70 / Math.max(1, strips.length));
        shapes.push({ kind: "text", x: 2, y: y - 9, text: `${row + 1}`, size: 3.5, tone: "soft", bold: true });
        strip.symbols.forEach((symbol, position) => {
          const x = 10 + position * (82 / strip.symbols.length);
          if (position === strip.blank) {
            if (solution) {
              shapes.push(...symbolShapes(strip.answer, x, y, 4.6, "accent"));
            } else {
              shapes.push({ kind: "rect", x: x - 5, y: y - 5, w: 10, h: 10, fill: "light", stroke: "soft", width: 1.2 });
              shapes.push({ kind: "text", x, y, text: "?", size: 7, tone: "ink", align: "center", bold: true });
            }
          } else {
            shapes.push(...symbolShapes(symbol, x, y, 4.4, TONES[(row + position) % TONES.length]));
          }
        });
      });
      return shapes;
    };

    const answerRows = strips.map((strip, index) => ({
      cells: [String(index + 1), strip.answer, strip.rule],
    }));

    return {
      puzzle: sheet([figure(draw(false), 1.8)]),
      answer: sheet([
        figure(draw(true), 1.8),
        table(answerRows, { widths: [0.08, 0.22, 0.7], header: ["#", "Answer", "Rule"] }),
      ]),
      stats: [
        { label: "Strips", value: strips.length },
        { label: "Patterns", value: kinds.join(", ") },
        { label: "Blanks", value: strips.length },
      ],
      warning: undefined,
      answerNote: "Answer key — missing shapes and rules",
    };
  },
};

const illusionConfig: LabToolConfig = {
  slug: "optical-illusion",
  tagline: "Three classic illusions that trick the eye, with the science explained.",
  instructions:
    "Look carefully at each drawing and answer the question underneath. Trust the measurements, not your eyes — every illusion here uses equal lengths or equal shapes.",
  fields: [],
  defaults: {},
  examples: [{ label: "Classic three", spec: {} }],
  build() {
    const muller: LabShape[] = [
      { kind: "text", x: 2, y: 12, text: "A", size: 4, tone: "soft", bold: true },
      { kind: "line", x1: 12, y1: 30, x2: 88, y2: 30, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 12, y1: 30, x2: 22, y2: 22, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 12, y1: 30, x2: 22, y2: 38, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 88, y1: 30, x2: 78, y2: 22, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 88, y1: 30, x2: 78, y2: 38, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 12, y1: 70, x2: 88, y2: 70, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 12, y1: 70, x2: 24, y2: 62, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 12, y1: 70, x2: 24, y2: 78, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 88, y1: 70, x2: 76, y2: 62, stroke: "ink", width: 1.6 },
      { kind: "line", x1: 88, y1: 70, x2: 76, y2: 78, stroke: "ink", width: 1.6 },
      { kind: "text", x: 2, y: 72, text: "B", size: 4, tone: "soft", bold: true },
    ];

    const hermann: LabShape[] = [];
    for (let index = 0; index <= 6; index += 1) {
      const position = 12 + index * 12;
      hermann.push({ kind: "line", x1: 12, y1: position, x2: 84, y2: position, stroke: "ink", width: 2 });
      hermann.push({ kind: "line", x1: position, y1: 12, x2: position, y2: 84, stroke: "ink", width: 2 });
    }
    for (let row = 0; row <= 6; row += 1) {
      for (let column = 0; column <= 6; column += 1) {
        hermann.push({ kind: "circle", cx: 12 + column * 12, cy: 12 + row * 12, r: 0.9, fill: "ink" });
      }
    }

    const ebbinghaus: LabShape[] = [
      { kind: "circle", cx: 25, cy: 50, r: 13, fill: "light", stroke: "ink", width: 1.4 },
      { kind: "circle", cx: 75, cy: 50, r: 13, fill: "light", stroke: "ink", width: 1.4 },
    ];
    for (let index = 0; index < 6; index += 1) {
      const angle = (index * Math.PI) / 3;
      ebbinghaus.push({
        kind: "circle",
        cx: 25 + Math.cos(angle) * 25,
        cy: 50 + Math.sin(angle) * 25,
        r: 8,
        fill: "soft",
        stroke: "ink",
        width: 1.1,
      });
      ebbinghaus.push({
        kind: "circle",
        cx: 75 + Math.cos(angle) * 22,
        cy: 50 + Math.sin(angle) * 22,
        r: 3.2,
        fill: "soft",
        stroke: "ink",
        width: 1.1,
      });
    }

    const answerRows = [
      { cells: ["1", "They are exactly the same length", "Arrowheads pointing out make a line look longer."] },
      { cells: ["2", "You see flashing dark dots that are not there", "The intersections trick the retina's edge detectors."] },
      { cells: ["3", "Both centre circles are the same size", "Surrounding circles change the perceived scale."] },
    ];

    return {
      puzzle: sheet([
        figure(muller, 4),
        text("Which horizontal line looks longer — A or B?", { size: "small" }),
        figure(hermann, 4),
        text("How many dark dots can you count at the intersections?", { size: "small" }),
        figure(ebbinghaus, 4),
        text("Which centre circle is larger, the left or the right?", { size: "small" }),
      ]),
      answer: sheet([
        table(answerRows, { widths: [0.07, 0.38, 0.55], header: ["#", "Answer", "Why it happens"] }),
        text("Every drawing uses equal lengths or equal circles — the illusion is in the viewing, not the measurements.", {
          size: "small",
          bold: true,
        }),
      ]),
      stats: [
        { label: "Illusions", value: 3 },
        { label: "Type", value: "Visual perception" },
        { label: "Answer key", value: "Explained" },
      ],
      warning: undefined,
      answerNote: "Answer key — what is really equal",
    };
  },
};

type ScenePart = { name: string; shapes: LabShape[]; symbol: SymbolName | "line" | "rect" };

function robotScene(missing: string | null): ScenePart[] {
  const parts: ScenePart[] = [
    {
      name: "antenna",
      symbol: "circle",
      shapes: [
        { kind: "line", x1: 50, y1: 8, x2: 50, y2: 20, stroke: "ink", width: 1.8 },
        { kind: "circle", cx: 50, cy: 7, r: 3, fill: "accent", stroke: "ink", width: 1.2 },
      ],
    },
    {
      name: "eyes",
      symbol: "circle",
      shapes: [
        { kind: "circle", cx: 42, cy: 30, r: 4, fill: "white", stroke: "ink", width: 1.5 },
        { kind: "circle", cx: 58, cy: 30, r: 4, fill: "white", stroke: "ink", width: 1.5 },
        { kind: "circle", cx: 42, cy: 30, r: 1.5, fill: "ink" },
        { kind: "circle", cx: 58, cy: 30, r: 1.5, fill: "ink" },
      ],
    },
    {
      name: "mouth",
      symbol: "line",
      shapes: [{ kind: "line", x1: 43, y1: 40, x2: 57, y2: 40, stroke: "ink", width: 2 }],
    },
    {
      name: "arms",
      symbol: "line",
      shapes: [
        { kind: "line", x1: 34, y1: 55, x2: 20, y2: 70, stroke: "ink", width: 2.2 },
        { kind: "line", x1: 66, y1: 55, x2: 80, y2: 70, stroke: "ink", width: 2.2 },
      ],
    },
    {
      name: "legs",
      symbol: "line",
      shapes: [
        { kind: "line", x1: 44, y1: 78, x2: 40, y2: 93, stroke: "ink", width: 2.4 },
        { kind: "line", x1: 56, y1: 78, x2: 60, y2: 93, stroke: "ink", width: 2.4 },
      ],
    },
  ];
  parts.unshift({
    name: "head",
    symbol: "square",
    shapes: [{ kind: "rect", x: 36, y: 20, w: 28, h: 26, rx: 4, fill: "light", stroke: "ink", width: 1.8 }],
  });
  parts.splice(4, 0, {
    name: "body",
    symbol: "rect",
    shapes: [{ kind: "rect", x: 34, y: 48, w: 32, h: 30, rx: 4, fill: "soft", stroke: "ink", width: 1.8 }],
  });
  return parts.filter((part) => part.name !== missing);
}

function faceScene(missing: string | null): ScenePart[] {
  const parts: ScenePart[] = [
    { name: "ears", symbol: "circle", shapes: [
      { kind: "circle", cx: 20, cy: 50, r: 7, fill: "light", stroke: "ink", width: 1.5 },
      { kind: "circle", cx: 80, cy: 50, r: 7, fill: "light", stroke: "ink", width: 1.5 },
    ] },
    { name: "hair", symbol: "line", shapes: [
      { kind: "line", x1: 28, y1: 25, x2: 34, y2: 14, stroke: "ink", width: 2 },
      { kind: "line", x1: 40, y1: 20, x2: 44, y2: 9, stroke: "ink", width: 2 },
      { kind: "line", x1: 52, y1: 19, x2: 56, y2: 8, stroke: "ink", width: 2 },
      { kind: "line", x1: 64, y1: 22, x2: 70, y2: 12, stroke: "ink", width: 2 },
    ] },
    { name: "eyes", symbol: "circle", shapes: [
      { kind: "circle", cx: 38, cy: 48, r: 4, fill: "white", stroke: "ink", width: 1.4 },
      { kind: "circle", cx: 62, cy: 48, r: 4, fill: "white", stroke: "ink", width: 1.4 },
      { kind: "circle", cx: 38, cy: 48, r: 1.4, fill: "ink" },
      { kind: "circle", cx: 62, cy: 48, r: 1.4, fill: "ink" },
    ] },
    { name: "nose", symbol: "triangle", shapes: [
      { kind: "polygon", points: [[50, 52], [46, 63], [54, 63]], fill: "soft", stroke: "ink", width: 1.3 },
    ] },
    { name: "mouth", symbol: "line", shapes: [
      { kind: "line", x1: 42, y1: 72, x2: 58, y2: 72, stroke: "ink", width: 2 },
    ] },
  ];
  parts.unshift({ name: "head", symbol: "circle", shapes: [{ kind: "circle", cx: 50, cy: 50, r: 30, fill: "white", stroke: "ink", width: 1.8 }] });
  return parts.filter((part) => part.name !== missing);
}

function houseScene(missing: string | null): ScenePart[] {
  const parts: ScenePart[] = [
    { name: "roof", symbol: "triangle", shapes: [
      { kind: "polygon", points: [[50, 10], [88, 40], [12, 40]], fill: "soft", stroke: "ink", width: 1.8 },
    ] },
    { name: "door", symbol: "rect", shapes: [
      { kind: "rect", x: 43, y: 64, w: 14, h: 24, fill: "accent", stroke: "ink", width: 1.6 },
      { kind: "circle", cx: 53, cy: 76, r: 0.9, fill: "white" },
    ] },
    { name: "window", symbol: "square", shapes: [
      { kind: "rect", x: 62, y: 50, w: 14, h: 12, fill: "light", stroke: "ink", width: 1.5 },
      { kind: "line", x1: 69, y1: 50, x2: 69, y2: 62, stroke: "ink", width: 1 },
      { kind: "line", x1: 62, y1: 56, x2: 76, y2: 56, stroke: "ink", width: 1 },
    ] },
    { name: "chimney", symbol: "rect", shapes: [
      { kind: "rect", x: 70, y: 16, w: 8, h: 18, fill: "soft", stroke: "ink", width: 1.4 },
    ] },
    { name: "sun", symbol: "circle", shapes: [
      { kind: "circle", cx: 12, cy: 12, r: 6, fill: "light", stroke: "ink", width: 1.4 },
      ...Array.from({ length: 8 }, (_, index): LabShape => {
        const angle = (index * Math.PI) / 4;
        return {
          kind: "line",
          x1: 12 + Math.cos(angle) * 8,
          y1: 12 + Math.sin(angle) * 8,
          x2: 12 + Math.cos(angle) * 11,
          y2: 12 + Math.sin(angle) * 11,
          stroke: "ink",
          width: 1.2,
        };
      }),
    ] },
  ];
  parts.unshift({ name: "walls", symbol: "rect", shapes: [{ kind: "rect", x: 16, y: 40, w: 68, h: 48, fill: "white", stroke: "ink", width: 1.8 }] });
  return parts.filter((part) => part.name !== missing);
}

const missingConfig: LabToolConfig = {
  slug: "whats-missing",
  tagline: "Spot which part has been left out of the picture.",
  instructions:
    "One part of the picture is missing. Compare the picture with the four labelled pieces, then write the letter of the missing part.",
  fields: [
    {
      key: "option",
      label: "Picture",
      options: [
        { value: "robot", label: "Robot" },
        { value: "face", label: "Face" },
        { value: "house", label: "House" },
      ],
    },
  ],
  defaults: { option: "robot" },
  examples: [
    { label: "Robot", spec: { option: "robot" } },
    { label: "Face", spec: { option: "face" } },
    { label: "House", spec: { option: "house" } },
  ],
  build(spec) {
    const kind = spec.option === "face" || spec.option === "house" ? spec.option : "robot";
    const random = makeRandom(spec.seed);
    const full = kind === "face" ? faceScene(null) : kind === "house" ? houseScene(null) : robotScene(null);
    const missingPart = full[Math.floor(random() * full.length)];
    const scene = kind === "face" ? faceScene(missingPart.name) : kind === "house" ? houseScene(missingPart.name) : robotScene(missingPart.name);
    const choices = shuffle(full, random).slice(0, 4);
    if (!choices.some((part) => part.name === missingPart.name)) choices[0] = missingPart;

    const sceneShapes = scene.flatMap((part) => part.shapes);
    const frame = (solution: boolean): LabShape[] => {
      const shapes: LabShape[] = [
        { kind: "rect", x: 4, y: 4, w: 92, h: 62, fill: "white", stroke: "soft", width: 1 },
        ...(solution ? full.flatMap((part) => part.shapes) : sceneShapes),
      ];
      choices.forEach((part, index) => {
        const x = 5 + index * 23;
        shapes.push({ kind: "rect", x, y: 72, w: 21, h: 22, fill: "white", stroke: "soft", width: 1 });
        shapes.push({ kind: "text", x: x + 2, y: 77, text: String.fromCharCode(65 + index), size: 3.4, tone: "soft", bold: true });
        shapes.push(...part.shapes.map((shape) => scaleShape(shape, x + 10.5 - 50, 84 - 50, 0.34)));
      });
      return shapes;
    };

    return {
      puzzle: sheet([figure(frame(false), 1.7)]),
      answer: sheet([
        figure(frame(true), 1.7),
        text(
          `The missing part is ${String.fromCharCode(65 + choices.findIndex((part) => part.name === missingPart.name))} — the ${missingPart.name}.`,
          { bold: true }
        ),
      ]),
      stats: [
        { label: "Picture", value: kind },
        { label: "Choices", value: 4 },
        { label: "Missing part", value: missingPart.name },
      ],
      warning: undefined,
      answerNote: "Answer key — missing part restored",
    };
  },
};

function scaleShape(shape: LabShape, dx: number, dy: number, scale: number): LabShape {
  if (shape.kind === "rect") return { ...shape, x: 50 + (shape.x - 50) * scale + dx, y: 50 + (shape.y - 50) * scale + dy, w: shape.w * scale, h: shape.h * scale, width: (shape.width ?? 1) * scale };
  if (shape.kind === "circle") return { ...shape, cx: 50 + (shape.cx - 50) * scale + dx, cy: 50 + (shape.cy - 50) * scale + dy, r: shape.r * scale, width: (shape.width ?? 1) * scale };
  if (shape.kind === "line") return { ...shape, x1: 50 + (shape.x1 - 50) * scale + dx, y1: 50 + (shape.y1 - 50) * scale + dy, x2: 50 + (shape.x2 - 50) * scale + dx, y2: 50 + (shape.y2 - 50) * scale + dy, width: (shape.width ?? 1) * scale };
  if (shape.kind === "polygon") return { ...shape, points: shape.points.map(([x, y]) => [50 + (x - 50) * scale + dx, 50 + (y - 50) * scale + dy] as [number, number]), width: (shape.width ?? 1) * scale };
  return { ...shape, x: 50 + (shape.x - 50) * scale + dx, y: 50 + (shape.y - 50) * scale + dy, size: (shape.size ?? 4) * scale };
}

type Rebus = { id: number; answer: string; explanation: string; draw: (cx: number, cy: number) => LabShape[] };

const REBUSES: Rebus[] = [
  {
    id: 1,
    answer: "I understand",
    explanation: "The word I is under the word STAND.",
    draw: (cx, cy) => [
      { kind: "text", x: cx, y: cy - 8, text: "STAND", size: 4.6, align: "center", bold: true },
      { kind: "text", x: cx, y: cy + 6, text: "I", size: 5, align: "center", tone: "accent", bold: true },
    ],
  },
  {
    id: 2,
    answer: "Time after time",
    explanation: "TIME is written again after TIME.",
    draw: (cx, cy) => [
      { kind: "text", x: cx - 12, y: cy, text: "TIME", size: 4, align: "center", bold: true },
      { kind: "text", x: cx + 12, y: cy, text: "TIME", size: 4, align: "center", bold: true },
      { kind: "line", x1: cx - 2, y1: cy - 8, x2: cx + 2, y2: cy + 8, stroke: "soft", width: 1 },
    ],
  },
  {
    id: 3,
    answer: "Top secret",
    explanation: "SECRET is written at the very top of the box.",
    draw: (cx, cy) => [
      { kind: "rect", x: cx - 22, y: cy - 12, w: 44, h: 26, fill: "white", stroke: "soft", width: 1 },
      { kind: "text", x: cx, y: cy - 3, text: "SECRET", size: 4, align: "center", bold: true },
    ],
  },
  {
    id: 4,
    answer: "Mind over matter",
    explanation: "MIND is printed over MATTER.",
    draw: (cx, cy) => [
      { kind: "text", x: cx, y: cy - 7, text: "MIND", size: 4.2, align: "center", bold: true },
      { kind: "line", x1: cx - 16, y1: cy, x2: cx + 16, y2: cy, stroke: "ink", width: 1.4 },
      { kind: "text", x: cx, y: cy + 8, text: "MATTER", size: 3.8, align: "center", bold: true },
    ],
  },
  {
    id: 5,
    answer: "History repeats itself",
    explanation: "The word HISTORY appears twice.",
    draw: (cx, cy) => [
      { kind: "text", x: cx, y: cy - 7, text: "HISTORY", size: 3.5, align: "center", bold: true },
      { kind: "text", x: cx, y: cy + 7, text: "HISTORY", size: 3.5, align: "center", bold: true },
    ],
  },
  {
    id: 6,
    answer: "World peace",
    explanation: "PEACE sits under WORLD.",
    draw: (cx, cy) => [
      { kind: "text", x: cx, y: cy - 7, text: "WORLD", size: 4.2, align: "center", bold: true },
      { kind: "text", x: cx, y: cy + 7, text: "PEACE", size: 4.2, align: "center", tone: "accent", bold: true },
    ],
  },
  {
    id: 7,
    answer: "Fall",
    explanation: "The letter F has fallen below ALL.",
    draw: (cx, cy) => [
      { kind: "text", x: cx, y: cy - 7, text: "ALL", size: 5, align: "center", bold: true },
      { kind: "text", x: cx - 16, y: cy + 8, text: "F", size: 5, align: "center", tone: "accent", bold: true },
    ],
  },
  {
    id: 8,
    answer: "Cycle of life",
    explanation: "The word CYCLE is inside a ring of arrows.",
    draw: (cx, cy) => {
      const shapes: LabShape[] = [{ kind: "circle", cx, cy, r: 15, fill: "none", stroke: "soft", width: 1.2 }];
      for (let index = 0; index < 4; index += 1) {
        const angle = (index * Math.PI) / 2;
        shapes.push({
          kind: "line",
          x1: cx + Math.cos(angle) * 15,
          y1: cy + Math.sin(angle) * 15,
          x2: cx + Math.cos(angle) * 18,
          y2: cy + Math.sin(angle) * 18,
          stroke: "ink",
          width: 1.5,
        });
      }
      shapes.push({ kind: "text", x: cx, y: cy, text: "CYCLE", size: 4, align: "center", bold: true });
      return shapes;
    },
  },
];

const rebusConfig: LabToolConfig = {
  slug: "picture-rebus",
  tagline: "Solve picture-and-word rebuses by reading the arrangement.",
  instructions:
    "Each box is a rebus: the position, size or repetition of the words is part of the clue. Say the phrase each one represents.",
  fields: [{ key: "number", label: "Rebuses", min: 4, max: 8 }],
  defaults: { number: 6 },
  examples: [{ label: "Six rebuses", spec: { number: 6 } }, { label: "All eight", spec: { number: 8 } }],
  build(spec) {
    const count = Math.max(4, Math.min(8, Math.round(spec.number) || 6));
    const rebuses = REBUSES.slice(0, count);
    const columns = 2;
    const rows = Math.ceil(rebuses.length / columns);
    const cellW = 92 / columns;
    const cellH = 88 / rows;
    const shapes: LabShape[] = [];
    rebuses.forEach((rebus, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = 4 + column * cellW;
      const y = 4 + row * cellH;
      shapes.push({ kind: "rect", x, y, w: cellW - 2, h: cellH - 2, fill: "white", stroke: "soft", width: 1 });
      shapes.push({ kind: "text", x: x + 2, y: y + 5, text: `${index + 1}`, size: 3, tone: "soft", bold: true });
      shapes.push(...rebus.draw(x + cellW / 2, y + cellH / 2 + 2));
    });

    return {
      puzzle: sheet([figure(shapes, 1.55)]),
      answer: sheet([
        table(
          rebuses.map((rebus, index) => ({ cells: [String(index + 1), rebus.answer, rebus.explanation] })),
          { widths: [0.07, 0.3, 0.63], header: ["#", "Phrase", "How it works"] }
        ),
      ]),
      stats: [
        { label: "Rebuses", value: rebuses.length },
        { label: "Answers", value: "Included" },
        { label: "Theme", value: "Wordplay" },
      ],
      warning: undefined,
      answerNote: "Answer key — phrases and explanations",
    };
  },
};

type NetFace = { symbol: SymbolName; row: number; column: number };

const spatialConfig: LabToolConfig = {
  slug: "spatial-awareness",
  tagline: "Fold a cube net in your head and work out which faces meet.",
  instructions:
    "The diagram is an unfolded cube. Fold it into a cube, then answer the questions about opposite and adjacent faces. The answer key shows the folded cube.",
  fields: [{ key: "flag", label: "Label the faces 1–6" }],
  defaults: { flag: false },
  examples: [{ label: "Six symbols", spec: { flag: false } }, { label: "Numbered faces", spec: { flag: true } }],
  build(spec) {
    const random = makeRandom(spec.seed);
    const symbols = shuffle([...SYMBOLS], random) as SymbolName[];
    const positions: [number, number][] = [
      [1, 1],
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
      [3, 1],
    ];
    const faces: NetFace[] = positions.map(([row, column], index) => ({ symbol: symbols[index], row, column }));

    const xAt = (column: number) => 28 + column * 16;
    const yAt = (row: number) => 12 + row * 16;
    const drawNet = (): LabShape[] => {
      const shapes: LabShape[] = [];
      faces.forEach((face, index) => {
        const x = xAt(face.column);
        const y = yAt(face.row);
        shapes.push({ kind: "rect", x, y, w: 16, h: 16, fill: "white", stroke: "ink", width: 1.4, rx: 1 });
        shapes.push(...symbolShapes(face.symbol, x + 8, y + 8, 4.8, TONES[index % TONES.length]));
        if (spec.flag) {
          shapes.push({ kind: "text", x: x + 1.5, y: y + 2.6, text: String(index + 1), size: 2.6, tone: "soft", bold: true });
        }
      });
      return shapes;
    };

    const oppositePairs = [
      [faces[0], faces[5]],
      [faces[1], faces[3]],
      [faces[2], faces[4]],
    ];
    const questions = oppositePairs.map(([a, b], index) => ({
      prompt: `Which symbol is opposite the ${a.symbol}?`,
      answer: b.symbol,
      index,
    }));

    const cube: LabShape[] = [
      { kind: "polygon", points: [[30, 48], [54, 48], [54, 72], [30, 72]], fill: "white", stroke: "ink", width: 1.4 },
      { kind: "polygon", points: [[30, 48], [42, 40], [66, 40], [54, 48]], fill: "light", stroke: "ink", width: 1.4 },
      { kind: "polygon", points: [[54, 48], [66, 40], [66, 64], [54, 72]], fill: "soft", stroke: "ink", width: 1.4 },
    ];
    cube.push(...symbolShapes(faces[2].symbol, 42, 60, 5.4, "accent"));
    cube.push(...symbolShapes(faces[0].symbol, 48, 44, 4.2, "soft"));
    cube.push(...symbolShapes(faces[3].symbol, 60, 52, 4.2, "light"));

    return {
      puzzle: sheet([
        figure(drawNet(), 1.9),
        text("Fold the net into a cube. Then answer:", { size: "small", bold: true }),
        table(
          questions.map((question, index) => ({ cells: [String(index + 1), question.prompt, ""], blanks: [false, false, true] })),
          { widths: [0.07, 0.65, 0.28] }
        ),
      ]),
      answer: sheet([
        table(
          questions.map((question, index) => ({ cells: [String(index + 1), question.prompt, question.answer] })),
          { widths: [0.07, 0.55, 0.38] }
        ),
        figure(cube, 1.6),
        text("Opposite pairs never share an edge when the net is folded.", { size: "small" }),
      ]),
      stats: [
        { label: "Faces", value: 6 },
        { label: "Opposite pairs", value: 3 },
        { label: "Questions", value: questions.length },
      ],
      warning: undefined,
      answerNote: "Answer key — folded cube",
    };
  },
};

export const visualCFamily: LabToolConfig[] = [
  patternConfig,
  illusionConfig,
  missingConfig,
  rebusConfig,
  spatialConfig,
];
