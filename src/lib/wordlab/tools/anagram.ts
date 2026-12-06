import type { LabToolConfig } from "../types";
import { makeRandom, parseWords, scrambleWord, sheet, table } from "../sheet";

const config: LabToolConfig = {
  slug: "anagram",
  tagline: "Every word or phrase is broken into letters and shuffled.",
  instructions:
    "Rearrange the letters on each line to make the word or phrase that fits the clue. Every letter is used exactly once.",
  fields: [
    {
      key: "words",
      label: "Answers to scramble",
      placeholder: "LIBRARY\nPLAYGROUND\nSUNSHINE\nHOMEWORK",
      hint: "One word or short phrase per line.",
      rows: 8,
    },
    { key: "number", label: "Anagrams on the page", min: 4, max: 20 },
  ],
  defaults: {
    words: "LIBRARY\nPLAYGROUND\nSUNSHINE\nHOMEWORK\nSCIENCE\nBICYCLE\nORCHESTRA\nMOUNTAIN\nTELESCOPE\nGARDEN",
    number: 10,
  },
  examples: [
    {
      label: "School days",
      spec: {
        words: "LIBRARY\nPLAYGROUND\nHOMEWORK\nSCIENCE\nCLASSROOM\nPENCIL\nNOTEBOOK\nTEACHER\nRECESS\nSTUDENT",
      },
    },
    {
      label: "Nature",
      spec: { words: "SUNSHINE\nMOUNTAIN\nRIVERBANK\nMEADOW\nFOREST\nBUTTERFLY\nRAINBOW\nORCHARD" },
    },
    {
      label: "Short phrases",
      spec: { words: "SUMMER NIGHTS\nOCEAN BREEZE\nMORNING LIGHT\nQUIET STREET" },
    },
  ],
  build(spec) {
    const all = parseWords(spec.words, 40);
    const count = Math.max(1, Math.min(spec.number || all.length, all.length, 20));
    const words = all.slice(0, count);

    if (words.length === 0) {
      return {
        puzzle: sheet([{ type: "text", text: "Add a few words or phrases to build the anagram worksheet." }]),
        answer: sheet([{ type: "text", text: "Nothing to answer yet." }]),
        stats: [{ label: "Anagrams", value: 0 }],
        warning: "Add a few words to build the worksheet.",
        answerNote: "Answer key",
      };
    }

    const random = makeRandom(spec.seed);
    const jumbled = words.map((word) => scrambleWord(word.toUpperCase(), random));
    const puzzleRows = jumbled.map((letters, index) => ({
      cells: [String(index + 1), letters, ""],
      blanks: [false, false, true],
    }));
    const answerRows = words.map((word, index) => ({ cells: [String(index + 1), word.toUpperCase()] }));

    return {
      puzzle: sheet([table(puzzleRows, { widths: [0.09, 0.45, 0.46] })]),
      answer: sheet([table(answerRows, { widths: [0.09, 0.91] })]),
      stats: [
        { label: "Anagrams", value: words.length },
        { label: "Letters", value: words.reduce((total, word) => total + word.replace(/[^A-Za-z]/g, "").length, 0) },
      ],
      answerNote: "Answer key",
    };
  },
};

export default config;
