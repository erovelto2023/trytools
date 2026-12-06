import type { LabBlock, LabShape, LabToolConfig, LabTone } from "../types";
import { figure, makeRandom, sheet, shuffle, table, text } from "../sheet";

const clampCount = (value: number, min: number, max: number, fallback: number) =>
  Math.max(min, Math.min(max, Math.round(value) || fallback));

/* -------------------------------------------------------------------- IQ test */

type IqQuestion = {
  question: string;
  choices: [string, string, string, string];
  correct: number;
  why: string;
};

const IQ_BANK: IqQuestion[] = [
  {
    question: "What comes next: 2, 4, 8, 16, ?",
    choices: ["24", "30", "32", "36"],
    correct: 2,
    why: "Each term doubles, so 16 × 2 = 32.",
  },
  {
    question: "If CAT is written 3-1-20, how is BIRD written?",
    choices: ["2-9-18-4", "2-8-17-3", "3-9-18-4", "2-9-17-4"],
    correct: 0,
    why: "Use the alphabet positions: B = 2, I = 9, R = 18, D = 4.",
  },
  {
    question: "Which shape has exactly five sides?",
    choices: ["Triangle", "Square", "Pentagon", "Circle"],
    correct: 2,
    why: "A pentagon has five sides. A circle has none.",
  },
  {
    question: "What comes next: 3, 6, 12, 24, ?",
    choices: ["30", "36", "42", "48"],
    correct: 3,
    why: "Each term doubles: 24 × 2 = 48.",
  },
  {
    question: "All roses are flowers. Some flowers wilt quickly. Which statement must be true?",
    choices: ["All roses wilt quickly", "Some roses wilt quickly", "All flowers are roses", "Every rose is a flower"],
    correct: 3,
    why: "Only the first premise is guaranteed. The quick-wilting flowers may be other flowers.",
  },
  {
    question: "Five machines make five widgets in five minutes. How long do 100 machines take to make 100 widgets?",
    choices: ["5 minutes", "20 minutes", "100 minutes", "1 minute"],
    correct: 0,
    why: "Each machine makes one widget in five minutes, so 100 machines make 100 widgets in five minutes.",
  },
  {
    question: "Which is the odd one out: 3, 5, 7, 9?",
    choices: ["3", "5", "7", "9"],
    correct: 3,
    why: "All the others are prime numbers; 9 is composite.",
  },
  {
    question: "How many faces does a cube have?",
    choices: ["4", "6", "8", "12"],
    correct: 1,
    why: "A cube has six square faces, plus twelve edges and eight corners.",
  },
  {
    question: "If today is Wednesday, what day is it three days after tomorrow?",
    choices: ["Saturday", "Sunday", "Monday", "Tuesday"],
    correct: 1,
    why: "Tomorrow is Thursday; three days after Thursday is Sunday.",
  },
  {
    question: "What letter comes next: A, C, F, J, ?",
    choices: ["M", "N", "O", "P"],
    correct: 2,
    why: "The gaps grow by one: +2, +3, +4, +5, giving O.",
  },
  {
    question: "If 1 = 5, 2 = 10, 3 = 15 and 4 = 20, what is 5?",
    choices: ["1", "25", "30", "5"],
    correct: 0,
    why: "The first line states 1 = 5, and equality works both ways, so 5 = 1. The ×5 pattern is the bait.",
  },
  {
    question: "A farmer has 17 sheep. All but 9 run away. How many are left?",
    choices: ["8", "9", "17", "0"],
    correct: 1,
    why: "'All but 9' means every sheep except nine ran away, leaving nine.",
  },
];

const iqTest: LabToolConfig = {
  slug: "iq-test",
  tagline: "A short IQ-style quiz with four choices per question and explained answers.",
  instructions: "Choose one answer for each question. The answer key gives the correct letter and the reasoning.",
  fields: [{ key: "number", label: "Questions", min: 5, max: 10 }],
  defaults: { number: 8 },
  examples: [
    { label: "Eight questions", spec: { number: 8 } },
    { label: "Quick five", spec: { number: 5 } },
  ],
  build(spec) {
    const count = clampCount(spec.number, 5, 10, 8);
    const chosen = shuffle(IQ_BANK, makeRandom(spec.seed + 101)).slice(0, count);
    const blocks: LabBlock[] = [
      text("Choose the best answer for each question. Circle A, B, C or D.", { size: "small" }),
    ];
    chosen.forEach((item, index) => {
      blocks.push(text(`${index + 1}. ${item.question}`));
      blocks.push(
        text(
          `A) ${item.choices[0]}    B) ${item.choices[1]}    C) ${item.choices[2]}    D) ${item.choices[3]}`,
          { size: "small" }
        )
      );
    });
    return {
      puzzle: sheet(blocks),
      answer: sheet([
        table(
          chosen.map((item, index) => ({
            cells: [String(index + 1), "ABCD"[item.correct], item.why],
          })),
          { widths: [0.07, 0.12, 0.81], header: ["#", "Answer", "Why"] }
        ),
      ]),
      stats: [
        { label: "Questions", value: chosen.length },
        { label: "Choices each", value: 4 },
      ],
      answerNote: "Answer key — correct letter and explanation",
    };
  },
};

/* ---------------------------------------------------------- sequence completion */

type SequenceItem = { terms: string[]; rule: string };

const SEQUENCE_BANK: SequenceItem[] = [
  { terms: ["2", "4", "8", "16", "32"], rule: "Double the previous term." },
  { terms: ["2", "5", "10", "17", "26"], rule: "Add 3, then 5, then 7, then 9." },
  { terms: ["1", "4", "9", "16", "25"], rule: "The terms are square numbers: 1², 2², 3², 4², 5²." },
  { terms: ["2", "3", "5", "8", "13"], rule: "Add the previous two terms (Fibonacci rule)." },
  { terms: ["1", "8", "27", "64", "125"], rule: "The terms are cubes: 1³, 2³, 3³, 4³, 5³." },
  { terms: ["1", "3", "6", "10", "15"], rule: "Add 2, then 3, then 4, then 5." },
  { terms: ["21", "18", "15", "12", "9"], rule: "Subtract 3 each time." },
  { terms: ["1", "2", "4", "7", "11", "16"], rule: "Add 1, 2, 3, 4, then 5." },
  { terms: ["A", "C", "E", "G", "I"], rule: "Move forward two letters each time." },
  { terms: ["Z", "X", "V", "T", "R"], rule: "Move back two letters each time." },
  { terms: ["2", "6", "12", "20", "30", "42"], rule: "Add 4, 6, 8, 10, then 12." },
  { terms: ["100", "90", "81", "73", "66"], rule: "Subtract 10, then 9, then 8, then 7." },
];

const sequenceCompletion: LabToolConfig = {
  slug: "sequence-completion",
  tagline: "Work out the one missing term in each number or letter sequence.",
  instructions: "One term in each sequence is missing. Use the pattern to fill it in, then check the rule in the answer key.",
  fields: [{ key: "number", label: "Sequences", min: 5, max: 10 }],
  defaults: { number: 8 },
  examples: [
    { label: "Eight sequences", spec: { number: 8 } },
    { label: "Quick five", spec: { number: 5 } },
  ],
  build(spec) {
    const count = clampCount(spec.number, 5, 10, 8);
    const random = makeRandom(spec.seed + 103);
    const chosen = shuffle(SEQUENCE_BANK, random).slice(0, count);
    const rows: { cells: string[] }[] = [];
    const answerRows: { cells: string[] }[] = [];
    chosen.forEach((item, index) => {
      const missing = 1 + Math.floor(random() * (item.terms.length - 2));
      const shown = item.terms.map((term, position) => (position === missing ? "?" : term)).join(", ");
      rows.push({ cells: [String(index + 1), shown, ""] });
      answerRows.push({ cells: [String(index + 1), item.terms[missing], `${item.rule} Full sequence: ${item.terms.join(", ")}.`] });
    });
    return {
      puzzle: sheet([
        text("Fill in the missing term in each sequence.", { size: "small" }),
        table(rows, { widths: [0.08, 0.56, 0.36], header: ["#", "Sequence", "Missing term"] }),
      ]),
      answer: sheet([
        table(answerRows, { widths: [0.07, 0.15, 0.78], header: ["#", "Missing", "Rule"] }),
      ]),
      stats: [
        { label: "Sequences", value: chosen.length },
        { label: "Missing terms", value: chosen.length },
      ],
      answerNote: "Answer key — missing terms and sequence rules",
    };
  },
};

/* ------------------------------------------------------------- what comes next */

type GlyphShape = "circle" | "square" | "triangleUp" | "triangleDown" | "diamond";
type Glyph = { shape: GlyphShape; tone: LabTone };
type NextPattern = {
  sequence: Glyph[];
  next: Glyph;
  choices: Glyph[];
  rule: string;
};

const dark = (shape: GlyphShape): Glyph => ({ shape, tone: "ink" });
const light = (shape: GlyphShape): Glyph => ({ shape, tone: "light" });

const NEXT_PATTERNS: NextPattern[] = [
  {
    sequence: [dark("circle"), dark("square"), dark("circle"), dark("square")],
    next: dark("circle"),
    choices: [dark("circle"), dark("square"), dark("triangleUp")],
    rule: "The circle and square alternate.",
  },
  {
    sequence: [dark("triangleUp"), dark("triangleDown"), dark("triangleUp"), dark("triangleDown")],
    next: dark("triangleUp"),
    choices: [dark("triangleDown"), dark("triangleUp"), dark("diamond")],
    rule: "The triangle flips between pointing up and pointing down.",
  },
  {
    sequence: [dark("circle"), light("circle"), dark("circle"), light("circle")],
    next: dark("circle"),
    choices: [light("circle"), dark("circle"), dark("square")],
    rule: "Dark and light circles alternate.",
  },
  {
    sequence: [dark("circle"), dark("square"), dark("triangleUp"), dark("circle")],
    next: dark("square"),
    choices: [dark("circle"), dark("square"), dark("triangleUp")],
    rule: "The circle, square and triangle repeat in that order.",
  },
  {
    sequence: [dark("diamond"), dark("circle"), dark("diamond"), dark("circle")],
    next: dark("diamond"),
    choices: [dark("circle"), dark("diamond"), dark("square")],
    rule: "The diamond and circle alternate.",
  },
  {
    sequence: [dark("triangleUp"), dark("triangleUp"), dark("square"), dark("square"), dark("triangleUp"), dark("triangleUp")],
    next: dark("square"),
    choices: [dark("triangleUp"), dark("square"), dark("triangleDown")],
    rule: "The block up-triangle, up-triangle, square, square repeats.",
  },
];

function glyphName(glyph: Glyph): string {
  const shapes: Record<GlyphShape, string> = {
    circle: "circle",
    square: "square",
    triangleUp: "upward triangle",
    triangleDown: "downward triangle",
    diamond: "diamond",
  };
  return `${glyph.tone === "ink" ? "dark" : "light"} ${shapes[glyph.shape]}`;
}

function renderGlyph(glyph: Glyph, x: number, y: number, radius = 5): LabShape[] {
  if (glyph.shape === "circle") {
    return [{ kind: "circle", cx: x, cy: y, r: radius, fill: glyph.tone, stroke: "ink", width: 0.8 }];
  }
  if (glyph.shape === "square") {
    return [{ kind: "rect", x: x - radius, y: y - radius, w: radius * 2, h: radius * 2, fill: glyph.tone, stroke: "ink", width: 0.8 }];
  }
  if (glyph.shape === "diamond") {
    return [{ kind: "polygon", points: [[x, y - radius], [x + radius, y], [x, y + radius], [x - radius, y]], fill: glyph.tone, stroke: "ink", width: 0.8 }];
  }
  const points: [number, number][] =
    glyph.shape === "triangleUp"
      ? [[x, y - radius], [x - radius, y + radius], [x + radius, y + radius]]
      : [[x - radius, y - radius], [x + radius, y - radius], [x, y + radius]];
  return [{ kind: "polygon", points, fill: glyph.tone, stroke: "ink", width: 0.8 }];
}

const whatComesNext: LabToolConfig = {
  slug: "what-comes-next",
  tagline: "Find the next shape in each visual pattern and choose A, B or C.",
  instructions: "Study each row, then circle the choice that comes next. The answer key explains the rule.",
  fields: [{ key: "number", label: "Patterns", min: 4, max: 6 }],
  defaults: { number: 5 },
  examples: [
    { label: "Five patterns", spec: { number: 5 } },
    { label: "Four patterns", spec: { number: 4 } },
  ],
  build(spec) {
    const count = clampCount(spec.number, 4, 6, 5);
    const random = makeRandom(spec.seed + 107);
    const chosen = shuffle(NEXT_PATTERNS, random).slice(0, count);
    const blocks: LabBlock[] = [text("Circle the shape that comes next.", { size: "small" })];
    const answerRows: { cells: string[] }[] = [];
    const tiles: LabShape[][] = [];
    chosen.forEach((pattern, index) => {
      const choices = shuffle(pattern.choices, random);
      const correct = choices.findIndex((choice) => choice.shape === pattern.next.shape && choice.tone === pattern.next.tone);
      const shapes: LabShape[] = [];
      pattern.sequence.forEach((glyph, position) => {
        const step = 60 / Math.max(1, pattern.sequence.length - 1);
        shapes.push(...renderGlyph(glyph, 12 + position * step, 22, 5));
      });
      shapes.push({ kind: "rect", x: 78, y: 14, w: 12, h: 16, fill: "white", stroke: "ink", width: 0.8, rx: 1 });
      shapes.push({ kind: "text", x: 84, y: 22, text: "?", size: 8, tone: "ink", align: "center", bold: true });
      shapes.push({ kind: "line", x1: 8, y1: 45, x2: 92, y2: 45, stroke: "soft", width: 0.5 });
      ["A", "B", "C"].forEach((label, choiceIndex) => {
        const x = 20 + choiceIndex * 30;
        shapes.push({ kind: "text", x, y: 60, text: label, size: 5, tone: "ink", align: "center", bold: true });
        shapes.push(...renderGlyph(choices[choiceIndex], x, 78, 5));
      });
      shapes.push({ kind: "text", x: 2, y: 10, text: `${index + 1}.`, size: 4.5, tone: "ink", align: "left", bold: true });
      tiles.push(shapes);
      answerRows.push({
        cells: [`${index + 1}`, "ABC"[correct], `${pattern.rule} Next: ${glyphName(pattern.next)}.`],
      });
    });
    for (let start = 0; start < tiles.length; start += 2) blocks.push(pictureRow(tiles.slice(start, start + 2), 2, 1.5));
    return {
      puzzle: sheet(blocks),
      answer: sheet([
        table(answerRows, { widths: [0.07, 0.12, 0.81], header: ["#", "Answer", "Rule"] }),
      ]),
      stats: [
        { label: "Patterns", value: chosen.length },
        { label: "Choices each", value: 3 },
      ],
      answerNote: "Answer key — the next shape and the pattern rule",
    };
  },
};

/* ------------------------------------------------------- liar and truth-teller */

type LiarStatement = { name: string; statement: string; truth: boolean; why: string };
type LiarCase = { label: string; intro: string; statements: LiarStatement[]; proof: string };

const LIAR_CASES: LiarCase[] = [
  {
    label: "The missing key",
    intro:
      "Four friends are questioned about a missing key. Each person is either a truth-teller, who always tells the truth, or a liar, who always lies. Exactly two of them are liars.",
    statements: [
      { name: "Ava", statement: "Ben is a liar.", truth: false, why: "Ben tells the truth, so Ava's claim is false." },
      { name: "Ben", statement: "Cara is a liar.", truth: true, why: "Cara is a liar, so Ben tells the truth." },
      { name: "Cara", statement: "Ava and Ben are both liars.", truth: false, why: "Ava is a liar but Ben is a truth-teller, so the claim is false." },
      { name: "Dev", statement: "Ben is a truth-teller.", truth: true, why: "Ben is indeed a truth-teller." },
    ],
    proof:
      "Assume Ben is a liar. Then Ava's claim that Ben is a liar is true, so Ava is a truth-teller. Dev's claim that Ben is truthful is false, so Dev is also a liar. Cara's claim that Ava and Ben are both liars is false because Ava is truthful, so Cara is a liar too — three liars, contradicting the stated two. Therefore Ben must be a truth-teller. Ava's claim is false, so Ava is a liar; Ben's claim that Cara is a liar is true, so Cara is a liar; and Dev's claim is true, so Dev is a truth-teller. This gives exactly two liars.",
  },
  {
    label: "The broken vase",
    intro:
      "Four people are asked about a broken vase. Each is a truth-teller or a liar, and exactly two of them are liars.",
    statements: [
      { name: "Ava", statement: "Ben and Cara are the same kind.", truth: true, why: "Ben and Cara are both liars, so the claim is true." },
      { name: "Ben", statement: "Ava is a liar.", truth: false, why: "Ava is a truth-teller, so Ben's claim is false." },
      { name: "Cara", statement: "Ben is a truth-teller.", truth: false, why: "Ben is a liar, so the claim is false." },
      { name: "Dev", statement: "Cara is a liar.", truth: true, why: "Cara is indeed a liar." },
    ],
    proof:
      "Assume Ben is truthful. Then Cara's claim that Ben is truthful is true, so Cara is truthful. Ava's claim that Ben and Cara are the same kind is true, so Ava is truthful. But Ben says Ava is a liar, which would be false while Ben is truthful — a contradiction. So Ben is a liar. Cara's claim is then false, making Cara a liar. Ava's claim that Ben and Cara are the same kind is true, so Ava is truthful. Dev's claim that Cara is a liar is true, so Dev is truthful.",
  },
  {
    label: "The garden gate",
    intro:
      "Four neighbours make statements about one another after a gate is left open. Each is a truth-teller or a liar, and exactly one of them is a truth-teller.",
    statements: [
      { name: "Ava", statement: "Ben is a liar.", truth: true, why: "Ben is a liar, so Ava tells the truth." },
      { name: "Ben", statement: "Cara is a truth-teller.", truth: false, why: "Cara is a liar, so Ben's claim is false." },
      { name: "Cara", statement: "Ava and Dev are the same kind.", truth: false, why: "Ava is truthful and Dev is a liar, so they are not the same kind." },
      { name: "Dev", statement: "Ava is a liar.", truth: false, why: "Ava is a truth-teller, so Dev's claim is false." },
    ],
    proof:
      "Assume Ava is a liar. Her claim that Ben is a liar is false, so Ben is truthful. Ben's claim that Cara is truthful is true, so Cara is truthful. Cara's claim that Ava and Dev are the same kind is true; Ava is a liar, so Dev is also a liar. But then Dev's claim that Ava is a liar is true, which a liar cannot say. Contradiction, so Ava is truthful. Ben's claim that Cara is truthful is false, so Ben is a liar and Cara is a liar. Cara's claim is false, so Ava and Dev are not the same kind; since Ava is truthful, Dev is a liar. Dev's claim that Ava is a liar is false, as required.",
  },
];

const liarTruth: LabToolConfig = {
  slug: "liar-truth-challenges",
  tagline: "Work out who always tells the truth and who always lies.",
  instructions:
    "Every person is either a truth-teller or a liar. Read the statements, decide each person's kind, and prove that your arrangement is the only one.",
  fields: [
    {
      key: "option",
      label: "Challenge",
      options: [
        { value: "case-1", label: "The missing key" },
        { value: "case-2", label: "The broken vase" },
        { value: "case-3", label: "The garden gate" },
      ],
    },
  ],
  defaults: { option: "case-1" },
  examples: [
    { label: "The missing key", spec: { option: "case-1" } },
    { label: "The broken vase", spec: { option: "case-2" } },
  ],
  build(spec) {
    const chosen = LIAR_CASES.find((entry, index) => spec.option === `case-${index + 1}`) ?? LIAR_CASES[0];
    return {
      puzzle: sheet([
        text(chosen.intro),
        table(
          chosen.statements.map((person) => ({ cells: [person.name, person.statement, ""], blanks: [false, false, true] })),
          { widths: [0.16, 0.54, 0.3], header: ["Person", "Statement", "Truth-teller or liar?"] }
        ),
      ]),
      answer: sheet([
        table(
          chosen.statements.map((person) => ({
            cells: [person.name, person.truth ? "Truth-teller" : "Liar", person.why],
          })),
          { widths: [0.16, 0.18, 0.66], header: ["Person", "Kind", "Why"] }
        ),
        text("Proof", { bold: true, size: "small" }),
        text(chosen.proof, { size: "small" }),
      ]),
      stats: [
        { label: "People", value: chosen.statements.length },
        { label: "Liars", value: chosen.statements.filter((person) => !person.truth).length },
        { label: "Challenge", value: chosen.label },
      ],
      answerNote: "Answer key — every kind and the uniqueness proof",
    };
  },
};

/* ---------------------------------------------------------- lateral pictures */

type PicturePuzzle = { answer: string; why: string; shapes: LabShape[] };

const pictureText = (value: string, x: number, y: number, size = 8, bold = true): LabShape => ({
  kind: "text",
  x,
  y,
  text: value,
  size,
  tone: "ink",
  align: "center",
  bold,
});

/**
 * Lays small pictures out in a row inside one figure so a whole set fits on a page.
 * Each tile keeps its own 100 x 100 coordinates. Circles become polygons, because a
 * tile is narrower than it is tall and a scaled circle would print as an ellipse.
 */
function pictureRow(tiles: LabShape[][], columns: number, tileAspect: number): LabBlock {
  const shapes: LabShape[] = [];
  // A short final row is centred rather than pinned to the left edge.
  const lead = ((columns - tiles.length) * 100) / (2 * columns);
  tiles.forEach((tileShapes, index) => {
    const offset = lead + index * 100;
    const mapX = (x: number) => (offset + x) / columns;
    tileShapes.forEach((shape) => {
      if (shape.kind === "rect") {
        shapes.push({ ...shape, x: mapX(shape.x), w: shape.w / columns });
      } else if (shape.kind === "line") {
        shapes.push({ ...shape, x1: mapX(shape.x1), x2: mapX(shape.x2) });
      } else if (shape.kind === "polygon") {
        shapes.push({ ...shape, points: shape.points.map(([x, y]) => [mapX(x), y] as [number, number]) });
      } else if (shape.kind === "circle") {
        const points: [number, number][] = Array.from({ length: 24 }, (_, step) => {
          const angle = (step / 24) * Math.PI * 2;
          return [mapX(shape.cx + shape.r * Math.cos(angle)), shape.cy + shape.r * Math.sin(angle)] as [number, number];
        });
        shapes.push({ kind: "polygon", points, fill: shape.fill, stroke: shape.stroke, width: shape.width });
      } else {
        shapes.push({ ...shape, x: mapX(shape.x) });
      }
    });
  });
  return figure(shapes, tileAspect * columns);
}

const PICTURE_BANK: PicturePuzzle[] = [
  {
    answer: "Tricycle",
    why: "Three 'cycle' words are arranged side by side: tri + cycle.",
    shapes: [
      pictureText("CYCLE", 20, 50, 6),
      pictureText("CYCLE", 50, 50, 6),
      pictureText("CYCLE", 80, 50, 6),
    ],
  },
  {
    answer: "Head over heels",
    why: "'HEAD' is printed over 'HEELS'.",
    shapes: [pictureText("HEAD", 50, 25, 10), pictureText("HEELS", 50, 75, 10)],
  },
  {
    answer: "Man overboard",
    why: "'MAN' is printed over 'BOARD', with a line between them.",
    shapes: [
      pictureText("MAN", 50, 22, 9),
      { kind: "line", x1: 10, y1: 48, x2: 90, y2: 48, stroke: "ink", width: 1 },
      pictureText("BOARD", 50, 75, 9),
    ],
  },
  {
    answer: "Reading between the lines",
    why: "'READING' sits between two ruled lines.",
    shapes: [
      { kind: "line", x1: 8, y1: 34, x2: 92, y2: 34, stroke: "ink", width: 1 },
      pictureText("READING", 50, 50, 8),
      { kind: "line", x1: 8, y1: 66, x2: 92, y2: 66, stroke: "ink", width: 1 },
    ],
  },
  {
    answer: "Water under the bridge",
    why: "'WATER' is printed under 'BRIDGE'.",
    shapes: [
      pictureText("BRIDGE", 50, 22, 9),
      { kind: "line", x1: 8, y1: 46, x2: 92, y2: 46, stroke: "ink", width: 1 },
      pictureText("WATER", 50, 75, 9),
    ],
  },
  {
    answer: "Mind over matter",
    why: "'MIND' is printed over 'MATTER'.",
    shapes: [pictureText("MIND", 50, 25, 10), pictureText("MATTER", 50, 75, 10)],
  },
  {
    answer: "All your eggs in one basket",
    why: "Three 'EGG' labels sit inside a single basket: all your eggs in one basket, the proverb warning against risking everything at once.",
    shapes: [
      { kind: "polygon", points: [[24, 46], [76, 46], [66, 82], [34, 82]], fill: "white", stroke: "ink", width: 1 },
      { kind: "line", x1: 21, y1: 46, x2: 79, y2: 46, stroke: "ink", width: 1 },
      pictureText("EGG", 37, 68, 6),
      pictureText("EGG", 50, 66, 6),
      pictureText("EGG", 63, 68, 6),
    ],
  },
  {
    answer: "I understand",
    why: "The letter 'I' is printed under 'STAND': I + understand.",
    shapes: [pictureText("STAND", 50, 34, 10), pictureText("I", 50, 72, 10)],
  },
  {
    answer: "Split personality",
    why: "'PERSON' and 'ALITY' are split apart by a vertical line.",
    shapes: [
      pictureText("PERSON", 28, 50, 8),
      { kind: "line", x1: 50, y1: 20, x2: 50, y2: 80, stroke: "ink", width: 1 },
      pictureText("ALITY", 72, 50, 8),
    ],
  },
  {
    answer: "Time after time",
    why: "'TIME' appears on both sides of 'AFTER'.",
    shapes: [pictureText("TIME", 16, 50, 7), pictureText("AFTER", 50, 50, 6), pictureText("TIME", 84, 50, 7)],
  },
];

const lateralPictures: LabToolConfig = {
  slug: "lateral-pictures",
  tagline: "Read the arrangement of words and shapes to find the hidden phrase.",
  instructions: "Each picture is a word puzzle. Say the phrase suggested by the arrangement, then check the answer key.",
  fields: [{ key: "number", label: "Pictures", min: 5, max: 8 }],
  defaults: { number: 6 },
  examples: [
    { label: "Six pictures", spec: { number: 6 } },
    { label: "Eight pictures", spec: { number: 8 } },
  ],
  build(spec) {
    const count = clampCount(spec.number, 5, 8, 6);
    const chosen = shuffle(PICTURE_BANK, makeRandom(spec.seed + 109)).slice(0, count);
    const blocks: LabBlock[] = [text("What phrase does each picture show?", { size: "small" })];
    const tiles = chosen.map((item, index) => [
      { kind: "text", x: 5, y: 10, text: `${index + 1}.`, size: 6, tone: "ink", align: "left", bold: true } as LabShape,
      ...item.shapes,
    ]);
    // Two pictures per row while they fit, otherwise three, so the pictures stay large.
    const columns = count <= 6 ? 2 : 3;
    for (let start = 0; start < tiles.length; start += columns) blocks.push(pictureRow(tiles.slice(start, start + columns), columns, 1.35));
    return {
      puzzle: sheet(blocks),
      answer: sheet([
        table(
          chosen.map((item, index) => ({ cells: [String(index + 1), item.answer, item.why] })),
          { widths: [0.07, 0.25, 0.68], header: ["#", "Phrase", "Why"] }
        ),
      ]),
      stats: [
        { label: "Pictures", value: chosen.length },
        { label: "Answer key", value: "Included" },
      ],
      answerNote: "Answer key — phrases and the visual wordplay",
    };
  },
};

/* ------------------------------------------------------------------- paradoxes */

type Paradox = { title: string; prompt: string; resolution: string };

const PARADOX_BANK: Paradox[] = [
  {
    title: "The Ship of Theseus",
    prompt: "Every plank of a ship is replaced one by one until none of the original wood remains. Is it still the same ship?",
    resolution: "There is no single factual answer: 'same ship' depends on whether identity means the original materials or the continuing pattern and history. The puzzle exposes that ambiguity.",
  },
  {
    title: "The liar sentence",
    prompt: "This sentence is false. Is it true or false?",
    resolution: "If it is true, it says it is false; if it is false, then it is true. In ordinary two-valued logic the sentence is self-referential and cannot be consistently assigned true or false.",
  },
  {
    title: "The grandfather paradox",
    prompt: "If you travel back in time and prevent your grandparents from meeting, how can you exist to make the trip?",
    resolution: "The paradox assumes a single fixed timeline and free changes to the past. Consistent-timeline or branching-timeline models avoid the contradiction by forbidding the change or placing it in another branch.",
  },
  {
    title: "Achilles and the tortoise",
    prompt: "Achilles gives a tortoise a head start. Each time he reaches where the tortoise was, it has moved a little farther. Can he ever catch it?",
    resolution: "Yes. The infinite list of shrinking distances has a finite sum; the time needed also converges. The paradox mistakes an infinite number of steps for an infinite amount of time.",
  },
  {
    title: "The heap",
    prompt: "One grain is not a heap. Adding one grain never turns a non-heap into a heap. So how can a heap ever exist?",
    resolution: "The argument relies on a vague boundary. 'Heap' is a threshold concept; small changes can cross a boundary even when no single change clearly does.",
  },
  {
    title: "The barber",
    prompt: "A barber shaves everyone in town who does not shave themselves, and no one else. Who shaves the barber?",
    resolution: "No such barber can exist under those rules. If he shaves himself, he must not; if he does not, he must. The rule is self-contradictory.",
  },
  {
    title: "The bootstrap paradox",
    prompt: "A time traveller takes a book back in time and gives it to the author, who copies it. Where did the book originally come from?",
    resolution: "The book has no origin inside the loop. The scenario is a closed causal loop; it is logically possible only if causes need not begin outside the loop, which conflicts with ordinary causal assumptions.",
  },
  {
    title: "The unexpected hanging",
    prompt: "A judge says a prisoner will be hanged on one weekday next week, but the prisoner cannot know which day until the morning. The prisoner concludes it cannot happen. Was the reasoning sound?",
    resolution: "The reasoning is subtly flawed. It rules out days one at a time using knowledge that would change once earlier days pass; a surprise can still occur on a day the prisoner has not been able to predict in advance.",
  },
  {
    title: "The twin paradox",
    prompt: "One twin travels near light speed and returns younger than the twin who stayed home. If motion is relative, why isn't the traveller the older one?",
    resolution: "The situation is not symmetric: the traveller accelerates, turns around and changes frames, while the stay-at-home twin does not. The travelling twin's path through spacetime is shorter.",
  },
  {
    title: "The raven paradox",
    prompt: "If 'all ravens are black' is supported by every observed black raven, is it also supported by a green apple, since a green apple is a non-black non-raven?",
    resolution: "Under a simple confirmation rule, a non-black non-raven does count as a tiny piece of evidence, because it is consistent with 'all ravens are black'. The surprise comes from treating a logically equivalent statement as if it made the same practical claim about apples and ravens.",
  },
];

const paradoxes: LabToolConfig = {
  slug: "paradoxes",
  tagline: "Classic paradoxes with space to write your own resolution.",
  instructions: "Read each paradox and write a short resolution. The answer key gives one standard way to dissolve the contradiction.",
  fields: [{ key: "number", label: "Paradoxes", min: 5, max: 8 }],
  defaults: { number: 6 },
  examples: [
    { label: "Six paradoxes", spec: { number: 6 } },
    { label: "Five paradoxes", spec: { number: 5 } },
  ],
  build(spec) {
    const count = clampCount(spec.number, 5, 8, 6);
    const chosen = shuffle(PARADOX_BANK, makeRandom(spec.seed + 113)).slice(0, count);
    const blocks: LabBlock[] = [text("Write a resolution for each paradox.", { size: "small" })];
    chosen.forEach((item, index) => {
      blocks.push(text(`${index + 1}. ${item.title}`, { bold: true }));
      blocks.push(text(item.prompt, { size: "small" }));
      blocks.push(text("Resolution: ____________________________________________________________", { size: "small" }));
    });
    return {
      puzzle: sheet(blocks),
      answer: sheet([
        table(
          chosen.map((item, index) => ({ cells: [String(index + 1), item.title, item.resolution] })),
          { widths: [0.07, 0.24, 0.69], header: ["#", "Paradox", "Resolution"] }
        ),
      ]),
      stats: [
        { label: "Paradoxes", value: chosen.length },
        { label: "Answer key", value: "Included" },
      ],
      answerNote: "Answer key — standard resolutions",
    };
  },
};

/* -------------------------------------------------------- lateral word riddles */

type WordRiddle = { question: string; answer: string; why: string };

const WORD_RIDDLES: WordRiddle[] = [
  { question: "What word becomes shorter when you add two letters to it?", answer: "Short", why: "Add 'er' to SHORT and you get SHORTER." },
  { question: "What contains 26 letters but has only three syllables?", answer: "Alphabet", why: "ALPHABET contains all 26 letters, and the word itself has three syllables." },
  { question: "What is in the middle of nowhere?", answer: "The letter H", why: "noWHere: H is the middle letter of NOWHERE." },
  { question: "What begins with T, ends with T, and has T in it?", answer: "Teapot", why: "TEAPOT starts with T and ends with T, so the letter T is in it." },
  { question: "What is at the end of a rainbow?", answer: "The letter W", why: "The word 'rainbow' ends with W." },
  { question: "What is at the end of everything?", answer: "The letter G", why: "The word 'everything' ends with G." },
  { question: "What begins with E, ends with E, but has only one letter inside?", answer: "Envelope", why: "ENVELOPE begins and ends with E, and it holds one letter inside." },
  { question: "What word has three consecutive double letters?", answer: "Bookkeeper", why: "BOOKKEEPER has OO, KK and EE in a row." },
  { question: "What letter is a drink?", answer: "T", why: "The letter T sounds like 'tea'." },
  { question: "What letter is a body of water?", answer: "C", why: "The letter C sounds like 'sea'." },
  { question: "What word is always spelled incorrectly?", answer: "Incorrectly", why: "The word 'incorrectly' is literally spelled i-n-c-o-r-r-e-c-t-l-y, so it is always spelled 'incorrectly'." },
  { question: "What has a bed but never sleeps?", answer: "A river", why: "A river has a riverbed." },
];

const lateralWordRiddles: LabToolConfig = {
  slug: "lateral-word-riddles",
  tagline: "Short word riddles that reward careful reading and wordplay.",
  instructions: "Read each riddle carefully and write your answer. The answer key explains the wordplay.",
  fields: [{ key: "number", label: "Riddles", min: 5, max: 10 }],
  defaults: { number: 8 },
  examples: [
    { label: "Eight riddles", spec: { number: 8 } },
    { label: "Ten riddles", spec: { number: 10 } },
  ],
  build(spec) {
    const count = clampCount(spec.number, 5, 10, 8);
    const chosen = shuffle(WORD_RIDDLES, makeRandom(spec.seed + 127)).slice(0, count);
    const blocks: LabBlock[] = [text("Write the answer to each riddle.", { size: "small" })];
    chosen.forEach((item, index) => {
      blocks.push(text(`${index + 1}. ${item.question}`));
      blocks.push(text("Answer: ______________________________", { size: "small" }));
    });
    return {
      puzzle: sheet(blocks),
      answer: sheet([
        table(
          chosen.map((item, index) => ({ cells: [String(index + 1), item.answer, item.why] })),
          { widths: [0.07, 0.22, 0.71], header: ["#", "Answer", "Why"] }
        ),
      ]),
      stats: [
        { label: "Riddles", value: chosen.length },
        { label: "Answer key", value: "Included" },
      ],
      answerNote: "Answer key — answers and wordplay",
    };
  },
};

/* ---------------------------------------------------------- critical thinking */

type CriticalScenario = { scene: string; question: string; answer: string; why: string };

const CRITICAL_BANK: CriticalScenario[] = [
  {
    scene: "A news report says ice-cream sales and drowning deaths both rise in July, and concludes that ice cream causes drowning.",
    question: "What is the flaw in the conclusion?",
    answer: "Correlation is not causation.",
    why: "Hot weather is a likely common cause: it increases both ice-cream sales and swimming. The report has not ruled out confounders.",
  },
  {
    scene: "A survey of 100 people at a gym finds that most exercise every day, so the researcher concludes that most people in the city exercise daily.",
    question: "What is wrong with the sample?",
    answer: "It is biased toward regular exercisers.",
    why: "People at a gym are not a random sample of the city; the sample over-represents active people.",
  },
  {
    scene: "An advertisement says '9 out of 10 dentists recommend this toothpaste' but gives no details about the dentists or the question asked.",
    question: "What should you ask before trusting the claim?",
    answer: "Who was surveyed, how many, and what exactly were they asked?",
    why: "The missing details could hide a small or specially selected sample, or a leading question.",
  },
  {
    scene: "A witness says the getaway car was blue, but the street was dark and the witness saw it for only two seconds.",
    question: "How strong is this evidence?",
    answer: "Weak; the conditions make the identification unreliable.",
    why: "Brief viewing in poor light increases the chance of mistaken colour or vehicle identification.",
  },
  {
    scene: "A drug is tested only on healthy men aged 20–30, and the company claims it works for everyone.",
    question: "What is the problem with the generalisation?",
    answer: "The trial does not represent children, older people or women.",
    why: "Results from a narrow group cannot automatically be extended to groups with different biology and risk profiles.",
  },
  {
    scene: "Students who eat breakfast get better grades than students who skip it, so a school concludes that breakfast causes higher grades.",
    question: "What alternative explanation should be considered?",
    answer: "Other factors may explain both breakfast and grades.",
    why: "Family routines, income, sleep and prior achievement could affect both habits and school performance.",
  },
  {
    scene: "A detective finds muddy boots by the door and says this proves the owner walked through the garden.",
    question: "Does the evidence prove it?",
    answer: "No; muddy boots are consistent with the claim but not proof.",
    why: "The boots could have become muddy elsewhere, or another person could have worn them. Other evidence is needed.",
  },
  {
    scene: "A headline says 'Crime doubled!' and the article later explains that reports rose from two to four incidents.",
    question: "Why is the headline misleading?",
    answer: "The base rate is tiny, so a doubling is only two extra incidents.",
    why: "Percentage changes can sound dramatic when the starting number is very small.",
  },
];

const criticalThinking: LabToolConfig = {
  slug: "critical-thinking",
  tagline: "Spot the assumption, bias or missing evidence in short real-world scenarios.",
  instructions: "Read each scenario and answer the question. The answer key names the flaw and explains it.",
  fields: [{ key: "number", label: "Scenarios", min: 5, max: 7 }],
  defaults: { number: 6 },
  examples: [
    { label: "Six scenarios", spec: { number: 6 } },
    { label: "Five scenarios", spec: { number: 5 } },
  ],
  build(spec) {
    const count = clampCount(spec.number, 5, 7, 6);
    const chosen = shuffle(CRITICAL_BANK, makeRandom(spec.seed + 131)).slice(0, count);
    const blocks: LabBlock[] = [text("What is the flaw, assumption or missing evidence?", { size: "small" })];
    chosen.forEach((item, index) => {
      blocks.push(text(`${index + 1}. ${item.scene}`, { size: "small" }));
      blocks.push(text(item.question, { bold: true }));
      blocks.push(text("Answer: ____________________________________________________________", { size: "small" }));
    });
    return {
      puzzle: sheet(blocks),
      answer: sheet([
        table(
          chosen.map((item, index) => ({ cells: [String(index + 1), item.answer, item.why] })),
          { widths: [0.07, 0.27, 0.66], header: ["#", "Answer", "Explanation"] }
        ),
      ]),
      stats: [
        { label: "Scenarios", value: chosen.length },
        { label: "Answer key", value: "Included" },
      ],
      answerNote: "Answer key — the flaw and the reasoning",
    };
  },
};

export const brainBFamily: LabToolConfig[] = [
  iqTest,
  sequenceCompletion,
  whatComesNext,
  liarTruth,
  lateralPictures,
  paradoxes,
  lateralWordRiddles,
  criticalThinking,
];
