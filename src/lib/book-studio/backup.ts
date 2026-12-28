/**
 * Book Studio backup and restore.
 * A backup holds the Book Studio books plus a snapshot of their Book Bibles.
 * Version 1 backups (outline stored inside each book) and version 2 backups
 * (without the wording-check ignore list) still restore.
 */
import { BOOK_STUDIO_VERSION, parseBookStudioWorkspace, type BookStudioWorkspace } from "./engine.ts";
import { parseBibleWorkspace, type Bible, type BibleWorkspace } from "../book-bible/engine.ts";
import { migrateLegacyStudioData } from "../book-bible/migrate.ts";

export const BOOK_BACKUP_FORMAT = "trytools-book-studio-backup";
export const BOOK_BACKUP_VERSION = 3;

export type BookStudioBackupResult =
  | { ok: true; workspace: BookStudioWorkspace; bibles: Bible[] }
  | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function buildStudioBackup(
  workspace: BookStudioWorkspace,
  bibleWorkspace: BibleWorkspace,
  now: Date = new Date()
): string {
  const bookIds = new Set(workspace.books.map((book) => book.id));
  const bibles = bibleWorkspace.bibles.filter((bible) => bookIds.has(bible.bookId));
  return JSON.stringify(
    {
      format: BOOK_BACKUP_FORMAT,
      version: BOOK_BACKUP_VERSION,
      exportedAt: now.toISOString(),
      workspace: {
        version: BOOK_STUDIO_VERSION,
        activeBookId: workspace.activeBookId,
        books: workspace.books,
      },
      bibles,
    },
    null,
    2
  );
}

/** Reads a backup file and drops bad or unknown data. */
export function parseStudioBackup(raw: string): BookStudioBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not valid JSON. Choose a Book Studio backup file." };
  }
  const data = asRecord(parsed);
  if (data.format !== BOOK_BACKUP_FORMAT) {
    return { ok: false, error: "This file is not a Book Studio backup." };
  }
  if (data.version !== 1 && data.version !== 2 && data.version !== BOOK_BACKUP_VERSION) {
    return { ok: false, error: "This backup version is not supported. Download a new backup and try again." };
  }
  const source = asRecord(data.workspace);
  if (!data.workspace || typeof data.workspace !== "object" || Array.isArray(data.workspace) || !Array.isArray(source.books)) {
    return { ok: false, error: "This backup file has no book data." };
  }
  const workspaceRaw = JSON.stringify(data.workspace);

  if (data.version === 1) {
    /* Old backups kept the outline inside each book. Move it into the Bible. */
    const migrated = migrateLegacyStudioData(workspaceRaw, null);
    const migratedIds = new Set(migrated.studio.books.map((book) => book.id));
    return {
      ok: true,
      workspace: migrated.studio,
      bibles: migrated.bible.bibles.filter((bible) => migratedIds.has(bible.bookId)),
    };
  }

  const workspace = parseBookStudioWorkspace(workspaceRaw);
  const bookIds = new Set(workspace.books.map((book) => book.id));
  const rawBibles = Array.isArray(data.bibles) ? data.bibles : [];
  const bibleWorkspace = parseBibleWorkspace(JSON.stringify({ version: 1, bibles: rawBibles }));
  return {
    ok: true,
    workspace,
    bibles: bibleWorkspace.bibles.filter((bible) => bookIds.has(bible.bookId)),
  };
}
