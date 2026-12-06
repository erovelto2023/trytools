import type { PdfPage } from "../word-search/pdf";
import type { CardBookSpec, CardDeckPages } from "./types";

/**
 * Maps a card book to the shared PDF page pipeline. Card pages carry a whole
 * card sheet from the existing scene graph, so the book renderer draws the
 * same geometry as the standalone deck download.
 */
export function cardBookToPdfPages(book: CardBookSpec, deck: CardDeckPages): PdfPage[] {
  const entries = book.pages
    .map((page, index) => ({ page, index }))
    .filter(({ page }) => (page.kind === "cards" || page.kind === "backs" || page.kind === "decorate") && page.title.trim())
    .map(({ page, index }) => ({ label: page.title.trim(), page: index + 1 }));

  return book.pages.map<PdfPage>((page) => {
    if (page.kind === "cover") {
      return { kind: "cover", title: page.title || book.title, subtitle: page.subtitle || book.subtitle, author: book.author };
    }
    if (page.kind === "title") {
      return { kind: "title", title: page.title || book.title, subtitle: page.subtitle, author: book.author };
    }
    if (page.kind === "toc") {
      return { kind: "toc", entries };
    }
    if (page.kind === "decorate") {
      return { kind: "decorate", title: page.title, note: page.note, pattern: page.pattern };
    }
    if (page.kind === "cards") {
      const sheet = deck.fronts[Math.max(0, Math.min(page.sheet ?? 0, deck.fronts.length - 1))];
      return sheet ? { kind: "cardFronts", sheet } : { kind: "blank" };
    }
    if (page.kind === "backs") {
      const sheet = deck.backs[Math.max(0, Math.min(page.sheet ?? 0, deck.backs.length - 1))];
      return sheet ? { kind: "cardBacks", sheet } : { kind: "blank" };
    }
    return { kind: "blank" };
  });
}

