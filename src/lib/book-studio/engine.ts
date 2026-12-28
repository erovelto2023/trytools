/**
 * Book Studio: local-first book planning and writing.
 * Pure helpers with no React, browser or server imports so the same code
 * runs in the page and in node tests.
 *
 * Book Studio owns the book list, book details, chapter drafts, target
 * words and the wording-check ignore list. The outline, characters and
 * world live in the Book Bible Builder.
 */
import {
  cleanIgnoreList,
  emptyWordingIgnore,
  normalizeIgnoreEntry,
  WORDING_LIMITS,
  type WordingIgnore,
  type WordingKind,
} from "./wording.ts";

export const BOOK_STUDIO_KEY = "trytools-book-studio-v1";
export const BOOK_STUDIO_VERSION = 3;
export const MAX_BOOKS = 12;
export const MAX_CHAPTERS = 200;

export const FIELD_LIMITS = {
  title: 120,
  author: 80,
  genre: 60,
  reader: 200,
  promise: 300,
  notes: 2000,
  text: 400000,
  targetWords: 50000,
} as const;

export type BookField = "title" | "author" | "genre" | "reader" | "promise";
export type ChapterStatus = "draft" | "done";

/** A chapter draft is tied to an outline card id from the Book Bible. */
export type Chapter = {
  id: string;
  text: string;
  notes: string;
  status: ChapterStatus;
  updatedAt: string;
};

export type Book = {
  id: string;
  title: string;
  author: string;
  genre: string;
  reader: string;
  promise: string;
  chapters: Chapter[];
  /** Target words per outline card id. Cards and order come from the Book Bible. */
  targets: Record<string, number>;
  /** Words and phrases hidden from the whole-book wording check. */
  wordingIgnore: WordingIgnore;
  createdAt: string;
  updatedAt: string;
};

export type BookStudioWorkspace = {
  version: number;
  books: Book[];
  activeBookId: string;
};

export type BookStats = {
  cards: number;
  started: number;
  done: number;
  words: number;
  targetWords: number;
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

let idSequence = 0;

export function newId(prefix: string): string {
  idSequence += 1;
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  const random =
    cryptoObj && typeof cryptoObj.randomUUID === "function"
      ? cryptoObj.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${idSequence.toString(36)}_${random}`;
}

/** Text typed in the page is kept as typed (trailing spaces stay while typing). */
function editText(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** Loaded text is cleaned: line endings fixed, edges trimmed. */
function loadText(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").slice(0, max).trim() : "";
}

function loadLine(value: unknown, max: number): string {
  return loadText(value, max).replace(/\s+/g, " ");
}

export function clampTargetWords(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(FIELD_LIMITS.targetWords, Math.round(num)));
}

export function localTodayIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function emptyBookStudioWorkspace(): BookStudioWorkspace {
  return { version: BOOK_STUDIO_VERSION, books: [], activeBookId: "" };
}

export function bookLabel(book: Pick<Book, "title">): string {
  return book.title.trim() || "Untitled book";
}

/** Counts words that contain at least one letter or number. */
export function countWords(text: string): number {
  if (!text) return 0;
  const matches = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return matches ? matches.length : 0;
}

export function chapterFor(book: Book, cardId: string): Chapter | undefined {
  return book.chapters.find((chapter) => chapter.id === cardId);
}

export function targetWordsFor(book: Book, cardId: string): number {
  return book.targets[cardId] ?? 0;
}

/** Counts only chapters that belong to the outline cards passed in. */
export function bookStats(book: Book, cards: { id: string }[] = []): BookStats {
  const byId = new Map(book.chapters.map((chapter) => [chapter.id, chapter]));
  let started = 0;
  let done = 0;
  let words = 0;
  let targetWords = 0;
  for (const card of cards) {
    const chapter = byId.get(card.id);
    if (chapter) {
      started += 1;
      if (chapter.status === "done") done += 1;
      words += countWords(chapter.text);
    }
    targetWords += book.targets[card.id] ?? 0;
  }
  return { cards: cards.length, started, done, words, targetWords };
}

/* ------------------------------------------------------------------ */
/* Books                                                               */
/* ------------------------------------------------------------------ */

export function createBook(
  workspace: BookStudioWorkspace,
  input: { title?: string; author?: string } = {},
  now: Date = new Date()
): BookStudioWorkspace {
  if (workspace.books.length >= MAX_BOOKS) return workspace;
  const iso = now.toISOString();
  const book: Book = {
    id: newId("book"),
    title: editText(input.title ?? "", FIELD_LIMITS.title).trim(),
    author: editText(input.author ?? "", FIELD_LIMITS.author).trim(),
    genre: "",
    reader: "",
    promise: "",
    chapters: [],
    targets: {},
    wordingIgnore: emptyWordingIgnore(),
    createdAt: iso,
    updatedAt: iso,
  };
  return {
    ...workspace,
    version: BOOK_STUDIO_VERSION,
    books: [...workspace.books, book],
    activeBookId: book.id,
  };
}

export function selectBook(workspace: BookStudioWorkspace, bookId: string): BookStudioWorkspace {
  if (workspace.activeBookId === bookId) return workspace;
  if (!workspace.books.some((book) => book.id === bookId)) return workspace;
  return { ...workspace, activeBookId: bookId };
}

export function deleteBook(workspace: BookStudioWorkspace, bookId: string): BookStudioWorkspace {
  const books = workspace.books.filter((book) => book.id !== bookId);
  if (books.length === workspace.books.length) return workspace;
  const activeBookId = workspace.activeBookId === bookId ? books[0]?.id ?? "" : workspace.activeBookId;
  return { ...workspace, books, activeBookId };
}

function mapActiveBook(
  workspace: BookStudioWorkspace,
  change: (book: Book) => Book
): BookStudioWorkspace {
  const index = workspace.books.findIndex((book) => book.id === workspace.activeBookId);
  if (index < 0) return workspace;
  const current = workspace.books[index];
  const next = change(current);
  if (next === current) return workspace;
  const books = [...workspace.books];
  books[index] = { ...next, updatedAt: new Date().toISOString() };
  return { ...workspace, books };
}

export function updateActiveBook(
  workspace: BookStudioWorkspace,
  patch: Partial<Record<BookField, string>>
): BookStudioWorkspace {
  return mapActiveBook(workspace, (book) => {
    const next: Book = { ...book };
    let changed = false;
    for (const field of ["title", "author", "genre", "reader", "promise"] as const) {
      const value = patch[field];
      if (typeof value === "string") {
        const clipped = editText(value, FIELD_LIMITS[field]);
        if (clipped !== book[field]) {
          next[field] = clipped;
          changed = true;
        }
      }
    }
    return changed ? next : book;
  });
}

/* ------------------------------------------------------------------ */
/* Targets and chapters                                                */
/* ------------------------------------------------------------------ */

export function updateTargetWords(
  workspace: BookStudioWorkspace,
  cardId: string,
  value: number | string
): BookStudioWorkspace {
  const id = cardId.trim().slice(0, 80);
  if (!id) return workspace;
  const next = clampTargetWords(value);
  return mapActiveBook(workspace, (book) => {
    if ((book.targets[id] ?? 0) === next) return book;
    const targets = { ...book.targets };
    if (next === 0) delete targets[id];
    else targets[id] = next;
    return { ...book, targets };
  });
}

export function startChapter(workspace: BookStudioWorkspace, cardId: string): BookStudioWorkspace {
  const id = cardId.trim().slice(0, 80);
  if (!id) return workspace;
  return mapActiveBook(workspace, (book) => {
    if (book.chapters.some((chapter) => chapter.id === id)) return book;
    const chapter: Chapter = {
      id,
      text: "",
      notes: "",
      status: "draft",
      updatedAt: new Date().toISOString(),
    };
    return { ...book, chapters: [...book.chapters, chapter] };
  });
}

export type ChapterPatch = Partial<Pick<Chapter, "text" | "notes" | "status">>;

export function updateChapter(
  workspace: BookStudioWorkspace,
  chapterId: string,
  patch: ChapterPatch
): BookStudioWorkspace {
  return mapActiveBook(workspace, (book) => {
    const index = book.chapters.findIndex((chapter) => chapter.id === chapterId);
    if (index < 0) return book;
    const chapter = book.chapters[index];
    const next: Chapter = {
      ...chapter,
      ...(typeof patch.text === "string" ? { text: editText(patch.text, FIELD_LIMITS.text) } : {}),
      ...(typeof patch.notes === "string" ? { notes: editText(patch.notes, FIELD_LIMITS.notes) } : {}),
      ...(patch.status === "draft" || patch.status === "done" ? { status: patch.status } : {}),
      updatedAt: new Date().toISOString(),
    };
    const chapters = [...book.chapters];
    chapters[index] = next;
    return { ...book, chapters };
  });
}

/* ------------------------------------------------------------------ */
/* Wording check ignore list                                           */
/* ------------------------------------------------------------------ */

export function ignoreWording(
  workspace: BookStudioWorkspace,
  kind: WordingKind,
  text: string
): BookStudioWorkspace {
  const key = normalizeIgnoreEntry(text);
  if (!key) return workspace;
  const field: keyof WordingIgnore = kind === "word" ? "words" : "phrases";
  return mapActiveBook(workspace, (book) => {
    const list = book.wordingIgnore[field];
    if (list.includes(key) || list.length >= WORDING_LIMITS.maxIgnored) return book;
    return { ...book, wordingIgnore: { ...book.wordingIgnore, [field]: [...list, key] } };
  });
}

export function unignoreWording(
  workspace: BookStudioWorkspace,
  kind: WordingKind,
  text: string
): BookStudioWorkspace {
  const key = normalizeIgnoreEntry(text);
  if (!key) return workspace;
  const field: keyof WordingIgnore = kind === "word" ? "words" : "phrases";
  return mapActiveBook(workspace, (book) => {
    const list = book.wordingIgnore[field];
    if (!list.includes(key)) return book;
    return { ...book, wordingIgnore: { ...book.wordingIgnore, [field]: list.filter((item) => item !== key) } };
  });
}

/* ------------------------------------------------------------------ */
/* Workspace parsing                                                   */
/* ------------------------------------------------------------------ */

/** Old (version 1) books kept target words inside each outline card. */
function legacyTargets(outline: unknown): Record<string, number> {
  const targets: Record<string, number> = {};
  if (!Array.isArray(outline)) return targets;
  for (const item of outline.slice(0, MAX_CHAPTERS)) {
    const row = asRecord(item);
    const id = typeof row.id === "string" ? row.id.trim().slice(0, 80) : "";
    const words = clampTargetWords(row.targetWords);
    if (id && words > 0) targets[id] = words;
  }
  return targets;
}

function parseTargets(value: unknown): Record<string, number> {
  const row = asRecord(value);
  const targets: Record<string, number> = {};
  for (const [key, raw] of Object.entries(row).slice(0, MAX_CHAPTERS)) {
    const id = key.trim().slice(0, 80);
    const words = clampTargetWords(raw);
    if (id && words > 0) targets[id] = words;
  }
  return targets;
}

function parseChapters(value: unknown): Chapter[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const chapters: Chapter[] = [];
  for (const item of value.slice(0, MAX_CHAPTERS)) {
    const row = asRecord(item);
    const id = typeof row.id === "string" ? row.id.trim().slice(0, 80) : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    chapters.push({
      id,
      text: loadText(row.text, FIELD_LIMITS.text),
      notes: loadText(row.notes, FIELD_LIMITS.notes),
      status: row.status === "done" ? "done" : "draft",
      updatedAt: typeof row.updatedAt === "string" ? row.updatedAt.slice(0, 40) : "",
    });
  }
  return chapters;
}

function parseWordingIgnore(value: unknown): WordingIgnore {
  const row = asRecord(value);
  return { words: cleanIgnoreList(row.words), phrases: cleanIgnoreList(row.phrases) };
}

function parseBook(value: unknown): Book | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = asRecord(value);
  let id = typeof row.id === "string" ? row.id.trim().slice(0, 80) : "";
  if (!id) id = newId("book");
  return {
    id,
    title: loadLine(row.title, FIELD_LIMITS.title),
    author: loadLine(row.author, FIELD_LIMITS.author),
    genre: loadLine(row.genre, FIELD_LIMITS.genre),
    reader: loadLine(row.reader, FIELD_LIMITS.reader),
    promise: loadLine(row.promise, FIELD_LIMITS.promise),
    chapters: parseChapters(row.chapters),
    targets: { ...legacyTargets(row.outline), ...parseTargets(row.targets) },
    wordingIgnore: parseWordingIgnore(row.wordingIgnore),
    createdAt: typeof row.createdAt === "string" ? row.createdAt.slice(0, 40) : "",
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt.slice(0, 40) : "",
  };
}

export function parseBookStudioWorkspace(raw: string | null): BookStudioWorkspace {
  if (!raw) return emptyBookStudioWorkspace();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyBookStudioWorkspace();
  }
  const data = asRecord(parsed);
  if (!Array.isArray(data.books)) return emptyBookStudioWorkspace();
  if (data.version !== undefined && ![1, 2, BOOK_STUDIO_VERSION].includes(Number(data.version))) {
    return emptyBookStudioWorkspace();
  }
  const used = new Set<string>();
  const books: Book[] = [];
  for (const item of data.books.slice(0, MAX_BOOKS)) {
    const book = parseBook(item);
    if (!book) continue;
    if (used.has(book.id)) book.id = newId("book");
    used.add(book.id);
    books.push(book);
  }
  const wanted = typeof data.activeBookId === "string" ? data.activeBookId : "";
  const activeBookId = books.some((book) => book.id === wanted) ? wanted : books[0]?.id ?? "";
  return { version: BOOK_STUDIO_VERSION, books, activeBookId };
}
