/**
 * One-time move of outline cards from old Book Studio data (version 1)
 * into the Book Bible store. Pure helpers, safe to run in node tests.
 */
import { parseBookStudioWorkspace, type BookStudioWorkspace } from "../book-studio/engine.ts";
import { BOOK_BIBLE_VERSION, parseBibleWorkspace, type BibleWorkspace } from "./engine.ts";

export type StudioMigrationResult = {
  studio: BookStudioWorkspace;
  bible: BibleWorkspace;
  /** True when old outline cards were moved into the Book Bible store. */
  bibleChanged: boolean;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function migrateLegacyStudioData(rawStudio: string | null, rawBible: string | null): StudioMigrationResult {
  const studio = parseBookStudioWorkspace(rawStudio);
  const existing = parseBibleWorkspace(rawBible);
  if (!rawStudio) return { studio, bible: existing, bibleChanged: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawStudio);
  } catch {
    return { studio, bible: existing, bibleChanged: false };
  }
  const rawBooks = Array.isArray(asRecord(parsed).books) ? (asRecord(parsed).books as unknown[]) : [];
  const known = new Set(existing.bibles.map((bible) => bible.bookId));
  const seen = new Set<string>();
  const additions: Record<string, unknown>[] = [];

  for (const item of rawBooks) {
    const row = asRecord(item);
    const bookId = typeof row.id === "string" ? row.id.trim().slice(0, 80) : "";
    if (!bookId || seen.has(bookId)) continue;
    seen.add(bookId);
    if (known.has(bookId)) continue;
    if (!studio.books.some((book) => book.id === bookId)) continue;
    const outline = row.outline;
    if (!Array.isArray(outline) || outline.length === 0) continue;
    known.add(bookId);
    additions.push({
      bookId,
      outline,
      createdAt: typeof row.createdAt === "string" ? row.createdAt : undefined,
      updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : undefined,
    });
  }

  if (additions.length === 0) return { studio, bible: existing, bibleChanged: false };
  const bible = parseBibleWorkspace(
    JSON.stringify({ version: BOOK_BIBLE_VERSION, bibles: [...existing.bibles, ...additions] })
  );
  return { studio, bible, bibleChanged: true };
}
