"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Download,
  EyeOff,
  ListChecks,
  ListTree,
  Loader2,
  NotebookPen,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  BOOK_STUDIO_KEY,
  FIELD_LIMITS,
  MAX_BOOKS,
  bookLabel,
  bookStats,
  chapterFor,
  countWords,
  createBook,
  deleteBook,
  emptyBookStudioWorkspace,
  ignoreWording,
  localTodayIso,
  parseBookStudioWorkspace,
  selectBook,
  startChapter,
  unignoreWording,
  updateActiveBook,
  updateChapter,
  updateTargetWords,
  type Book,
  type BookField,
  type BookStudioWorkspace,
  type Chapter,
  type ChapterStatus,
} from "@/lib/book-studio/engine";
import {
  BOOK_BIBLE_KEY,
  bibleForBook,
  deleteBibleForBook,
  emptyBibleWorkspace,
  mergeBibles,
  parseBibleWorkspace,
  type BibleWorkspace,
  type Character,
  type OutlineCard,
} from "@/lib/book-bible/engine";
import { migrateLegacyStudioData } from "@/lib/book-bible/migrate";
import { buildStudioBackup, parseStudioBackup } from "@/lib/book-studio/backup";
import {
  checkWording,
  WORDING_LIMITS,
  type WordingChapter,
  type WordingFlag,
  type WordingKind,
} from "@/lib/book-studio/wording";
import {
  buildBookPdf,
  buildEpub,
  buildMarkdown,
  buildPlainText,
  collectExportChapters,
  createBookExport,
  exportFileName,
  type BookExport,
  type ExportFormat,
} from "@/lib/book-studio/export";
import { ErrorNote, Hint, Input, Segmented, Select, Stat, TextArea, ToolPanel } from "./ui";

type TabId = "outline" | "chapters" | "wording" | "export";

const TABS: { id: TabId; label: string }[] = [
  { id: "outline", label: "Outline" },
  { id: "chapters", label: "Chapters" },
  { id: "wording", label: "Wording check" },
  { id: "export", label: "Export" },
];

const BOOK_FIELDS: { key: BookField; label: string; placeholder: string; max: number }[] = [
  { key: "title", label: "Book title", placeholder: "For example: The Small Bakery Handbook", max: FIELD_LIMITS.title },
  { key: "author", label: "Author name", placeholder: "Your name or pen name", max: FIELD_LIMITS.author },
  { key: "genre", label: "Genre or topic", placeholder: "For example: cozy mystery or baking guide", max: FIELD_LIMITS.genre },
  { key: "reader", label: "Reader", placeholder: "Who is this book for?", max: FIELD_LIMITS.reader },
];

const SMALL_SECONDARY = "btn-secondary !px-4 !py-2 text-[13px]";
const SMALL_DANGER =
  "inline-flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 py-2 text-[13px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none";

function SuccessNote({ text }: { text: string }) {
  return (
    <p
      role="status"
      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] leading-5 text-emerald-800"
    >
      {text}
    </p>
  );
}

function ProgressBar({ value, total }: { value: number; total: number }) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-label="Chapter word target progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
    >
      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${percent}%` }} />
    </div>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copies the bytes into a plain ArrayBuffer view that Blob accepts. */
function bytesToBlob(bytes: Uint8Array, type: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type });
}

const EXPORT_FORMATS: { id: ExportFormat; label: string; extension: string; description: string }[] = [
  {
    id: "markdown",
    label: "Markdown",
    extension: "md",
    description: "Headings and chapter text for writing apps that read Markdown.",
  },
  { id: "text", label: "Plain text", extension: "txt", description: "Simple text with no formatting, for any app." },
  {
    id: "pdf",
    label: "PDF",
    extension: "pdf",
    description: "Print-ready A4 PDF with chapter breaks and page numbers.",
  },
  { id: "epub", label: "EPUB", extension: "epub", description: "An e-book file for e-readers and ebook apps." },
];

function formatDescription(format: (typeof EXPORT_FORMATS)[number], doc: BookExport): string {
  if (format.id === "pdf" && doc.scope === "book") {
    return "Print-ready A4 PDF with a title page, chapter breaks and page numbers.";
  }
  return format.description;
}

function ChapterTextNotice({
  bookId,
  hasCards,
  noCardsTitle,
  noText,
  onShowChapters,
}: {
  bookId: string;
  hasCards: boolean;
  noCardsTitle: string;
  noText: string;
  onShowChapters: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center">
      <p className="text-sm font-medium text-slate-700">{hasCards ? "No chapter text yet." : noCardsTitle}</p>
      <p className="mx-auto mt-1 max-w-lg text-[12px] leading-5 text-slate-500">
        {hasCards
          ? noText
          : "Add chapter cards in the Book Bible Builder first. Then write chapter text in the Chapters tab."}
      </p>
      {hasCards ? (
        <button type="button" className="btn-primary mt-3" onClick={onShowChapters}>
          <NotebookPen className="h-4 w-4" /> Go to Chapters
        </button>
      ) : (
        <Link href={`/tools/book-bible-builder?book=${bookId}`} className="btn-primary mt-3">
          <BookOpen className="h-4 w-4" /> Open Book Bible Builder
        </Link>
      )}
    </div>
  );
}

function ExportPanel({
  book,
  cards,
  onShowChapters,
}: {
  book: Book;
  cards: OutlineCard[];
  onShowChapters: () => void;
}) {
  const chapters = useMemo(() => collectExportChapters(book, cards), [book, cards]);
  const [scopeValue, setScopeValue] = useState("book");
  const [busy, setBusy] = useState<ExportFormat | "">("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const activeScope =
    scopeValue === "book" || chapters.some((chapter) => chapter.id === scopeValue) ? scopeValue : "book";
  const doc = useMemo(() => {
    if (chapters.length === 0) return null;
    return createBookExport(
      book,
      cards,
      activeScope === "book" ? { kind: "book" } : { kind: "chapter", chapterId: activeScope }
    );
  }, [book, cards, chapters, activeScope]);

  const scopeOptions = [
    {
      value: "book",
      label: `Whole book (${chapters.length} ${chapters.length === 1 ? "chapter" : "chapters"})`,
    },
    ...chapters.map((chapter) => ({
      value: chapter.id,
      label: chapter.title ? `${chapter.number}. ${chapter.title}` : `Chapter ${chapter.number}`,
    })),
  ];
  const skipped = cards.length - chapters.length;

  function changeScope(value: string) {
    setScopeValue(value);
    setNotice("");
    setError("");
  }

  async function handleExport(format: ExportFormat) {
    if (!doc || busy) return;
    setBusy(format);
    setNotice("");
    setError("");
    try {
      const fileName = exportFileName(doc, format);
      if (format === "markdown") {
        downloadBlob(new Blob([buildMarkdown(doc)], { type: "text/markdown;charset=utf-8" }), fileName);
      } else if (format === "text") {
        downloadBlob(new Blob([buildPlainText(doc)], { type: "text/plain;charset=utf-8" }), fileName);
      } else if (format === "pdf") {
        downloadBlob(bytesToBlob(await buildBookPdf(doc), "application/pdf"), fileName);
      } else {
        downloadBlob(bytesToBlob(await buildEpub(doc), "application/epub+zip"), fileName);
      }
      setNotice(`Downloaded ${fileName}.`);
    } catch {
      setError("Could not build that file. Try again or choose another format.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <ToolPanel>
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Download className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Export</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Download your book or one chapter as Markdown, plain text, a print-ready PDF or an EPUB file. Every
                file is built in this browser.
              </p>
            </div>
          </div>

          {chapters.length === 0 ? (
            <ChapterTextNotice
              bookId={book.id}
              hasCards={cards.length > 0}
              noCardsTitle="Nothing to export yet."
              noText="Write a chapter in the Chapters tab first. Export uses chapter text in the order of your Book Bible outline."
              onShowChapters={onShowChapters}
            />
          ) : (
            <>
              <Select
                label="What to export"
                value={activeScope}
                onChange={(event) => changeScope(event.target.value)}
                options={scopeOptions}
              />
              {doc && (
                <p
                  role="status"
                  className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[12px] leading-5 text-slate-600"
                >
                  {doc.scope === "book"
                    ? `Ready to export the whole book: ${doc.chapters.length} ${doc.chapters.length === 1 ? "chapter" : "chapters"}, ${doc.words.toLocaleString("en-US")} ${doc.words === 1 ? "word" : "words"}.`
                    : `Ready to export one chapter: ${doc.chapters[0].heading}, ${doc.words.toLocaleString("en-US")} ${doc.words === 1 ? "word" : "words"}.`}
                  {doc.scope === "book" && skipped > 0
                    ? ` ${skipped} ${skipped === 1 ? "outline card has" : "outline cards have"} no chapter text and ${skipped === 1 ? "is" : "are"} skipped.`
                    : ""}
                </p>
              )}
              <div role="group" aria-label="Export formats" className="grid gap-2.5 sm:grid-cols-2">
                {EXPORT_FORMATS.map((format) => {
                  const isBusy = busy === format.id;
                  return (
                    <button
                      key={format.id}
                      type="button"
                      data-format={format.id}
                      aria-label={`Download ${format.label} file`}
                      disabled={Boolean(busy)}
                      onClick={() => handleExport(format.id)}
                      className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-brand-300 hover:bg-brand-50/40 focus-visible:ring-4 focus-visible:ring-brand-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{format.label}</span>
                        <span className="text-[11px] text-slate-400">.{format.extension}</span>
                      </span>
                      <span className="mt-1 block text-[12px] leading-5 text-slate-500">
                        {doc ? formatDescription(format, doc) : format.description}
                      </span>
                      <span className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-700">
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        {isBusy ? "Building file…" : "Download"}
                      </span>
                    </button>
                  );
                })}
              </div>
              <Hint>
                Only chapter text is exported. Notes, targets and Book Bible details stay in Book Studio. Chapters without
                text are skipped.
              </Hint>
              {error && <ErrorNote message={error} />}
              {notice && <SuccessNote text={notice} />}
            </>
          )}
        </div>
      </ToolPanel>
    </div>
  );
}

function WordingFlagCard({
  flag,
  labelFor,
  onIgnore,
  onOpenMatch,
}: {
  flag: WordingFlag;
  labelFor: (chapterId: string) => string;
  onIgnore: (kind: WordingKind, text: string) => void;
  onOpenMatch: (chapterId: string, start: number, end: number) => void;
}) {
  const chapterCount = flag.chapterIds.length;
  return (
    <article
      aria-label={`Repeated ${flag.kind} ${flag.text}`}
      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold break-words text-slate-900">{flag.text}</p>
          <p className="mt-0.5 text-[12px] text-slate-500">
            {flag.count} {flag.count === 1 ? "time" : "times"} in {chapterCount}{" "}
            {chapterCount === 1 ? "chapter" : "chapters"}
          </p>
        </div>
        <button
          type="button"
          className={SMALL_SECONDARY}
          onClick={() => onIgnore(flag.kind, flag.key)}
          aria-label={`Ignore ${flag.text}`}
        >
          <EyeOff className="h-4 w-4" /> Ignore
        </button>
      </div>
      <ul
        aria-label={`Matches for ${flag.text}`}
        className="mt-2.5 space-y-1 border-t border-slate-200 pt-2.5"
      >
        {flag.matches.map((match, index) => (
          <li key={`${match.chapterId}-${match.start}`}>
            <button
              type="button"
              onClick={() => onOpenMatch(match.chapterId, match.start, match.end)}
              aria-label={`Open match ${index + 1} for ${flag.text} in ${labelFor(match.chapterId)}`}
              className="group flex w-full items-start gap-1.5 rounded-lg px-1.5 py-1 text-left text-[12px] leading-5 text-slate-600 transition hover:bg-white hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-200 focus-visible:outline-none"
            >
              <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
              <span className="min-w-0">
                <span className="font-medium text-brand-700 underline-offset-2 group-hover:underline">
                  {labelFor(match.chapterId)}
                </span>
                <span className="text-slate-500"> — {match.snippet}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {flag.count > flag.matches.length && (
        <p className="mt-1.5 text-[11px] text-slate-400">First {flag.matches.length} matches shown.</p>
      )}
    </article>
  );
}

function WordingPanel({
  book,
  cards,
  characters,
  onIgnore,
  onUnignore,
  onOpenMatch,
  onShowChapters,
}: {
  book: Book;
  cards: OutlineCard[];
  characters: Character[];
  onIgnore: (kind: WordingKind, text: string) => void;
  onUnignore: (kind: WordingKind, text: string) => void;
  onOpenMatch: (chapterId: string, start: number, end: number) => void;
  onShowChapters: () => void;
}) {
  const report = useMemo(() => {
    const byId = new Map(book.chapters.map((chapter) => [chapter.id, chapter]));
    const chapters: WordingChapter[] = [];
    for (const card of cards) {
      const chapter = byId.get(card.id);
      if (chapter && chapter.text.trim()) chapters.push({ id: card.id, text: chapter.text });
    }
    const excludeWords = characters.map((character) => character.name).filter((name) => name.trim());
    return checkWording(chapters, { ignore: book.wordingIgnore, excludeWords });
  }, [book.chapters, book.wordingIgnore, cards, characters]);

  const cardLabels = useMemo(() => {
    const labels = new Map<string, string>();
    cards.forEach((card, index) => {
      const title = card.title.trim();
      labels.set(card.id, `Chapter ${index + 1}${title ? ` · ${title}` : ""}`);
    });
    return labels;
  }, [cards]);
  const labelFor = (chapterId: string) => cardLabels.get(chapterId) ?? "Chapter";

  const ignoredWords = book.wordingIgnore.words;
  const ignoredPhrases = book.wordingIgnore.phrases;
  const ignoredTotal = ignoredWords.length + ignoredPhrases.length;
  const flagged = report.words.length + report.phrases.length;
  const hasText = report.chaptersChecked > 0;
  const limits = WORDING_LIMITS;

  return (
    <div className="space-y-4">
      <ToolPanel>
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <ListChecks className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Whole-book wording check</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Checks every chapter in your Book Bible outline for words and phrases that repeat. Choose a match to
                open it in the chapter editor. Ignore a word or phrase to hide it from this check.
              </p>
            </div>
          </div>

          {!hasText ? (
            <ChapterTextNotice
              bookId={book.id}
              hasCards={cards.length > 0}
              noCardsTitle="Nothing to check yet."
              noText="Write a chapter in the Chapters tab. The check looks at every chapter with text and flags words and phrases that repeat."
              onShowChapters={onShowChapters}
            />
          ) : (
            <div className="space-y-2.5">
              <p className="text-[12px] leading-5 text-slate-500">
                Scanned {report.chaptersChecked} {report.chaptersChecked === 1 ? "chapter" : "chapters"} with text (
                {report.wordsChecked.toLocaleString("en-US")} {report.wordsChecked === 1 ? "word" : "words"}). A word
                is flagged when it appears {limits.minWordCount} or more times. A phrase of {limits.phraseMinWords} to{" "}
                {limits.phraseMaxWords} words is flagged when it appears {limits.minPhraseCount} or more times. Common
                short words and character names from your Book Bible are skipped.
              </p>
              {flagged === 0 && ignoredTotal === 0 && <SuccessNote text="No repeated words or phrases found." />}
              {flagged === 0 && ignoredTotal > 0 && (
                <SuccessNote
                  text={`Nothing flagged. ${ignoredTotal} ignored ${ignoredTotal === 1 ? "item is" : "items are"} hidden from this check.`}
                />
              )}
            </div>
          )}
        </div>
      </ToolPanel>

      {hasText && flagged > 0 && (
        <ToolPanel>
          <div className="space-y-5">
            {[
              { id: "words", label: "Repeated words", flags: report.words },
              { id: "phrases", label: "Repeated phrases", flags: report.phrases },
            ]
              .filter((section) => section.flags.length > 0)
              .map((section, index) => (
                <section
                  key={section.id}
                  aria-label={section.label}
                  className={`space-y-3 ${index > 0 ? "border-t border-slate-200 pt-5" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold tracking-tight text-slate-900">{section.label}</h3>
                    <span className="text-[11px] text-slate-400">
                      {section.flags.length} {section.flags.length === 1 ? "flag" : "flags"}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {section.flags.map((flag) => (
                      <WordingFlagCard
                        key={flag.key}
                        flag={flag}
                        labelFor={labelFor}
                        onIgnore={onIgnore}
                        onOpenMatch={onOpenMatch}
                      />
                    ))}
                  </div>
                </section>
              ))}
          </div>
        </ToolPanel>
      )}

      {hasText && ignoredTotal > 0 && (
        <ToolPanel>
          <div className="space-y-3">
            <div>
              <h3 className="text-base font-semibold tracking-tight text-slate-900">Ignored words and phrases</h3>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                These stay hidden from the wording check for this book. Choose Check again to put one back.
              </p>
            </div>
            <ul aria-label="Ignored wording items" className="space-y-2">
              {ignoredWords.map((text) => (
                <IgnoredWordingRow key={`word-${text}`} kind="word" text={text} onUnignore={onUnignore} />
              ))}
              {ignoredPhrases.map((text) => (
                <IgnoredWordingRow key={`phrase-${text}`} kind="phrase" text={text} onUnignore={onUnignore} />
              ))}
            </ul>
          </div>
        </ToolPanel>
      )}
    </div>
  );
}

function IgnoredWordingRow({
  kind,
  text,
  onUnignore,
}: {
  kind: WordingKind;
  text: string;
  onUnignore: (kind: WordingKind, text: string) => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2">
      <p className="flex min-w-0 items-center gap-2 text-[13px] text-slate-700">
        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200">
          {kind === "word" ? "Word" : "Phrase"}
        </span>
        <span className="break-words">{text}</span>
      </p>
      <button
        type="button"
        className={SMALL_SECONDARY}
        onClick={() => onUnignore(kind, text)}
        aria-label={`Check ${text} again`}
      >
        <RotateCcw className="h-4 w-4" /> Check again
      </button>
    </li>
  );
}

export default function BookStudio() {
  const [workspace, setWorkspace] = useState<BookStudioWorkspace | null>(null);
  const [bibleWorkspace, setBibleWorkspace] = useState<BibleWorkspace | null>(null);
  const [saveError, setSaveError] = useState("");
  const [tab, setTab] = useState<TabId>("outline");
  const [panel, setPanel] = useState<"new" | "delete" | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [bookError, setBookError] = useState("");
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState("");
  const [jumpRequest, setJumpRequest] = useState<{ start: number; end: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeBookUrlId = workspace?.activeBookId ?? "";

  useEffect(() => {
    let studio: BookStudioWorkspace;
    let bible: BibleWorkspace;
    try {
      const migrated = migrateLegacyStudioData(
        localStorage.getItem(BOOK_STUDIO_KEY),
        localStorage.getItem(BOOK_BIBLE_KEY)
      );
      studio = migrated.studio;
      bible = migrated.bible;
      if (migrated.bibleChanged) {
        try {
          localStorage.setItem(BOOK_BIBLE_KEY, JSON.stringify(bible));
        } catch {
          // The Book Bible Builder saves its own data when it next opens.
        }
      }
      const wanted = new URLSearchParams(window.location.search).get("book");
      if (wanted && studio.books.some((book) => book.id === wanted)) studio = selectBook(studio, wanted);
    } catch {
      studio = emptyBookStudioWorkspace();
      bible = emptyBibleWorkspace();
    }
    setWorkspace(studio);
    setBibleWorkspace(bible);
  }, []);

  useEffect(() => {
    if (!workspace) return;
    try {
      localStorage.setItem(BOOK_STUDIO_KEY, JSON.stringify(workspace));
      setSaveError("");
    } catch {
      setSaveError("This browser could not save your changes. Download a backup before you close this tab.");
    }
  }, [workspace]);

  /* Keep the URL on the chosen book so a reload or shared link opens the same book. */
  useEffect(() => {
    if (!activeBookUrlId) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("book") === activeBookUrlId) return;
    url.searchParams.set("book", activeBookUrlId);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [activeBookUrlId]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === BOOK_BIBLE_KEY) setBibleWorkspace(parseBibleWorkspace(event.newValue));
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  /* Select a wording match in the chapter editor once the Chapters tab is on screen. */
  useEffect(() => {
    if (!jumpRequest || tab !== "chapters") return;
    const field = document.getElementById("book-studio-chapter-text");
    if (!(field instanceof HTMLTextAreaElement)) return;
    const max = field.value.length;
    const start = Math.max(0, Math.min(jumpRequest.start, max));
    const end = Math.max(start, Math.min(jumpRequest.end, max));
    field.focus({ preventScroll: true });
    field.setSelectionRange(start, end);
    field.scrollIntoView({ block: "center", behavior: "smooth" });
    setJumpRequest(null);
  }, [jumpRequest, tab]);

  if (!workspace || !bibleWorkspace) {
    return (
      <ToolPanel>
        <p className="text-sm text-slate-500">Loading your saved books…</p>
      </ToolPanel>
    );
  }

  const bibleState = bibleWorkspace;
  const activeBook =
    workspace.books.find((book) => book.id === workspace.activeBookId) ?? workspace.books[0] ?? null;
  const activeBible = activeBook ? bibleForBook(bibleState, activeBook.id) : undefined;
  const outlineCards = activeBible?.outline ?? [];
  const stats = activeBook ? bookStats(activeBook, outlineCards) : null;
  const activeCardId = outlineCards.find((card) => card.id === selectedChapterId)?.id ?? outlineCards[0]?.id ?? "";
  const activeCardIndex = outlineCards.findIndex((card) => card.id === activeCardId);
  const activeCard = activeCardIndex >= 0 ? outlineCards[activeCardIndex] : null;
  const activeChapter = activeBook && activeCard ? chapterFor(activeBook, activeCard.id) : undefined;
  const activeTarget = activeBook && activeCard ? activeBook.targets[activeCard.id] ?? 0 : 0;
  const activeWords = activeChapter ? countWords(activeChapter.text) : 0;
  const povCharacter =
    activeCard && activeBible && activeCard.pov.trim()
      ? activeBible.characters.find(
          (character) => character.name.trim().toLowerCase() === activeCard.pov.trim().toLowerCase()
        )
      : undefined;

  function outlineForBook(bookId: string) {
    return bibleForBook(bibleState, bookId)?.outline ?? [];
  }

  function update(action: (current: BookStudioWorkspace) => BookStudioWorkspace) {
    setWorkspace((current) => (current ? action(current) : current));
  }

  function chooseBook(bookId: string) {
    update((current) => selectBook(current, bookId));
    setSelectedChapterId("");
    setPanel(null);
    setBookError("");
  }

  function openNewBookForm() {
    setPanel((current) => (current === "new" ? null : "new"));
    setNewTitle("");
    setBookError("");
  }

  function createBookSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;
    if (workspace.books.length >= MAX_BOOKS) {
      setBookError(`You can keep up to ${MAX_BOOKS} books in this browser. Delete a book first.`);
      return;
    }
    const title = newTitle.trim();
    if (!title) {
      setBookError("Add a book title to create the book.");
      return;
    }
    setWorkspace(createBook(workspace, { title }));
    setNewTitle("");
    setPanel(null);
    setBookError("");
    setNotice(null);
    setSelectedChapterId("");
    setTab("outline");
  }

  function confirmDeleteBook() {
    if (!activeBook) return;
    const title = bookLabel(activeBook);
    update((current) => deleteBook(current, activeBook.id));
    const nextBibles = deleteBibleForBook(bibleState, activeBook.id);
    if (nextBibles !== bibleState) {
      setBibleWorkspace(nextBibles);
      try {
        localStorage.setItem(BOOK_BIBLE_KEY, JSON.stringify(nextBibles));
      } catch {
        setSaveError("This browser could not remove the Book Bible for that book.");
      }
    }
    setPanel(null);
    setBookError("");
    setSelectedChapterId("");
    setNotice({ kind: "success", text: `Deleted “${title}”, its Book Bible and chapter text from this browser.` });
  }

  function downloadBackup() {
    if (!workspace) return;
    const filename = `book-studio-backup-${localTodayIso()}.json`;
    downloadBlob(
      new Blob([buildStudioBackup(workspace, bibleState)], { type: "application/json;charset=utf-8" }),
      filename
    );
    setPanel(null);
    setBookError("");
    setNotice({ kind: "success", text: `Backup file downloaded: ${filename}. It has your books and Book Bibles.` });
  }

  async function restoreBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setPanel(null);
    setBookError("");
    setNotice(null);
    let raw = "";
    try {
      raw = await file.text();
    } catch {
      setNotice({ kind: "error", text: "Could not read that file. Try again." });
      return;
    }
    const result = parseStudioBackup(raw);
    if (!result.ok) {
      setNotice({ kind: "error", text: result.error });
      return;
    }
    setWorkspace(result.workspace);
    const mergedBibles = mergeBibles(bibleState, result.bibles);
    if (mergedBibles !== bibleState) {
      setBibleWorkspace(mergedBibles);
      try {
        localStorage.setItem(BOOK_BIBLE_KEY, JSON.stringify(mergedBibles));
      } catch {
        setSaveError("This browser could not save the restored Book Bibles. Try again.");
      }
    }
    setSelectedChapterId("");
    setTab("outline");
    const count = result.workspace.books.length;
    setNotice({
      kind: "success",
      text:
        count === 0
          ? `Backup restored from ${file.name}. The backup has no books, so the book list is empty.`
          : `Backup restored from ${file.name}. ${count === 1 ? "1 book replaces" : `${count} books replace`} the book list in this browser.`,
    });
  }

  function editBookField(field: BookField, value: string) {
    const patch: Partial<Record<BookField, string>> = {};
    patch[field] = value;
    update((current) => updateActiveBook(current, patch));
  }

  function setTarget(cardId: string, value: number) {
    update((current) => updateTargetWords(current, cardId, value));
  }

  function writeChapter(cardId: string) {
    update((current) => startChapter(current, cardId));
    setSelectedChapterId(cardId);
    setTab("chapters");
  }

  function editChapter(chapterId: string, patch: Partial<Pick<Chapter, "text" | "notes" | "status">>) {
    update((current) => updateChapter(current, chapterId, patch));
  }

  function handleIgnoreWording(kind: WordingKind, text: string) {
    update((current) => ignoreWording(current, kind, text));
  }

  function handleUnignoreWording(kind: WordingKind, text: string) {
    update((current) => unignoreWording(current, kind, text));
  }

  function openWordingMatch(chapterId: string, start: number, end: number) {
    setSelectedChapterId(chapterId);
    setJumpRequest({ start, end });
    setTab("chapters");
  }

  return (
    <div className="space-y-4">
      <section aria-label="Books and backup" className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
        <div className="space-y-3">
          <div className="min-w-0">
            <p role="status" aria-live="polite" className="flex items-center gap-2 text-[13px] font-medium text-slate-800">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${saveError ? "bg-rose-500" : "bg-emerald-500"}`}
              />
              {saveError ? "Not saved in this browser" : "Saved in this browser"}
            </p>
            <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
              Your books, chapter drafts and target words save in this browser. The outline, characters and world come
              from the Book Bible Builder. Download a backup for an extra copy.
            </p>
          </div>

          {workspace.books.length > 0 && (
            <div role="group" aria-label="Your books" className="flex flex-wrap gap-2">
              {workspace.books.map((book) => {
                const isActive = activeBook?.id === book.id;
                const words = bookStats(book, outlineForBook(book.id)).words;
                return (
                  <button
                    key={book.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => chooseBook(book.id)}
                    className={`inline-flex max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-[13px] transition ${
                      isActive
                        ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="max-w-[220px] truncate font-medium">{bookLabel(book)}</span>
                    <span className={`text-[11px] ${isActive ? "text-slate-300" : "text-slate-400"}`}>
                      {words} {words === 1 ? "word" : "words"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {activeBook && (
              <>
                <button type="button" className={SMALL_SECONDARY} onClick={openNewBookForm}>
                  {panel === "new" ? <Plus className="h-4 w-4 rotate-45" /> : <Plus className="h-4 w-4" />}
                  {panel === "new" ? "Close new book" : "New book"}
                </button>
                <button
                  type="button"
                  className={SMALL_DANGER}
                  onClick={() => {
                    setPanel((current) => (current === "delete" ? null : "delete"));
                    setBookError("");
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete book
                </button>
              </>
            )}
            <button type="button" className={SMALL_SECONDARY} onClick={downloadBackup}>
              <Download className="h-4 w-4" /> Download backup
            </button>
            <button type="button" className={SMALL_SECONDARY} onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" /> Restore backup
            </button>
            <input
              ref={fileInputRef}
              id="book-studio-backup-file"
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={restoreBackup}
              aria-label="Choose a Book Studio backup file"
            />
          </div>

          {(panel === "new" || !activeBook) && (
            <form onSubmit={createBookSubmit} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <Input
                  label="Book title"
                  value={newTitle}
                  onChange={(event) => {
                    setNewTitle(event.target.value);
                    setBookError("");
                  }}
                  placeholder="For example: The Small Bakery Handbook"
                  maxLength={FIELD_LIMITS.title}
                />
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary">
                    <Plus className="h-4 w-4" /> Create book
                  </button>
                  {activeBook && (
                    <button
                      type="button"
                      className={SMALL_SECONDARY}
                      onClick={() => {
                        setPanel(null);
                        setNewTitle("");
                        setBookError("");
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
              <Hint>
                Each book keeps its own details, chapter drafts and target words. You can keep up to {MAX_BOOKS} books
                in this browser.
              </Hint>
            </form>
          )}

          {panel === "delete" && activeBook && (
            <div
              role="group"
              aria-label="Confirm delete book"
              className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] leading-5 text-amber-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="min-w-0 flex-1">
                Delete “{bookLabel(activeBook)}”? This removes its details, Book Bible, outline cards and all chapter
                text. You cannot undo this.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={confirmDeleteBook}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-[13px] font-semibold text-white shadow-xs transition hover:bg-rose-700 focus-visible:ring-4 focus-visible:ring-rose-200 focus-visible:outline-none"
                >
                  <Trash2 className="h-4 w-4" /> Yes, delete book
                </button>
                <button type="button" className={SMALL_SECONDARY} onClick={() => setPanel(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {bookError && <ErrorNote message={bookError} />}
          {saveError && <ErrorNote message={saveError} />}
          {notice &&
            (notice.kind === "success" ? <SuccessNote text={notice.text} /> : <ErrorNote message={notice.text} />)}

          {activeBook && stats && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Outline cards" value={stats.cards} />
              <Stat label="Chapters started" value={`${stats.started} · ${stats.done} done`} />
              <Stat label="Words written" value={stats.words.toLocaleString("en-US")} />
              <Stat
                label="Word target"
                value={stats.targetWords > 0 ? stats.targetWords.toLocaleString("en-US") : "No target yet"}
              />
            </div>
          )}
        </div>
      </section>

      {!activeBook ? (
        <ToolPanel>
          <div className="mx-auto max-w-xl space-y-3 py-2 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <BookOpen className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Start your first book</h2>
            <p className="text-sm leading-6 text-slate-500">
              Name your book in the form above. Then create a Book Bible for its outline, characters and world, and
              write each chapter in the Chapters tab. Everything saves in this browser as you work.
            </p>
          </div>
        </ToolPanel>
      ) : (
        <>
          <nav
            aria-label="Book Studio sections"
            className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5"
          >
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? "page" : undefined}
                onClick={() => setTab(item.id)}
                className={`rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                  tab === item.id
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {tab === "outline" && (
            <div className="space-y-4">
              <ToolPanel>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-lg font-semibold tracking-tight text-slate-900">Book details</h2>
                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        The title, author and main idea for this book. These details stay with the book.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {BOOK_FIELDS.map((field) => (
                      <Input
                        key={field.key}
                        label={field.label}
                        value={activeBook[field.key]}
                        onChange={(event) => editBookField(field.key, event.target.value)}
                        placeholder={field.placeholder}
                        maxLength={field.max}
                      />
                    ))}
                    <div className="sm:col-span-2">
                      <TextArea
                        label="Promise"
                        value={activeBook.promise}
                        onChange={(event) => editBookField("promise", event.target.value)}
                        rows={2}
                        maxLength={FIELD_LIMITS.promise}
                        placeholder="What will the reader get from this book?"
                        hint="One or two lines about the change the reader will see."
                      />
                    </div>
                  </div>
                </div>
              </ToolPanel>

              <ToolPanel>
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                        <ListTree className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold tracking-tight text-slate-900">Outline</h2>
                        <p className="mt-1 text-sm leading-6 text-slate-500">
                          This outline comes from your Book Bible. Edit chapter cards there; Book Studio reads them
                          here. Target words and chapter drafts stay in Book Studio.
                        </p>
                      </div>
                    </div>
                    {activeBible && (
                      <Link
                        href={`/tools/book-bible-builder?book=${activeBook.id}`}
                        className="btn-secondary !px-4 !py-2 text-[13px]"
                      >
                        <BookOpen className="h-4 w-4" /> Edit in Book Bible Builder
                      </Link>
                    )}
                  </div>

                  {!activeBible ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center">
                      <p className="text-sm font-medium text-slate-700">No Book Bible yet.</p>
                      <p className="mx-auto mt-1 max-w-lg text-[12px] leading-5 text-slate-500">
                        The Book Bible Builder holds this book&apos;s characters, world and chapter outline. Create a
                        Book Bible to plan your chapters; Book Studio reads the outline here.
                      </p>
                      <Link
                        href={`/tools/book-bible-builder?book=${activeBook.id}`}
                        className="btn-primary mt-3"
                      >
                        <BookOpen className="h-4 w-4" /> Create a Book Bible
                      </Link>
                    </div>
                  ) : outlineCards.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center">
                      <p className="text-sm font-medium text-slate-700">Your Book Bible has no chapters yet.</p>
                      <p className="mx-auto mt-1 max-w-lg text-[12px] leading-5 text-slate-500">
                        Open the Book Bible Builder and add chapter cards. Each card becomes a chapter you can write
                        here.
                      </p>
                      <Link
                        href={`/tools/book-bible-builder?book=${activeBook.id}`}
                        className="btn-primary mt-3"
                      >
                        <BookOpen className="h-4 w-4" /> Open Book Bible Builder
                      </Link>
                    </div>
                  ) : (
                    <ol className="space-y-3">
                      {outlineCards.map((card, index) => {
                        const chapter = chapterFor(activeBook, card.id);
                        const words = chapter ? countWords(chapter.text) : 0;
                        const target = activeBook.targets[card.id] ?? 0;
                        const progress =
                          target > 0
                            ? `${words.toLocaleString("en-US")} of ${target.toLocaleString("en-US")} words`
                            : `${words.toLocaleString("en-US")} ${words === 1 ? "word" : "words"}`;
                        return (
                          <li key={card.id}>
                            <article className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-700">
                                    {index + 1}
                                  </span>
                                  <h3 className="truncate text-sm font-semibold text-slate-900">
                                    {card.title.trim() || `Untitled chapter ${index + 1}`}
                                  </h3>
                                </div>
                                <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold tracking-wide text-slate-500 uppercase ring-1 ring-slate-200">
                                  From Book Bible
                                </span>
                              </div>

                              <p className="text-[12px] leading-5 text-slate-500">
                                {card.pov.trim() ? `POV: ${card.pov.trim()}` : "No point-of-view character set"}
                                {" · "}
                                {card.place.trim() ? `Place: ${card.place.trim()}` : "No main place set"}
                              </p>

                              {card.summary.trim() && (
                                <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] leading-5 text-slate-600">
                                  <span className="font-medium text-slate-700">Summary:</span> {card.summary.trim()}
                                </p>
                              )}

                              <div className="grid gap-3 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-end">
                                <Input
                                  label="Target words"
                                  type="number"
                                  min={0}
                                  max={FIELD_LIMITS.targetWords}
                                  step={100}
                                  value={target === 0 ? "" : String(target)}
                                  onChange={(event) =>
                                    setTarget(card.id, event.target.value === "" ? 0 : Number(event.target.value))
                                  }
                                  placeholder="0"
                                />
                                <p className="text-[12px] leading-5 text-slate-500 sm:pb-2.5">
                                  Target words save in Book Studio. To change the title, summary, POV or place, edit the
                                  card in your Book Bible.
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                                <p className="text-[12px] text-slate-500">
                                  {chapter
                                    ? `${progress} · ${chapter.status === "done" ? "Done" : "Draft"}`
                                    : "Not started yet"}
                                </p>
                                <button
                                  type="button"
                                  className={`${chapter ? "btn-secondary" : "btn-primary"} !px-4 !py-2 text-[13px]`}
                                  onClick={() => writeChapter(card.id)}
                                >
                                  <NotebookPen className="h-4 w-4" /> {chapter ? "Open chapter" : "Write chapter"}
                                </button>
                              </div>
                            </article>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              </ToolPanel>
            </div>
          )}

          {tab === "chapters" && (
            <>
              {outlineCards.length === 0 ? (
                <ToolPanel>
                  <div className="mx-auto max-w-xl space-y-3 py-2 text-center">
                    <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                      <NotebookPen className="h-6 w-6" />
                    </span>
                    <h2 className="text-lg font-semibold tracking-tight text-slate-900">Nothing to write yet</h2>
                    <p className="text-sm leading-6 text-slate-500">
                      {activeBible
                        ? "Add chapter cards in the Book Bible Builder first. Each card opens here as a chapter to write."
                        : "Create a Book Bible and add chapter cards first. Each card opens here as a chapter to write."}
                    </p>
                    <Link
                      href={`/tools/book-bible-builder?book=${activeBook.id}`}
                      className="btn-primary"
                    >
                      <BookOpen className="h-4 w-4" />{" "}
                      {activeBible ? "Open Book Bible Builder" : "Create a Book Bible"}
                    </Link>
                  </div>
                </ToolPanel>
              ) : (
                <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
                  <section aria-label="Chapter list" className="card h-fit overflow-hidden">
                    <div className="space-y-3 p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold tracking-tight text-slate-900">Chapters</h2>
                        <span className="text-[11px] text-slate-400">
                          {stats ? `${stats.started} started · ${stats.done} done` : ""}
                        </span>
                      </div>
                      <ul className="space-y-1.5">
                        {outlineCards.map((card, index) => {
                          const chapter = chapterFor(activeBook, card.id);
                          const words = chapter ? countWords(chapter.text) : 0;
                          const target = activeBook.targets[card.id] ?? 0;
                          const isActive = card.id === activeCardId;
                          return (
                            <li key={card.id}>
                              <button
                                type="button"
                                onClick={() => setSelectedChapterId(card.id)}
                                aria-current={isActive ? "true" : undefined}
                                className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                                  isActive
                                    ? "border-brand-300 bg-brand-50/60 ring-2 ring-brand-100"
                                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span
                                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${
                                      isActive ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"
                                    }`}
                                  >
                                    {index + 1}
                                  </span>
                                  <span
                                    className={`min-w-0 flex-1 truncate text-[13px] font-medium ${
                                      isActive ? "text-slate-900" : "text-slate-700"
                                    }`}
                                  >
                                    {card.title.trim() || "Untitled chapter"}
                                  </span>
                                  {chapter?.status === "done" && (
                                    <Check className="h-4 w-4 shrink-0 text-emerald-500" aria-label="Chapter done" />
                                  )}
                                </span>
                                <span className="mt-1 block pl-7 text-[11px] text-slate-400">
                                  {chapter
                                    ? `${words.toLocaleString("en-US")} ${words === 1 ? "word" : "words"}${
                                        target > 0 ? ` of ${target.toLocaleString("en-US")}` : ""
                                      } · ${chapter.status === "done" ? "Done" : "Draft"}`
                                    : "Not started"}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </section>

                  <ToolPanel>
                    {activeCard ? (
                      <div className="space-y-4">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                            <NotebookPen className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900">
                              {activeCard.title.trim() || `Untitled chapter ${activeCardIndex + 1}`}
                            </h2>
                            <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
                              Chapter {activeCardIndex + 1} of {outlineCards.length}
                              {activeCard.pov.trim() ? ` · POV: ${activeCard.pov.trim()}` : ""}
                              {activeCard.place.trim() ? ` · ${activeCard.place.trim()}` : ""}
                            </p>
                          </div>
                        </div>

                        {(activeCard.summary.trim() || povCharacter) && (
                          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[12px] leading-5 text-slate-600">
                            <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                              From your Book Bible
                            </p>
                            {activeCard.summary.trim() && (
                              <p>
                                <span className="font-medium text-slate-700">Summary:</span> {activeCard.summary.trim()}
                              </p>
                            )}
                            {activeCard.place.trim() && (
                              <p>
                                <span className="font-medium text-slate-700">Place:</span> {activeCard.place.trim()}
                              </p>
                            )}
                            {povCharacter && (
                              <div>
                                <p className="font-medium text-slate-700">
                                  POV character: {povCharacter.name.trim() || "Unnamed character"}
                                  {povCharacter.role.trim() ? ` · ${povCharacter.role.trim()}` : ""}
                                </p>
                                {povCharacter.traits.trim() && (
                                  <p className="whitespace-pre-line">
                                    <span className="font-medium text-slate-700">Traits and look:</span>{" "}
                                    {povCharacter.traits.trim()}
                                  </p>
                                )}
                                {povCharacter.voice.trim() && (
                                  <p className="whitespace-pre-line">
                                    <span className="font-medium text-slate-700">Voice:</span>{" "}
                                    {povCharacter.voice.trim()}
                                  </p>
                                )}
                                {povCharacter.arc.trim() && (
                                  <p className="whitespace-pre-line">
                                    <span className="font-medium text-slate-700">Goal and change:</span>{" "}
                                    {povCharacter.arc.trim()}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {!activeChapter ? (
                          <div className="space-y-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center">
                            <p className="text-sm font-medium text-slate-700">This chapter has not been started.</p>
                            <p className="mx-auto max-w-md text-[12px] leading-5 text-slate-500">
                              Start it here. The title, summary, point-of-view character and place come from your Book
                              Bible outline card.
                            </p>
                            <button type="button" className="btn-primary" onClick={() => writeChapter(activeCard.id)}>
                              <NotebookPen className="h-4 w-4" /> Start writing this chapter
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-end justify-between gap-3">
                              <div>
                                <p className="label">Chapter status</p>
                                <Segmented
                                  label="Chapter status"
                                  options={[
                                    { value: "draft", label: "Draft" },
                                    { value: "done", label: "Done" },
                                  ]}
                                  value={activeChapter.status}
                                  onChange={(value) =>
                                    editChapter(activeCard.id, { status: value as ChapterStatus })
                                  }
                                />
                              </div>
                              <div className="flex items-end gap-4">
                                <div className="w-[128px]">
                                  <Input
                                    label="Target words"
                                    type="number"
                                    min={0}
                                    max={FIELD_LIMITS.targetWords}
                                    step={100}
                                    value={activeTarget === 0 ? "" : String(activeTarget)}
                                    onChange={(event) =>
                                      setTarget(
                                        activeCard.id,
                                        event.target.value === "" ? 0 : Number(event.target.value)
                                      )
                                    }
                                    placeholder="0"
                                  />
                                </div>
                                <div className="pb-0.5 text-right">
                                  <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
                                    Words
                                  </p>
                                  <p className="mt-1 text-sm font-semibold text-slate-900">
                                    {activeWords.toLocaleString("en-US")}
                                    {activeTarget > 0 ? ` / ${activeTarget.toLocaleString("en-US")}` : ""}
                                  </p>
                                </div>
                              </div>
                            </div>
                            {activeTarget > 0 && (
                              <ProgressBar value={Math.min(activeWords, activeTarget)} total={activeTarget} />
                            )}
                            <TextArea
                              id="book-studio-chapter-text"
                              label="Chapter text"
                              value={activeChapter.text}
                              onChange={(event) => editChapter(activeCard.id, { text: event.target.value })}
                              rows={16}
                              maxLength={FIELD_LIMITS.text}
                              placeholder="Write the chapter here…"
                              hint="Your text saves in this browser as you type."
                              className="min-h-[300px]"
                            />
                            <TextArea
                              label="Notes for this chapter"
                              value={activeChapter.notes}
                              onChange={(event) => editChapter(activeCard.id, { notes: event.target.value })}
                              rows={3}
                              maxLength={FIELD_LIMITS.notes}
                              placeholder="Scene notes, facts to check, or ideas for the next draft."
                              hint="Notes stay with this chapter. They do not count toward the word count."
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3 text-center">
                        <p className="text-sm font-medium text-slate-700">Choose a chapter from the list.</p>
                        <p className="text-[12px] leading-5 text-slate-500">
                          If the list is empty, add chapter cards in the Book Bible Builder first.
                        </p>
                        <Link
                          href={`/tools/book-bible-builder?book=${activeBook.id}`}
                          className={SMALL_SECONDARY}
                        >
                          <BookOpen className="h-4 w-4" /> Open Book Bible Builder
                        </Link>
                      </div>
                    )}
                  </ToolPanel>
                </div>
              )}
            </>
          )}

          {tab === "wording" && (
            <WordingPanel
              book={activeBook}
              cards={outlineCards}
              characters={activeBible?.characters ?? []}
              onIgnore={handleIgnoreWording}
              onUnignore={handleUnignoreWording}
              onOpenMatch={openWordingMatch}
              onShowChapters={() => setTab("chapters")}
            />
          )}

          {tab === "export" && (
            <ExportPanel
              key={activeBook.id}
              book={activeBook}
              cards={outlineCards}
              onShowChapters={() => setTab("chapters")}
            />
          )}
        </>
      )}
    </div>
  );
}
