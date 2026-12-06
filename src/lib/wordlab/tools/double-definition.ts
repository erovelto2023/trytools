import type { LabToolConfig } from "../types";
import { parseLines, sheet, table, text } from "../sheet";

type Entry = { word: string; first: string; second: string };

function parseEntries(value: string): Entry[] {
  return parseLines(value, 40)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      if (parts.length < 3) return null;
      const word = parts[0].toUpperCase().replace(/[^A-Z -]/g, "").trim();
      if (!word || !parts[1] || !parts[2]) return null;
      return { word, first: parts[1], second: parts[2] };
    })
    .filter((entry): entry is Entry => entry !== null)
    .slice(0, 15);
}

const config: LabToolConfig = {
  slug: "double-definition",
  tagline: "Find the one word that fits both definitions.",
  instructions:
    "Each numbered clue gives two different meanings of the same word. Write the word that fits both meanings on the line.",
  fields: [
    {
      key: "lines",
      label: "Word and its two definitions",
      placeholder: "BANK | the land alongside a river | a place that keeps money\nBAT | a club used in baseball | a flying mammal",
      hint: "One line per word: WORD | meaning one | meaning two",
      rows: 9,
    },
  ],
  defaults: {
    lines:
      "BANK | the land alongside a river | a place that keeps money\nBAT | a club used in baseball | a flying mammal\nBARK | the sound a dog makes | the outer covering of a tree\nWATCH | to look at something | a small clock worn on the wrist\nMATCH | a small stick that makes fire | a contest between two teams\nLIGHT | not heavy | brightness that lets you see\nSPRING | the season after winter | a coiled piece of metal\nFOOT | the end of a leg | the bottom of a mountain\nPITCH | to throw a ball | the highness or lowness of a sound",
  },
  examples: [
    {
      label: "Everyday words",
      spec: {
        lines:
          "BANK | the land alongside a river | a place that keeps money\nBAT | a club used in baseball | a flying mammal\nBARK | the sound a dog makes | the outer covering of a tree\nWATCH | to look at something | a small clock worn on the wrist\nMATCH | a small stick that makes fire | a contest between two teams",
      },
    },
    {
      label: "Nature",
      spec: {
        lines:
          "SPRING | the season after winter | a coiled piece of metal\nLEAVES | plural of leaf | goes away\nSEAL | a sea animal | to close tightly\nROCK | a stone | to sway to music\nSTAR | a ball of burning gas | a famous performer",
      },
    },
  ],
  build(spec) {
    const entries = parseEntries(spec.lines);
    if (entries.length === 0) {
      return {
        puzzle: sheet([text("Add words with two definitions, one per line: WORD | meaning one | meaning two.")]),
        answer: sheet([text("Answer key")]),
        stats: [
          { label: "Clues", value: 0 },
          { label: "Words", value: 0 },
        ],
        warning: "Add at least one line in the form WORD | meaning one | meaning two.",
        answerNote: "Answer key",
      };
    }

    const puzzleRows = entries.map((entry, index) => ({
      cells: [String(index + 1), `${entry.first}  /  ${entry.second}`, ""],
      blanks: [false, false, true],
    }));
    const answerRows = entries.map((entry, index) => ({ cells: [String(index + 1), entry.word] }));

    return {
      puzzle: sheet([table(puzzleRows, { widths: [0.08, 0.64, 0.28] })]),
      answer: sheet([table(answerRows, { widths: [0.09, 0.91] })]),
      stats: [
        { label: "Double clues", value: entries.length },
        { label: "Words", value: entries.length },
      ],
      answerNote: "Answer key",
    };
  },
};

export default config;
