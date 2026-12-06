import type { DecorativePattern } from "../word-search/types";

export type CryptogramStyle = "numbers" | "letters";

export type CryptogramSpec = {
  title: string;
  subtitle: string;
  /** The message that gets encrypted. */
  phrase: string;
  /** Replace letters with numbers or with other letters. */
  style: CryptogramStyle;
  /** Plain letters the solver is given for free. */
  giveAway: string;
  seed: number;
};

export type CryptogramPuzzle = {
  spec: CryptogramSpec;
  phrase: string;
  /** Plain letter -> printed symbol. */
  cipher: Record<string, string>;
};

export type CryptogramSnapshot = {
  title: string;
  subtitle: string;
  spec: CryptogramSpec;
};

export type SavedCryptogramList = {
  id: string;
  name: string;
  phrases: string[];
  updatedAt?: string;
};

export type SavedCryptogramPuzzle = {
  id: string;
  title: string;
  updatedAt?: string;
};

export type SavedCryptogramBook = {
  id: string;
  title: string;
  pages?: number;
  updatedAt?: string;
};

export type CryptogramBookPageKind =
  | "cover"
  | "title"
  | "toc"
  | "puzzle"
  | "solution"
  | "decorate"
  | "blank";

export type CryptogramBookPage = {
  id: string;
  kind: CryptogramBookPageKind;
  title: string;
  subtitle: string;
  note: string;
  puzzle?: CryptogramSnapshot;
  pattern?: DecorativePattern;
  /** Links a puzzle page with its solution so they rename and move together. */
  pairId?: string;
};

export type CryptogramBookSpec = {
  title: string;
  subtitle: string;
  author: string;
  pages: CryptogramBookPage[];
};
