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

export type MassTheme =
  | "mystery"
  | "romance"
  | "scifi"
  | "fantasy"
  | "horror"
  | "kids"
  | "historical"
  | "culinary"
  | "fitness"
  | "corporate"
  | "wasteland";

export type MassThemeInfo = {
  value: MassTheme;
  label: string;
  category: string;
  /** One printed entry, e.g. "single" or "crew member". */
  one: string;
  /** Many printed entries, e.g. "singles" or "crew members". */
  many: string;
  /** Sentence-case title of the register section. */
  register: string;
  /** Story word, e.g. "romance", "mission" or "mystery". */
  story: string;
  tagline: string;
  accent: string;
  caseFileHeading: string;
  cluesHeading: string;
  pageNoteHeading: string;
  challengeHeading: string;
  epilogueHeading: string;
};

/** Theme words for the book around the puzzles. The entries stay first names. */
export const MASS_THEMES: MassThemeInfo[] = [
  {
    value: "mystery",
    label: "Mystery",
    category: "Classic",
    one: "name",
    many: "names",
    register: "name register",
    story: "mystery",
    tagline: "A mass elimination mystery",
    accent: "#9d773f",
    caseFileHeading: "The case file",
    cluesHeading: "The questions",
    pageNoteHeading: "Page notes",
    challengeHeading: "Challenge to the reader",
    epilogueHeading: "Epilogue",
  },
  {
    value: "romance",
    label: "Romance",
    category: "Romance and dating",
    one: "single",
    many: "singles",
    register: "singles list",
    story: "romance",
    tagline: "A mass elimination romance",
    accent: "#b85c7a",
    caseFileHeading: "The dating file",
    cluesHeading: "The compatibility test",
    pageNoteHeading: "Date notes",
    challengeHeading: "The final choice",
    epilogueHeading: "After the date",
  },
  {
    value: "scifi",
    label: "Science fiction",
    category: "Science fiction and space",
    one: "crew member",
    many: "crew members",
    register: "crew manifest",
    story: "mission",
    tagline: "A mass elimination mission",
    accent: "#1f8a8a",
    caseFileHeading: "Captain's log",
    cluesHeading: "The flight checks",
    pageNoteHeading: "Log notes",
    challengeHeading: "Final approach",
    epilogueHeading: "Mission report",
  },
  {
    value: "fantasy",
    label: "Fantasy",
    category: "Fantasy and magic",
    one: "traveler",
    many: "travelers",
    register: "guild register",
    story: "quest",
    tagline: "A mass elimination quest",
    accent: "#7a5c2e",
    caseFileHeading: "The spellbook",
    cluesHeading: "The trials",
    pageNoteHeading: "Scroll notes",
    challengeHeading: "The final gate",
    epilogueHeading: "The ballad",
  },
  {
    value: "horror",
    label: "Horror",
    category: "Horror and thriller",
    one: "guest",
    many: "guests",
    register: "guest list",
    story: "horror",
    tagline: "A mass elimination horror",
    accent: "#6b2f3f",
    caseFileHeading: "The incident file",
    cluesHeading: "The warnings",
    pageNoteHeading: "Night notes",
    challengeHeading: "Before dawn",
    epilogueHeading: "The report",
  },
  {
    value: "kids",
    label: "Kids and family",
    category: "Kids and family",
    one: "explorer",
    many: "explorers",
    register: "explorer list",
    story: "adventure",
    tagline: "A mass elimination adventure",
    accent: "#d9822b",
    caseFileHeading: "The adventure map",
    cluesHeading: "The trail",
    pageNoteHeading: "Trail notes",
    challengeHeading: "The last step",
    epilogueHeading: "Home again",
  },
  {
    value: "historical",
    label: "Historical",
    category: "Historical and educational",
    one: "citizen",
    many: "citizens",
    register: "census",
    story: "case",
    tagline: "A mass elimination case",
    accent: "#8a6a3f",
    caseFileHeading: "The archive file",
    cluesHeading: "The records",
    pageNoteHeading: "Archive notes",
    challengeHeading: "The final entry",
    epilogueHeading: "The chronicle",
  },
  {
    value: "culinary",
    label: "Culinary",
    category: "Culinary and lifestyle",
    one: "guest",
    many: "guests",
    register: "dinner list",
    story: "mystery",
    tagline: "A mass elimination dinner mystery",
    accent: "#b1592f",
    caseFileHeading: "The menu",
    cluesHeading: "The orders",
    pageNoteHeading: "Kitchen notes",
    challengeHeading: "The last course",
    epilogueHeading: "After dinner",
  },
  {
    value: "fitness",
    label: "Fitness",
    category: "Culinary and lifestyle",
    one: "member",
    many: "members",
    register: "member list",
    story: "challenge",
    tagline: "A mass elimination challenge",
    accent: "#2f7d5b",
    caseFileHeading: "The club file",
    cluesHeading: "The workout",
    pageNoteHeading: "Training notes",
    challengeHeading: "The final set",
    epilogueHeading: "Cool down",
  },
  {
    value: "corporate",
    label: "Corporate",
    category: "Humor and niche",
    one: "employee",
    many: "employees",
    register: "staff list",
    story: "mystery",
    tagline: "A mass elimination office mystery",
    accent: "#3b5c7a",
    caseFileHeading: "The memo",
    cluesHeading: "The emails",
    pageNoteHeading: "Meeting notes",
    challengeHeading: "The last meeting",
    epilogueHeading: "The exit interview",
  },
  {
    value: "wasteland",
    label: "Wasteland",
    category: "Humor and niche",
    one: "survivor",
    many: "survivors",
    register: "ration list",
    story: "mystery",
    tagline: "A mass elimination survival mystery",
    accent: "#6b5b3e",
    caseFileHeading: "The ration book",
    cluesHeading: "The rules",
    pageNoteHeading: "Field notes",
    challengeHeading: "The last run",
    epilogueHeading: "The road on",
  },
];

export function massThemeInfo(theme: MassTheme | string | undefined): MassThemeInfo {
  return MASS_THEMES.find((item) => item.value === theme) ?? MASS_THEMES[0]!;
}

export type MassDifficulty = "beginner" | "easy" | "medium" | "hard" | "expert";
export type MassClueComplexity = "direct" | "moderate" | "complex" | "expert";

export type MassCoverStyle = "classic" | "modern" | "minimal";
export type MassBodyFont = "serif" | "sans" | "typewriter";
/** Font family for one designed-page item. These match the fonts the PDF can print. */
export type MassPageFont = "times" | "helvetica" | "courier";
/** Line style for a rule or a box border. */
export type MassPageDash = "solid" | "dashed" | "dotted";

/** A font file the author uploaded. The data URL lets the PDF embed the same file. */
export type MassCustomFont = {
  id: string;
  name: string;
  /** File name inside the PDF, ending in .ttf or .otf. */
  fileName: string;
  src: string;
};

export const MASS_PAGE_FONTS: { value: MassPageFont; label: string; stack: string }[] = [
  { value: "times", label: "Times - serif", stack: '"Times New Roman", Times, serif' },
  { value: "helvetica", label: "Helvetica - sans", stack: "Helvetica, Arial, sans-serif" },
  { value: "courier", label: "Courier - typewriter", stack: '"Courier New", monospace' },
];

/** One colour set for text, fills, borders and rules on a designed page. */
export const MASS_PAGE_SWATCHES: string[] = [
  "#000000",
  "#25201a",
  "#4b463d",
  "#7c7465",
  "#a89e8c",
  "#d1c4af",
  "#fbf7ee",
  "#ffffff",
  "#9d773f",
  "#b08a52",
  "#c9a15a",
  "#e0bf7a",
  "#8a3b5c",
  "#b85c7a",
  "#d98a9e",
  "#e8b5c2",
  "#1f8a8a",
  "#3aa6a6",
  "#7cc4b8",
  "#b9e0d6",
  "#2f6076",
  "#3b5c7a",
  "#6b8fb0",
  "#a8c6d8",
  "#3f6b4a",
  "#5c8f5a",
  "#8fb86f",
  "#c4d9a4",
  "#d9822b",
  "#b1592f",
  "#c0392b",
  "#e06c5f",
  "#8a6a3f",
  "#6b5b3e",
  "#9c8f7a",
  "#cbbfa9",
  "#6b2f3f",
  "#4a4e57",
  "#2f2b28",
  "#0f766e",
];

export const MASS_BODY_FONTS: { value: MassBodyFont; label: string }[] = [
  { value: "serif", label: "Serif - classic book type" },
  { value: "sans", label: "Sans - clean modern type" },
  { value: "typewriter", label: "Typewriter - case-file type" },
];

export const MASS_COLOUR_THEMES: { value: string; label: string; accent: string }[] = [
  { value: "archive", label: "Archive", accent: "#9d773f" },
  { value: "noir", label: "Noir", accent: "#4a4e57" },
  { value: "ocean", label: "Ocean", accent: "#2f6076" },
  { value: "rose", label: "Rose", accent: "#8a3b5c" },
  { value: "forest", label: "Forest", accent: "#3f6b4a" },
];
export type MassPageBorder = "none" | "hairline" | "double";
export type MassPrintPreset = "digital" | "kdp-6x9";

export type MassExtraPageKind = "blank" | "notes" | "text";
export type MassExtraPagePlacement = "front" | "back";
/** One stacked piece of a text page: words, a picture, a clue box or a rule. */
export type MassExtraBlock =
  | { id: string; type: "text"; text: string }
  | { id: string; type: "image"; src: string; caption: string }
  | { id: string; type: "clue"; title: string; text: string; lines: number }
  | { id: string; type: "quote"; text: string; source: string }
  | { id: string; type: "divider" };
/** One free-placed item on a designed page. Position and size are percents of the trim page. */
export type MassPageElement = {
  id: string;
  type: "text" | "image" | "line" | "box" | "names";
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  src?: string;
  color?: string;
  fill?: string;
  borderColor?: string;
  radius?: number;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
  /** Text placement inside the item box. */
  valign?: "top" | "middle" | "bottom";
  /** Missing means the book's own font. */
  fontFamily?: MassPageFont;
  /** Points to one of the book's uploaded fonts. It wins over fontFamily. */
  fontId?: string;
  /** Space between lines, as a multiple of the font size. */
  lineHeight?: number;
  /** Colour behind the text. Empty means none. */
  highlight?: string;
  /** 0.1 to 1. */
  opacity?: number;
  /** Line style for a rule or a box border. */
  dash?: MassPageDash;
  /** A locked item cannot be dragged or resized. */
  locked?: boolean;
  strokeWidth?: number;
};

/** True for a key such as "register:2" that names a page in a section. */
export function isPageOverlayKey(key: string): boolean {
  const match = /^[a-z][a-z-]{0,20}:(\d{1,2})$/.exec(key);
  return Boolean(match) && Number(match![1]) <= 60;
}

/** Extra items placed on top of a generated book page. */
export type MassPageOverlay = {
  key: string;
  elements: MassPageElement[];
  /** Colour behind the items, or empty to let the page show. */
  background?: string;
};

/** A page the author adds around the fixed puzzle pages. */
export type MassExtraPage = {
  id: string;
  placement: MassExtraPagePlacement;
  kind: MassExtraPageKind;
  heading: string;
  /** Legacy text for pages made before blocks. New text pages use blocks. */
  body: string;
  blocks: MassExtraBlock[];
  /** Free-placed design items. When present, the page prints as a designed page. */
  elements: MassPageElement[];
  /** Full-page colour behind the items, or empty for white. */
  background?: string;
};

export type MassBookDesign = {
  coverStyle: MassCoverStyle;
  coverTagline: string;
  accentColor: string;
  /** Type family for all book text. Labels stay in a sans face. */
  bodyFont: MassBodyFont;
  /** Swaps every accent colour for grey, for cheaper KDP printing. */
  grayscale: boolean;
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
  /** Prints a section title page before the questions. */
  cluesTitlePage: boolean;
  /** Prints one evidence card per question, with a rule, an example table and a tick box. */
  evidenceCards: boolean;
  /** Prints the side cases: mini puzzles that each reward a fact about the answer. */
  sideCases: boolean;
  answerKeyHeading: string;
  showAudit: boolean;
  showChallenge: boolean;
  challengeHeading: string;
  challengeText: string;
  showEpilogue: boolean;
  epilogueHeading: string;
  /** Use {name}, {noun} and {place} as placeholders. */
  epilogueText: string;
  showCaseFile: boolean;
  /** Prints a card page with a picture, name and role for each cast member. */
  showCastCards: boolean;
  /** Data URLs for four pictures, in cast order: detective, then witnesses 1-3. */
  castPortraits: string[];
  caseFileHeading: string;
  /** Use {victim}, {place} and {noun} as placeholders. */
  caseFileText: string;
  /** Adds a short narrative paragraph to each chapter opener. */
  storyMode: boolean;
  backMatterHeading: string;
  backMatterText: string;
  showNotesPage: boolean;
  notesHeading: string;
  /** Extra front and back pages, in printing order within each group. */
  extraPages: MassExtraPage[];
  /** Items placed on top of generated book pages. */
  pageOverlays: MassPageOverlay[];
  /** Font files the author uploaded for designed pages. */
  pageFonts: MassCustomFont[];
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

/** "Ada" or "Ada Whitfield", depending on the book setting. */
export function entryLabel(entry: { name: string; surname?: string }): string {
  return entry.surname ? `${entry.name} ${entry.surname}` : entry.name;
}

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
  /** Prints a surname after each first name. Questions test the first name only. */
  useSurnames: boolean;
  /** Only these clue families may appear in the book. */
  clueKinds: MassClueKind[];
  mystery: MassMysteryType;
  /** Theme words for the book around the puzzles. */
  theme: MassTheme;
  difficulty: MassDifficulty;
  clueComplexity: MassClueComplexity;
  design: MassBookDesign;
};

export type MassCandidate = {
  id: string;
  name: string;
  /** Printed after the first name when the book uses full names. */
  surname?: string;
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
