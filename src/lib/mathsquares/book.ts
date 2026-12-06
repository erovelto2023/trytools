import type { PdfPage } from "../word-search/pdf";
import type { MathSquareBookPage, MathSquareBookSpec } from "./types";
import { defaultMathSquareSpec } from "./presets";
import { mathSquaresFromSnapshot } from "./generator";

function blankSnapshot(page: MathSquareBookPage) {
  return {
    title: page.title,
    subtitle: page.subtitle,
    spec: defaultMathSquareSpec(),
  };
}

/** Maps a math squares book to the shared PDF page list. */
export function mathSquaresBookToPdfPages(book: MathSquareBookSpec): PdfPage[] {
  const entries: { label: string; page: number }[] = [];
  book.pages.forEach((page, index) => {
    if ((page.kind === "puzzle" || page.kind === "decorate") && page.title.trim()) {
      entries.push({ label: page.title.trim(), page: index + 1 });
    }
  });

  return book.pages.map<PdfPage>((page) => {
    switch (page.kind) {
      case "cover":
        return {
          kind: "cover",
          title: page.title || book.title,
          subtitle: page.subtitle || book.subtitle,
          author: book.author,
        };
      case "title":
        return { kind: "title", title: page.title || book.title, subtitle: page.subtitle, author: book.author };
      case "toc":
        return { kind: "toc", entries };
      case "decorate":
        return { kind: "decorate", title: page.title, note: page.note, pattern: page.pattern };
      case "blank":
        return { kind: "blank" };
      case "solution":
        return {
          kind: "mathSquaresSolution",
          puzzle: mathSquaresFromSnapshot(page.puzzle ?? blankSnapshot(page)),
        };
      default:
        return {
          kind: "mathSquaresPuzzle",
          puzzle: mathSquaresFromSnapshot(page.puzzle ?? blankSnapshot(page)),
        };
    }
  });
}
