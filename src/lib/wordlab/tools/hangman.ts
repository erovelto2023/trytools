import type { LabToolConfig } from "../types";
import { parseWords, sheet, table, text } from "../sheet";

function dashesFor(answer: string): string {
  return answer
    .split("")
    .map((char) => {
      if (/[A-Za-z]/.test(char)) return "_";
      if (char === " ") return "   ";
      return char;
    })
    .join(" ");
}

const config: LabToolConfig = {
  slug: "hangman",
  tagline: "Blank dashes and a hint for a hangman-style guessing worksheet.",
  instructions:
    "Guess letters to uncover each word or phrase. Write each guessed letter above its dash; a wrong guess costs a life.",
  fields: [
    {
      key: "words",
      label: "Words or phrases",
      placeholder: "VOLCANO\nRAINFOREST\nCONTINENT\nECOSYSTEM",
      hint: "One answer per line. Short phrases work too.",
      rows: 8,
    },
    {
      key: "text",
      label: "Hint",
      placeholder: "Think about the theme",
      hint: "Optional — printed once above the puzzles.",
    },
  ],
  defaults: {
    words: "VOLCANO\nRAINFOREST\nCONTINENT\nECOSYSTEM\nPENINSULA\nGLACIER\nARCHIPELAGO\nPLATEAU",
    text: "Geography and nature",
  },
  examples: [
    {
      label: "Geography",
      spec: {
        words: "VOLCANO\nRAINFOREST\nCONTINENT\nECOSYSTEM\nPENINSULA\nGLACIER\nARCHIPELAGO\nPLATEAU",
        text: "Geography and nature",
      },
    },
    {
      label: "Classroom",
      spec: {
        words: "LIBRARY\nSCIENCE LAB\nHOMEWORK\nRECESS\nPENCIL CASE\nBLACKBOARD",
        text: "Things you find at school",
      },
    },
    {
      label: "Space",
      spec: { words: "ASTRONAUT\nTELESCOPE\nGALAXY\nMETEORITE\nSPACE STATION", text: "Out of this world" },
    },
  ],
  build(spec) {
    const words = parseWords(spec.words, 40)
      .map((word) => word.toUpperCase().replace(/[^A-Z0-9 .,!?'-]/g, "").trim())
      .filter(Boolean)
      .slice(0, 16);

    if (words.length === 0) {
      return {
        puzzle: sheet([text("Add a few words or short phrases to build the hangman worksheet.")]),
        answer: sheet([text("Answer key")]),
        stats: [
          { label: "Puzzles", value: 0 },
          { label: "Letters", value: 0 },
        ],
        warning: "Add a few words or short phrases to build the hangman worksheet.",
        answerNote: "Answer key",
      };
    }

    const puzzleRows = words.map((word, index) => ({
      cells: [String(index + 1), dashesFor(word)],
    }));
    const answerRows = words.map((word, index) => ({ cells: [String(index + 1), word] }));
    const hint = spec.text.trim();

    return {
      puzzle: sheet([
        ...(hint ? [text(`Hint: ${hint}`, { size: "small" })] : []),
        table(puzzleRows, { widths: [0.09, 0.91] }),
      ]),
      answer: sheet([table(answerRows, { widths: [0.09, 0.91] })]),
      stats: [
        { label: "Puzzles", value: words.length },
        { label: "Letters", value: words.reduce((total, word) => total + word.replace(/[^A-Z]/g, "").length, 0) },
        { label: "Hint", value: hint ? "Yes" : "No" },
      ],
      answerNote: "Answer key",
    };
  },
};

export default config;
