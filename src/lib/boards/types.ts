import type { DesignSpec } from "../word-search/types";
import type { CardOp } from "../cards/types";

export type BoardSpec = {
  title: string;
  subtitle: string;
  /** Primary per-board input, one entry per line. */
  lines: string;
  /** Free text input such as rules, goals or notes. */
  text: string;
  number: number;
  option: string;
  flag: boolean;
  seed: number;
};

export type BoardField =
  | { key: "lines"; label: string; placeholder?: string; hint?: string; rows?: number }
  | { key: "text"; label: string; placeholder?: string; hint?: string; rows?: number }
  | { key: "number"; label: string; min?: number; max?: number; step?: number; hint?: string }
  | { key: "option"; label: string; options: { value: string; label: string }[]; hint?: string }
  | { key: "flag"; label: string; hint?: string };

export type BoardExample = { label: string; spec: Partial<BoardSpec> };

/** A board snapshot stored inside a puzzle-book page. */
export type BoardSnapshot = {
  /** Board tool slug, e.g. "bingo-board-maker". */
  tool: string;
  spec: BoardSpec;
};

export type BoardSheet = {
  pageW: number;
  pageH: number;
  ops: CardOp[];
  /** Used by the studio's page list. */
  title?: string;
};

export type BoardBuild = {
  sheets: BoardSheet[];
  stats: { label: string; value: string | number }[];
  warning?: string;
  note?: string;
};

export type BoardToolConfig = {
  slug: string;
  tagline: string;
  instructions: string;
  fields: BoardField[];
  defaults?: Partial<BoardSpec>;
  examples?: BoardExample[];
  /** Starting page orientation in the studio. */
  landscape?: boolean;
  /** Only boards whose layout uses the seed get the Regenerate control. */
  randomize?: boolean;
  build: (spec: BoardSpec, design: DesignSpec) => BoardBuild;
};

export type BoardPrintDesign = DesignSpec;
