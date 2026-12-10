/** Shared model for the Word Lab family of puzzle makers. */
export type LabCellStyle = "plain" | "box" | "shaded" | "circle";

export type LabTone = "ink" | "soft" | "light" | "accent" | "white" | "none";

/** Shapes use a 100 x 100 coordinate box that is stretched to the figure. */
export type LabShape =
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill?: LabTone; stroke?: LabTone; width?: number; rx?: number }
  | { kind: "circle"; cx: number; cy: number; r: number; fill?: LabTone; stroke?: LabTone; width?: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; stroke?: LabTone; width?: number }
  | { kind: "polygon"; points: [number, number][]; fill?: LabTone; stroke?: LabTone; width?: number }
  | {
      kind: "text";
      x: number;
      y: number;
      text: string;
      size?: number;
      tone?: LabTone;
      align?: "left" | "center" | "right";
      bold?: boolean;
    };

export type LabCell = {
  text: string;
  /** Small label printed in the corner, used by codewords. */
  sub?: string;
  style?: LabCellStyle;
};

export type LabTableRow = {
  cells: string[];
  /** A blank row prints ruled answer space instead of text. */
  blank?: boolean;
  /** Per-cell ruled answer space. */
  blanks?: boolean[];
};

export type LabBlock =
  | {
      type: "text";
      text: string;
      size?: "small" | "body" | "large";
      align?: "left" | "center";
      bold?: boolean;
    }
  | { type: "bank"; words: string[]; title?: string }
  | { type: "grid"; rows: LabCell[][]; thickEvery?: number }
  | {
      type: "table";
      rows: LabTableRow[];
      /** Column widths as fractions of the content width; they should sum to 1. */
      widths?: number[];
      header?: string[];
      numbers?: boolean;
    }
  | { type: "figure"; shapes: LabShape[]; aspect: number }
  | { type: "spacer" };

export type LabSheet = { blocks: LabBlock[] };

export type LabSpec = {
  title: string;
  subtitle: string;
  /** Primary word list, one entry per line. */
  words: string;
  /** Secondary multi-line input such as clues or definitions. */
  lines: string;
  /** Single-line input such as a secret message or hint. */
  text: string;
  number: number;
  option: string;
  option2?: string;
  option3?: string;
  option4?: string;
  /** Dots and stickers placed by hand on the designer canvas, as JSON. */
  dots?: string;
  flag: boolean;
  seed: number;
};

export type LabField =
  | { key: "words"; label: string; placeholder?: string; hint?: string; rows?: number }
  | { key: "lines"; label: string; placeholder?: string; hint?: string; rows?: number }
  | { key: "text"; label: string; placeholder?: string; hint?: string }
  | { key: "number"; label: string; min?: number; max?: number; step?: number; hint?: string }
  | { key: "option"; label: string; options: { value: string; label: string }[]; hint?: string }
  | { key: "option2" | "option3" | "option4"; label: string; options: { value: string; label: string }[]; hint?: string }
  | { key: "image"; label: string; hint?: string }
  | { key: "canvas"; label: string; hint?: string }
  | { key: "flag"; label: string; hint?: string };

export type LabExample = {
  label: string;
  spec: Partial<LabSpec>;
};

export type LabBuild = {
  puzzle: LabSheet;
  answer: LabSheet;
  stats: { label: string; value: string | number }[];
  warning?: string;
  /** Text shown under the title on the answer key. */
  answerNote?: string;
};

export type LabToolConfig = {
  slug: string;
  tagline: string;
  instructions: string;
  fields: LabField[];
  defaults?: Partial<LabSpec>;
  examples?: LabExample[];
  build: (spec: LabSpec) => LabBuild;
};

export type LabPage = {
  title: string;
  subtitle: string;
  instructions: string;
  sheet: LabSheet;
  note?: string;
};

export type SavedLabPuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
};
