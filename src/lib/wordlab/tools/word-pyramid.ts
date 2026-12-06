import type { LabToolConfig } from "../types";
import { grid, parseLines, sheet, text } from "../sheet";

const config: LabToolConfig = {
  slug: "word-pyramid",
  tagline: "A pyramid of empty letter boxes, one row longer than the last.",
  instructions:
    "Build a word pyramid. Each row is one letter longer than the row above it, and every row is a real word. Start with the letter shown and add one new letter on each row.",
  fields: [
    {
      key: "lines",
      label: "Pyramid words",
      placeholder: "A\nAT\nCAT\nCOAT\nCOAST",
      hint: "One word per line, each one letter longer than the last (up to 8 rows).",
      rows: 8,
    },
  ],
  defaults: {
    lines: "A\nAT\nCAT\nCOAT\nCOAST\nCOASTS\nCOASTER\nCOASTERS",
  },
  examples: [
    { label: "Coast", spec: { lines: "A\nAT\nCAT\nCOAT\nCOAST\nCOASTS\nCOASTER\nCOASTERS" } },
    { label: "Stars", spec: { lines: "A\nAN\nANT\nSTAR\nSTART\nSTARTS\nSTARTER" } },
    { label: "Garden", spec: { lines: "I\nIN\nPIN\nPINE\nSPINE\nSPINES\nPINESAP" } },
  ],
  build(spec) {
    const parsed = parseLines(spec.lines, 20)
      .map((line) => line.replace(/[^A-Za-z]/g, "").toUpperCase())
      .filter(Boolean);

    const pyramid: string[] = [];
    parsed.forEach((word) => {
      const previous = pyramid[pyramid.length - 1];
      if (!previous || word.length > previous.length) {
        pyramid.push(word);
      }
    });
    const words = pyramid.slice(0, 8);
    const skipped = parsed.length - words.length;

    const puzzle = sheet([
      ...(words.length
        ? [text(words[0].length === 1 ? `Start with the letter ${words[0]}.` : "Start with the shortest word.", { size: "small" })]
        : []),
      grid(words.map((word) => Array.from({ length: word.length }, () => ({ text: "", style: "box" as const })))),
    ]);
    const answer = sheet([grid(words.map((word) => Array.from(word, (letter) => ({ text: letter }))))]);

    return {
      puzzle,
      answer,
      stats: [
        { label: "Rows", value: words.length },
        { label: "Letters", value: words.reduce((total, word) => total + word.length, 0) },
        { label: "Longest word", value: words.length ? words[words.length - 1].length : 0 },
      ],
      warning:
        words.length === 0
          ? "Add at least one word to build the pyramid."
          : skipped > 0
            ? `${skipped} line(s) were skipped — each row must be longer than the row above it.`
            : words.length < 3
              ? "A pyramid needs at least three rows to be a puzzle."
              : undefined,
      answerNote: "Answer key — the completed pyramid",
    };
  },
};

export default config;
