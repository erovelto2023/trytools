import type { LabToolConfig } from "../types";
import { bank, makeRandom, parseWords, scrambleWord, sheet, table, text } from "../sheet";

const config: LabToolConfig = {
  slug: "word-scramble",
  tagline: "Every word is jumbled, with a numbered line to write the answer.",
  instructions:
    "Unscramble each word and write it on the line beside its jumbled letters. The first letter of every answer is a good place to start.",
  fields: [
    {
      key: "words",
      label: "Words to scramble",
      placeholder: "PUMPKIN\nHARVEST\nACORN\nSCARECROW",
      hint: "One word per line.",
      rows: 8,
    },
    { key: "number", label: "Words on the page", min: 4, max: 30, hint: "Extra words are left off the printed page." },
    { key: "flag", label: "Show a word bank" },
  ],
  defaults: {
    words:
      "PUMPKIN\nHARVEST\nACORN\nSCARECROW\nLEAVES\nORCHARD\nCIDER\nCANDLE\nSWEATER\nBONFIRE\nRAKE\nMAIZE",
    number: 10,
    flag: false,
  },
  examples: [
    {
      label: "Autumn",
      spec: {
        words:
          "PUMPKIN\nHARVEST\nACORN\nSCARECROW\nLEAVES\nORCHARD\nCIDER\nCANDLE\nSWEATER\nBONFIRE\nRAKE\nMAIZE",
      },
    },
    {
      label: "Classroom",
      spec: {
        words: "PENCIL\nERASER\nNOTEBOOK\nLIBRARY\nSCIENCE\nHISTORY\nRECESS\nTEACHER\nSTUDENT\nHOMEWORK",
      },
    },
    {
      label: "Animals",
      spec: { words: "ELEPHANT\nGIRAFFE\nPENGUIN\nDOLPHIN\nSQUIRREL\nTORTOISE\nBUTTERFLY\nKANGAROO" },
    },
  ],
  build(spec) {
    const all = parseWords(spec.words, 60);
    const count = Math.max(1, Math.min(spec.number || all.length, all.length, 30));
    const words = all.slice(0, count);
    const random = makeRandom(spec.seed);
    const jumbled = words.map((word) => scrambleWord(word, random));

    const puzzleRows = words.map((_, index) => ({
      cells: [String(index + 1), jumbled[index], ""],
      blanks: [false, false, true],
    }));
    const answerRows = words.map((word, index) => ({ cells: [String(index + 1), word] }));

    return {
      puzzle: sheet([
        ...(spec.flag && words.length ? [bank(words, "Word bank")] : []),
        table(puzzleRows, { widths: [0.09, 0.43, 0.48] }),
      ]),
      answer: sheet([table(answerRows, { widths: [0.09, 0.91] })]),
      stats: [
        { label: "Words", value: words.length },
        { label: "Letters", value: words.reduce((total, word) => total + word.replace(/[^A-Z]/gi, "").length, 0) },
        { label: "Word bank", value: spec.flag ? "Yes" : "No" },
      ],
      warning: all.length === 0 ? "Add a few words to build the worksheet." : undefined,
      answerNote: "Answer key",
    };
  },
};

export default config;
