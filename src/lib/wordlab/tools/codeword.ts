import { generateCrossword } from "../../crossword/generator";
import type { LabCell, LabToolConfig, LabTableRow } from "../types";
import { grid, lettersOnly, makeRandom, parseWords, sheet, shuffle, table, text } from "../sheet";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const config: LabToolConfig = {
  slug: "codeword",
  tagline: "A crossword grid where every letter is replaced by a number.",
  instructions:
    "Each number stands for one letter of the alphabet. A few letters are given in the grid and in the key. Use them to break the code and fill every square.",
  fields: [
    {
      key: "words",
      label: "Words for the grid",
      placeholder: "PLANET\nORBIT\nGALAXY\nCOMET\nMETEOR\nROCKET",
      hint: "One word per line. Short, overlapping words make the best codewords.",
      rows: 8,
    },
    {
      key: "text",
      label: "Given letters",
      placeholder: "AET",
      hint: "Letters the solver gets for free (up to six).",
    },
  ],
  defaults: {
    words: "PLANET\nORBIT\nGALAXY\nCOMET\nMETEOR\nROCKET\nNEBULA\nSATURN",
    text: "AET",
  },
  examples: [
    { label: "Space", spec: { words: "PLANET\nORBIT\nGALAXY\nCOMET\nMETEOR\nROCKET\nNEBULA\nSATURN", text: "AET" } },
    { label: "Weather", spec: { words: "CLOUD\nSTORM\nTHUNDER\nRAINBOW\nBREEZE\nFROST\nSUNSHINE", text: "RST" } },
    { label: "School", spec: { words: "TEACHER\nPENCIL\nLIBRARY\nLESSON\nSCIENCE\nRECESS\nHOMEWORK", text: "ELP" } },
  ],
  build(spec) {
    const words = parseWords(spec.words, 24).filter((word) => /^[A-Za-z]{3,15}$/.test(word));
    const random = makeRandom(spec.seed);

    if (words.length === 0) {
      return {
        puzzle: sheet([text("Add at least four short words to build a codeword grid.")]),
        answer: sheet([text("Answer key")]),
        stats: [
          { label: "Words", value: 0 },
          { label: "Given letters", value: 0 },
        ],
        warning: "Add at least four short words to build a codeword grid.",
        answerNote: "Answer key",
      };
    }

    const crossword = generateCrossword({
      title: spec.title,
      subtitle: spec.subtitle,
      maxRows: 19,
      maxCols: 19,
      words: words.map((answer) => ({ answer, clue: "" })),
      seed: spec.seed,
    });

    const shuffledAlphabet = shuffle(ALPHABET, random);
    const numberOf: Record<string, number> = {};
    shuffledAlphabet.forEach((letter, index) => {
      numberOf[letter] = index + 1;
    });

    const given = new Set(lettersOnly(spec.text).slice(0, 6).split(""));

    const puzzleRows: LabCell[][] = crossword.cells.map((row) =>
      row.map((cell) => {
        if (!cell.letter) return { text: "", style: "shaded" as const };
        return {
          text: given.has(cell.letter) ? cell.letter : "",
          sub: String(numberOf[cell.letter]),
          style: "box" as const,
        };
      })
    );

    const answerRows: LabCell[][] = crossword.cells.map((row) =>
      row.map((cell) => {
        if (!cell.letter) return { text: "", style: "shaded" as const };
        return { text: cell.letter, sub: String(numberOf[cell.letter]), style: "box" as const };
      })
    );

    const keyPuzzleRows: LabTableRow[] = [];
    const keyAnswerRows: LabTableRow[] = [];
    for (let row = 0; row < 3; row += 1) {
      const puzzleCells: string[] = [];
      const answerCells: string[] = [];
      const columnsInRow = row === 2 ? 8 : 9;
      for (let column = 0; column < columnsInRow; column += 1) {
        const number = row * 9 + column + 1;
        const letter = shuffledAlphabet[number - 1];
        puzzleCells.push(`${number} ___`);
        answerCells.push(`${number} = ${letter}`);
      }
      keyPuzzleRows.push({ cells: puzzleCells });
      keyAnswerRows.push({ cells: answerCells });
    }

    const keyWidths = Array.from({ length: 9 }, () => 1 / 9);
    const placed = crossword.placements.length;
    const missing = words.length - placed;

    return {
      puzzle: sheet([
        grid(puzzleRows),
        text("Number key", { bold: true, size: "small" }),
        table(keyPuzzleRows, { widths: keyWidths }),
      ]),
      answer: sheet([
        grid(answerRows),
        text("Number key", { bold: true, size: "small" }),
        table(keyAnswerRows, { widths: keyWidths }),
      ]),
      stats: [
        { label: "Words placed", value: placed },
        { label: "Grid", value: `${crossword.rows} × ${crossword.cols}` },
        { label: "Given letters", value: given.size },
      ],
      warning:
        placed < 4
          ? `Only ${placed} word${placed === 1 ? "" : "s"} fitted the grid — add a few shorter words.`
          : missing > 0
            ? `${missing} word${missing === 1 ? "" : "s"} could not be interlocked and ${missing === 1 ? "was" : "were"} left out.`
            : undefined,
      answerNote: "Answer key",
    };
  },
};

export default config;
