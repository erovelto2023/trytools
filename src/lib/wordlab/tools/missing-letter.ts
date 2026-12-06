import type { LabToolConfig } from "../types";
import { bank, makeRandom, parseWords, sheet, table } from "../sheet";

const config: LabToolConfig = {
  slug: "missing-letter",
  tagline: "Some letters have vanished — fill them back in.",
  instructions:
    "Each word is missing some of its letters. Write the complete word on the line beside it. The missing letters are shown as blanks.",
  fields: [
    {
      key: "words",
      label: "Words",
      placeholder: "PUMPKIN\nHARVEST\nACORN\nSCARECROW",
      hint: "One word per line.",
      rows: 8,
    },
    { key: "number", label: "Letters to hide", min: 1, max: 4 },
    {
      key: "option",
      label: "Which letters to hide",
      options: [
        { value: "vowels", label: "Vowels first" },
        { value: "random", label: "Random letters" },
      ],
    },
    { key: "flag", label: "Show a word bank" },
  ],
  defaults: {
    words: "PUMPKIN\nHARVEST\nACORN\nSCARECROW\nLEAVES\nORCHARD\nCIDER\nCANDLE\nSWEATER\nBONFIRE",
    number: 2,
    option: "vowels",
    flag: false,
  },
  examples: [
    {
      label: "Autumn vowels",
      spec: {
        words: "PUMPKIN\nHARVEST\nACORN\nSCARECROW\nLEAVES\nORCHARD\nCIDER\nCANDLE",
        number: 2,
        option: "vowels",
      },
    },
    {
      label: "Spelling practice",
      spec: {
        words: "BECAUSE\nFRIEND\nNECESSARY\nSEPARATE\nDEFINITELY\nRHYTHM\nEMBARRASS\nACCOMMODATE",
        number: 3,
        option: "random",
      },
    },
  ],
  build(spec) {
    const all = parseWords(spec.words, 24);
    const words = all.filter((word) => word.replace(/[^A-Za-z]/g, "").length >= 2).slice(0, 20);
    const hide = Math.max(1, Math.min(4, Math.round(spec.number) || 1));

    if (words.length === 0) {
      return {
        puzzle: sheet([{ type: "text", text: "Add a few words to build the missing letter worksheet." }]),
        answer: sheet([{ type: "text", text: "Nothing to answer yet." }]),
        stats: [{ label: "Words", value: 0 }],
        warning: "Add a few words to build the worksheet.",
        answerNote: "Answer key",
      };
    }

    const random = makeRandom(spec.seed);
    let hiddenTotal = 0;
    const puzzleRows = words.map((word, index) => {
      const positions = Array.from(word)
        .map((char, position) => (/[A-Za-z]/.test(char) ? position : -1))
        .filter((position) => position >= 0);
      let chosen: number[] = [];

      if (spec.option === "random") {
        const shuffled = [...positions];
        for (let cursor = shuffled.length - 1; cursor > 0; cursor -= 1) {
          const swap = Math.floor(random() * (cursor + 1));
          [shuffled[cursor], shuffled[swap]] = [shuffled[swap], shuffled[cursor]];
        }
        chosen = shuffled.slice(0, Math.min(hide, Math.max(1, positions.length - 1)));
      } else {
        const vowels = positions.filter((position) => /[AEIOU]/i.test(word[position]));
        const rest = positions.filter((position) => !vowels.includes(position));
        chosen = [...vowels, ...rest].slice(0, Math.min(hide, Math.max(1, positions.length - 1)));
      }

      hiddenTotal += chosen.length;
      const masked = Array.from(word)
        .map((char, position) => (chosen.includes(position) ? "_" : char))
        .join(" ");

      return { cells: [String(index + 1), masked, ""], blanks: [false, false, true] };
    });

    const answerRows = words.map((word, index) => ({ cells: [String(index + 1), word] }));

    return {
      puzzle: sheet([
        ...(spec.flag ? [bank(words, "Word bank")] : []),
        table(puzzleRows, { widths: [0.09, 0.45, 0.46] }),
      ]),
      answer: sheet([table(answerRows, { widths: [0.09, 0.91] })]),
      stats: [
        { label: "Words", value: words.length },
        { label: "Letters hidden", value: hiddenTotal },
      ],
      answerNote: "Answer key",
    };
  },
};

export default config;
