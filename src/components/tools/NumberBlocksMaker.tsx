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
  FONTS,
  INSTRUCTIONS,
  MAX_SIZE,
  MIN_SIZE,
  NUMBER_BLOCKS_PRESETS,
  PAGE_PRESETS,
  PALETTES,
  PATTERNS,
  clampGiveaway,
  clampRange,
  defaultDesign,
  defaultNumberBlocksSpec,
  paletteFor,
} from "@/lib/numberblocks/presets";
import { blankCount, generateNumberBlocks } from "@/lib/numberblocks/generator";
import { numberBlocksBookToPdfPages } from "@/lib/numberblocks/book";
import type {
  NumberBlocksBookPage,
  NumberBlocksBookPageKind,
  NumberBlocksBookSpec,
  NumberBlocksSpec,
  SavedNumberBlocksBook,
  SavedNumberBlocksPuzzle,
} from "@/lib/numberblocks/types";
import type { DecorativePattern, DesignSpec } from "@/lib/word-search/types";
import { downloadPdf, type PdfPage } from "@/lib/word-search/pdf";
import { imageFileToDataUrl } from "@/lib/word-search/media";

const DRAFT_KEY = "trytools-number-blocks-draft-v1";
const WORD_SEARCH_INSTRUCTIONS = "Find each word in the grid. Words can run across, down and diagonally.";

type Tab = "puzzle" | "ranges" | "design" | "book";

type Draft = {
  spec: NumberBlocksSpec;
  design: DesignSpec;
  book: NumberBlocksBookSpec;
};

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function fileBase(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "number-blocks";
}

function blankPage(kind: NumberBlocksBookPageKind, pattern: DecorativePattern = "mandala"): NumberBlocksBookPage {
  return { id: uid(), kind, title: "", subtitle: "", note: "", pattern };
}

const PAGE_LABELS: Record<NumberBlocksBookPageKind, string> = {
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

export default function NumberBlocksMaker() {
  const [spec, setSpec] = useState<NumberBlocksSpec>(() => defaultNumberBlocksSpec());
  const [design, setDesign] = useState<DesignSpec>(() => ({
    ...defaultDesign(),
    instructionsText: INSTRUCTIONS,
  }));
  const [book, setBook] = useState<NumberBlocksBookSpec>({
    title: "My Number Blocks Book",
    subtitle: "",
    author: "",
    pages: [],
  });

  const [tab, setTab] = useState<Tab>("puzzle");
  const [view, setView] = useState<"puzzle" | "solution">("puzzle");
  const [includeSolution, setIncludeSolution] = useState(true);
  const [previewBookPageId, setPreviewBookPageId] = useState<string | null>(null);

  const [savedPuzzles, setSavedPuzzles] = useState<SavedNumberBlocksPuzzle[]>([]);
  const [savedBooks, setSavedBooks] = useState<SavedNumberBlocksBook[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState<{ message: string; kind: "ok" | "error" | "info" }>({
    message: "",
    kind: "info",
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [newPattern, setNewPattern] = useState<DecorativePattern>("mandala");
  const [savedBookId, setSavedBookId] = useState<string | null>(null);
  const statusTimer = useRef<number | null>(null);
  const hydrated = useRef(false);

  const puzzle = useMemo(() => generateNumberBlocks(spec), [spec]);

  const bookPages = useMemo(() => numberBlocksBookToPdfPages(book), [book]);
  const selectedBookPage = book.pages.find((page) => page.id === previewBookPageId) ?? null;
  const previewPage: PdfPage = useMemo(() => {
    if (tab === "book" && previewBookPageId) {
      const index = book.pages.findIndex((page) => page.id === previewBookPageId);
      if (index >= 0 && bookPages[index]) return bookPages[index];
    }
    return { kind: view === "solution" ? "numberBlocksSolution" : "numberBlocksPuzzle", puzzle };
  }, [tab, previewBookPageId, book, bookPages, view, puzzle]);

  const colours = paletteFor(design.palette);
  const cells = puzzle.spec.size * puzzle.spec.size;
  const blanks = blankCount(puzzle);

  function flash(message: string, kind: "ok" | "error" | "info" = "ok") {
    setStatus({ message, kind });
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus({ message: "", kind }), 6000);
  }

  function patchSpec(patch: Partial<NumberBlocksSpec>) {
    setSpec((current) => ({ ...current, ...patch }));
  }

  function patchDesign(patch: Partial<DesignSpec>) {
    setDesign((current) => ({ ...current, ...patch }));
  }

  function setSize(value: number) {
    const size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(value)));
    patchSpec({ size, giveaway: Math.min(spec.giveaway, size * size) });
  }

  function setGiveaway(value: number) {
    patchSpec({ giveaway: clampGiveaway(value, spec.size) });
  }

  function applyRange() {
    const range = clampRange(spec.min, spec.max);
    patchSpec({ min: range.min, max: range.max });
  }

  useEffect(() => {
    let restored = false;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Draft;
        if (draft.spec) {
          const size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(Number(draft.spec.size) || 4)));
          const range = clampRange(draft.spec.min, draft.spec.max);
          setSpec({
            ...defaultNumberBlocksSpec(),
            ...draft.spec,
            size,
            min: range.min,
            max: range.max,
            giveaway: clampGiveaway(draft.spec.giveaway, size),
          });
        }
        if (draft.design) {
          setDesign({
            ...defaultDesign(),
            ...draft.design,
            instructionsText:
              draft.design.instructionsText === WORD_SEARCH_INSTRUCTIONS ? INSTRUCTIONS : draft.design.instructionsText,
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
      const [puzzlesResponse, booksResponse] = await Promise.all([
        fetch("/api/number-blocks/puzzles"),
        fetch("/api/number-blocks/books"),
      ]);
      if (puzzlesResponse.status === 401) {
        setSignedIn(false);
        return;
      }
      const [puzzlesData, booksData] = await Promise.all([puzzlesResponse.json(), booksResponse.json()]);
      setSignedIn(true);
      setSavedPuzzles(puzzlesData.puzzles ?? []);
      setSavedBooks(booksData.books ?? []);
    } catch {
      // A failed refresh should not interrupt the studio.
    }
  }

  useEffect(() => {
    void refreshSaves();
  }, []);

  async function savePuzzle() {
    setBusy("save-puzzle");
    try {
      const response = await fetch("/api/number-blocks/puzzles", {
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
      const response = await fetch(`/api/number-blocks/puzzles/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that puzzle.");
      const saved = data.puzzle as { spec: NumberBlocksSpec; design?: DesignSpec; title?: string };
      if (saved.spec) {
        const size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(Number(saved.spec.size) || 4)));
        const range = clampRange(saved.spec.min, saved.spec.max);
        setSpec({
          ...defaultNumberBlocksSpec(),
          ...saved.spec,
          size,
          min: range.min,
          max: range.max,
          giveaway: clampGiveaway(saved.spec.giveaway, size),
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
      const response = await fetch(`/api/number-blocks/puzzles/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete that puzzle.");
      await refreshSaves();
      flash("Puzzle deleted.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete that puzzle.", "error");
    }
  }

  async function downloadCurrent() {
    setBusy("pdf");
    try {
      const pages: PdfPage[] = [{ kind: "numberBlocksPuzzle", puzzle }];
      if (includeSolution) pages.push({ kind: "numberBlocksSolution", puzzle });
      await downloadPdf({ design, pages, title: spec.title, fileName: `${fileBase(spec.title)}.pdf` });
      flash(`PDF downloaded — ${pages.length} page${pages.length === 1 ? "" : "s"}.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  function applyPreset(preset: (typeof NUMBER_BLOCKS_PRESETS)[number]) {
    setSpec((current) => ({
      ...current,
      size: preset.size,
      min: preset.min,
      max: preset.max,
      giveaway: clampGiveaway(preset.giveaway, preset.size),
      seed: Math.floor(Math.random() * 1_000_000),
    }));
    setTab("puzzle");
    flash(`${preset.name} preset applied — ${preset.note}.`, "ok");
  }

  function hasPartner(page: NumberBlocksBookPage) {
    return Boolean(page.pairId && book.pages.some((candidate) => candidate.id !== page.id && candidate.pairId === page.pairId));
  }

  function addBookPage(kind: NumberBlocksBookPageKind) {
    if (kind === "puzzle") {
      const pairId = uid();
      const puzzlePage = blankPage("puzzle", newPattern);
      puzzlePage.pairId = pairId;
      puzzlePage.title = spec.title;
      puzzlePage.subtitle = spec.subtitle;
      const snapshot = { title: spec.title, subtitle: spec.subtitle, spec };
      puzzlePage.puzzle = snapshot;
      const solutionPage: NumberBlocksBookPage = {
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
      page.subtitle = "Number Blocks Puzzles";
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
    const solutionPage: NumberBlocksBookPage = {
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

  function updatePage(id: string, patch: Partial<NumberBlocksBookPage>) {
    setBook((current) => {
      const source = current.pages.find((page) => page.id === id);
      if (!source) return current;
      const pairId = source.pairId;

      const pages = current.pages.map((page) => {
        const isSource = page.id === id;
        const isPartner = Boolean(pairId) && !isSource && page.pairId === pairId;
        if (!isSource && !(isPartner && patch.title !== undefined)) return page;

        const title = patch.title !== undefined ? patch.title : page.title;
        const next: NumberBlocksBookPage = isSource ? { ...page, ...patch } : { ...page, title };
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
      const pages = numberBlocksBookToPdfPages(book);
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
      const response = await fetch(savedBookId ? `/api/number-blocks/books/${savedBookId}` : "/api/number-blocks/books", {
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
      const response = await fetch(`/api/number-blocks/books/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that book.");
      if (data.book?.book) {
        const loaded = data.book.book as NumberBlocksBookSpec;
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
    const payload = JSON.stringify({ app: "trytools-number-blocks", version: 1, book, design }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileBase(book.title || "number-blocks-book")}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    flash("Book exported — keep the .json as your backup.", "ok");
  }

  async function importBook(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { book?: NumberBlocksBookSpec; design?: DesignSpec };
      if (!parsed.book || !Array.isArray(parsed.book.pages)) {
        throw new Error("That file is not a TryTools number blocks book.");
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
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Number Blocks Maker</h1>
            <p className="mt-1 text-sm text-slate-500">
              Fill a grid with numbers so every row and column adds up to its printed total.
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
              <RefreshCw className="h-4 w-4" /> New grid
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
            {puzzle.spec.size} × {puzzle.spec.size} grid · numbers {puzzle.spec.min} to {puzzle.spec.max} ·{" "}
            {puzzle.spec.giveaway} shown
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
            {tabButton("ranges", "Ranges")}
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
                    placeholder="Add to find the missing numbers"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Select
                    label="Grid size"
                    value={String(spec.size)}
                    options={Array.from({ length: MAX_SIZE - MIN_SIZE + 1 }, (_, index) => {
                      const size = MIN_SIZE + index;
                      return { value: String(size), label: `${size} × ${size}` };
                    })}
                    onChange={(event) => setSize(Number(event.target.value))}
                  />
                  <Input
                    label="Smallest number"
                    type="number"
                    value={spec.min}
                    onChange={(event) => patchSpec({ min: Number(event.target.value) })}
                    onBlur={applyRange}
                  />
                  <Input
                    label="Largest number"
                    type="number"
                    value={spec.max}
                    onChange={(event) => patchSpec({ max: Number(event.target.value) })}
                    onBlur={applyRange}
                  />
                </div>
                <Hint>
                  The smaller the range, the easier the puzzle. Every cell holds a whole number from {puzzle.spec.min} to{" "}
                  {puzzle.spec.max}.
                </Hint>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Input
                      label="Cells with numbers showing"
                      type="number"
                      min={0}
                      max={cells}
                      value={spec.giveaway}
                      onChange={(event) => patchSpec({ giveaway: Number(event.target.value) })}
                      onBlur={() => setGiveaway(spec.giveaway)}
                    />
                    <Hint>
                      {spec.giveaway} of {cells} cells show a number as a head start; {blanks} stay blank.
                    </Hint>
                  </div>
                  <div className="grid gap-2">
                    <Toggle
                      label="Print instructions"
                      checked={design.showInstructions}
                      onChange={(value) => patchDesign({ showInstructions: value })}
                    />
                    <Toggle
                      label="Include solution page"
                      checked={includeSolution}
                      onChange={setIncludeSolution}
                    />
                  </div>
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
                      <a href="/login?next=/tools/number-blocks-maker" className="text-[11px] font-semibold text-brand-600 hover:underline">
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

            {tab === "ranges" && (
              <div className="space-y-4">
                <div>
                  <p className="label">Quick ranges</p>
                  <p className="text-[12px] text-slate-500">
                    Pick a ready-made grid size, number range and starting cells, then adjust anything on the Puzzle tab.
                  </p>
                </div>
                <ul className="space-y-1.5">
                  {NUMBER_BLOCKS_PRESETS.map((preset) => (
                    <li key={preset.id}>
                      <button
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-left ring-1 ring-slate-200 ring-inset transition hover:ring-brand-300"
                      >
                        <span>
                          <span className="block text-[12px] font-semibold text-slate-700">{preset.name}</span>
                          <span className="block text-[11px] text-slate-500">{preset.note}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          {preset.min}–{preset.max}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <Hint>
                  Fewer numbers in the range and more starting cells make the arithmetic easier. A 10 × 10 grid with a
                  wide range is a serious challenge.
                </Hint>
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
                  <ColorField label="Grid colour" value={design.gridColor} onChange={(value) => patchDesign({ gridColor: value })} />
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
                      <Hint>Optional — sits behind the grid.</Hint>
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
                    placeholder="30 number block puzzles"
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
                      {(["cover", "title", "toc", "puzzle", "decorate", "blank"] as NumberBlocksBookPageKind[]).map((kind) => (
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
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Cells</p>
                <p className="font-semibold text-slate-700">{cells}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Shown</p>
                <p className="font-semibold text-slate-700">{puzzle.spec.giveaway}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Blank</p>
                <p className="font-semibold text-slate-700">{blanks}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Range</p>
                <p className="font-semibold text-slate-700">
                  {puzzle.spec.min}–{puzzle.spec.max}
                </p>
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
