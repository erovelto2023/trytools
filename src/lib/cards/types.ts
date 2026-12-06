import type { DecorativePattern, DesignSpec } from "../word-search/types";
import type { LabShape } from "../wordlab/types";

/** Card sizes are real print sizes in inches. */
export type CardSizeId = "poker" | "tarot" | "quote" | "square" | "recipe";

export type CardSize = { id: CardSizeId; label: string; w: number; h: number };

export const CARD_SIZES: Record<CardSizeId, CardSize> = {
  poker: { id: "poker", label: 'Poker (2.5" × 3.5")', w: 2.5, h: 3.5 },
  tarot: { id: "tarot", label: 'Tarot (2.75" × 4.75")', w: 2.75, h: 4.75 },
  quote: { id: "quote", label: 'Quote (3" × 5")', w: 3, h: 5 },
  square: { id: "square", label: 'Square (2.5" × 2.5")', w: 2.5, h: 2.5 },
  recipe: { id: "recipe", label: 'Recipe (6" × 4")', w: 6, h: 4 },
};

/**
 * Every card face uses the same slots, but each style arranges them its own way:
 * a stat card puts numbers in boxes, a quote card centres the message, a recipe
 * card uses two columns, and so on.
 */
export type CardStyle =
  | "stat"
  | "quote"
  | "challenge"
  | "duel"
  | "flash"
  | "flashBack"
  | "tarot"
  | "recipe"
  | "playing"
  | "playingBack"
  | "memory"
  | "memoryBack";

export type CardStat = { label: string; value: string };

export type CardFace = {
  style: CardStyle;
  /** Small caps line at the top (faction, category, suit). */
  eyebrow?: string;
  title: string;
  subtitle?: string;
  body?: string;
  stats?: CardStat[];
  /** One-line tag such as a rarity or category. */
  badge?: string;
  /** Filled pips, 0–5, used by challenge cards. */
  pips?: number;
  /** Short meta line such as “10 min · 3 points”. */
  meta?: string;
  /** Two answers for duel cards. */
  choices?: [string, string];
  /** Headed columns used by recipe cards. */
  sections?: { title: string; lines: string[] }[];
  /** Procedural art drawn inside the card's art window or full face. */
  art?: LabShape[];
  /** Name of a symbol from the memory bank, used by memory cards. */
  symbol?: string;
  /** Suit and rank used by playing cards. */
  suit?: "hearts" | "diamonds" | "clubs" | "spades";
  rank?: string;
  /** Card number printed in the footer. */
  number?: string;
  footerLeft?: string;
  footerRight?: string;
};

export type CardDeck = {
  title: string;
  subtitle: string;
  faces: CardFace[];
  /** Parallel to faces for two-sided decks (flashcards). */
  backs?: CardFace[];
};

export type CardBuild = {
  deck: CardDeck;
  stats: { label: string; value: string | number }[];
  warning?: string;
  /** Printed under the deck title in the studio. */
  note?: string;
};

export type CardSpec = {
  /** Deck name, printed in the sheet footer and on the cards. */
  title: string;
  /** Optional line under the deck name. */
  subtitle: string;
  /** Primary per-card input, one card per line. */
  lines: string;
  /** Free text input when a tool needs it (recipe notes, captions). */
  text: string;
  number: number;
  option: string;
  flag: boolean;
  seed: number;
};

export type CardField =
  | { key: "lines"; label: string; placeholder?: string; hint?: string; rows?: number }
  | { key: "text"; label: string; placeholder?: string; hint?: string; rows?: number }
  | { key: "number"; label: string; min?: number; max?: number; step?: number; hint?: string }
  | { key: "option"; label: string; options: { value: string; label: string }[]; hint?: string }
  | { key: "flag"; label: string; hint?: string };

export type CardExample = { label: string; spec: Partial<CardSpec> };

export type CardToolConfig = {
  slug: string;
  tagline: string;
  /** Printed on the preview sheet and in the “how it works” panel. */
  instructions: string;
  fields: CardField[];
  defaults?: Partial<CardSpec>;
  examples?: CardExample[];
  size: CardSizeId;
  build: (spec: CardSpec) => CardBuild;
};

export type CardTone = "ink" | "soft" | "accent" | "white" | "panel" | "line" | "none";

export type CardOp =
  | {
      kind: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      align?: "left" | "center" | "right";
      bold?: boolean;
      italic?: boolean;
      tone?: CardTone;
      /** Rotation in degrees around (x, y), used for playing-card corners. */
      rotate?: number;
    }
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill?: CardTone; stroke?: CardTone; width?: number; rx?: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; tone?: CardTone; width?: number; dash?: number[] }
  | { kind: "circle"; cx: number; cy: number; r: number; fill?: CardTone; stroke?: CardTone; width?: number }
  | { kind: "polygon"; points: [number, number][]; fill?: CardTone; stroke?: CardTone; width?: number }
  | { kind: "shape"; shapes: LabShape[]; rect: { x: number; y: number; w: number; h: number } };

export type CardRect = { x: number; y: number; w: number; h: number };

export type CardSheet = {
  kind: "fronts" | "backs";
  pageW: number;
  pageH: number;
  margin: number;
  cards: CardRect[];
  /** Ops for the whole page, cards included. */
  ops: CardOp[];
  pageNumber: number;
  pageCount: number;
};

export type CardDeckPages = {
  fronts: CardSheet[];
  backs: CardSheet[];
  perPage: number;
  cardW: number;
  cardH: number;
};

export type CardPrintDesign = DesignSpec;

export type CardBookPageKind = "cover" | "title" | "toc" | "cards" | "backs" | "decorate" | "blank";

/** A page in a card book; "cards" and "backs" point at a sheet from the deck. */
export type CardBookPage = {
  id: string;
  kind: CardBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  pattern?: DecorativePattern;
  /** Zero-based sheet index for cards/backs pages. */
  sheet?: number;
};

export type CardBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: CardBookPage[];
};

/** A deck snapshot stored inside a puzzle-book page. */
export type CardDeckSnapshot = {
  /** Card tool slug, e.g. \"playing-card-maker\". */
  tool: string;
  spec: CardSpec;
};
