import type { LabToolConfig } from "../types";
import { parseWords, sheet, table, text } from "../sheet";

type Entry = { word: string; first: string; second: string };

// Common compound parts, used to split words where both halves stand alone.
const PARTS = new Set(
  `SUN FLOWER RAIN BOW PLAY GROUND NOTE BOOK TOOTH BRUSH FIRE FLY SNOW MAN CUP CAKE BED ROOM KEY BOARD WATER FALL SHELF MOON LIGHT SEA SHELL DOOR BELL HAND BAG BOOKS HOUSE BOAT FISH BIRD EYE BROW FINGER NAIL HEAD PHONE BACK PACK FOOT BALL BASKET BALL STRAW BERRY BLUE BLACK WHITE GREEN RED GRAND MOTHER FATHER SON DAUGHTER BROTHER SISTER SCHOOL YARD WORK SHOP TIME TABLE NEWS PAPER BATH TUB WASH ROOM LIVING ROOM DINNER TABLE BIRTH DAY WEEK END SOME THING ANY ONE EVERY WHERE`
    .split(/\s+/)
    .filter(Boolean)
);

function splitCompound(word: string): number {
  let best = Math.ceil(word.length / 2);
  let bestScore = -1;
  for (let split = 3; split <= word.length - 3; split += 1) {
    const first = PARTS.has(word.slice(0, split));
    const second = PARTS.has(word.slice(split));
    const score = (first ? 2 : 0) + (second ? 2 : 0) - Math.abs(split - word.length / 2) * 0.01;
    if (score > bestScore) {
      bestScore = score;
      best = split;
    }
  }
  return best;
}

const config: LabToolConfig = {
  slug: "compound-word",
  tagline: "The first half of a compound word is shown — write the whole word.",
  instructions:
    "Each line shows the first part of a compound word. Add the missing part to write the complete word on the line.",
  fields: [
    {
      key: "words",
      label: "Compound words",
      placeholder: "SUNFLOWER\nRAINBOW\nPLAYGROUND\nNOTEBOOK",
      hint: "One compound word per line. Words need at least six letters.",
      rows: 8,
    },
  ],
  defaults: {
    words:
      "SUNFLOWER\nRAINBOW\nPLAYGROUND\nNOTEBOOK\nTOOTHBRUSH\nFIREFLY\nSNOWMAN\nCUPCAKE\nBEDROOM\nKEYBOARD\nWATERFALL\nBOOKSHELF",
  },
  examples: [
    {
      label: "Nature",
      spec: { words: "SUNFLOWER\nRAINBOW\nFIREFLY\nSNOWMAN\nWATERFALL\nMOONLIGHT\nSEASHELL" },
    },
    {
      label: "Around the house",
      spec: { words: "NOTEBOOK\nTOOTHBRUSH\nCUPCAKE\nBEDROOM\nKEYBOARD\nBOOKSHELF\nDOORBELL" },
    },
  ],
  build(spec) {
    const raw = parseWords(spec.words, 40);
    const entries: Entry[] = [];
    let skipped = 0;

    raw.slice(0, 20).forEach((word) => {
      const clean = word.toUpperCase().replace(/[^A-Z]/g, "");
      if (clean.length < 6 || clean.length !== word.replace(/\s+/g, "").length) {
        skipped += 1;
        return;
      }
      const split = splitCompound(clean);
      entries.push({ word: clean, first: clean.slice(0, split), second: clean.slice(split) });
    });

    if (entries.length === 0) {
      return {
        puzzle: sheet([text("Add compound words of six letters or more, one per line.")]),
        answer: sheet([text("Answer key")]),
        stats: [
          { label: "Words", value: 0 },
          { label: "Skipped", value: skipped },
        ],
        warning: "Add compound words of six letters or more, one per line.",
        answerNote: "Answer key",
      };
    }

    const puzzleRows = entries.map((entry, index) => ({
      cells: [String(index + 1), `${entry.first} +`, ""],
      blanks: [false, false, true],
    }));
    const answerRows = entries.map((entry, index) => ({
      cells: [String(index + 1), entry.word, `${entry.first} + ${entry.second}`],
    }));

    return {
      puzzle: sheet([table(puzzleRows, { widths: [0.08, 0.38, 0.54] })]),
      answer: sheet([
        table(answerRows, { widths: [0.08, 0.42, 0.5], header: ["#", "Compound word", "Parts"] }),
      ]),
      stats: [
        { label: "Compound words", value: entries.length },
        { label: "Skipped", value: skipped },
      ],
      warning:
        skipped > 0
          ? `${skipped} word${skipped === 1 ? " was" : "s were"} skipped — compound words need at least six letters and no spaces.`
          : undefined,
      answerNote: "Answer key",
    };
  },
};

export default config;
