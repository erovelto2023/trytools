import type { LabToolConfig } from "../types";
import wordScramble from "./word-scramble";
import anagram from "./anagram";
import wordLadder from "./word-ladder";
import hiddenMessageSearch from "./hidden-message-search";
import acrostic from "./acrostic";
import wordFillIn from "./word-fill-in";
import missingLetter from "./missing-letter";
import wordSudoku from "./word-sudoku";
import codeword from "./codeword";
import doubleDefinition from "./double-definition";
import synonymAntonym from "./synonym-antonym";
import compoundWord from "./compound-word";
import hangman from "./hangman";
import wordAssociation from "./word-association";
import alphabeticalOrder from "./alphabetical-order";
import wordPyramid from "./word-pyramid";
import vocabularyChallenge from "./vocabulary-challenge";
import { sudokuFamily } from "./group-sudoku";
import { gridFamily } from "./group-grid";
import { numbersFamily } from "./group-numbers";
import { mathGridFamily } from "./group-mathgrid";
import { logicAFamily } from "./group-logic-a";
import { logicBFamily } from "./group-logic-b";
import { logicCFamily } from "./group-logic-c";
import { visualAFamily } from "./group-visual-a";
import { visualBFamily } from "./group-visual-b";
import { visualCFamily } from "./group-visual-c";
import { brainAFamily } from "./group-brain-a";
import { brainBFamily } from "./group-brain-b";
import { specialityAFamily } from "./group-speciality-a";
import { specialityBFamily } from "./group-speciality-b";

/** Every Word Lab maker, keyed by its short lab slug. */
export const LAB_CONFIGS: LabToolConfig[] = [
  wordScramble,
  anagram,
  wordLadder,
  hiddenMessageSearch,
  acrostic,
  wordFillIn,
  missingLetter,
  wordSudoku,
  codeword,
  doubleDefinition,
  synonymAntonym,
  compoundWord,
  hangman,
  wordAssociation,
  alphabeticalOrder,
  wordPyramid,
  vocabularyChallenge,
  ...sudokuFamily,
  ...gridFamily,
  ...numbersFamily,
  ...mathGridFamily,
  ...logicAFamily,
  ...logicBFamily,
  ...logicCFamily,
  ...visualAFamily,
  ...visualBFamily,
  ...visualCFamily,
  ...brainAFamily,
  ...brainBFamily,
  ...specialityAFamily,
  ...specialityBFamily,
];

export function configForLab(lab: string): LabToolConfig | undefined {
  return LAB_CONFIGS.find((config) => config.slug === lab);
}
