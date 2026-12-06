import type { LabToolConfig } from "../types";
import { grid, parseLines, sheet, text } from "../sheet";

const config: LabToolConfig = {
  slug: "word-ladder",
  tagline: "Climb the ladder one letter at a time.",
  instructions:
    "Change one letter at a time to turn the top word into the bottom word. Every rung must be a real word of the same length, and only one letter changes between neighbouring rungs.",
  fields: [
    {
      key: "lines",
      label: "Ladder words",
      placeholder: "COLD\nCORD\nCARD\nWARD\nWARM",
      hint: "One word per line, top to bottom. Every word must have the same number of letters.",
      rows: 10,
    },
  ],
  defaults: {
    lines: "COLD\nCORD\nCARD\nWARD\nWARM",
  },
  examples: [
    { label: "Cold to warm", spec: { lines: "COLD\nCORD\nCARD\nWARD\nWARM" } },
    { label: "Cat to dog", spec: { lines: "CAT\nCOT\nDOT\nDOG" } },
    { label: "Head to tail", spec: { lines: "HEAD\nHEAL\nTEAL\nTELL\nTALL\nTAIL" } },
  ],
  build(spec) {
    const raw = parseLines(spec.lines, 20)
      .map((word) => word.toUpperCase().replace(/[^A-Z]/g, ""))
      .filter(Boolean);

    if (raw.length < 2) {
      return {
        puzzle: sheet([text("Add at least two ladder words to build the puzzle.")]),
        answer: sheet([text("Nothing to answer yet.")]),
        stats: [{ label: "Rungs", value: raw.length }],
        warning: "A word ladder needs at least a first and last word.",
        answerNote: "Answer key",
      };
    }

    const length = raw[0].length;
    const words = raw.filter((word) => word.length === length).slice(0, 12);
    const warning =
      words.length < raw.length
        ? `Only the ${words.length} words with ${length} letters were used.`
        : words.length < 2
          ? "The ladder words need to share the same length."
          : undefined;

    const rows = words.map((word, rowIndex) => {
      const split = rowIndex === 0 || rowIndex === words.length - 1;
      return Array.from({ length }, (_, columnIndex) => ({
        text: split ? word[columnIndex] ?? "" : "",
        style: split ? ("plain" as const) : ("box" as const),
      }));
    });

    const answerRows = words.map((word) =>
      Array.from({ length }, (_, columnIndex) => ({
        text: word[columnIndex] ?? "",
        style: "plain" as const,
      }))
    );

    return {
      puzzle: sheet([
        text("Change one letter at a time. The first and last rungs are given.", { align: "center", size: "small" }),
        grid(rows),
      ]),
      answer: sheet([grid(answerRows)]),
      stats: [
        { label: "Rungs", value: words.length },
        { label: "Letters per word", value: length },
        { label: "Blank rungs", value: Math.max(0, words.length - 2) },
      ],
      warning,
      answerNote: "Answer key",
    };
  },
};

export default config;
