export type PuzzleGroup =
  | "Word & Language Puzzles"
  | "Number & Mathematical Puzzles"
  | "Logic & Deduction Puzzles"
  | "Mass Elimination Mystery Puzzles"
  | "Visual & Spatial Puzzles"
  | "Brain Teasers & Challenge Puzzles"
  | "Speciality & Adventure Puzzles";

export const PUZZLE_GROUPS: { name: PuzzleGroup; slug: string; description: string }[] = [
  {
    name: "Word & Language Puzzles",
    slug: "word-language",
    description: "Anagrams, crosswords, word searches, codes and vocabulary builders.",
  },
  {
    name: "Number & Mathematical Puzzles",
    slug: "number-mathematical",
    description: "Sudoku, kakuro, arithmetic grids and number-logic challenges.",
  },
  {
    name: "Logic & Deduction Puzzles",
    slug: "logic-deduction",
    description: "Grids, riddles, seating plans and step-by-step deduction.",
  },
  {
    name: "Mass Elimination Mystery Puzzles",
    slug: "mass-elimination-mystery",
    description: "Long name registers, page-and-chapter clues and one surviving answer.",
  },
  {
    name: "Visual & Spatial Puzzles",
    slug: "visual-spatial",
    description: "Pictures, patterns, shapes, symmetry and spatial reasoning.",
  },
  {
    name: "Brain Teasers & Challenge Puzzles",
    slug: "brain-teasers",
    description: "Lateral thinking, riddles, IQ tests, sequences and matchstick challenges.",
  },
  {
    name: "Speciality & Adventure Puzzles",
    slug: "speciality-adventure",
    description: "Escape rooms, ciphers, treasure hunts, mysteries and adventure-style puzzles.",
  },
];

/** Every puzzle maker belongs to exactly one of the collections above. */
const GROUP_BY_SLUG: Record<string, PuzzleGroup> = {
  // Word & Language
  "word-search-maker": "Word & Language Puzzles",
  "crossword-maker": "Word & Language Puzzles",
  "double-puzzle-maker": "Word & Language Puzzles",
  "fallen-phrase-maker": "Word & Language Puzzles",
  "letter-tiles-maker": "Word & Language Puzzles",
  "cryptogram-maker": "Word & Language Puzzles",
  "word-scramble": "Word & Language Puzzles",
  anagram: "Word & Language Puzzles",
  "word-ladder": "Word & Language Puzzles",
  "hidden-message-search": "Word & Language Puzzles",
  acrostic: "Word & Language Puzzles",
  "word-fill-in": "Word & Language Puzzles",
  "missing-letter": "Word & Language Puzzles",
  "word-sudoku": "Word & Language Puzzles",
  codeword: "Word & Language Puzzles",
  "double-definition": "Word & Language Puzzles",
  "synonym-antonym": "Word & Language Puzzles",
  "compound-word": "Word & Language Puzzles",
  hangman: "Word & Language Puzzles",
  "word-association": "Word & Language Puzzles",
  "alphabetical-order": "Word & Language Puzzles",
  "word-pyramid": "Word & Language Puzzles",
  "vocabulary-challenge": "Word & Language Puzzles",

  // Number & Mathematical
  "math-squares-maker": "Number & Mathematical Puzzles",
  "number-blocks-maker": "Number & Mathematical Puzzles",
  sudoku: "Number & Mathematical Puzzles",
  "killer-sudoku": "Number & Mathematical Puzzles",
  kakuro: "Number & Mathematical Puzzles",
  kenken: "Number & Mathematical Puzzles",
  calcudoku: "Number & Mathematical Puzzles",
  hitori: "Number & Mathematical Puzzles",
  hidato: "Number & Mathematical Puzzles",
  futoshiki: "Number & Mathematical Puzzles",
  "number-fill-in": "Number & Mathematical Puzzles",
  "math-crossword": "Number & Mathematical Puzzles",
  "magic-square": "Number & Mathematical Puzzles",
  "number-sequence": "Number & Mathematical Puzzles",
  "missing-number": "Number & Mathematical Puzzles",
  binary: "Number & Mathematical Puzzles",
  "math-maze": "Number & Mathematical Puzzles",
  "arithmetic-logic": "Number & Mathematical Puzzles",
  shikaku: "Number & Mathematical Puzzles",

  // Logic & Deduction
  "logic-grid": "Logic & Deduction Puzzles",
  "einstein-riddle": "Logic & Deduction Puzzles",
  "who-owns-what": "Logic & Deduction Puzzles",
  "seating-arrangement": "Logic & Deduction Puzzles",
  "family-relationship": "Logic & Deduction Puzzles",
  "sequence-deduction": "Logic & Deduction Puzzles",
  scheduling: "Logic & Deduction Puzzles",
  numberlink: "Logic & Deduction Puzzles",
  slitherlink: "Logic & Deduction Puzzles",
  "truth-lie": "Logic & Deduction Puzzles",
  "knights-knaves": "Logic & Deduction Puzzles",
  matchstick: "Logic & Deduction Puzzles",
  "balance-scale": "Logic & Deduction Puzzles",
  "murder-mystery": "Logic & Deduction Puzzles",
  "river-crossing": "Logic & Deduction Puzzles",
  "island-bridge": "Logic & Deduction Puzzles",
  "deductive-reasoning": "Logic & Deduction Puzzles",
  "mass-deduction-book-maker": "Mass Elimination Mystery Puzzles",
  "logic-grid-mystery-maker": "Logic & Deduction Puzzles",
  "detective-puzzle-maker": "Logic & Deduction Puzzles",

  // Visual & Spatial
  nonogram: "Visual & Spatial Puzzles",
  "spot-difference": "Visual & Spatial Puzzles",
  "picture-matching": "Visual & Spatial Puzzles",
  tangram: "Visual & Spatial Puzzles",
  "connect-dots": "Visual & Spatial Puzzles",
  "visual-sequence": "Visual & Spatial Puzzles",
  "shape-recognition": "Visual & Spatial Puzzles",
  "mirror-image": "Visual & Spatial Puzzles",
  "rotation-reflection": "Visual & Spatial Puzzles",
  "pattern-recognition": "Visual & Spatial Puzzles",
  "whats-missing": "Visual & Spatial Puzzles",
  "spatial-awareness": "Visual & Spatial Puzzles",
  maze: "Visual & Spatial Puzzles",
  "maze-maker": "Visual & Spatial Puzzles",
  "hidden-object": "Visual & Spatial Puzzles",
  "optical-illusion": "Visual & Spatial Puzzles",
  "picture-rebus": "Visual & Spatial Puzzles",

  // Brain Teasers & Challenge
  "lateral-thinking": "Brain Teasers & Challenge Puzzles",
  "tricky-riddles": "Brain Teasers & Challenge Puzzles",
  "lateral-logic": "Brain Teasers & Challenge Puzzles",
  "impossible-questions": "Brain Teasers & Challenge Puzzles",
  "lateral-numbers": "Brain Teasers & Challenge Puzzles",
  "matchstick-equations": "Brain Teasers & Challenge Puzzles",
  "brain-teaser-challenges": "Brain Teasers & Challenge Puzzles",
  "iq-test": "Brain Teasers & Challenge Puzzles",
  "sequence-completion": "Brain Teasers & Challenge Puzzles",
  "what-comes-next": "Brain Teasers & Challenge Puzzles",
  "liar-truth-challenges": "Brain Teasers & Challenge Puzzles",
  "lateral-pictures": "Brain Teasers & Challenge Puzzles",
  paradoxes: "Brain Teasers & Challenge Puzzles",
  "lateral-word-riddles": "Brain Teasers & Challenge Puzzles",
  "critical-thinking": "Brain Teasers & Challenge Puzzles",

  // Speciality & Adventure
  "escape-room": "Speciality & Adventure Puzzles",
  codebreaking: "Speciality & Adventure Puzzles",
  "secret-cipher": "Speciality & Adventure Puzzles",
  "treasure-hunt": "Speciality & Adventure Puzzles",
  "mystery-investigation": "Speciality & Adventure Puzzles",
  "rebus-books": "Speciality & Adventure Puzzles",
  "board-game-logic": "Speciality & Adventure Puzzles",
  pathfinding: "Speciality & Adventure Puzzles",
  "paper-folding": "Speciality & Adventure Puzzles",
  "match-the-clues": "Speciality & Adventure Puzzles",
  "mathematical-mystery": "Speciality & Adventure Puzzles",
  "sequence-mapping": "Speciality & Adventure Puzzles",
  "chain-reaction": "Speciality & Adventure Puzzles",
  "recursive-pattern": "Speciality & Adventure Puzzles",
  "multi-stage-challenge": "Speciality & Adventure Puzzles",
};

export function puzzleGroupFor(slug: string): PuzzleGroup | undefined {
  return GROUP_BY_SLUG[slug];
}
