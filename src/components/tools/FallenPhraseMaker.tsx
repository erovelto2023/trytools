"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { ErrorNote, Hint, Input, Segmented, Select, TextArea, Toggle, ToolPanel } from "./ui";
import PagePreview from "./wordsearch/PagePreview";
import {
  BORDERS,
  FALLEN_PACKS,
  FONTS,
  MAX_COLUMNS,
  MAX_PHRASE_LENGTH,
  MIN_COLUMNS,
  PAGE_PRESETS,
  PALETTES,
  PATTERNS,
  defaultDesign,
  defaultColumns,
  defaultFallenSpec,
  longestWord,
  normalizeFallenPhrase,
  paletteFor,
  type FallenPack,
} from "@/lib/fallen/presets";
import { generateFallen, largestPile } from "@/lib/fallen/generator";
import { fallenLayout } from "@/lib/fallen/layout";
import { fallenBookToPdfPages } from "@/lib/fallen/book";
import type {
  FallenBookPage,
  FallenBookPageKind,
  FallenBookSpec,
  FallenSpec,
  SavedFallenBook,
  SavedFallenList,
  SavedFallenPuzzle,
} from "@/lib/fallen/types";
import type { DecorativePattern, DesignSpec } from "@/lib/word-search/types";
import { downloadPdf, type PdfPage } from "@/lib/word-search/pdf";
import { imageFileToDataUrl } from "@/lib/word-search/media";

const DRAFT_KEY = "trytools-fallen-draft-v1";
const WORD_SEARCH_INSTRUCTIONS = "Find each word in the grid. Words can run across, down and diagonally.";
const PREVIOUS_INSTRUCTIONS =
  "The letters fell straight down into the piles beneath each column. Put every letter back in the right row to rebuild the phrase.";
const DEFAULT_INSTRUCTIONS =
  "The black squares are the spaces between words. The letters have fallen into the piles beneath each column — put every letter back in the right row to rebuild the phrase.";

type Tab = "puzzle" | "phrases" | "design" | "book";

type Draft = {
  spec: FallenSpec;
  design: DesignSpec;
  book: FallenBookSpec;
};

type Library = { name: string; phrases: string[] };

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function fileBase(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "fallen-phrase";
}

function blankPage(kind: FallenBookPageKind, pattern: DecorativePattern = "mandala"): FallenBookPage {
  return { id: uid(), kind, title: "", subtitle: "", note: "", pattern };
}

const PAGE_LABELS: Record<FallenBookPageKind, string> = {
  cover: "Cover",
  title: "Title page",
  toc: "Contents",
  puzzle: "Puzzle",
  solution: "Solution",
  decorate: "Decorative page",
  blank: "Blank",
};

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5">
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
          aria-label={label}
        />
        <span className="text-[12px] text-slate-500">{value}</span>
      </div>
    </div>
  );
}

export default function FallenPhraseMaker() {
  const [spec, setSpec] = useState<FallenSpec>(() => defaultFallenSpec(FALLEN_PACKS[0].phrases[0]));
  const [design, setDesign] = useState<DesignSpec>(() => ({
    ...defaultDesign(),
    instructionsText: DEFAULT_INSTRUCTIONS,
  }));
  const [book, setBook] = useState<FallenBookSpec>({
    title: "My Fallen Phrase Book",
    subtitle: "",
    author: "",
    pages: [],
  });

  const [tab, setTab] = useState<Tab>("puzzle");
  const [view, setView] = useState<"puzzle" | "solution">("puzzle");
  const [includeSolution, setIncludeSolution] = useState(true);
  const [previewBookPageId, setPreviewBookPageId] = useState<string | null>(null);
  const [library, setLibrary] = useState<Library | null>({
    name: FALLEN_PACKS[0].name,
    phrases: FALLEN_PACKS[0].phrases,
  });

  const [lists, setLists] = useState<SavedFallenList[]>([]);
  const [savedPuzzles, setSavedPuzzles] = useState<SavedFallenPuzzle[]>([]);
  const [savedBooks, setSavedBooks] = useState<SavedFallenBook[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState<{ message: string; kind: "ok" | "error" | "info" }>({
    message: "",
    kind: "info",
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [listName, setListName] = useState("");
  const [newPattern, setNewPattern] = useState<DecorativePattern>("mandala");
  const [savedBookId, setSavedBookId] = useState<string | null>(null);
  const statusTimer = useRef<number | null>(null);
  const hydrated = useRef(false);

  const puzzle = useMemo(() => generateFallen(spec), [spec]);
  const layout = useMemo(
    () => fallenLayout(puzzle, design, spec.title, spec.subtitle),
    [puzzle, design, spec.title, spec.subtitle]
  );

  const bookPages = useMemo(() => fallenBookToPdfPages(book), [book]);
  const selectedBookPage = book.pages.find((page) => page.id === previewBookPageId) ?? null;
  const previewPage: PdfPage = useMemo(() => {
    if (tab === "book" && previewBookPageId) {
      const index = book.pages.findIndex((page) => page.id === previewBookPageId);
      if (index >= 0 && bookPages[index]) return bookPages[index];
    }
    return { kind: view === "solution" ? "fallenSolution" : "fallenPuzzle", puzzle };
  }, [tab, previewBookPageId, book, bookPages, view, puzzle]);

  const colours = paletteFor(design.palette);
  const maxReveal = Math.max(0, puzzle.letterCount - 1);
  const tallest = largestPile(puzzle);
  const phraseTooShort = puzzle.phrase.length > 0 && puzzle.phrase.length < 20;
  const phraseEmpty = puzzle.phrase.length === 0;
  const requestedColumns = Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, Math.round(spec.columns) || MIN_COLUMNS));
  const widened = puzzle.columns > requestedColumns;
  const longest = longestWord(spec.phrase);

  function flash(message: string, kind: "ok" | "error" | "info" = "ok") {
    setStatus({ message, kind });
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus({ message: "", kind }), 6000);
  }

  function patchSpec(patch: Partial<FallenSpec>) {
    setSpec((current) => ({ ...current, ...patch }));
  }

  function patchDesign(patch: Partial<DesignSpec>) {
    setDesign((current) => ({ ...current, ...patch }));
  }

  useEffect(() => {
    let restored = false;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Draft;
        if (draft.spec) {
          const phrase = normalizeFallenPhrase(draft.spec.phrase ?? "");
          // Drafts saved with the old narrow auto-width are widened to the new
          // short-board default; a width the user picked by hand is kept.
          const legacyAutoWidth = Math.min(16, Math.max(MIN_COLUMNS, Math.ceil(Math.max(1, phrase.length) / 7)));
          const savedColumns = Math.round(draft.spec.columns) || 0;
          setSpec({
            ...defaultFallenSpec(phrase),
            ...draft.spec,
            phrase,
            columns: Math.min(
              MAX_COLUMNS,
              Math.max(MIN_COLUMNS, savedColumns === legacyAutoWidth ? defaultColumns(phrase) : savedColumns)
            ),
          });
        }
        if (draft.design) {
          setDesign({
            ...defaultDesign(),
            ...draft.design,
            instructionsText:
              draft.design.instructionsText === WORD_SEARCH_INSTRUCTIONS ||
              draft.design.instructionsText === PREVIOUS_INSTRUCTIONS
                ? DEFAULT_INSTRUCTIONS
                : draft.design.instructionsText,
          });
        }
        if (draft.book) setBook({ ...draft.book, pages: draft.book.pages ?? [] });
        restored = true;
      }
    } catch {
      // A corrupt draft is not worth interrupting the tool for.
    } finally {
      hydrated.current = true;
    }

    if (!restored) {
      setSpec((current) => ({ ...current, seed: Math.floor(Math.random() * 1_000_000) }));
    }
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ spec, design, book }));
      } catch {
        // Drafts are a convenience; images can make them too large.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [spec, design, book]);

  async function refreshSaves() {
    try {
      const [listsResponse, puzzlesResponse, booksResponse] = await Promise.all([
        fetch("/api/fallen/lists"),
        fetch("/api/fallen/puzzles"),
        fetch("/api/fallen/books"),
      ]);
      if (listsResponse.status === 401) {
        setSignedIn(false);
        return;
      }
      const [listsData, puzzlesData, booksData] = await Promise.all([
        listsResponse.json(),
        puzzlesResponse.json(),
        booksResponse.json(),
      ]);
      setSignedIn(true);
      setLists(listsData.lists ?? []);
      setSavedPuzzles(puzzlesData.puzzles ?? []);
      setSavedBooks(booksData.books ?? []);
    } catch {
      // A failed refresh should not interrupt the studio.
    }
  }

  useEffect(() => {
    void refreshSaves();
  }, []);

  async function saveList() {
    if (!spec.phrase.trim()) {
      flash("Add a phrase before saving.", "info");
      return;
    }
    setBusy("save-list");
    try {
      const response = await fetch("/api/fallen/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: listName || spec.title, phrases: [spec.phrase] }),
      });
      if (response.status === 401) {
        setSignedIn(false);
        flash("Create a free account to save phrase lists.", "info");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save that list.");
      setListName("");
      await refreshSaves();
      flash("Phrase list saved.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not save that list.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function deleteList(id: string) {
    try {
      const response = await fetch(`/api/fallen/lists/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete that list.");
      await refreshSaves();
      flash("Phrase list deleted.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete that list.", "error");
    }
  }

  async function savePuzzle() {
    if (!spec.phrase.trim()) {
      flash("Add a phrase before saving.", "info");
      return;
    }
    setBusy("save-puzzle");
    try {
      const response = await fetch("/api/fallen/puzzles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: spec.title, spec, design }),
      });
      if (response.status === 401) {
        setSignedIn(false);
        flash("Create a free account to save puzzles.", "info");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save that puzzle.");
      await refreshSaves();
      flash("Puzzle saved to your library.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not save that puzzle.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function loadPuzzle(id: string) {
    setBusy(`load-puzzle-${id}`);
    try {
      const response = await fetch(`/api/fallen/puzzles/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that puzzle.");
      const saved = data.puzzle as { spec: FallenSpec; design?: DesignSpec; title?: string };
      if (saved.spec) {
        const phrase = normalizeFallenPhrase(saved.spec.phrase ?? "");
        setSpec({
          ...defaultFallenSpec(phrase),
          ...saved.spec,
          phrase,
          title: saved.title ?? saved.spec.title,
        });
      }
      if (saved.design) setDesign({ ...defaultDesign(), ...saved.design });
      setTab("puzzle");
      flash("Puzzle loaded.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not open that puzzle.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function deletePuzzle(id: string) {
    try {
      const response = await fetch(`/api/fallen/puzzles/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete that puzzle.");
      await refreshSaves();
      flash("Puzzle deleted.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete that puzzle.", "error");
    }
  }

  async function downloadCurrent() {
    if (puzzle.letterCount === 0) {
      flash("Add a phrase first — there is no billboard to print yet.", "info");
      return;
    }
    setBusy("pdf");
    try {
      const pages: PdfPage[] = [{ kind: "fallenPuzzle", puzzle }];
      if (includeSolution) pages.push({ kind: "fallenSolution", puzzle });
      await downloadPdf({ design, pages, title: spec.title, fileName: `${fileBase(spec.title)}.pdf` });
      flash(`PDF downloaded — ${pages.length} page${pages.length === 1 ? "" : "s"}.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  function loadPhrase(phrase: string) {
    const clean = normalizeFallenPhrase(phrase);
    patchSpec({ phrase: clean, columns: defaultColumns(clean) });
    flash("Phrase loaded.", "ok");
  }

  function loadPack(pack: FallenPack) {
    setLibrary({ name: pack.name, phrases: pack.phrases });
    loadPhrase(pack.phrases[0]);
  }

  function hasPartner(page: FallenBookPage) {
    return Boolean(page.pairId && book.pages.some((candidate) => candidate.id !== page.id && candidate.pairId === page.pairId));
  }

  function addBookPage(kind: FallenBookPageKind) {
    if (kind === "puzzle") {
      const pairId = uid();
      const puzzlePage = blankPage("puzzle", newPattern);
      puzzlePage.pairId = pairId;
      puzzlePage.title = spec.title;
      puzzlePage.subtitle = spec.subtitle;
      const snapshot = { title: spec.title, subtitle: spec.subtitle, spec };
      puzzlePage.puzzle = snapshot;
      const solutionPage: FallenBookPage = {
        ...blankPage("solution", newPattern),
        pairId,
        title: spec.title,
        subtitle: spec.subtitle,
        puzzle: snapshot,
      };
      setBook((current) => ({ ...current, pages: [...current.pages, puzzlePage, solutionPage] }));
      setPreviewBookPageId(puzzlePage.id);
      flash("Added a puzzle page and its matching solution.", "ok");
      return;
    }

    const page = blankPage(kind, newPattern);
    if (kind === "cover") {
      page.title = book.title;
      page.subtitle = book.subtitle;
    }
    if (kind === "title") {
      page.title = book.title;
      page.subtitle = "Fallen Phrase Puzzles";
    }
    if (kind === "solution") {
      page.title = spec.title;
      page.subtitle = spec.subtitle;
      page.puzzle = { title: spec.title, subtitle: spec.subtitle, spec };
    }
    if (kind === "toc") page.title = "Contents";
    if (kind === "decorate") page.title = "Coloring page";
    setBook((current) => ({ ...current, pages: [...current.pages, page] }));
    setPreviewBookPageId(page.id);
    flash(`Added a ${PAGE_LABELS[kind].toLowerCase()} page.`, "ok");
  }

  function addSolutionFor(id: string) {
    const index = book.pages.findIndex((page) => page.id === id);
    if (index < 0) return;
    const source = book.pages[index];
    const pairId = source.pairId ?? uid();
    const solutionPage: FallenBookPage = {
      ...blankPage("solution", newPattern),
      pairId,
      title: source.title,
      subtitle: source.subtitle,
      puzzle: source.puzzle,
    };
    const pages = book.pages.map((page) => (page.id === id ? { ...page, pairId } : page));
    pages.splice(index + 1, 0, solutionPage);
    setBook({ ...book, pages });
    setPreviewBookPageId(solutionPage.id);
    flash("Added the matching solution page.", "ok");
  }

  function movePage(index: number, delta: number) {
    setBook((current) => {
      const pages = [...current.pages];
      const page = pages[index];
      if (!page) return current;

      const partnerIndex = page.pairId
        ? pages.findIndex((candidate, candidateIndex) => candidateIndex !== index && candidate.pairId === page.pairId)
        : -1;

      if (partnerIndex === -1) {
        const target = index + delta;
        if (target < 0 || target >= pages.length) return current;
        [pages[index], pages[target]] = [pages[target], pages[index]];
        return { ...current, pages };
      }

      const anchor = Math.min(index, partnerIndex);
      const end = Math.max(index, partnerIndex);
      if ((delta < 0 && anchor === 0) || (delta > 0 && end === pages.length - 1)) return current;

      const block = [pages[anchor], pages[end]];
      const rest = pages.filter((_, candidateIndex) => candidateIndex !== anchor && candidateIndex !== end);
      const insertAt = delta < 0 ? anchor - 1 : Math.min(rest.length, end);
      rest.splice(Math.max(0, insertAt), 0, ...block);
      return { ...current, pages: rest };
    });
  }

  function updatePage(id: string, patch: Partial<FallenBookPage>) {
    setBook((current) => {
      const source = current.pages.find((page) => page.id === id);
      if (!source) return current;
      const pairId = source.pairId;

      const pages = current.pages.map((page) => {
        const isSource = page.id === id;
        const isPartner = Boolean(pairId) && !isSource && page.pairId === pairId;
        if (!isSource && !(isPartner && patch.title !== undefined)) return page;

        const title = patch.title !== undefined ? patch.title : page.title;
        const next: FallenBookPage = isSource ? { ...page, ...patch } : { ...page, title };
        if (patch.title !== undefined && next.puzzle) {
          next.puzzle = { ...next.puzzle, title, spec: { ...next.puzzle.spec, title } };
        }
        return next;
      });

      return { ...current, pages };
    });
  }

  function removePage(id: string) {
    setBook((current) => {
      const removed = current.pages.find((page) => page.id === id);
      const pages = current.pages
        .filter((page) => page.id !== id)
        .map((page) => (removed?.pairId && page.pairId === removed.pairId ? { ...page, pairId: undefined } : page));
      return { ...current, pages };
    });
    setPreviewBookPageId((current) => (current === id ? null : current));
  }

  async function downloadBook() {
    if (book.pages.length === 0) {
      flash("Add at least one page to the book first.", "info");
      return;
    }
    setBusy("book-pdf");
    try {
      const pages = fallenBookToPdfPages(book);
      await downloadPdf({ design, pages, title: book.title, fileName: `${fileBase(book.title)}.pdf` });
      flash(`Book PDF downloaded — ${pages.length} pages.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the book PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function saveBook() {
    if (book.pages.length === 0) {
      flash("Add at least one page before saving.", "info");
      return;
    }
    setBusy("save-book");
    try {
      const response = await fetch(savedBookId ? `/api/fallen/books/${savedBookId}` : "/api/fallen/books", {
        method: savedBookId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: book.title, book, design }),
      });
      if (response.status === 401) {
        setSignedIn(false);
        flash("Create a free account to save books.", "info");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save that book.");
      if (data.book?.id) setSavedBookId(String(data.book.id));
      await refreshSaves();
      flash("Book saved to your library.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not save that book.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function loadBook(id: string) {
    setBusy(`load-book-${id}`);
    try {
      const response = await fetch(`/api/fallen/books/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that book.");
      if (data.book?.book) {
        const loaded = data.book.book as FallenBookSpec;
        setBook({ ...loaded, pages: loaded.pages ?? [] });
      }
      if (data.book?.design) setDesign({ ...defaultDesign(), ...data.book.design });
      setSavedBookId(String(data.book.id));
      setTab("book");
      flash("Book loaded.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not open that book.", "error");
    } finally {
      setBusy(null);
    }
  }

  function exportBook() {
    const payload = JSON.stringify({ app: "trytools-fallen-phrase", version: 1, book, design }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileBase(book.title || "fallen-phrase-book")}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    flash("Book exported — keep the .json as your backup.", "ok");
  }

  async function importBook(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { book?: FallenBookSpec; design?: DesignSpec };
      if (!parsed.book || !Array.isArray(parsed.book.pages)) {
        throw new Error("That file is not a TryTools fallen phrase book.");
      }
      setBook({ ...parsed.book, pages: parsed.book.pages });
      if (parsed.design) setDesign({ ...defaultDesign(), ...parsed.design });
      setSavedBookId(null);
      setPreviewBookPageId(parsed.book.pages[0]?.id ?? null);
      setTab("book");
      flash(`Imported ${parsed.book.pages.length} pages.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not read that file.", "error");
    }
  }

  async function pickImage(file: File | undefined, apply: (dataUrl: string) => void) {
    if (!file) return;
    setBusy("image");
    try {
      apply(await imageFileToDataUrl(file));
      flash("Image added.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not read that image.", "error");
    } finally {
      setBusy(null);
    }
  }

  const tabButton = (id: Tab, label: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setTab(id)}
      className={`rounded-xl px-3.5 py-2 text-[13px] font-medium transition ${
        tab === id ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-5">
      <ToolPanel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Fallen Phrase Maker</h1>
            <p className="mt-1 text-sm text-slate-500">
              The phrase&apos;s letters drop down each column. Solvers put every fallen letter back in the right row.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void downloadCurrent()} disabled={busy === "pdf"} className="btn-primary">
              {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download PDF
            </button>
            <button type="button" onClick={() => void savePuzzle()} disabled={busy === "save-puzzle"} className="btn-secondary">
              {busy === "save-puzzle" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save puzzle
            </button>
            <button
              type="button"
              onClick={() => patchSpec({ seed: Math.floor(Math.random() * 1_000_000) })}
              className="btn-secondary"
            >
              <RefreshCw className="h-4 w-4" /> Reshuffle letters
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={includeSolution}
              onChange={(event) => setIncludeSolution(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Include solution page
          </label>
          <span>
            {puzzle.letterCount} letters · {puzzle.columns} columns × {puzzle.rows} rows ·{" "}
            {puzzle.revealed.length} hint{puzzle.revealed.length === 1 ? "" : "s"}
          </span>
          <span>{PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}</span>
        </div>

        {status.message ? (
          <div className="mt-3">
            {status.kind === "error" ? (
              <ErrorNote message={status.message} />
            ) : (
              <p
                className={`rounded-xl px-3.5 py-2.5 text-[12px] ${
                  status.kind === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"
                }`}
              >
                {status.message}
              </p>
            )}
          </div>
        ) : null}
      </ToolPanel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5">
            {tabButton("puzzle", "Billboard")}
            {tabButton("phrases", "Phrases")}
            {tabButton("design", "Design")}
            {tabButton("book", "Book")}
          </div>

          <div className="card p-5">
            {tab === "puzzle" && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Puzzle title" value={spec.title} onChange={(event) => patchSpec({ title: event.target.value })} />
                  <Input
                    label="Subtitle"
                    value={spec.subtitle}
                    onChange={(event) => patchSpec({ subtitle: event.target.value })}
                    placeholder="A classroom warm-up"
                  />
                </div>

                <TextArea
                  label="Hidden phrase"
                  rows={4}
                  value={spec.phrase}
                  onChange={(event) => patchSpec({ phrase: event.target.value.toUpperCase() })}
                  onBlur={() => patchSpec({ phrase: normalizeFallenPhrase(spec.phrase) })}
                  placeholder="THE JOURNEY OF A THOUSAND MILES BEGINS WITH A SINGLE STEP"
                />
                <Hint>
                  {spec.phrase.length} of {MAX_PHRASE_LENGTH} characters. Words always stay whole — the billboard
                  wraps between words, never inside one. Spaces print as black squares and punctuation is given.
                </Hint>

                {phraseEmpty ? (
                  <p className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
                    Add a phrase to build the billboard, or load one from the Phrases tab.
                  </p>
                ) : phraseTooShort ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">
                    This phrase is short, so the billboard will be small — 40 or more characters makes a better puzzle.
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    label="Columns"
                    type="number"
                    min={MIN_COLUMNS}
                    max={MAX_COLUMNS}
                    value={spec.columns}
                    onChange={(event) =>
                      patchSpec({
                        columns: Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, Number(event.target.value) || MIN_COLUMNS)),
                      })
                    }
                  />
                  <Input
                    label="Hint letters"
                    type="number"
                    min={0}
                    max={maxReveal}
                    value={spec.reveal}
                    onChange={(event) =>
                      patchSpec({ reveal: Math.min(maxReveal, Math.max(0, Number(event.target.value) || 0)) })
                    }
                    hint={`0–${maxReveal} pre-filled`}
                  />
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => patchSpec({ columns: defaultColumns(spec.phrase) })}
                      className="btn-secondary w-full !py-2.5 text-[12px]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Auto width
                    </button>
                  </div>
                </div>

                {widened ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">
                    The billboard is {puzzle.columns} columns wide so “{spec.phrase.split(" ").find((word) => word.length === longest)}”
                    stays on one row — words are never split in half.
                  </p>
                ) : null}

                {longest > MAX_COLUMNS ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">
                    “{spec.phrase.split(" ").find((word) => word.length === longest)}” is longer than the {MAX_COLUMNS}-column
                    maximum, so it has to wrap. Shorten it to keep every word whole.
                  </p>
                ) : null}

                <div className="grid gap-2 sm:grid-cols-2">
                  <Toggle
                    label="Print instructions"
                    checked={design.showInstructions}
                    onChange={(value) => patchDesign({ showInstructions: value })}
                  />
                  <Toggle label="Page numbers" checked={design.pageNumbers} onChange={(value) => patchDesign({ pageNumbers: value })} />
                </div>

                {design.showInstructions ? (
                  <TextArea
                    rows={2}
                    value={design.instructionsText}
                    onChange={(event) => patchDesign({ instructionsText: event.target.value })}
                  />
                ) : null}

                <div>
                  <div className="flex items-center justify-between">
                    <p className="label">Saved puzzles</p>
                    {!signedIn && (
                      <a href="/login?next=/tools/fallen-phrase-maker" className="text-[11px] font-semibold text-brand-600 hover:underline">
                        Sign in to save
                      </a>
                    )}
                  </div>
                  {savedPuzzles.length === 0 ? (
                    <Hint>Nothing saved yet. Build a puzzle and press “Save puzzle”.</Hint>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {savedPuzzles.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset"
                        >
                          <span className="min-w-0 flex-1 truncate text-[12px] text-slate-700">{item.title}</span>
                          <button
                            type="button"
                            onClick={() => void loadPuzzle(item.id)}
                            className="text-[11px] font-semibold text-brand-600 hover:underline"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => void deletePuzzle(item.id)}
                            className="text-slate-400 transition hover:text-rose-600"
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {tab === "phrases" && (
              <div className="space-y-4">
                <div>
                  <p className="label">Phrase packs</p>
                  <div className="flex flex-wrap gap-1.5">
                    {FALLEN_PACKS.map((pack) => (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => loadPack(pack)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          library?.name === pack.name
                            ? "border-brand-300 bg-brand-50 text-brand-700"
                            : "border-slate-200 text-slate-500 hover:border-slate-300"
                        }`}
                      >
                        {pack.name}
                      </button>
                    ))}
                  </div>
                </div>

                {library ? (
                  <div>
                    <p className="label">{library.name} phrases</p>
                    <ul className="mt-1 space-y-1.5">
                      {library.phrases.map((phrase) => (
                        <li key={phrase}>
                          <button
                            type="button"
                            onClick={() => loadPhrase(phrase)}
                            className={`w-full rounded-lg px-2.5 py-1.5 text-left text-[11px] leading-5 ring-1 ring-inset transition ${
                              puzzle.phrase === normalizeFallenPhrase(phrase)
                                ? "bg-brand-50 text-brand-700 ring-brand-200"
                                : "bg-white text-slate-600 ring-slate-200 hover:ring-slate-300"
                            }`}
                          >
                            {phrase}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Input
                    label="Save current phrase as"
                    value={listName}
                    onChange={(event) => setListName(event.target.value)}
                    placeholder={spec.title}
                  />
                  <div className="flex items-end">
                    <button type="button" onClick={() => void saveList()} disabled={busy === "save-list"} className="btn-secondary w-full">
                      {busy === "save-list" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Save list
                    </button>
                  </div>
                </div>

                <div>
                  <p className="label">Saved phrase lists</p>
                  {lists.length === 0 ? (
                    <Hint>No saved phrase lists yet.</Hint>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {lists.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset"
                        >
                          <span className="min-w-0 flex-1 truncate text-[12px] text-slate-700">
                            {item.name} · {item.phrases?.length ?? 0}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setLibrary({ name: item.name, phrases: item.phrases ?? [] });
                              if (item.phrases?.[0]) loadPhrase(item.phrases[0]);
                            }}
                            className="text-[11px] font-semibold text-brand-600 hover:underline"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteList(item.id)}
                            className="text-slate-400 transition hover:text-rose-600"
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {tab === "design" && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Page size"
                    value={design.pagePreset}
                    options={PAGE_PRESETS.map((preset) => ({ value: preset.id, label: preset.label }))}
                    onChange={(event) => patchDesign({ pagePreset: event.target.value as DesignSpec["pagePreset"] })}
                  />
                  <Select
                    label="Accent palette"
                    value={design.palette}
                    options={(Object.keys(PALETTES) as Array<keyof typeof PALETTES>).map((value) => ({
                      value,
                      label: PALETTES[value].label,
                    }))}
                    onChange={(event) => patchDesign({ palette: event.target.value as DesignSpec["palette"] })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Border"
                    value={design.border}
                    options={BORDERS.map((border) => ({ value: border.value, label: border.label }))}
                    onChange={(event) => patchDesign({ border: event.target.value as DesignSpec["border"] })}
                  />
                  <Select
                    label="Font"
                    value={design.font}
                    options={FONTS.map((font) => ({ value: font.value, label: font.label }))}
                    onChange={(event) => patchDesign({ font: event.target.value as DesignSpec["font"] })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ColorField label="Title colour" value={design.titleColor} onChange={(value) => patchDesign({ titleColor: value })} />
                  <ColorField label="Letter colour" value={design.gridColor} onChange={(value) => patchDesign({ gridColor: value })} />
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <Toggle label="Landscape" checked={design.landscape} onChange={(value) => patchDesign({ landscape: value })} />
                  <Toggle label="Page numbers" checked={design.pageNumbers} onChange={(value) => patchDesign({ pageNumbers: value })} />
                  <Toggle
                    label="Print instructions"
                    checked={design.showInstructions}
                    onChange={(value) => patchDesign({ showInstructions: value })}
                  />
                </div>

                <div>
                  <label className="label">Title scale</label>
                  <input
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.05}
                    value={design.titleScale}
                    onChange={(event) => patchDesign({ titleScale: Number(event.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Footer text"
                    value={design.footerText}
                    onChange={(event) => patchDesign({ footerText: event.target.value })}
                    placeholder="Printed with TryTools"
                  />
                  <ColorField label="Background" value={design.background} onChange={(value) => patchDesign({ background: value })} />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">Header image</label>
                    <label className="btn-secondary w-full cursor-pointer">
                      <ImagePlus className="h-4 w-4" /> {design.headerImage ? "Replace header" : "Add header image"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          void pickImage(file, (dataUrl) => patchDesign({ headerImage: dataUrl }));
                        }}
                      />
                    </label>
                    {design.headerImage ? (
                      <button
                        type="button"
                        onClick={() => patchDesign({ headerImage: "" })}
                        className="mt-1 text-[11px] text-slate-400 hover:text-rose-600"
                      >
                        Remove header
                      </button>
                    ) : null}
                  </div>
                  <Input
                    label="Header height (in)"
                    type="number"
                    min={0.5}
                    max={2.2}
                    step={0.1}
                    value={design.headerImageHeight}
                    onChange={(event) => patchDesign({ headerImageHeight: Number(event.target.value) || 1 })}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Watermark text"
                    value={design.watermarkText}
                    onChange={(event) => patchDesign({ watermarkText: event.target.value })}
                    placeholder="SAMPLE"
                  />
                  <div>
                    <label className="label">Watermark opacity</label>
                    <input
                      type="range"
                      min={0.03}
                      max={0.5}
                      step={0.01}
                      value={design.watermarkOpacity}
                      onChange={(event) => patchDesign({ watermarkOpacity: Number(event.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <p className="label">Background image</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="btn-secondary !py-2 text-[12px]">
                      <ImagePlus className="h-3.5 w-3.5" /> Upload background
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          void pickImage(file, (dataUrl) => patchDesign({ backgroundImage: dataUrl }));
                        }}
                      />
                    </label>
                    {design.backgroundImage ? (
                      <>
                        <button type="button" onClick={() => patchDesign({ backgroundImage: "" })} className="chip">
                          <X className="h-3 w-3" /> Remove
                        </button>
                        <label className="flex items-center gap-2 text-[11px] text-slate-500">
                          Opacity
                          <input
                            type="range"
                            min={0.03}
                            max={0.6}
                            step={0.01}
                            value={design.backgroundImageOpacity}
                            onChange={(event) => patchDesign({ backgroundImageOpacity: Number(event.target.value) })}
                          />
                        </label>
                      </>
                    ) : (
                      <Hint>Optional — sits behind the billboard.</Hint>
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "book" && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Book title" value={book.title} onChange={(event) => setBook((current) => ({ ...current, title: event.target.value }))} />
                  <Input
                    label="Subtitle"
                    value={book.subtitle}
                    onChange={(event) => setBook((current) => ({ ...current, subtitle: event.target.value }))}
                    placeholder="30 fallen phrase puzzles"
                  />
                </div>
                <Input
                  label="Author / imprint"
                  value={book.author}
                  onChange={(event) => setBook((current) => ({ ...current, author: event.target.value }))}
                  placeholder="Your name"
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="label">Add pages</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(["cover", "title", "toc", "puzzle", "decorate", "blank"] as FallenBookPageKind[]).map((kind) => (
                        <button key={kind} type="button" onClick={() => addBookPage(kind)} className="chip">
                          <Plus className="h-3 w-3" /> {kind === "puzzle" ? "Puzzle + solution" : PAGE_LABELS[kind]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Select
                    label="Decorative pattern"
                    value={newPattern}
                    options={PATTERNS.map((pattern) => ({ value: pattern.value, label: pattern.label }))}
                    onChange={(event) => setNewPattern(event.target.value as DecorativePattern)}
                  />
                </div>

                {book.pages.length > 0 ? (
                  <ul className="space-y-1.5">
                    {book.pages.map((page, index) => (
                      <li
                        key={page.id}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 ring-1 ring-inset ${
                          previewBookPageId === page.id ? "bg-brand-50 ring-brand-200" : "bg-white ring-slate-200"
                        }`}
                      >
                        <button type="button" onClick={() => setPreviewBookPageId(page.id)} className="min-w-0 flex-1 text-left">
                          <span className="block truncate text-[12px] font-medium text-slate-700">
                            {page.title || PAGE_LABELS[page.kind]}
                          </span>
                          <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                            {PAGE_LABELS[page.kind]}
                            {page.pairId && hasPartner(page) ? " · linked" : ""} · page {index + 1}
                          </span>
                        </button>
                        {page.kind === "puzzle" && !hasPartner(page) ? (
                          <button
                            type="button"
                            onClick={() => addSolutionFor(page.id)}
                            className="shrink-0 rounded-full border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-brand-600 transition hover:border-brand-300"
                            aria-label="Add matching solution page"
                          >
                            + Solution
                          </button>
                        ) : null}
                        <button type="button" onClick={() => movePage(index, -1)} className="text-slate-400 hover:text-slate-700" aria-label="Move up">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => movePage(index, 1)} className="text-slate-400 hover:text-slate-700" aria-label="Move down">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => removePage(page.id)} className="text-slate-400 hover:text-rose-600" aria-label="Remove page">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Hint>
                    “Puzzle + solution” adds both pages in one click. Renaming or moving either one keeps the pair
                    together.
                  </Hint>
                )}

                {selectedBookPage ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      label={`${PAGE_LABELS[selectedBookPage.kind]} title`}
                      value={selectedBookPage.title}
                      onChange={(event) => updatePage(selectedBookPage.id, { title: event.target.value })}
                    />
                    <Input
                      label="Page note"
                      value={selectedBookPage.note}
                      onChange={(event) => updatePage(selectedBookPage.id, { note: event.target.value })}
                      placeholder="Optional line under the title"
                    />
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void downloadBook()} disabled={busy === "book-pdf"} className="btn-primary !py-2 text-[12px]">
                    {busy === "book-pdf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    Download book PDF
                  </button>
                  <button type="button" onClick={() => void saveBook()} disabled={busy === "save-book"} className="btn-secondary !py-2 text-[12px]">
                    {busy === "save-book" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BookOpen className="h-3.5 w-3.5" />}
                    {savedBookId ? "Update saved book" : "Save book"}
                  </button>
                  <button type="button" onClick={exportBook} className="btn-secondary !py-2 text-[12px]">
                    <Download className="h-3.5 w-3.5" /> Export .json
                  </button>
                  <label className="btn-secondary cursor-pointer !py-2 text-[12px]">
                    <FileText className="h-3.5 w-3.5" /> Import .json
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        void importBook(file);
                      }}
                    />
                  </label>
                </div>

                <div>
                  <p className="label">Saved books</p>
                  {savedBooks.length === 0 ? (
                    <Hint>No saved books yet.</Hint>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {savedBooks.map((item) => (
                        <li key={item.id} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset">
                          <span className="min-w-0 flex-1 truncate text-[12px] text-slate-700">
                            {item.title} · {item.pages ?? 0} pages
                          </span>
                          <button
                            type="button"
                            onClick={() => void loadBook(item.id)}
                            className="text-[11px] font-semibold text-brand-600 hover:underline"
                          >
                            Open
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <Segmented
                options={[
                  { value: "puzzle", label: "Puzzle" },
                  { value: "solution", label: "Solution" },
                ]}
                value={view}
                onChange={(value) => setView(value as "puzzle" | "solution")}
              />
              <span className="text-[11px] uppercase tracking-wide text-slate-400">Print preview</span>
            </div>
            <div className="mx-auto max-w-[430px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <PagePreview design={design} page={previewPage} />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Letters</p>
                <p className="font-semibold text-slate-700">{puzzle.letterCount}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Billboard</p>
                <p className="font-semibold text-slate-700">
                  {puzzle.columns}×{puzzle.rows}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Hints</p>
                <p className={puzzle.revealed.length > 0 ? "font-semibold text-emerald-700" : "font-semibold text-slate-700"}>
                  {puzzle.revealed.length}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Tallest pile</p>
                <p className="font-semibold text-slate-700">{tallest}</p>
              </div>
            </div>

            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colours[0] }} />
              {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
              {design.landscape ? " · landscape" : ""}
              {layout.piles.length === 0 ? " · no piles" : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
