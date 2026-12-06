import type { LabToolConfig } from "../types";
import { makeRandom, parseWords, sheet, shuffle, table, text } from "../sheet";

const config: LabToolConfig = {
  slug: "alphabetical-order",
  tagline: "A shuffled word list that solvers rewrite in ABC order.",
  instructions:
    "Rewrite the words in alphabetical order. Write the rank (1, 2, 3 …) on the line beside each word in the list, then check your order on the numbered lines below.",
  fields: [
    {
      key: "words",
      label: "Words to sort",
      placeholder: "APPLE\nBANANA\nCHERRY\nDATE\nELDERBERRY",
      hint: "One word per line. Up to 18 words.",
      rows: 9,
    },
    { key: "flag", label: "Show first letters as a hint" },
  ],
  defaults: {
    words: "APPLE\nBANANA\nCHERRY\nDATE\nELDERBERRY\nFIG\nGRAPE\nHONEYDEW\nKIWI\nLEMON\nMANGO\nNECTARINE",
    flag: false,
  },
  examples: [
    {
      label: "Fruit",
      spec: {
        words: "APPLE\nBANANA\nCHERRY\nDATE\nELDERBERRY\nFIG\nGRAPE\nHONEYDEW\nKIWI\nLEMON\nMANGO\nNECTARINE",
      },
    },
    {
      label: "Classroom",
      spec: { words: "PENCIL\nERASER\nRULER\nNOTEBOOK\nCRAYON\nMARKER\nSCISSORS\nGLUE\nPAPER\nBINDER" },
    },
    {
      label: "Animals",
      spec: { words: "ZEBRA\nLION\nELEPHANT\nBEAR\nTIGER\nGIRAFFE\nMONKEY\nPENGUIN" },
    },
  ],
  build(spec) {
    const all = parseWords(spec.words, 40);
    const words = all.slice(0, 18);
    const random = makeRandom(spec.seed);
    const shuffled = shuffle(words, random);
    const sorted = [...words].sort((a, b) => a.localeCompare(b));

    const puzzleRows = shuffled.map((word, index) => ({
      cells: [String(index + 1), word, ""],
      blanks: [false, false, true],
    }));
    const answerRows = sorted.map((word, index) => ({ cells: [String(index + 1), word] }));

    return {
      puzzle: sheet([
        ...(spec.flag && sorted.length
          ? [text(`First letters in order: ${sorted.map((word) => word[0]).join(", ")}`, { size: "small" })]
          : []),
        table(puzzleRows, { widths: [0.08, 0.42, 0.5] }),
      ]),
      answer: sheet([table(answerRows, { widths: [0.08, 0.92] })]),
      stats: [
        { label: "Words", value: words.length },
        { label: "Blanks", value: words.length },
        { label: "Hint", value: spec.flag ? "Yes" : "No" },
      ],
      warning:
        all.length === 0
          ? "Add a few words to sort."
          : shuffled.every((word, index) => word === sorted[index]) && words.length > 1
            ? "The word list was already in alphabetical order, so it could not be shuffled further."
            : undefined,
      answerNote: "Answer key — alphabetical order",
    };
  },
};

export default config;
