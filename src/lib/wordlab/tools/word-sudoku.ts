import type { LabCell, LabToolConfig } from "../types";
import { grid, lettersOnly, makeRandom, sheet, shuffle, text } from "../sheet";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const config: LabToolConfig = {
  slug: "word-sudoku",
  tagline: "Nine keyword letters replace the digits in a 9×9 sudoku grid.",
  instructions:
    "Fill every row, column and 3×3 box with each of the nine letters exactly once. Use the starting letters to work out the rest.",
  fields: [
    {
      key: "text",
      label: "Nine letters",
      placeholder: "LANDSCAPE",
      hint: "A keyword or short phrase; the first nine different letters are used.",
    },
    { key: "number", label: "Starting letters", min: 20, max: 50, hint: "More starting letters make the puzzle easier." },
  ],
  defaults: {
    text: "LANDSCAPE",
    number: 32,
  },
  examples: [
    { label: "Landscape", spec: { text: "LANDSCAPE", number: 32 } },
    { label: "Chocolate", spec: { text: "CHOCOLATE", number: 28 } },
    { label: "Planets", spec: { text: "PLANETSMARS", number: 36 } },
  ],
  build(spec) {
    const unique: string[] = [];
    for (const letter of lettersOnly(spec.text)) {
      if (!unique.includes(letter)) unique.push(letter);
      if (unique.length === 9) break;
    }
    for (const letter of ALPHABET) {
      if (unique.length === 9) break;
      if (!unique.includes(letter)) unique.push(letter);
    }

    const random = makeRandom(spec.seed);
    const letters = shuffle(unique, random);
    const requested = Number.isFinite(spec.number) ? Math.round(spec.number) : 32;
    const starting = Math.min(50, Math.max(20, requested));

    const base: string[][] = [];
    for (let row = 0; row < 9; row += 1) {
      const line: string[] = [];
      for (let column = 0; column < 9; column += 1) {
        const pattern = (row * 3 + Math.floor(row / 3) + column) % 9;
        line.push(letters[pattern]);
      }
      base.push(line);
    }

    const positions = shuffle(
      Array.from({ length: 81 }, (_, index) => index),
      random
    );
    const revealed = new Set(positions.slice(0, starting));

    const puzzleRows: LabCell[][] = base.map((line, row) =>
      line.map((letter, column) => {
        const show = revealed.has(row * 9 + column);
        return show ? { text: letter, style: "plain" as const } : { text: "", style: "box" as const };
      })
    );
    const answerRows: LabCell[][] = base.map((line) => line.map((letter) => ({ text: letter, style: "plain" as const })));

    return {
      puzzle: sheet([grid(puzzleRows, 3)]),
      answer: sheet([grid(answerRows, 3)]),
      stats: [
        { label: "Letters", value: letters.join("") },
        { label: "Starting", value: starting },
        { label: "Blanks", value: 81 - starting },
      ],
      warning: lettersOnly(spec.text).length === 0 ? "Add a keyword to choose the nine letters." : undefined,
      answerNote: "Answer key",
    };
  },
};

export default config;
