import type { LabToolConfig } from "../types";
import { bank, lettersOnly, parseWords, sheet, text } from "../sheet";
import { generateCrossword } from "../../crossword/generator";

const config: LabToolConfig = {
  slug: "word-fill-in",
  tagline: "Fit the word bank into the interlocking grid — no clues.",
  instructions:
    "Every word in the word bank fits into the grid exactly once, across or down. Use the lengths and crossing letters to work out where each word belongs.",
  fields: [
    {
      key: "words",
      label: "Words for the grid",
      placeholder: "LIBRARY\nSCIENCE\nTEACHER\nSTUDENT\nRECESS\nHOMEWORK",
      hint: "One word per line. Short and medium words interlock best.",
      rows: 8,
    },
  ],
  defaults: {
    words: "LIBRARY\nSCIENCE\nTEACHER\nSTUDENT\nRECESS\nHOMEWORK\nPENCIL\nNOTEBOOK\nCLASSROOM\nREADING",
  },
  examples: [
    {
      label: "School",
      spec: { words: "LIBRARY\nSCIENCE\nTEACHER\nSTUDENT\nRECESS\nHOMEWORK\nPENCIL\nNOTEBOOK" },
    },
    {
      label: "Weather",
      spec: { words: "THUNDER\nLIGHTNING\nRAINBOW\nCLOUD\nSTORM\nBREEZE\nSUNSHINE\nUMBRELLA" },
    },
  ],
  build(spec) {
    const words = parseWords(spec.words, 20)
      .map((word) => lettersOnly(word))
      .filter((word, index, list) => word.length >= 2 && word.length <= 17 && list.indexOf(word) === index)
      .slice(0, 18);

    if (words.length === 0) {
      return {
        puzzle: sheet([text("Add a few words to build the fill-in grid.")]),
        answer: sheet([text("Nothing to answer yet.")]),
        stats: [{ label: "Words", value: 0 }],
        warning: "Add a few words of two letters or more to build the grid.",
        answerNote: "Answer key",
      };
    }

    const crossword = generateCrossword({
      title: spec.title,
      subtitle: spec.subtitle,
      maxRows: 17,
      maxCols: 17,
      words: words.map((word) => ({ answer: word, clue: word })),
      seed: spec.seed,
    });

    const puzzleRows = crossword.cells.map((row) =>
      row.map((cell) => (cell.letter ? { text: "", style: "box" as const } : { text: "", style: "shaded" as const }))
    );
    const answerRows = crossword.cells.map((row) =>
      row.map((cell) => (cell.letter ? { text: cell.letter, style: "plain" as const } : { text: "", style: "shaded" as const }))
    );

    const placed = crossword.placements.map((placement) => placement.answer).sort();
    const warnings: string[] = [];
    if (crossword.unplaced.length) warnings.push(`Could not fit: ${crossword.unplaced.map((word) => word.answer).join(", ")}.`);
    if (crossword.rows > 17 || crossword.cols > 17) warnings.push("The grid was kept to 17 × 17.");

    return {
      puzzle: sheet([
        { type: "bank", words: placed, title: "Word bank" },
        { type: "grid", rows: puzzleRows },
      ]),
      answer: sheet([{ type: "grid", rows: answerRows }]),
      stats: [
        { label: "Words placed", value: crossword.placements.length },
        { label: "Grid", value: `${crossword.rows} × ${crossword.cols}` },
      ],
      warning: warnings.length ? warnings.join(" ") : undefined,
      answerNote: "Answer key",
    };
  },
};

export default config;
