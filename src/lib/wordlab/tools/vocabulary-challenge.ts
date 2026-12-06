import type { LabToolConfig } from "../types";
import { makeRandom, parseLines, sheet, shuffle, table, text } from "../sheet";

const config: LabToolConfig = {
  slug: "vocabulary-challenge",
  tagline: "Match each vocabulary word to its definition.",
  instructions:
    "Match each word to its definition. Write the letter of the correct definition on the line beside each word.",
  fields: [
    {
      key: "lines",
      label: "Word and definition pairs",
      placeholder: "ABUNDANT | existing in large amounts\nCURIOUS | eager to know or learn",
      hint: "One pair per line: WORD | definition. Up to 15 pairs.",
      rows: 9,
    },
  ],
  defaults: {
    lines:
      "ABUNDANT | existing in large amounts\nCURIOUS | eager to know or learn\nDILIGENT | working with steady effort\nFRAGILE | easily broken\nGENEROUS | happy to give more than expected\nHESITANT | slow to act because of doubt\nINVISIBLE | impossible to see\nJUBILANT | full of joy",
  },
  examples: [
    {
      label: "Descriptive words",
      spec: {
        lines:
          "ABUNDANT | existing in large amounts\nCURIOUS | eager to know or learn\nDILIGENT | working with steady effort\nFRAGILE | easily broken\nGENEROUS | happy to give more than expected\nHESITANT | slow to act because of doubt\nINVISIBLE | impossible to see\nJUBILANT | full of joy",
      },
    },
    {
      label: "Science",
      spec: {
        lines:
          "EVAPORATE | to change from liquid to gas\nHABITAT | the home of a plant or animal\nPREDATOR | an animal that hunts others\nGRAVITY | the force that pulls objects together\nORBIT | the path of an object around another\nECOSYSTEM | living things and their surroundings",
      },
    },
    {
      label: "Character",
      spec: {
        lines:
          "HONEST | telling the truth\nPATIENT | able to wait calmly\nRESILIENT | able to recover quickly\nTHOUGHTFUL | showing care for others\nCOURAGEOUS | brave in the face of danger\nRELIABLE | able to be trusted",
      },
    },
  ],
  build(spec) {
    const pairs = parseLines(spec.lines, 40)
      .map((line) => {
        const pipe = line.indexOf("|");
        if (pipe < 0) return null;
        const word = line.slice(0, pipe).trim().toUpperCase();
        const definition = line.slice(pipe + 1).trim();
        if (!word || !definition) return null;
        return { word, definition };
      })
      .filter((pair): pair is { word: string; definition: string } => Boolean(pair))
      .slice(0, 15);

    const random = makeRandom(spec.seed);
    const shuffled = shuffle(pairs, random);
    const letters = shuffled.map((_, index) => String.fromCharCode(65 + index));

    const wordRows = pairs.map((pair, index) => ({
      cells: [String(index + 1), pair.word, ""],
      blanks: [false, false, true],
    }));
    const definitionRows = shuffled.map((pair, index) => ({ cells: [letters[index], pair.definition] }));

    const answerRows = pairs.map((pair, index) => {
      const letterIndex = shuffled.findIndex((item) => item.word === pair.word && item.definition === pair.definition);
      return {
        cells: [String(index + 1), pair.word, pair.definition, letters[letterIndex] ?? ""],
      };
    });

    return {
      puzzle: sheet([
        table(wordRows, { widths: [0.08, 0.5, 0.42] }),
        ...(pairs.length ? [text("Definitions", { size: "small", bold: true })] : []),
        table(definitionRows, { widths: [0.08, 0.92] }),
      ]),
      answer: sheet([table(answerRows, { widths: [0.08, 0.22, 0.58, 0.12] })]),
      stats: [
        { label: "Pairs", value: pairs.length },
        { label: "Definitions", value: shuffled.length },
        { label: "Answer key", value: pairs.length ? "Included" : "—" },
      ],
      warning:
        pairs.length === 0
          ? "Add at least one pair in the form WORD | definition."
          : pairs.length < parseLines(spec.lines).length
            ? "Some lines were skipped — each needs a word, a pipe and a definition."
            : undefined,
      answerNote: "Answer key — word, definition and matching letter",
    };
  },
};

export default config;
