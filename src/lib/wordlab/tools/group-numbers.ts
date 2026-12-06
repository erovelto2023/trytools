import type { LabCell, LabToolConfig, LabTableRow } from "../types";
import { bank, grid, makeRandom, parseWords, sheet, shuffle, table, text } from "../sheet";
import { generateCrossword } from "../../crossword/generator";

const MAGIC_CONSTANT = (size: number) => (size * (size * size + 1)) / 2;

function buildNumberFillIn(spec: Parameters<LabToolConfig["build"]>[0]) {
  const numbers = parseWords(spec.words, 30)
    .map((value) => value.replace(/[^0-9]/g, ""))
    .filter((value) => value.length >= 3 && value.length <= 6);
  const requested = Math.max(4, Math.min(18, Math.round(spec.number) || 18));
  const unique = numbers.filter((value, index) => numbers.indexOf(value) === index).slice(0, requested);

  if (unique.length < 4) {
    return {
      puzzle: sheet([text("Add at least four numbers of three to six digits, one per line.")]),
      answer: sheet([text("Answer key")]),
      stats: [
        { label: "Numbers", value: unique.length },
        { label: "Placed", value: 0 },
      ],
      warning: "Add at least four numbers of three to six digits, one per line.",
      answerNote: "Answer key",
    };
  }

  const crossword = generateCrossword({
    title: spec.title,
    subtitle: spec.subtitle,
    maxRows: 15,
    maxCols: 15,
    words: unique.map((answer) => ({ answer, clue: "" })),
    seed: spec.seed,
  });

  const placed = new Set(crossword.placements.map((placement) => placement.answer));
  const puzzleRows: LabCell[][] = crossword.cells.map((row) =>
    row.map((cell) => (cell.letter ? { text: "", style: "box" as const } : { text: "", style: "shaded" as const }))
  );
  const answerRows: LabCell[][] = crossword.cells.map((row) =>
    row.map((cell) =>
      cell.letter
        ? { text: cell.letter, style: "box" as const }
        : { text: "", style: "shaded" as const }
    )
  );

  const empty = crossword.rows === 0;
  const warning =
    crossword.placements.length < 4
      ? `Only ${crossword.placements.length} number${crossword.placements.length === 1 ? "" : "s"} could be interlocked — use a few longer numbers or add more.`
      : undefined;

  return {
    puzzle: empty
      ? sheet([text("These numbers could not be interlocked. Try longer numbers or a different mix.")])
      : sheet([bank([...placed], "Number bank"), grid(puzzleRows)]),
    answer: empty ? sheet([text("Answer key")]) : sheet([grid(answerRows)]),
    stats: [
      { label: "Numbers placed", value: placed.size },
      { label: "Grid", value: empty ? "—" : `${crossword.rows} × ${crossword.cols}` },
      { label: "Bank", value: `${placed.size} of ${unique.length}` },
    ],
    warning,
    answerNote: "Answer key — every digit filled in",
  };
}

function equation(operation: string, a: number, b: number, missing: "a" | "b" | "c"): { puzzle: string; answer: string; result: number } {
  const result = operation === "+" ? a + b : operation === "−" ? a - b : a * b;
  const full = `${a} ${operation} ${b} = ${result}`;
  const shown = (value: number, key: "a" | "b" | "c") => (missing === key ? "___" : String(value));
  return {
    puzzle: `${shown(a, "a")} ${operation} ${shown(b, "b")} = ${shown(result, "c")}`,
    answer: full,
    result: missing === "a" ? a : missing === "b" ? b : result,
  };
}

function buildMathCrossword(spec: Parameters<LabToolConfig["build"]>[0]) {
  const count = Math.max(5, Math.min(12, Math.round(spec.number) || 9));
  const random = makeRandom(spec.seed);
  const entries: { answer: string; clue: string }[] = [];
  const used = new Set<string>();

  for (let attempt = 0; attempt < count * 24 && entries.length < count; attempt += 1) {
    const operation = random() < 0.35 ? "+" : random() < 0.65 ? "−" : "×";
    let a = 0;
    let b = 0;
    let result = 0;
    if (operation === "×") {
      a = 12 + Math.floor(random() * 88);
      b = 3 + Math.floor(random() * 8);
      result = a * b;
    } else if (operation === "+") {
      a = 120 + Math.floor(random() * 870);
      b = 130 + Math.floor(random() * 860);
      result = a + b;
    } else {
      a = 220 + Math.floor(random() * 760);
      b = 50 + Math.floor(random() * 160);
      result = a - b;
    }
    const answer = String(result);
    if (answer.length < 3 || answer.length > 5 || used.has(answer)) continue;
    used.add(answer);
    entries.push({ answer, clue: `${a} ${operation} ${b} =` });
  }

  if (entries.length < 4) {
    return {
      puzzle: sheet([text("Not enough equations could be built. Add a larger count and try again.")]),
      answer: sheet([text("Answer key")]),
      stats: [{ label: "Equations", value: entries.length }],
      warning: "Could not generate enough equations for this page.",
      answerNote: "Answer key",
    };
  }

  const crossword = generateCrossword({
    title: spec.title,
    subtitle: spec.subtitle,
    maxRows: 17,
    maxCols: 17,
    words: entries,
    seed: spec.seed,
  });

  const puzzleRows: LabCell[][] = crossword.cells.map((row) =>
    row.map((cell) =>
      cell.letter
        ? { text: "", sub: cell.number ? String(cell.number) : undefined, style: "box" as const }
        : { text: "", style: "shaded" as const }
    )
  );
  const answerRows: LabCell[][] = crossword.cells.map((row) =>
    row.map((cell) =>
      cell.letter
        ? { text: cell.letter, sub: cell.number ? String(cell.number) : undefined, style: "box" as const }
        : { text: "", style: "shaded" as const }
    )
  );
  const clues = crossword.placements
    .slice()
    .sort((a, b) => a.number - b.number)
    .map((placement) => ({
      cells: [String(placement.number), `${placement.clue} (${placement.direction}, ${placement.answer.length} digits)`],
    }));
  const unplaced = crossword.unplaced.length;

  return {
    puzzle: sheet([
      grid(puzzleRows),
      text("Clues", { bold: true, size: "small" }),
      table(clues, { widths: [0.08, 0.92] }),
    ]),
    answer: sheet([grid(answerRows)]),
    stats: [
      { label: "Equations", value: crossword.placements.length },
      { label: "Grid", value: `${crossword.rows} × ${crossword.cols}` },
      { label: "Operations", value: "+, −, ×" },
    ],
    warning: crossword.placements.length < 4 ? "Not enough equations could be interlocked — try a different count." : undefined,
    answerNote: "Answer key — every digit filled in",
  };
}

function magicSquare(size: number): number[][] {
  const square = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  if (size % 2 === 1) {
    let row = 0;
    let column = Math.floor(size / 2);
    for (let value = 1; value <= size * size; value += 1) {
      square[row][column] = value;
      const nextRow = (row - 1 + size) % size;
      const nextColumn = (column + 1) % size;
      if (square[nextRow][nextColumn]) {
        row = (row + 1) % size;
      } else {
        row = nextRow;
        column = nextColumn;
      }
    }
    return square;
  }

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      square[row][column] = row * size + column + 1;
    }
  }
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (row % 4 === column % 4 || (row % 4) + (column % 4) === 3) {
        square[row][column] = size * size + 1 - square[row][column];
      }
    }
  }
  return square;
}

function buildMagicSquare(spec: Parameters<LabToolConfig["build"]>[0]) {
  const size = spec.option === "4" ? 4 : 3;
  const square = magicSquare(size);
  const total = size * size;
  const hidden = Math.max(1, Math.min(total - 2, Math.round(spec.number) || Math.max(2, Math.floor(total / 3))));
  const random = makeRandom(spec.seed);
  const positions = shuffle(Array.from({ length: total }, (_, index) => index), random).slice(0, hidden);
  const hiddenSet = new Set(positions);

  const puzzleRows: LabCell[][] = square.map((row, rowIndex) =>
    row.map((value, columnIndex) => ({
      text: hiddenSet.has(rowIndex * size + columnIndex) ? "" : String(value),
      style: "box" as const,
    }))
  );
  const answerRows: LabCell[][] = square.map((row) => row.map((value) => ({ text: String(value), style: "box" as const })));

  return {
    puzzle: sheet([
      text(`Every row, column and main diagonal must add up to ${MAGIC_CONSTANT(size)}.`, { align: "center", size: "small" }),
      grid(puzzleRows, size === 4 ? 2 : 0),
    ]),
    answer: sheet([
      text(`Magic constant: ${MAGIC_CONSTANT(size)}`, { bold: true }),
      grid(answerRows, size === 4 ? 2 : 0),
    ]),
    stats: [
      { label: "Size", value: `${size} × ${size}` },
      { label: "Magic constant", value: MAGIC_CONSTANT(size) },
      { label: "Missing cells", value: hidden },
    ],
    warning: hidden >= total - 1 ? "Leave at least two numbers on the grid so the square can be solved." : undefined,
    answerNote: `Answer key — magic constant ${MAGIC_CONSTANT(size)}`,
  };
}

function buildNumberSequence(spec: Parameters<LabToolConfig["build"]>[0]) {
  const count = Math.max(4, Math.min(16, Math.round(spec.number) || 10));
  const random = makeRandom(spec.seed);
  const builders: { rule: string; make: () => number[] }[] = [
    { rule: "add the same amount each time", make: () => { const start = 1 + Math.floor(random() * 9); const step = 2 + Math.floor(random() * 6); return Array.from({ length: 7 }, (_, index) => start + step * index); } },
    { rule: "multiply by the same amount each time", make: () => { const start = 1 + Math.floor(random() * 3); const ratio = 2 + Math.floor(random() * 2); return Array.from({ length: 7 }, (_, index) => start * ratio ** index); } },
    { rule: "add and subtract alternately", make: () => { let value = 2 + Math.floor(random() * 10); const add = 2 + Math.floor(random() * 5); const subtract = 1 + Math.floor(random() * 4); return Array.from({ length: 7 }, (_, index) => { const current = value; value += index % 2 === 0 ? add : -subtract; return current; }); } },
    { rule: "square numbers", make: () => { const start = 1 + Math.floor(random() * 4); return Array.from({ length: 7 }, (_, index) => (start + index) ** 2); } },
    { rule: "add the previous two terms", make: () => { const first = 1 + Math.floor(random() * 4); const second = first + 1 + Math.floor(random() * 4); const values = [first, second]; while (values.length < 7) values.push(values[values.length - 1] + values[values.length - 2]); return values; } },
    { rule: "double and add one", make: () => { let value = 1 + Math.floor(random() * 4); return Array.from({ length: 7 }, () => { const current = value; value = value * 2 + 1; return current; }); } },
  ];

  const chosen = shuffle(builders, random).slice(0, Math.min(count, builders.length));
  while (chosen.length < count) chosen.push(builders[Math.floor(random() * builders.length)]);
  const rows: LabTableRow[] = [];
  const answerRows: LabTableRow[] = [];

  chosen.forEach((builder, index) => {
    const values = builder.make();
    const visible = values.slice(0, 5).join(", ");
    rows.push({ cells: [String(index + 1), `${visible}, ___, ___`], blanks: [false, false] });
    answerRows.push({ cells: [String(index + 1), `${values.slice(5).join(", ")}`, builder.rule] });
  });

  return {
    puzzle: sheet([
      text("Write the next two numbers in each sequence.", { size: "small" }),
      table(rows, { widths: [0.07, 0.93] }),
    ]),
    answer: sheet([table(answerRows, { widths: [0.07, 0.28, 0.65], header: ["#", "Next two", "Rule"] })]),
    stats: [
      { label: "Sequences", value: chosen.length },
      { label: "Answers", value: chosen.length * 2 },
    ],
    answerNote: "Answer key — the next two terms and the rule",
  };
}

function buildMissingNumber(spec: Parameters<LabToolConfig["build"]>[0]) {
  const count = Math.max(6, Math.min(18, Math.round(spec.number) || 12));
  const random = makeRandom(spec.seed);
  const entries: { puzzle: string; answer: string; result: number }[] = [];

  for (let index = 0; index < count; index += 1) {
    const operation = random() < 0.4 ? "+" : random() < 0.75 ? "−" : "×";
    let a = 2 + Math.floor(random() * 16);
    let b = 1 + Math.floor(random() * 12);
    if (operation === "−" && b > a) [a, b] = [b, a];
    if (operation === "×") {
      a = 2 + Math.floor(random() * 9);
      b = 2 + Math.floor(random() * 8);
    }
    const missing = (["a", "b", "c"] as const)[Math.floor(random() * 3)];
    entries.push(equation(operation, a, b, missing));
  }

  const rows: LabTableRow[] = entries.map((entry, index) => ({ cells: [String(index + 1), entry.puzzle] }));
  const answerRows: LabTableRow[] = entries.map((entry, index) => ({
    cells: [String(index + 1), String(entry.result), entry.answer],
  }));

  return {
    puzzle: sheet([table(rows, { widths: [0.08, 0.92] })]),
    answer: sheet([
      table(answerRows, { widths: [0.07, 0.18, 0.75], header: ["#", "Missing", "Equation"] }),
    ]),
    stats: [
      { label: "Equations", value: entries.length },
      { label: "Missing values", value: entries.length },
    ],
    answerNote: "Answer key — the missing value and completed equation",
  };
}

export const numbersFamily: LabToolConfig[] = [
  {
    slug: "number-fill-in",
    tagline: "Interlock numbers into a crossword-style grid with a number bank.",
    instructions:
      "Every number in the bank fits into the grid once, across or down. Use the lengths and crossing digits to work out where each number belongs. Write one digit in each square.",
    fields: [
      {
        key: "words",
        label: "Numbers for the grid",
        placeholder: "4821\n7305\n196\n2847\n513\n9602",
        hint: "One number per line, three to six digits.",
        rows: 8,
      },
      { key: "number", label: "Numbers to use", min: 4, max: 18 },
    ],
    defaults: {
      words:
        "4821\n7305\n196\n2847\n513\n9602\n375\n8164\n527\n6409\n138\n7592",
      number: 12,
    },
    examples: [
      {
        label: "Four digits",
        spec: {
          words: "4821\n7305\n1962\n2847\n5138\n9602\n3754\n8164\n5279\n6409\n1385\n7592",
        },
      },
      {
        label: "Short numbers",
        spec: { words: "482\n730\n196\n284\n513\n960\n375\n816\n527\n640\n138\n759" },
      },
    ],
    build: buildNumberFillIn,
  },
  {
    slug: "math-crossword",
    tagline: "Solve the equations and interlock their answers like a crossword.",
    instructions:
      "Work out each equation, then write its answer in the numbered squares as a crossword entry. Across and down entries share their crossing digits, so every digit must agree.",
    fields: [{ key: "number", label: "Equations on the page", min: 6, max: 14 }],
    defaults: { number: 9 },
    examples: [
      { label: "Short crossword", spec: { number: 7 } },
      { label: "Mixed operations", spec: { number: 11 } },
    ],
    build: buildMathCrossword,
  },
  {
    slug: "magic-square",
    tagline: "Fill the missing cells so every row, column and diagonal has the same total.",
    instructions:
      "Place the missing numbers so that every row, every column and both main diagonals add up to the magic constant shown at the top.",
    fields: [
      {
        key: "option",
        label: "Grid size",
        options: [
          { value: "3", label: "3 × 3" },
          { value: "4", label: "4 × 4" },
        ],
      },
      { key: "number", label: "Missing cells", min: 1, max: 14 },
    ],
    defaults: { option: "3", number: 3 },
    examples: [
      { label: "3 × 3", spec: { option: "3", number: 3 } },
      { label: "4 × 4", spec: { option: "4", number: 6 } },
    ],
    build: buildMagicSquare,
  },
  {
    slug: "number-sequence",
    tagline: "Continue each number pattern with the next two terms.",
    instructions:
      "Look at the numbers in each sequence and work out the rule. Write the next two terms on the line beside it.",
    fields: [{ key: "number", label: "Sequences on the page", min: 4, max: 16 }],
    defaults: { number: 10 },
    examples: [
      { label: "Ten sequences", spec: { number: 10 } },
      { label: "Quick warm-up", spec: { number: 6 } },
    ],
    build: buildNumberSequence,
  },
  {
    slug: "missing-number",
    tagline: "Find the missing value in a page of arithmetic equations.",
    instructions:
      "Each equation has one missing value. Work out what it must be, then write it on the answer line. Check your answer by putting it back into the equation.",
    fields: [{ key: "number", label: "Equations on the page", min: 6, max: 18 }],
    defaults: { number: 12 },
    examples: [
      { label: "Mixed equations", spec: { number: 12 } },
      { label: "Longer practice", spec: { number: 16 } },
    ],
    build: buildMissingNumber,
  },
];
