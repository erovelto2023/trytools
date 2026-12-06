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
  CRYPTOGRAM_PACKS,
  CRYPTOGRAM_STYLES,
  FONTS,
  INSTRUCTIONS_LETTERS,
  INSTRUCTIONS_NUMBERS,
  MAX_GIVE_AWAY,
  MAX_PHRASE_LENGTH,
  PAGE_PRESETS,
  PALETTES,
  PATTERNS,
  defaultCryptogramSpec,
  defaultDesign,
  normalizeCryptogramPhrase,
  normalizeGiveAway,
  paletteFor,
  type CryptogramPack,
} from "@/lib/cryptogram/presets";
import { generateCryptogram, lettersInPhrase } from "@/lib/cryptogram/generator";
import { cryptogramBookToPdfPages } from "@/lib/cryptogram/book";
import type {
  CryptogramBookPage,
  CryptogramBookPageKind,
  CryptogramBookSpec,
  CryptogramSpec,
  CryptogramStyle,
  SavedCryptogramBook,
  SavedCryptogramList,
  SavedCryptogramPuzzle,
} from "@/lib/cryptogram/types";
import type { DecorativePattern, DesignSpec } from "@/lib/word-search/types";
import { downloadPdf, type PdfPage } from "@/lib/word-search/pdf";
import { imageFileToDataUrl } from "@/lib/word-search/media";

const DRAFT_KEY = "trytools-cryptogram-draft-v1";
const WORD_SEARCH_INSTRUCTIONS = "Find each word in the grid. Words can run across, down and diagonally.";

type Tab = "puzzle" | "phrases" | "design" | "book";

type Draft = {
  spec: CryptogramSpec;
  design: DesignSpec;
  book: CryptogramBookSpec;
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
  return slug || "cryptogram";
}

function blankPage(kind: CryptogramBookPageKind, pattern: DecorativePattern = "mandala"): CryptogramBookPage {
  return { id: uid(), kind, title: "", subtitle: "", note: "", pattern };
}

const PAGE_LABELS: Record<CryptogramBookPageKind, string> = {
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

export default function CryptogramMaker() {
  const [spec, setSpec] = useState<CryptogramSpec>(() => defaultCryptogramSpec(CRYPTOGRAM_PACKS[0].phrases[0]));
  const [design, setDesign] = useState<DesignSpec>(() => ({
    ...defaultDesign(),
    instructionsText: INSTRUCTIONS_NUMBERS,
  }));
  const [book, setBook] = useState<CryptogramBookSpec>({
    title: "My Cryptogram Book",
    subtitle: "",
    author: "",
    pages: [],
  });

  const [tab, setTab] = useState<Tab>("puzzle");
  const [view, setView] = useState<"puzzle" | "solution">("puzzle");
  const [includeSolution, setIncludeSolution] = useState(true);
  const [previewBookPageId, setPreviewBookPageId] = useState<string | null>(null);
  const [library, setLibrary] = useState<Library | null>({
    name: CRYPTOGRAM_PACKS[0].name,
    phrases: CRYPTOGRAM_PACKS[0].phrases,
  });

  const [lists, setLists] = useState<SavedCryptogramList[]>([]);
  const [savedPuzzles, setSavedPuzzles] = useState<SavedCryptogramPuzzle[]>([]);
  const [savedBooks, setSavedBooks] = useState<SavedCryptogramBook[]>([]);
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

  const puzzle = useMemo(() => generateCryptogram(spec), [spec]);
  const phraseLetters = useMemo(() => lettersInPhrase(puzzle.phrase), [puzzle.phrase]);
  const givenLetters = useMemo(() => normalizeGiveAway(spec.giveAway).split(""), [spec.giveAway]);
  const givenInPhrase = givenLetters.filter((letter) => phraseLetters.includes(letter));
  const unusedGiven = givenLetters.filter((letter) => !phraseLetters.includes(letter));

  const bookPages = useMemo(() => cryptogramBookToPdfPages(book), [book]);
  const selectedBookPage = book.pages.find((page) => page.id === previewBookPageId) ?? null;
  const previewPage: PdfPage = useMemo(() => {
    if (tab === "book" && previewBookPageId) {
      const index = book.pages.findIndex((page) => page.id === previewBookPageId);
      if (index >= 0 && bookPages[index]) return bookPages[index];
    }
    return { kind: view === "solution" ? "cryptogramSolution" : "cryptogramPuzzle", puzzle };
  }, [tab, previewBookPageId, book, bookPages, view, puzzle]);

  const colours = paletteFor(design.palette);
  const phraseEmpty = puzzle.phrase.length === 0;
  const phraseShort = puzzle.phrase.length > 0 && puzzle.phrase.length < 20;
  const cipherStyleLabel = puzzle.spec.style === "numbers" ? "Numbers" : "Letters";

  function flash(message: string, kind: "ok" | "error" | "info" = "ok") {
    setStatus({ message, kind });
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus({ message: "", kind }), 6000);
  }

  function patchSpec(patch: Partial<CryptogramSpec>) {
    setSpec((current) => ({ ...current, ...patch }));
  }

  function patchDesign(patch: Partial<DesignSpec>) {
    setDesign((current) => ({ ...current, ...patch }));
  }

  function setStyle(style: CryptogramStyle) {
    if (style === spec.style) return;
    patchSpec({ style });
    const from = style === "numbers" ? INSTRUCTIONS_LETTERS : INSTRUCTIONS_NUMBERS;
    const to = style === "numbers" ? INSTRUCTIONS_NUMBERS : INSTRUCTIONS_LETTERS;
    if (design.instructionsText.trim() === from) patchDesign({ instructionsText: to });
  }

  useEffect(() => {
    let restored = false;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Draft;
        if (draft.spec) {
          const phrase = normalizeCryptogramPhrase(draft.spec.phrase ?? "");
          setSpec({
            ...defaultCryptogramSpec(phrase),
            ...draft.spec,
            phrase,
            style: draft.spec.style === "letters" ? "letters" : "numbers",
            giveAway: normalizeGiveAway(draft.spec.giveAway ?? ""),
          });
        }
        if (draft.design) {
          setDesign({
            ...defaultDesign(),
            ...draft.design,
            instructionsText:
              draft.design.instructionsText === WORD_SEARCH_INSTRUCTIONS
                ? INSTRUCTIONS_NUMBERS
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
        fetch("/api/cryptogram/lists"),
        fetch("/api/cryptogram/puzzles"),
        fetch("/api/cryptogram/books"),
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
      flash("Add a message before saving.", "info");
      return;
    }
    setBusy("save-list");
    try {
      const response = await fetch("/api/cryptogram/lists", {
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
      flash("Message list saved.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not save that list.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function deleteList(id: string) {
    try {
      const response = await fetch(`/api/cryptogram/lists/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete that list.");
      await refreshSaves();
      flash("Message list deleted.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete that list.", "error");
    }
  }

  async function savePuzzle() {
    if (!spec.phrase.trim()) {
      flash("Add a message before saving.", "info");
      return;
    }
    setBusy("save-puzzle");
    try {
      const response = await fetch("/api/cryptogram/puzzles", {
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
      const response = await fetch(`/api/cryptogram/puzzles/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that puzzle.");
      const saved = data.puzzle as { spec: CryptogramSpec; design?: DesignSpec; title?: string };
      if (saved.spec) {
        const phrase = normalizeCryptogramPhrase(saved.spec.phrase ?? "");
        setSpec({
          ...defaultCryptogramSpec(phrase),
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
      const response = await fetch(`/api/cryptogram/puzzles/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete that puzzle.");
      await refreshSaves();
      flash("Puzzle deleted.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete that puzzle.", "error");
    }
  }

  async function downloadCurrent() {
    if (puzzle.phrase.length === 0) {
      flash("Add a message first — there is nothing to encrypt yet.", "info");
      return;
    }
    setBusy("pdf");
    try {
      const pages: PdfPage[] = [{ kind: "cryptogramPuzzle", puzzle }];
      if (includeSolution) pages.push({ kind: "cryptogramSolution", puzzle });
      await downloadPdf({ design, pages, title: spec.title, fileName: `${fileBase(spec.title)}.pdf` });
      flash(`PDF downloaded — ${pages.length} page${pages.length === 1 ? "" : "s"}.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  function loadPhrase(phrase: string) {
    const clean = normalizeCryptogramPhrase(phrase);
    patchSpec({ phrase: clean });
    flash("Message loaded.", "ok");
  }

  function loadPack(pack: CryptogramPack) {
    setLibrary({ name: pack.name, phrases: pack.phrases });
    loadPhrase(pack.phrases[0]);
  }

  function hasPartner(page: CryptogramBookPage) {
    return Boolean(page.pairId && book.pages.some((candidate) => candidate.id !== page.id && candidate.pairId === page.pairId));
  }

  function addBookPage(kind: CryptogramBookPageKind) {
    if (kind === "puzzle") {
      const pairId = uid();
      const puzzlePage = blankPage("puzzle", newPattern);
      puzzlePage.pairId = pairId;
      puzzlePage.title = spec.title;
      puzzlePage.subtitle = spec.subtitle;
      const snapshot = { title: spec.title, subtitle: spec.subtitle, spec };
      puzzlePage.puzzle = snapshot;
      const solutionPage: CryptogramBookPage = {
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
      page.subtitle = "Cryptogram Puzzles";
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
    const solutionPage: CryptogramBookPage = {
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

  function updatePage(id: string, patch: Partial<CryptogramBookPage>) {
    setBook((current) => {
      const source = current.pages.find((page) => page.id === id);
      if (!source) return current;
      const pairId = source.pairId;

      const pages = current.pages.map((page) => {
        const isSource = page.id === id;
        const isPartner = Boolean(pairId) && !isSource && page.pairId === pairId;
        if (!isSource && !(isPartner && patch.title !== undefined)) return page;

        const title = patch.title !== undefined ? patch.title : page.title;
        const next: CryptogramBookPage = isSource ? { ...page, ...patch } : { ...page, title };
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
      const pages = cryptogramBookToPdfPages(book);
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
      const response = await fetch(savedBookId ? `/api/cryptogram/books/${savedBookId}` : "/api/cryptogram/books", {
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
      const response = await fetch(`/api/cryptogram/books/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that book.");
      if (data.book?.book) {
        const loaded = data.book.book as CryptogramBookSpec;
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
    const payload = JSON.stringify({ app: "trytools-cryptogram", version: 1, book, design }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileBase(book.title || "cryptogram-book")}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    flash("Book exported — keep the .json as your backup.", "ok");
  }

  async function importBook(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { book?: CryptogramBookSpec; design?: DesignSpec };
      if (!parsed.book || !Array.isArray(parsed.book.pages)) {
        throw new Error("That file is not a TryTools cryptogram book.");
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
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Cryptogram Maker</h1>
            <p className="mt-1 text-sm text-slate-500">
              Replace every letter with a number or another letter, then let solvers decode the message.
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
              <RefreshCw className="h-4 w-4" /> New cipher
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
            {phraseLetters.length} letter{phraseLetters.length === 1 ? "" : "s"} · {puzzle.phrase.length} characters ·{" "}
            {cipherStyleLabel.toLowerCase()} cipher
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
            {tabButton("puzzle", "Puzzle")}
            {tabButton("phrases", "Messages")}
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
                    placeholder="A secret message"
                  />
                </div>

                <TextArea
                  label="Message"
                  rows={4}
                  value={spec.phrase}
                  onChange={(event) => patchSpec({ phrase: event.target.value.toUpperCase() })}
                  onBlur={() => patchSpec({ phrase: normalizeCryptogramPhrase(spec.phrase) })}
                  placeholder="A JOURNEY OF A THOUSAND MILES BEGINS WITH A SINGLE STEP"
                />
                <Hint>
                  {spec.phrase.length} of {MAX_PHRASE_LENGTH} characters. Spaces separate words and punctuation stays
                  as it is.
                </Hint>

                {phraseEmpty ? (
                  <p className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
                    Add a message to encrypt, or load one from the Messages tab.
                  </p>
                ) : phraseShort ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">
                    This message is very short — a full sentence makes a better cryptogram.
                  </p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="label">Replace letters with</p>
                    <div className="flex gap-1.5">
                      {CRYPTOGRAM_STYLES.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setStyle(option.value)}
                          aria-pressed={spec.style === option.value}
                          className={`flex-1 rounded-xl border px-3 py-2 text-[12px] font-medium transition ${
                            spec.style === option.value
                              ? "border-brand-300 bg-brand-50 text-brand-700"
                              : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Toggle
                      label="Print instructions"
                      checked={design.showInstructions}
                      onChange={(value) => patchDesign({ showInstructions: value })}
                    />
                  </div>
                </div>

                <div>
                  <Input
                    label="Give away letters"
                    value={spec.giveAway}
                    onChange={(event) => patchSpec({ giveAway: event.target.value.toUpperCase().replace(/[^A-Z ]/g, "") })}
                    onBlur={() => patchSpec({ giveAway: normalizeGiveAway(spec.giveAway) })}
                    placeholder="A E T"
                  />
                  <Hint>
                    Up to {MAX_GIVE_AWAY} letters, separated by spaces. Those letters print in the answer boxes as a
                    head start.
                    {givenInPhrase.length > 0
                      ? ` Given: ${givenInPhrase.join(" ")}.`
                      : ""}
                    {unusedGiven.length > 0 ? ` Not in the message: ${unusedGiven.join(" ")}.` : ""}
                  </Hint>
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
                      <a href="/login?next=/tools/cryptogram-maker" className="text-[11px] font-semibold text-brand-600 hover:underline">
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
                  <p className="label">Message packs</p>
                  <div className="flex flex-wrap gap-1.5">
                    {CRYPTOGRAM_PACKS.map((pack) => (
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
                    <p className="label">{library.name} messages</p>
                    <ul className="mt-1 space-y-1.5">
                      {library.phrases.map((phrase) => (
                        <li key={phrase}>
                          <button
                            type="button"
                            onClick={() => loadPhrase(phrase)}
                            className={`w-full rounded-lg px-2.5 py-1.5 text-left text-[11px] leading-5 ring-1 ring-inset transition ${
                              puzzle.phrase === normalizeCryptogramPhrase(phrase)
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
                    label="Save current message as"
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
                  <p className="label">Saved message lists</p>
                  {lists.length === 0 ? (
                    <Hint>No saved message lists yet.</Hint>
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
                  <ColorField label="Cipher colour" value={design.gridColor} onChange={(value) => patchDesign({ gridColor: value })} />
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
                      <Hint>Optional — sits behind the message.</Hint>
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
                    placeholder="30 cryptogram puzzles"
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
                      {(["cover", "title", "toc", "puzzle", "decorate", "blank"] as CryptogramBookPageKind[]).map((kind) => (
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
                <p className="font-semibold text-slate-700">{phraseLetters.length}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Given</p>
                <p className="font-semibold text-slate-700">{givenInPhrase.length}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Cipher</p>
                <p className="font-semibold text-slate-700">{cipherStyleLabel}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Words</p>
                <p className="font-semibold text-slate-700">{puzzle.phrase ? puzzle.phrase.split(" ").length : 0}</p>
              </div>
            </div>

            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colours[0] }} />
              {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
              {design.landscape ? " · landscape" : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
