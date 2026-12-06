export type MassClueKind =
  | "Name characteristics"
  | "Syllable characteristics"
  | "Phonetic clues"
  | "Rhyming relationships"
  | "Word patterns"
  | "Initial combinations"
  | "Anagrams and hidden words"
  | "Letter frequency"
  | "Page characteristics"
  | "Proximity"
  | "Alphabetical relationships"
  | "External knowledge"
  | "Chapter relationships"
  | "Book layout relationships"
  | "Page positions"
  | "Entry positions"
  | "Boundary positions"
  | "Page density and distribution"
  | "Position symmetry"
  | "Combination clues"
  | "Shared characteristics"
  | "Group membership"
  | "Relative ranking"
  | "Nearest neighbor"
  | "Exclusion relationships"
  | "Multiple reference relationships"
  | "Page mathematics"
  | "Number sequences"
  | "Digit relationships"
  | "Counting patterns"
  | "Odd and even patterns"
  | "Pattern recognition"
  | "Geographical knowledge"
  | "Historical and literary references"
  | "Pop culture and sports references"
  | "Scientific knowledge"
  | "Cipher and decoding"
  | "Acrostics"
  | "Conditional logic"
  | "Negative logic"
  | "Cross-chapter deductions";

export const MASS_CLUE_KINDS: MassClueKind[] = [
  "Name characteristics",
  "Syllable characteristics",
  "Phonetic clues",
  "Rhyming relationships",
  "Word patterns",
  "Initial combinations",
  "Anagrams and hidden words",
  "Letter frequency",
  "Page characteristics",
  "Proximity",
  "Alphabetical relationships",
  "External knowledge",
  "Chapter relationships",
  "Book layout relationships",
  "Page positions",
  "Entry positions",
  "Boundary positions",
  "Page density and distribution",
  "Position symmetry",
  "Combination clues",
  "Shared characteristics",
  "Group membership",
  "Relative ranking",
  "Nearest neighbor",
  "Exclusion relationships",
  "Multiple reference relationships",
  "Page mathematics",
  "Number sequences",
  "Digit relationships",
  "Counting patterns",
  "Odd and even patterns",
  "Pattern recognition",
  "Geographical knowledge",
  "Historical and literary references",
  "Pop culture and sports references",
  "Scientific knowledge",
  "Cipher and decoding",
  "Acrostics",
  "Conditional logic",
  "Negative logic",
  "Cross-chapter deductions",
];

export const MASS_CLUE_SECTIONS: { title: string; kinds: MassClueKind[] }[] = [
  {
    title: "Name and language",
    kinds: [
      "Name characteristics",
      "Syllable characteristics",
      "Phonetic clues",
      "Rhyming relationships",
      "Word patterns",
      "Initial combinations",
      "Anagrams and hidden words",
      "Letter frequency",
    ],
  },
  {
    title: "Book and page mechanics",
    kinds: [
      "Page characteristics",
      "Proximity",
      "Chapter relationships",
      "Book layout relationships",
      "Page positions",
      "Entry positions",
      "Boundary positions",
      "Page density and distribution",
      "Position symmetry",
    ],
  },
  {
    title: "Logic and relationships",
    kinds: [
      "Alphabetical relationships",
      "Combination clues",
      "Shared characteristics",
      "Group membership",
      "Relative ranking",
      "Nearest neighbor",
      "Exclusion relationships",
      "Multiple reference relationships",
    ],
  },
  {
    title: "Numerical mechanics",
    kinds: [
      "Page mathematics",
      "Number sequences",
      "Digit relationships",
      "Counting patterns",
      "Odd and even patterns",
      "Pattern recognition",
    ],
  },
  {
    title: "Knowledge and advanced clues",
    kinds: [
      "External knowledge",
      "Geographical knowledge",
      "Historical and literary references",
      "Pop culture and sports references",
      "Scientific knowledge",
      "Cipher and decoding",
      "Acrostics",
      "Conditional logic",
      "Negative logic",
      "Cross-chapter deductions",
    ],
  },
];

export type MassMysteryType =
  | "killer"
  | "missing-person"
  | "impostor"
  | "secret-agent"
  | "witness"
  | "thief"
  | "saboteur"
  | "poisoner"
  | "accomplice"
  | "victim";

export const MASS_MYSTERY_TYPES: {
  value: MassMysteryType;
  label: string;
  noun: string;
  title: string;
}[] = [
  { value: "killer", label: "Find the Killer", noun: "killer", title: "The Killer Isn't..." },
  { value: "missing-person", label: "Find the Missing Person", noun: "missing person", title: "The Missing Person" },
  { value: "impostor", label: "Find the Impostor", noun: "impostor", title: "The Impostor" },
  { value: "secret-agent", label: "Find the Secret Agent", noun: "secret agent", title: "The Secret Agent" },
  { value: "witness", label: "Find the Witness", noun: "witness", title: "The Witness" },
  { value: "thief", label: "Find the Thief", noun: "thief", title: "The Thief" },
  { value: "saboteur", label: "Find the Saboteur", noun: "saboteur", title: "The Saboteur" },
  { value: "poisoner", label: "Find the Poisoner", noun: "poisoner", title: "The Poisoner" },
  { value: "accomplice", label: "Find the Accomplice", noun: "accomplice", title: "The Accomplice" },
  { value: "victim", label: "Find the Victim", noun: "victim", title: "The Victim" },
];

export type MassDifficulty = "beginner" | "easy" | "medium" | "hard" | "expert";
export type MassClueComplexity = "direct" | "moderate" | "complex" | "expert";

export type MassCoverStyle = "classic" | "modern" | "minimal";
export type MassPageBorder = "none" | "hairline" | "double";
export type MassPrintPreset = "digital" | "kdp-6x9";

export type MassBookDesign = {
  coverStyle: MassCoverStyle;
  coverTagline: string;
  accentColor: string;
  printPreset: MassPrintPreset;
  kdpBleed: boolean;
  pageBorder: MassPageBorder;
  printFriendlyPages: boolean;
  showRegisterPageExtras: boolean;
  pageNoteHeading: string;
  pageNoteText: string;
  pageNoteLines: number;
  showToc: boolean;
  showCopyright: boolean;
  copyrightText: string;
  dedication: string;
  introduction: string;
  showClueTypes: boolean;
  cluesHeading: string;
  cluesIntro: string;
  answerKeyHeading: string;
  showAudit: boolean;
  backMatterHeading: string;
  backMatterText: string;
  showNotesPage: boolean;
  notesHeading: string;
};

export const MASS_DIFFICULTIES: {
  value: MassDifficulty;
  label: string;
  combinationShare: number;
  detail: string;
}[] = [
  { value: "beginner", label: "Beginner", combinationShare: 0.1, detail: "Strong, direct clues early." },
  { value: "easy", label: "Easy", combinationShare: 0.2, detail: "Mostly direct clues with a few combinations." },
  { value: "medium", label: "Medium", combinationShare: 0.35, detail: "A balanced mix of direct and combined clues." },
  { value: "hard", label: "Hard", combinationShare: 0.5, detail: "More combination clues and subtler elimination." },
  { value: "expert", label: "Expert", combinationShare: 0.65, detail: "Combination-heavy with weaker clues first." },
];

export const MASS_CLUE_COMPLEXITIES: {
  value: MassClueComplexity;
  label: string;
  combinationShare: number;
  detail: string;
}[] = [
  { value: "direct", label: "Direct", combinationShare: 0, detail: "Mostly single-condition clues." },
  { value: "moderate", label: "Moderate", combinationShare: 0.35, detail: "A mix of direct and two-part clues." },
  { value: "complex", label: "Complex", combinationShare: 0.55, detail: "More multi-condition clues." },
  { value: "expert", label: "Expert", combinationShare: 0.7, detail: "Combination-heavy, for experienced solvers." },
];

export function massMysteryNoun(type: MassMysteryType): string {
  return MASS_MYSTERY_TYPES.find((item) => item.value === type)?.noun ?? "killer";
}

export function themeMassText(text: string, type: MassMysteryType): string {
  const noun = massMysteryNoun(type);
  return text
    .replace(/The killer's/g, `The ${noun}'s`)
    .replace(/the killer's/g, `the ${noun}'s`)
    .replace(/The killer/g, `The ${noun}`)
    .replace(/the killer/g, `the ${noun}`)
    .replace(/\bkiller\b/g, noun);
}

export type MassEliminationSettings = {
  title: string;
  subtitle: string;
  author: string;
  description: string;
  chapters: number;
  namesPerPage: number;
  /** Maximum extra percentage added to the minimum names per page. */
  pageSizeVariation: number;
  questionCount: number;
  seed: number;
  /** Blank lets the seed choose the solution. */
  answerName: string;
  /** Only these clue families may appear in the book. */
  clueKinds: MassClueKind[];
  mystery: MassMysteryType;
  difficulty: MassDifficulty;
  clueComplexity: MassClueComplexity;
  design: MassBookDesign;
};

export type MassCandidate = {
  id: string;
  name: string;
  pageNumber: number;
  chapterNumber: number;
  indexOnPage: number;
  globalIndex: number;
};

export type MassPage = {
  pageNumber: number;
  chapterNumber: number;
  facingPage: number;
  candidates: MassCandidate[];
  repeatedNames: string[];
};

export type MassChapter = {
  number: number;
  title: string;
  hasPlace: boolean;
  place?: string;
  pageStart: number;
  pageEnd: number;
  pageNumbers: number[];
};

export type MassClue = {
  number: number;
  text: string;
  kind: MassClueKind;
  /** Names this question rules out when applied to the full register. */
  ruleOutCount: number;
  /** Names still removed at this point in the printed question order. */
  eliminated: number;
  remaining: number;
};

export type MassEliminationStep = {
  stage: number;
  label: string;
  remaining: number;
  eliminated: number;
};

export type MassQualityCheck = {
  label: string;
  passed: boolean;
  detail?: string;
};

export type MassEliminationQuality = {
  valid: boolean;
  checks: MassQualityCheck[];
  totals: {
    candidates: number;
    pages: number;
    chapters: number;
    clues: number;
    answers: number;
  };
};

export type MassEliminationBook = {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  description: string;
  createdAt: string;
  settings: MassEliminationSettings;
  candidates: MassCandidate[];
  pages: MassPage[];
  chapters: MassChapter[];
  answerId: string;
  answerName: string;
  clues: MassClue[];
  history: MassEliminationStep[];
  quality: MassEliminationQuality;
};
