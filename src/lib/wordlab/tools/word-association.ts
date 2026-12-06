import type { LabToolConfig } from "../types";
import { parseLines, sheet, table, text } from "../sheet";

const config: LabToolConfig = {
  slug: "word-association",
  tagline: "A set of linked words, with a blank for the category that connects them.",
  instructions:
    "Read the words in each set and work out the category that links them. Write the category on the line beside the set.",
  fields: [
    {
      key: "lines",
      label: "Category sets",
      placeholder: "FRUIT | apple, banana, cherry\nVEHICLES | bus, train, bicycle",
      hint: "One set per line: CATEGORY | word, word, word. Up to 14 sets.",
      rows: 9,
    },
  ],
  defaults: {
    lines:
      "FRUIT | apple, banana, cherry\nVEHICLES | bus, train, bicycle\nCOLORS | red, blue, green\nANIMALS | tiger, dolphin, eagle\nINSTRUMENTS | piano, violin, drum\nWEATHER | rain, snow, thunder",
  },
  examples: [
    {
      label: "Everyday things",
      spec: {
        lines:
          "FRUIT | apple, banana, cherry\nVEHICLES | bus, train, bicycle\nCOLORS | red, blue, green\nANIMALS | tiger, dolphin, eagle\nINSTRUMENTS | piano, violin, drum\nWEATHER | rain, snow, thunder",
      },
    },
    {
      label: "School",
      spec: {
        lines:
          "SCHOOL SUPPLIES | pencil, ruler, eraser\nSUBJECTS | math, science, history\nROOMS | library, gym, cafeteria\nPEOPLE | teacher, student, principal\nBOOKS | novel, atlas, dictionary",
      },
    },
  ],
  build(spec) {
    const parsed = parseLines(spec.lines, 40)
      .map((line) => {
        const pipe = line.indexOf("|");
        if (pipe < 0) return null;
        const category = line.slice(0, pipe).trim();
        const words = line
          .slice(pipe + 1)
          .split(",")
          .map((word) => word.trim())
          .filter(Boolean);
        if (!category || words.length < 2) return null;
        return { category, words };
      })
      .filter((item): item is { category: string; words: string[] } => Boolean(item))
      .slice(0, 14);

    const puzzleRows = parsed.map((item, index) => ({
      cells: [String(index + 1), item.words.join(", "), ""],
      blanks: [false, false, true],
    }));
    const answerRows = parsed.map((item, index) => ({ cells: [String(index + 1), item.category] }));

    return {
      puzzle: sheet([
        ...(parsed.length ? [text("Write the category that connects each set of words.", { size: "small" })] : []),
        table(puzzleRows, { widths: [0.08, 0.6, 0.32] }),
      ]),
      answer: sheet([table(answerRows, { widths: [0.08, 0.92] })]),
      stats: [
        { label: "Sets", value: parsed.length },
        { label: "Words", value: parsed.reduce((total, item) => total + item.words.length, 0) },
        { label: "Blanks", value: parsed.length },
      ],
      warning:
        parsed.length === 0
          ? "Add at least one set in the form CATEGORY | word, word, word."
          : parsed.length < parseLines(spec.lines).length
            ? "Some lines were skipped — each needs a category, a pipe and at least two words."
            : undefined,
      answerNote: "Answer key",
    };
  },
};

export default config;
