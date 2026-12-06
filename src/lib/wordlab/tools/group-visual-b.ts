import type { LabShape, LabTone, LabToolConfig } from "../types";
import { figure, makeRandom, sheet, table, text } from "../sheet";

type Point = [number, number];

function card(x: number, y: number, w: number, h: number, label?: string, labelX?: number): LabShape[] {
  const shapes: LabShape[] = [
    { kind: "rect", x, y, w, h, fill: "white", stroke: "soft", width: 0.7, rx: 2 },
  ];
  if (label) {
    shapes.push({
      kind: "text",
      x: labelX ?? x + w / 2,
      y: y + h - 4,
      text: label,
      size: 4,
      tone: "ink",
      align: "center",
      bold: true,
    });
  }
  return shapes;
}

function polygon(points: Point[], fill: LabTone = "light"): LabShape {
  return { kind: "polygon", points, fill, stroke: "ink", width: 0.8 };
}

function transformShapes(
  shapes: LabShape[],
  options: { scale?: number; rotate?: number; tx?: number; ty?: number }
): LabShape[] {
  const { scale = 1, rotate = 0, tx = 0, ty = 0 } = options;
  const rad = (rotate * Math.PI) / 180;
  const point = ([x, y]: Point): Point => {
    const dx = (x - 50) * scale;
    const dy = (y - 50) * scale;
    return [50 + dx * Math.cos(rad) - dy * Math.sin(rad) + tx, 50 + dx * Math.sin(rad) + dy * Math.cos(rad) + ty];
  };
  return shapes.flatMap((shape): LabShape[] => {
    if (shape.kind === "rect") {
      const corners = [
        [shape.x, shape.y],
        [shape.x + shape.w, shape.y],
        [shape.x + shape.w, shape.y + shape.h],
        [shape.x, shape.y + shape.h],
      ] as Point[];
      return [{ kind: "polygon", points: corners.map(point), fill: shape.fill, stroke: shape.stroke, width: shape.width }];
    }
    if (shape.kind === "circle") {
      const [cx, cy] = point([shape.cx, shape.cy]);
      return [{ ...shape, cx, cy, r: shape.r * scale }];
    }
    if (shape.kind === "line") {
      const [x1, y1] = point([shape.x1, shape.y1]);
      const [x2, y2] = point([shape.x2, shape.y2]);
      return [{ ...shape, x1, y1, x2, y2 }];
    }
    if (shape.kind === "polygon") {
      return [{ ...shape, points: shape.points.map(point) }];
    }
    const [x, y] = point([shape.x, shape.y]);
    return [{ ...shape, x, y }];
  });
}

function mirrorShapes(shapes: LabShape[]): LabShape[] {
  return shapes.flatMap((shape): LabShape[] => {
    if (shape.kind === "rect") return [{ ...shape, x: 100 - shape.x - shape.w }];
    if (shape.kind === "circle") return [{ ...shape, cx: 100 - shape.cx }];
    if (shape.kind === "line") return [{ ...shape, x1: 100 - shape.x1, x2: 100 - shape.x2 }];
    if (shape.kind === "polygon") return [{ ...shape, points: shape.points.map(([x, y]) => [100 - x, y] as Point) }];
    return [{ ...shape, x: 100 - shape.x, align: shape.align === "left" ? "right" : shape.align === "right" ? "left" : shape.align }];
  });
}

/* ------------------------------------------------------------------ dots */

const PICTURES: Record<string, Point[]> = {
  star: Array.from({ length: 10 }, (_, index) => {
    const angle = (-90 + index * 36) * (Math.PI / 180);
    const radius = index % 2 === 0 ? 38 : 17;
    return [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius] as Point;
  }),
  fish: [
    [5, 35],
    [16, 50],
    [30, 35],
    [55, 30],
    [75, 38],
    [85, 50],
    [75, 62],
    [55, 70],
    [30, 65],
    [16, 50],
    [5, 65],
  ],
  rocket: [
    [50, 8],
    [62, 30],
    [62, 62],
    [75, 78],
    [62, 75],
    [58, 88],
    [50, 80],
    [42, 88],
    [38, 75],
    [25, 78],
    [38, 62],
    [38, 30],
  ],
};

function resample(points: Point[], count: number): Point[] {
  const closed = [...points, points[0]];
  const lengths: number[] = [];
  let total = 0;
  for (let index = 0; index < closed.length - 1; index += 1) {
    const length = Math.hypot(closed[index + 1][0] - closed[index][0], closed[index + 1][1] - closed[index][1]);
    lengths.push(length);
    total += length;
  }
  const result: Point[] = [];
  for (let step = 0; step < count; step += 1) {
    let distance = (step / count) * total;
    for (let index = 0; index < lengths.length; index += 1) {
      if (distance <= lengths[index] || index === lengths.length - 1) {
        const ratio = lengths[index] ? distance / lengths[index] : 0;
        result.push([
          closed[index][0] + (closed[index + 1][0] - closed[index][0]) * ratio,
          closed[index][1] + (closed[index + 1][1] - closed[index][1]) * ratio,
        ]);
        break;
      }
      distance -= lengths[index];
    }
  }
  return result;
}

function dotShapes(points: Point[], withLines: boolean): LabShape[] {
  const shapes: LabShape[] = [];
  if (withLines) {
    shapes.push({ kind: "polygon", points, fill: "none", stroke: "accent", width: 1.4 });
  }
  points.forEach(([x, y], index) => {
    shapes.push({ kind: "circle", cx: x, cy: y, r: 2.8, fill: "white", stroke: "ink", width: 0.8 });
    shapes.push({
      kind: "text",
      x,
      y: y + 0.2,
      text: String(index + 1),
      size: 2.6,
      tone: "ink",
      align: "center",
      bold: true,
    });
  });
  return shapes;
}

const connectDots: LabToolConfig = {
  slug: "connect-dots",
  tagline: "Join the numbered dots in order to reveal a picture.",
  instructions:
    "Start at dot 1 and join the dots in numerical order. The last dot joins back to dot 1. Then colour or decorate the finished picture.",
  fields: [
    { key: "option", label: "Picture", options: [
      { value: "star", label: "Star" },
      { value: "fish", label: "Fish" },
      { value: "rocket", label: "Rocket" },
    ] },
    { key: "number", label: "Number of dots", min: 12, max: 30, step: 1 },
  ],
  defaults: { option: "star", number: 20 },
  examples: [
    { label: "Star", spec: { option: "star", number: 20 } },
    { label: "Fish", spec: { option: "fish", number: 22 } },
    { label: "Rocket", spec: { option: "rocket", number: 18 } },
  ],
  build(spec) {
    const key = PICTURES[spec.option] ? spec.option : "star";
    const count = Math.max(12, Math.min(30, Math.round(spec.number) || 20));
    const points = resample(PICTURES[key], count);
    return {
      puzzle: sheet([
        figure(dotShapes(points, false), 1.6),
        text("Join 1 to 2 to 3, and keep going until you return to 1.", { size: "small", align: "center" }),
      ]),
      answer: sheet([
        figure([...dotShapes(points, true), { kind: "text", x: 50, y: 94, text: `Finished picture: ${key}`, size: 4, tone: "ink", align: "center", bold: true }], 1.6),
      ]),
      stats: [
        { label: "Dots", value: count },
        { label: "Picture", value: key.charAt(0).toUpperCase() + key.slice(1) },
        { label: "Line segments", value: count },
      ],
      answerNote: "Answer key — the completed picture",
    };
  },
};

/* ------------------------------------------------------------- sequence */

function arrowShapes(cx: number, cy: number, size: number, turn: number): LabShape[] {
  const base: LabShape[] = [
    polygon([
      [50 - size * 0.7, 50 - size * 0.18],
      [50 + size * 0.1, 50 - size * 0.18],
      [50 + size * 0.1, 50 - size * 0.5],
      [50 + size * 0.8, 50],
      [50 + size * 0.1, 50 + size * 0.5],
      [50 + size * 0.1, 50 + size * 0.18],
      [50 - size * 0.7, 50 + size * 0.18],
    ]),
  ];
  return transformShapes(base, { rotate: turn, scale: 1, tx: cx - 50, ty: cy - 50 });
}

const visualSequence: LabToolConfig = {
  slug: "visual-sequence",
  tagline: "Work out the rule and draw the missing step in a picture sequence.",
  instructions:
    "Look at the four pictures in the sequence. Work out what changes each time, then draw the fifth picture in the empty box. There is room below to explain the rule.",
  fields: [
    {
      key: "option",
      label: "Sequence rule",
      options: [
        { value: "rotation", label: "Turning arrow" },
        { value: "growth", label: "Growing circle" },
        { value: "alternation", label: "Alternating shapes" },
      ],
    },
  ],
  defaults: { option: "rotation" },
  examples: [
    { label: "Rotation", spec: { option: "rotation" } },
    { label: "Growth", spec: { option: "growth" } },
    { label: "Alternation", spec: { option: "alternation" } },
  ],
  build(spec) {
    const rule = ["rotation", "growth", "alternation"].includes(spec.option) ? spec.option : "rotation";
    const shapes: LabShape[] = [];
    const stepShapes: LabShape[][] = [];
    for (let step = 0; step < 5; step += 1) {
      const x = 2 + step * 19.4;
      shapes.push(...card(x, 18, 17.5, 58, `Step ${step + 1}`));
      if (rule === "rotation") {
        stepShapes.push(arrowShapes(x + 8.75, 46, 8, step * 90));
      } else if (rule === "growth") {
        stepShapes.push([
          { kind: "circle", cx: x + 8.75, cy: 46, r: 3 + step * 1.7, fill: "light", stroke: "ink", width: 0.8 },
        ]);
      } else {
        stepShapes.push(
          step % 2 === 0
            ? [{ kind: "rect", x: x + 4, y: 36, w: 9.5, h: 9.5, fill: "light", stroke: "ink", width: 0.8 }]
            : [{ kind: "circle", cx: x + 8.75, cy: 41, r: 5, fill: "light", stroke: "ink", width: 0.8 }]
        );
      }
    }
    const answerRule =
      rule === "rotation"
        ? "The arrow turns 90° clockwise each time, so the fifth arrow points right again (the same as step 1)."
        : rule === "growth"
          ? "The circle grows by the same amount each time, so the fifth circle is the largest."
          : "The shapes alternate square, circle, square, circle, so the fifth shape is a square.";

    return {
      puzzle: sheet([
        figure([...shapes, ...stepShapes.slice(0, 4).flat(), {
          kind: "text",
          x: 2 + 4 * 19.4 + 8.75,
          y: 46,
          text: "?",
          size: 18,
          tone: "soft",
          align: "center",
          bold: true,
        }], 2.2),
        text("The rule is:", { size: "small", bold: true }),
        text("________________________________________________________________________________", { size: "small" }),
      ]),
      answer: sheet([
        figure([...shapes, ...stepShapes.flat()], 2.2),
        text(answerRule, { size: "small" }),
      ]),
      stats: [
        { label: "Steps", value: 5 },
        { label: "Rule", value: rule.charAt(0).toUpperCase() + rule.slice(1) },
        { label: "Missing", value: "Step 5" },
      ],
      answerNote: "Answer key — the missing step and the rule",
    };
  },
};

/* --------------------------------------------------------- shape counts */

function rocketScene(showKey: boolean): LabShape[] {
  const shapes: LabShape[] = [
    // rectangles: 2 (body, launch pad)
    { kind: "rect", x: 38, y: 30, w: 24, h: 42, fill: "white", stroke: "ink", width: 0.9, rx: 4 },
    { kind: "rect", x: 20, y: 82, w: 60, h: 5, fill: "light", stroke: "ink", width: 0.8, rx: 1 },
    // triangles: 4 (nose, two fins, flame)
    polygon([[38, 30], [50, 12], [62, 30]], "light"),
    polygon([[38, 56], [26, 74], [38, 72]], "accent"),
    polygon([[62, 56], [74, 74], [62, 72]], "accent"),
    polygon([[43, 72], [50, 90], [57, 72]], "soft"),
    // circles: 3 (window, two stars)
    { kind: "circle", cx: 50, cy: 46, r: 6, fill: "white", stroke: "ink", width: 0.9 },
    { kind: "circle", cx: 18, cy: 22, r: 2, fill: "accent", stroke: "accent", width: 0.5 },
    { kind: "circle", cx: 82, cy: 32, r: 1.6, fill: "accent", stroke: "accent", width: 0.5 },
  ];
  if (showKey) {
    shapes.push(
      { kind: "circle", cx: 10, cy: 92, r: 3.6, fill: "white", stroke: "ink", width: 1.2 },
      { kind: "text", x: 15, y: 92, text: "circle", size: 3.6, tone: "ink" },
      polygon([[30, 95], [36, 88], [42, 95]], "light"),
      { kind: "text", x: 45, y: 92, text: "triangle", size: 3.6, tone: "ink" },
      { kind: "rect", x: 68, y: 89, w: 8, h: 6, fill: "white", stroke: "ink", width: 1.2 },
      { kind: "text", x: 79, y: 92, text: "rectangle", size: 3.6, tone: "ink" }
    );
  }
  return shapes;
}

const shapeRecognition: LabToolConfig = {
  slug: "shape-recognition",
  tagline: "Count the shapes hiding inside a picture.",
  instructions:
    "Study the picture, then answer the questions. Count every triangle, circle and rectangle you can see, including the small ones.",
  fields: [],
  defaults: {},
  examples: [{ label: "Rocket", spec: {} }],
  build() {
    const questions = [
      { question: "How many circles are in the picture?", answer: "3" },
      { question: "How many triangles are in the picture?", answer: "4" },
      { question: "How many rectangles are in the picture?", answer: "2" },
      { question: "Which shape appears most often?", answer: "Triangles (4)" },
    ];
    return {
      puzzle: sheet([
        figure(rocketScene(false), 1.5),
        table(questions.map((entry, index) => ({ cells: [String(index + 1), entry.question, ""], blanks: [false, false, true] })), {
          widths: [0.07, 0.59, 0.34],
        }),
      ]),
      answer: sheet([
        figure(rocketScene(true), 1.5),
        table(questions.map((entry, index) => ({ cells: [String(index + 1), entry.question, entry.answer] })), {
          widths: [0.07, 0.59, 0.34],
        }),
      ]),
      stats: [
        { label: "Circles", value: 3 },
        { label: "Triangles", value: 4 },
        { label: "Rectangles", value: 2 },
      ],
      answerNote: "Answer key — counts and an example of each shape",
    };
  },
};

/* -------------------------------------------------------------- mirror */

type Design = { shapes: LabShape[]; name: string };

const MIRROR_DESIGNS: Record<string, Design> = {
  butterfly: {
    name: "Butterfly",
    shapes: [
      polygon([[47, 50], [33, 24], [13, 28], [18, 47], [47, 50]], "light"),
      polygon([[47, 50], [33, 76], [13, 72], [18, 53], [47, 50]], "soft"),
      { kind: "circle", cx: 28, cy: 39, r: 4, fill: "accent", stroke: "ink", width: 0.7 },
      { kind: "circle", cx: 28, cy: 61, r: 3, fill: "white", stroke: "ink", width: 0.7 },
      { kind: "line", x1: 47, y1: 42, x2: 40, y2: 20, stroke: "ink", width: 0.9 },
      { kind: "circle", cx: 40, cy: 19, r: 1.4, fill: "accent" },
      { kind: "rect", x: 44, y: 36, w: 5, h: 28, fill: "ink", rx: 2.5 },
    ],
  },
  house: {
    name: "House",
    shapes: [
      polygon([[47, 20], [12, 50], [47, 50]], "accent"),
      { kind: "rect", x: 12, y: 50, w: 35, h: 32, fill: "white", stroke: "ink", width: 0.9 },
      { kind: "rect", x: 20, y: 62, w: 12, h: 20, fill: "light", stroke: "ink", width: 0.8 },
      { kind: "rect", x: 36, y: 58, w: 8, h: 9, fill: "soft", stroke: "ink", width: 0.8 },
      { kind: "line", x1: 40, y1: 58, x2: 40, y2: 67, stroke: "ink", width: 0.6 },
      { kind: "line", x1: 36, y1: 62.5, x2: 44, y2: 62.5, stroke: "ink", width: 0.6 },
    ],
  },
  arrow: {
    name: "Arrow",
    shapes: [
      polygon([[47, 50], [20, 28], [20, 42], [6, 42], [6, 58], [20, 58], [20, 72]], "light"),
      { kind: "circle", cx: 32, cy: 50, r: 5, fill: "white", stroke: "ink", width: 0.8 },
      { kind: "line", x1: 20, y1: 50, x2: 44, y2: 50, stroke: "accent", width: 1.2 },
    ],
  },
};

const mirrorImage: LabToolConfig = {
  slug: "mirror-image",
  tagline: "Complete the picture by reflecting it across the mirror line.",
  instructions:
    "The left half of the picture is drawn. Copy it on the right side of the dashed mirror line so the whole picture is symmetrical.",
  fields: [
    {
      key: "option",
      label: "Picture",
      options: [
        { value: "butterfly", label: "Butterfly" },
        { value: "house", label: "House" },
        { value: "arrow", label: "Arrow" },
      ],
    },
  ],
  defaults: { option: "butterfly" },
  examples: [
    { label: "Butterfly", spec: { option: "butterfly" } },
    { label: "House", spec: { option: "house" } },
    { label: "Arrow", spec: { option: "arrow" } },
  ],
  build(spec) {
    const design = MIRROR_DESIGNS[spec.option] ?? MIRROR_DESIGNS.butterfly;
    const frame: LabShape[] = [
      { kind: "rect", x: 2, y: 6, w: 96, h: 88, fill: "white", stroke: "soft", width: 0.6 },
      { kind: "line", x1: 50, y1: 6, x2: 50, y2: 94, stroke: "soft", width: 0.8 },
      { kind: "text", x: 50, y: 98, text: "mirror line", size: 3.4, tone: "soft", align: "center" },
      { kind: "text", x: 26, y: 12, text: "half picture", size: 3.4, tone: "soft", align: "center" },
      { kind: "text", x: 74, y: 12, text: "draw here", size: 3.4, tone: "soft", align: "center" },
    ];
    const answerFrame = frame.filter((shape) => !(shape.kind === "text" && shape.text === "draw here"));

    return {
      puzzle: sheet([figure([...frame, ...design.shapes], 1.8)]),
      answer: sheet([
        figure([...answerFrame, ...design.shapes, ...mirrorShapes(design.shapes)], 1.8),
        text(`The completed ${design.name.toLowerCase()} is symmetrical about the mirror line.`, { size: "small" }),
      ]),
      stats: [
        { label: "Picture", value: design.name },
        { label: "Mirror line", value: "Vertical" },
        { label: "Pieces to draw", value: design.shapes.length },
      ],
      answerNote: "Answer key — the completed symmetrical picture",
    };
  },
};

/* ----------------------------------------------------- rotation choice */

const BASE_PICTOGRAM: LabShape[] = [
  polygon([[30, 44], [54, 44], [54, 30], [78, 50], [54, 70], [54, 56], [30, 56]], "accent"),
  { kind: "circle", cx: 24, cy: 50, r: 4, fill: "white", stroke: "ink", width: 0.8 },
  { kind: "line", x1: 30, y1: 40, x2: 30, y2: 60, stroke: "ink", width: 0.8 },
];

const rotationReflection: LabToolConfig = {
  slug: "rotation-reflection",
  tagline: "Pick the choice that shows the target turned, not flipped.",
  instructions:
    "The target shape is on the left. Choose the picture that shows the target rotated 90° clockwise. A flip or a different turn is not the answer.",
  fields: [],
  defaults: {},
  examples: [{ label: "Arrow", spec: {} }],
  build(spec) {
    const random = makeRandom(spec.seed);
    // The correct answer is always a 90-degree clockwise turn; the other
    // choices are a mirror, an unchanged copy and a 180-degree turn.
    const variants = [
      { kind: "Mirror image", shapes: mirrorShapes(BASE_PICTOGRAM), correct: false },
      { kind: "90° clockwise", shapes: transformShapes(BASE_PICTOGRAM, { rotate: 90 }), correct: true },
      { kind: "180° turn", shapes: transformShapes(BASE_PICTOGRAM, { rotate: 180 }), correct: false },
      { kind: "Unchanged", shapes: BASE_PICTOGRAM, correct: false },
    ];
    // Deterministic display order, while keeping the answer available.
    for (let index = variants.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [variants[index], variants[swap]] = [variants[swap], variants[index]];
    }
    const letters = ["A", "B", "C", "D"];
    const correctLetter = letters[variants.findIndex((variant) => variant.correct)];

    const cards: LabShape[] = [];
    variants.forEach((variant, index) => {
      const x = 27 + index * 18;
      cards.push(...card(x, 16, 16, 58, letters[index], x + 8));
      cards.push(...transformShapes(variant.shapes, { scale: 0.72, tx: x + 8 - 50, ty: 40 - 50 }));
    });

    return {
      puzzle: sheet([
        figure([
          { kind: "text", x: 12, y: 8, text: "TARGET", size: 4.4, tone: "ink", align: "center", bold: true },
          ...transformShapes(BASE_PICTOGRAM, { scale: 0.9, tx: -38, ty: -4 }),
          ...cards,
        ], 2.05),
        table([{ cells: ["Answer", "", "Why?", ""], blanks: [false, true, false, true] }], {
          widths: [0.15, 0.12, 0.15, 0.58],
        }),
      ]),
      answer: sheet([
        figure([
          { kind: "text", x: 12, y: 8, text: "TARGET", size: 4.4, tone: "ink", align: "center", bold: true },
          ...transformShapes(BASE_PICTOGRAM, { scale: 0.9, tx: -38, ty: -4 }),
          ...cards,
        ], 2.05),
        table(
          variants.map((variant, index) => ({
            cells: [letters[index], variant.kind, index === letters.indexOf(correctLetter) ? "correct" : ""],
          })),
          { widths: [0.12, 0.56, 0.32], header: ["Choice", "Transformation", "Verdict"] }
        ),
        text(`Answer: ${correctLetter} — a 90° clockwise rotation.`, { bold: true }),
      ]),
      stats: [
        { label: "Choices", value: 4 },
        { label: "Answer", value: correctLetter },
        { label: "Correct turn", value: "90° clockwise" },
      ],
      answerNote: "Answer key — the rotation and why the others fail",
    };
  },
};

export const visualBFamily: LabToolConfig[] = [
  connectDots,
  visualSequence,
  shapeRecognition,
  mirrorImage,
  rotationReflection,
];
