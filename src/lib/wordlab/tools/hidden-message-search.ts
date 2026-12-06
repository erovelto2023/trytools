import type { LabToolConfig } from "../types";
import { bank, lettersOnly, makeRandom, parseWords, sheet, text } from "../sheet";
import type { LabCell } from "../types";

const DIRECTIONS: [number, number][] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
  [-1, 0],
  [0, -1],
  [-1, -1],
  [-1, 1],
];

const config: LabToolConfig = {
  slug: "hidden-message-search",
  tagline: "Find the words, then read the leftover letters.",
  instructions:
    "Find each word in the grid. Words run across, down and diagonally, forwards or backwards. The letters that are not used by any word spell a secret message, read left to right and top to bottom. The message repeats until the grid is full.",
  fields: [
    {
      key: "words",
      label: "Words to hide",
      placeholder: "PUMPKIN\nHARVEST\nACORN\nSCARECROW",
      hint: "One word per line, three letters or more.",
      rows: 8,
    },
    {
      key: "text",
      label: "Secret message",
      placeholder: "HAPPY HARVEST",
      hint: "The unused letters spell this message. Extra letters are dropped if the grid runs out.",
    },
    { key: "number", label: "Grid size", min: 10, max: 18, hint: "A larger grid fits longer words and messages." },
    { key: "flag", label: "Show the word list" },
  ],
  defaults: {
    words: "PUMPKIN\nHARVEST\nACORN\nSCARECROW\nLEAVES\nORCHARD\nCIDER\nCANDLE",
    text: "HAPPY HARVEST",
    number: 14,
    flag: true,
  },
  examples: [
    {
      label: "Harvest",
      spec: {
        words: "PUMPKIN\nHARVEST\nACORN\nSCARECROW\nLEAVES\nORCHARD\nCIDER\nCANDLE",
        text: "HAPPY HARVEST",
        number: 14,
      },
    },
    {
      label: "Space",
      spec: {
        words: "PLANET\nROCKET\nGALAXY\nCOMET\nORBIT\nMOON\nSTAR\nASTRONAUT",
        text: "REACH FOR THE STARS",
        number: 15,
      },
    },
  ],
  build(spec) {
    const size = Math.max(10, Math.min(18, Math.round(spec.number) || 14));
    const words = parseWords(spec.words, 24)
      .map((word) => lettersOnly(word))
      .filter((word, index, list) => word.length >= 3 && word.length <= size && list.indexOf(word) === index)
      .sort((a, b) => b.length - a.length)
      .slice(0, 14);
    const random = makeRandom(spec.seed);
    const grid: (string | null)[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => null));
    const used: boolean[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => false));
    const placed: { word: string; cells: [number, number][] }[] = [];

    const canPlace = (word: string, row: number, col: number, dir: [number, number]) => {
      for (let index = 0; index < word.length; index += 1) {
        const r = row + dir[0] * index;
        const c = col + dir[1] * index;
        if (r < 0 || r >= size || c < 0 || c >= size) return false;
        const existing = grid[r][c];
        if (existing && existing !== word[index]) return false;
      }
      return true;
    };

    words.forEach((word) => {
      if (!placed.length) {
        const row = Math.floor(size / 2);
        const col = Math.floor((size - word.length) / 2);
        if (col >= 0) {
          const cells: [number, number][] = [];
          for (let index = 0; index < word.length; index += 1) {
            grid[row][col + index] = word[index];
            used[row][col + index] = true;
            cells.push([row, col + index]);
          }
          placed.push({ word, cells });
          return;
        }
      }

      for (let attempt = 0; attempt < 200; attempt += 1) {
        const dir = DIRECTIONS[Math.floor(random() * DIRECTIONS.length)];
        const row = Math.floor(random() * size);
        const col = Math.floor(random() * size);
        if (!canPlace(word, row, col, dir)) continue;
        const cells: [number, number][] = [];
        for (let index = 0; index < word.length; index += 1) {
          const r = row + dir[0] * index;
          const c = col + dir[1] * index;
          grid[r][c] = word[index];
          used[r][c] = true;
          cells.push([r, c]);
        }
        placed.push({ word, cells });
        break;
      }
    });

    const skipped = words.filter((word) => !placed.some((entry) => entry.word === word));
    const leftover: [number, number][] = [];
    for (let row = 0; row < size; row += 1) {
      for (let column = 0; column < size; column += 1) {
        if (!used[row][column]) leftover.push([row, column]);
      }
    }

    const fullMessage = lettersOnly(spec.text);
    const message = fullMessage.slice(0, leftover.length);
    const truncated = fullMessage.length > leftover.length;
    leftover.forEach(([row, column], index) => {
      grid[row][column] = message.length
        ? message[index % message.length]
        : String.fromCharCode(65 + Math.floor(random() * 26));
    });

    const puzzleRows = grid.map((line) => line.map((letter) => ({ text: letter ?? "" })));
    const answerRows = grid.map((line, row) =>
      line.map((letter, column): LabCell => ({
        text: letter ?? "",
        style: used[row][column] ? "shaded" : "plain",
      }))
    );

    const warnings: string[] = [];
    if (words.length === 0) warnings.push("Add a few words of three letters or more to hide.");
    if (skipped.length) warnings.push(`Could not place: ${skipped.join(", ")}.`);
    if (truncated) warnings.push("The message was shortened to fit the leftover letters.");

    const puzzleBlocks = [
      ...(spec.flag && placed.length ? [bank(placed.map((entry) => entry.word), "Words to find")] : []),
      { type: "grid" as const, rows: puzzleRows },
      text("The unused letters spell a secret message.", { size: "small" as const, align: "center" as const }),
    ];

    return {
      puzzle: sheet(puzzleBlocks),
      answer: sheet([
        { type: "grid", rows: answerRows },
        ...(message ? [text(`Hidden message: ${message}`, { bold: true })] : []),
      ]),
      stats: [
        { label: "Words placed", value: placed.length },
        { label: "Grid", value: `${size} × ${size}` },
        { label: "Message letters", value: message.length },
      ],
      warning: warnings.length ? warnings.join(" ") : undefined,
      answerNote: "Answer key",
    };
  },
};

export default config;
