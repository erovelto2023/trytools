import type { PdfPage } from "../word-search/pdf";
import type { CryptogramBookPage, CryptogramBookSpec } from "./types";
import { defaultCryptogramSpec } from "./presets";
import { cryptogramFromSnapshot } from "./generator";

function blankSnapshot(page: CryptogramBookPage) {
  return {
    title: page.title,
    subtitle: page.subtitle,
    spec: defaultCryptogramSpec(),
  };
}

/** Maps a cryptogram book to the shared PDF page list. */
export function cryptogramBookToPdfPages(book: CryptogramBookSpec): PdfPage[] {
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
          kind: "cryptogramSolution",
          puzzle: cryptogramFromSnapshot(page.puzzle ?? blankSnapshot(page)),
        };
      default:
        return {
          kind: "cryptogramPuzzle",
          puzzle: cryptogramFromSnapshot(page.puzzle ?? blankSnapshot(page)),
        };
    }
  });
}
