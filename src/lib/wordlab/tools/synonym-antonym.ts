import type { LabToolConfig } from "../types";
import { parseLines, sheet, table, text } from "../sheet";

type Entry = { word: string; synonym: string; antonym: string };

function parseEntries(value: string): Entry[] {
  return parseLines(value, 40)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      if (parts.length < 3) return null;
      const word = parts[0].toUpperCase().replace(/[^A-Z -]/g, "").trim();
      if (!word || !parts[1] || !parts[2]) return null;
      return { word, synonym: parts[1], antonym: parts[2] };
    })
    .filter((entry): entry is Entry => entry !== null)
    .slice(0, 18);
}

const config: LabToolConfig = {
  slug: "synonym-antonym",
  tagline: "Write a synonym and an antonym for each word.",
  instructions:
    "For each word, write a word with the same meaning (a synonym) and a word with the opposite meaning (an antonym).",
  fields: [
    {
      key: "lines",
      label: "Word, synonym and antonym",
      placeholder: "HAPPY | glad | sad\nBEGIN | start | finish\nQUIET | silent | loud",
      hint: "One line per word: WORD | synonym | antonym",
      rows: 9,
    },
  ],
  defaults: {
    lines:
      "HAPPY | glad | sad\nBEGIN | start | finish\nQUIET | silent | loud\nBRAVE | bold | afraid\nANCIENT | old | modern\nGENEROUS | giving | selfish\nRAPID | quick | slow\nDIFFICULT | hard | easy\nEXPAND | grow | shrink",
  },
  examples: [
    {
      label: "Feelings",
      spec: {
        lines:
          "HAPPY | glad | sad\nBRAVE | bold | afraid\nCALM | peaceful | nervous\nPROUD | pleased | ashamed\nGENTLE | mild | rough",
      },
    },
    {
      label: "Actions",
      spec: {
        lines:
          "BEGIN | start | finish\nEXPAND | grow | shrink\nWHISPER | murmur | shout\nARRIVE | come | leave\nBUILD | construct | destroy",
      },
    },
  ],
  build(spec) {
    const entries = parseEntries(spec.lines);
    if (entries.length === 0) {
      return {
        puzzle: sheet([text("Add words with a synonym and an antonym, one per line: WORD | synonym | antonym.")]),
        answer: sheet([text("Answer key")]),
        stats: [
          { label: "Words", value: 0 },
          { label: "Rows", value: 0 },
        ],
        warning: "Add at least one line in the form WORD | synonym | antonym.",
        answerNote: "Answer key",
      };
    }

    const header = ["Word", "Synonym", "Antonym"];
    const puzzleRows = entries.map((entry) => ({
      cells: [entry.word, "", ""],
      blanks: [false, true, true],
    }));
    const answerRows = entries.map((entry) => ({ cells: [entry.word, entry.synonym, entry.antonym] }));

    return {
      puzzle: sheet([table(puzzleRows, { widths: [0.28, 0.36, 0.36], header })]),
      answer: sheet([table(answerRows, { widths: [0.28, 0.36, 0.36], header })]),
      stats: [
        { label: "Words", value: entries.length },
        { label: "Answers", value: entries.length * 2 },
      ],
      answerNote: "Answer key",
    };
  },
};

export default config;
