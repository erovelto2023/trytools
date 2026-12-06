import type { LabToolConfig } from "../types";
import { parseLines, sheet, table, text } from "../sheet";

const config: LabToolConfig = {
  slug: "acrostic",
  tagline: "The first letters of the answers spell a hidden word.",
  instructions:
    "Read each clue and write the answer in the blank. The first letters of the answers spell the hidden acrostic word.",
  fields: [
    {
      key: "lines",
      label: "Answers and clues",
      placeholder: "APPLE | A red or green fruit\nBANANA | A long yellow fruit\nCHERRY | A small red fruit",
      hint: "Write ANSWER | clue on each line. The first letters of the answers spell the acrostic.",
      rows: 10,
    },
  ],
  defaults: {
    lines:
      "APRICOT | A small orange fruit with a stone\nPEACH | A soft fruit with fuzzy skin\nPLUM | A purple fruit with a stone\nLEMON | A sour yellow fruit\nELDERBERRY | A tiny dark berry used in jam",
  },
  examples: [
    {
      label: "Fruits",
      spec: {
        lines:
          "APRICOT | A small orange fruit with a stone\nPEACH | A soft fruit with fuzzy skin\nPLUM | A purple fruit with a stone\nLEMON | A sour yellow fruit\nELDERBERRY | A tiny dark berry used in jam",
      },
    },
    {
      label: "Planets",
      spec: {
        lines:
          "SUN | The star at the centre of our solar system\nTITAN | Saturn's largest moon\nASTEROID | A rocky body in the belt between Mars and Jupiter\nROCKET | A vehicle launched into space\nSATURN | The planet with bright rings",
      },
    },
  ],
  build(spec) {
    const entries = parseLines(spec.lines, 30)
      .map((line) => {
        const [answer, ...rest] = line.split("|");
        return {
          answer: String(answer ?? "").trim().toUpperCase(),
          clue: rest.join("|").trim(),
        };
      })
      .filter((entry) => entry.answer && entry.clue)
      .slice(0, 18);

    if (entries.length === 0) {
      return {
        puzzle: sheet([text("Add clues in the form ANSWER | clue to build the acrostic.")]),
        answer: sheet([text("Nothing to answer yet.")]),
        stats: [{ label: "Clues", value: 0 }],
        warning: "Each line needs an answer and a clue, separated by a vertical bar.",
        answerNote: "Answer key",
      };
    }

    const acrostic = entries.map((entry) => entry.answer.charAt(0)).join("");
    const puzzleRows = entries.map((entry, index) => ({
      cells: [String(index + 1), entry.clue, ""],
      blanks: [false, false, true],
    }));
    const answerRows = entries.map((entry, index) => ({ cells: [String(index + 1), entry.answer] }));

    return {
      puzzle: sheet([
        text(`The first letters spell:  ${acrostic.split("").map(() => "_").join(" ")}`, {
          align: "center",
          bold: true,
        }),
        table(puzzleRows, { widths: [0.08, 0.58, 0.34] }),
      ]),
      answer: sheet([
        table(answerRows, { widths: [0.08, 0.92] }),
        text(`Acrostic: ${acrostic.split("").join(" ")}`, { bold: true }),
      ]),
      stats: [
        { label: "Clues", value: entries.length },
        { label: "Acrostic letters", value: acrostic.length },
      ],
      answerNote: "Answer key",
    };
  },
};

export default config;
