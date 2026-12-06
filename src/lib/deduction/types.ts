import type { PrintPageBorder, PrintPreset } from "../print/layout";

export type DeductionDifficulty = "easy" | "medium" | "hard" | "expert";

export type EntityKind = "person" | "animal" | "object" | "location" | "food" | "number" | "word";

export type AttributeDef = {
  key: string;
  label: string;
  short: string;
  values: string[];
  /** Completes “The suspect …” for a value. */
  phrase: (value: string) => string;
};

export type EntitySchema = {
  id: EntityKind;
  label: string;
  noun: string;
  /** Broad-to-specific attribute order used when a section needs K clues. */
  attributes: AttributeDef[];
  /** Number and word puzzles need no attribute legend because their names encode the clues. */
  rosterMode: "attributes" | "names";
  /** Builds a unique display name; attributes are available for digit/letter puzzles. */
  displayName: (index: number, attributes: Record<string, string>) => string;
};

export type CategoryDefinition = {
  id: string;
  name: string;
  subject: string;
  entity: EntityKind;
  description: string;
};

export type BookTheme = {
  id: string;
  name: string;
  tagline: string;
  categoryIds: string[];
  story: (chapterNumber: number, count: number, seed: number) => { title: string; paragraphs: string[] };
};

export type Candidate = {
  id: string;
  name: string;
  attributes: Record<string, string>;
};

export type DatasetColumn = {
  key: string;
  label: string;
  short: string;
  values: string[];
  custom: boolean;
  sourceHeader: string;
};

export type DatasetRow = {
  name: string;
  attributes: Record<string, string>;
};

/** A validated, browser-saved candidate list that can be reused by sections. */
export type SavedDataset = {
  id: string;
  name: string;
  entity: EntityKind;
  columns: DatasetColumn[];
  rows: DatasetRow[];
  createdAt: string;
  sourceName?: string;
};

export type Clue = {
  number: number;
  text: string;
  attributeKey: string;
  attributeLabel: string;
  value: string;
  eliminated: number;
  remaining: number;
};

export type EliminationStep = {
  stage: number;
  label: string;
  remaining: number;
  eliminated: number;
};

export type QualityCheck = {
  label: string;
  passed: boolean;
  detail?: string;
};

export type SectionQuality = {
  valid: boolean;
  checks: QualityCheck[];
};

export type DeductionSection = {
  id: string;
  categoryId: string;
  categoryName: string;
  subject: string;
  entity: EntityKind;
  entityLabel: string;
  prompt: string;
  difficulty: DeductionDifficulty;
  candidateCount: number;
  answerId: string;
  candidates: Candidate[];
  attributes: AttributeDef[];
  clues: Clue[];
  history: EliminationStep[];
  rosterMode: "attributes" | "names";
  quality: SectionQuality;
  seed: number;
  /** Present when this section was built from a saved candidate dataset. */
  datasetId?: string;
  datasetName?: string;
};

export type DeductionChapter = {
  id: string;
  number: number;
  title: string;
  story: string[];
  sections: DeductionSection[];
};

export type BookQuality = {
  valid: boolean;
  checks: QualityCheck[];
  totals: {
    chapters: number;
    sections: number;
    clues: number;
    answers: number;
    candidates: number;
  };
};

export type DeductionBook = {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  description: string;
  themeId: string;
  themeName: string;
  trim: TrimSizeId;
  createdAt: string;
  settings: BookSettings;
  chapters: DeductionChapter[];
  quality: BookQuality;
};

export type TrimSizeId = "letter" | "sixByNine" | "a4" | "digest";

export type BookSettings = {
  title: string;
  subtitle: string;
  author: string;
  description: string;
  themeId: string;
  /** Optional override of the theme's investigation list. */
  categoryIds?: string[];
  chapters: number;
  sectionsPerChapter: number;
  candidatesPerSection: number;
  clueCount: number;
  difficulty: DeductionDifficulty;
  trim: TrimSizeId;
  printPreset?: PrintPreset;
  kdpBleed?: boolean;
  printFriendlyPages?: boolean;
  pageBorder?: PrintPageBorder;
  /** Illustrated cast pages or the classic full candidate roster. */
  pageStyle?: "illustrated" | "roster" | "name-list";
  seed: number;
  /** Maps a category id to a saved dataset id. */
  datasetByCategory?: Record<string, string>;
};

export type GenerationProgress = {
  completed: number;
  total: number;
  message: string;
};
