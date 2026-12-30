"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { ErrorNote, Hint, Input, Segmented, Select, TextArea, Toggle, ToolPanel } from "./ui";
import PagePreview from "./wordsearch/PagePreview";
import {
  BORDERS,
  FONTS,
  PAGE_PRESETS,
  PALETTES,
  PATTERNS,
  WORD_THEMES,
  defaultDesign,
  defaultSpec,
  paletteFor,
  type WordTheme,
} from "@/lib/word-search/presets";
import { generatePuzzle, parseWordInput, prepareWords, tintColor } from "@/lib/word-search/generator";
import {
  SHAPE_OPTIONS,
  maskCoverage,
  maskFromSvg,
  shapeLabel,
  shapeMask,
} from "@/lib/word-search/shapes";
import {
  MAX_GRID,
  MIN_GRID,
  clampGrid,
  type BookPage,
  type BookPageKind,
  type BookSpec,
  type DecorativePattern,
  type DesignSpec,
  type PagePresetId,
  type PaletteId,
  type PuzzleSpec,
  type SavedBook,
  type SavedList,
  type SavedPuzzle,
  type SolutionStyle,
} from "@/lib/word-search/types";
import { bookToPdfPages, downloadPdf, puzzleFromSnapshot, type PdfPage } from "@/lib/word-search/pdf";
import { imageFileToDataUrl } from "@/lib/word-search/media";
import { layoutFor, pageSizeFor } from "@/lib/word-search/layout";
import { loadSavedCardDecks, type SavedCardDeck } from "@/lib/cards/decks";
import { configForCard, cardSizeFor } from "@/lib/cards/tools";
import { buildDeckPages } from "@/lib/cards/layout";
import { CARD_TOOLS } from "@/lib/cards/catalog";
import type { CardDeckSnapshot } from "@/lib/cards/types";
import { loadSavedBoards, type SavedBoard } from "@/lib/boards/saved";
import { buildBoardBookSheets } from "@/lib/boards/book";
import { BOARD_TOOLS } from "@/lib/boards/catalog";
import type { BoardSnapshot } from "@/lib/boards/types";

const DRAFT_KEY = "trytools-word-search-draft-v1";

type Tab = "puzzle" | "words" | "design" | "book";

type Draft = {
  spec: PuzzleSpec;
  wordsText: string;
  design: DesignSpec;
  book: BookSpec;
};

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function fileBase(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "word-search";
}

function blankPage(kind: BookPageKind, pattern: DecorativePattern = "mandala"): BookPage {
  return { id: uid(), kind, title: "", subtitle: "", note: "", pattern };
}

function designPreset(preset: "classroom" | "kdp" | "coloring" | "minimal"): Partial<DesignSpec> {
  if (preset === "classroom") {
    return {
      palette: "vivid",
      border: "rounded",
      gridLines: true,
      colorizeWordList: true,
      solutionStyle: "highlight",
      titleColor: "#0f172a",
      gridColor: "#0f172a",
    };
  }
  if (preset === "kdp") {
    return {
      palette: "pastel",
      border: "frame",
      gridLines: false,
      colorizeWordList: true,
      solutionStyle: "highlight",
      titleScale: 1,
      pagePreset: "letter",
    };
  }
  if (preset === "coloring") {
    return {
      palette: "mono",
      border: "rounded",
      gridLines: false,
      colorizeWordList: false,
      solutionStyle: "circle",
      background: "#ffffff",
    };
  }
  return {
    border: "none",
    gridLines: false,
    colorizeWordList: false,
    solutionStyle: "highlight",
  };
}

function Notice({ message, kind }: { message: string; kind: "ok" | "error" | "info" }) {
  if (!message) return null;
  if (kind === "error") return <ErrorNote message={message} />;
  const tone =
    kind === "ok"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : "border-sky-200 bg-sky-50 text-sky-700";
  return (
    <div className={`rounded-xl border px-3.5 py-2.5 text-[12px] leading-5 ${tone}`}>
      <span className="flex items-start gap-2">
        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {message}
      </span>
    </div>
  );
}

/** Layout miniature of a book page: title bars, grid and word-list blocks. */
function PageThumb({ page, design }: { page: PdfPage; design: DesignSpec }) {
  const { width, height } = pageSizeFor(design);
  const unit = Math.min(width, height);
  const margin = unit * 0.1;
  const innerW = width - margin * 2;
  const innerH = height - margin * 2;
  const colors = paletteFor(design.palette);
  const stroke = Math.max(0.008, unit * 0.014);
  const bar = "#cbd5e1";
  const soft = "#eef2f7";

  const titleY = margin + unit * 0.02;
  const subtitleY = titleY + unit * 0.075;
  const gridTop = subtitleY + unit * 0.075;

  const titleBars = (
    <g>
      <rect x={width / 2 - innerW * 0.3} y={titleY} width={innerW * 0.6} height={unit * 0.05} rx={unit * 0.025} fill={bar} />
      <rect x={width / 2 - innerW * 0.18} y={subtitleY} width={innerW * 0.36} height={unit * 0.03} rx={unit * 0.015} fill={soft} />
    </g>
  );

  const dotMask =
    page.kind === "puzzle" || page.kind === "solution" ? shapeMask(page.puzzle.spec.shape, 4, 4) : null;

  const gridWithMarks = (marks: boolean) => {
    const listHeight = design.showWordList ? unit * 0.2 : 0;
    const available = innerH - (gridTop - margin) - listHeight;
    const size = Math.max(unit * 0.3, Math.min(innerW * 0.86, available));
    const gx = margin + (innerW - size) / 2;
    const listTop = gridTop + size + unit * 0.04;

    return (
      <g>
        <rect x={gx} y={gridTop} width={size} height={size} rx={unit * 0.02} fill={soft} stroke={bar} strokeWidth={stroke} />
        {Array.from({ length: 4 }, (_, row) =>
          Array.from({ length: 4 }, (_, col) =>
            dotMask && !dotMask[row]?.[col] ? null : (
              <circle
                key={`dot-${row}-${col}`}
                cx={gx + size * (0.22 + col * 0.19)}
                cy={gridTop + size * (0.22 + row * 0.19)}
                r={unit * 0.014}
                fill={bar}
              />
            )
          )
        )}
        {marks
          ? [0, 1, 2].map((index) => (
              <line
                key={`mark-${index}`}
                x1={gx + size * 0.16}
                y1={gridTop + size * (0.26 + index * 0.22)}
                x2={gx + size * (0.58 + index * 0.09)}
                y2={gridTop + size * (0.32 + index * 0.22)}
                stroke={colors[index % colors.length]}
                strokeWidth={unit * 0.045}
                strokeLinecap="round"
              />
            ))
          : null}
        {design.showWordList
          ? [0, 1, 2].map((index) => (
              <rect
                key={`list-${index}`}
                x={margin + innerW * 0.08 + index * (innerW * 0.29)}
                y={listTop}
                width={innerW * 0.22}
                height={unit * 0.028}
                rx={unit * 0.014}
                fill={bar}
                opacity={0.7}
              />
            ))
          : null}
      </g>
    );
  };

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full" aria-hidden="true">
      <rect width={width} height={height} fill={design.background || "#fff"} />

      {design.border !== "none" ? (
        <rect
          x={margin * 0.55}
          y={margin * 0.55}
          width={width - margin * 1.1}
          height={height - margin * 1.1}
          rx={unit * 0.03}
          fill="none"
          stroke={bar}
          strokeWidth={stroke}
          opacity={0.8}
        />
      ) : null}

      {page.kind === "puzzle" ? (
        <g>
          {titleBars}
          {gridWithMarks(false)}
        </g>
      ) : null}

      {page.kind === "solution" ? (
        <g>
          {titleBars}
          {gridWithMarks(true)}
        </g>
      ) : null}

      {page.kind === "board" ? (
        <g>
          {titleBars}
          <rect
            x={margin + innerW * 0.08}
            y={gridTop}
            width={innerW * 0.84}
            height={innerH * 0.5}
            rx={unit * 0.02}
            fill={soft}
            stroke={bar}
            strokeWidth={stroke}
          />
          {Array.from({ length: 4 }, (_, index) => (
            <line
              key={`board-grid-${index}`}
              x1={margin + innerW * 0.08 + (innerW * 0.84 * (index + 1)) / 5}
              y1={gridTop}
              x2={margin + innerW * 0.08 + (innerW * 0.84 * (index + 1)) / 5}
              y2={gridTop + innerH * 0.5}
              stroke={bar}
              strokeWidth={stroke}
              opacity={0.75}
            />
          ))}
          {Array.from({ length: 3 }, (_, index) => (
            <line
              key={`board-row-${index}`}
              x1={margin + innerW * 0.08}
              y1={gridTop + (innerH * 0.5 * (index + 1)) / 4}
              x2={margin + innerW * 0.92}
              y2={gridTop + (innerH * 0.5 * (index + 1)) / 4}
              stroke={bar}
              strokeWidth={stroke}
              opacity={0.75}
            />
          ))}
        </g>
      ) : null}

      {page.kind === "cover" || page.kind === "title" ? (
        <g>
          <rect x={width / 2 - innerW * 0.34} y={margin + innerH * 0.16} width={innerW * 0.68} height={unit * 0.07} rx={unit * 0.02} fill={bar} />
          <rect x={width / 2 - innerW * 0.24} y={margin + innerH * 0.16 + unit * 0.1} width={innerW * 0.48} height={unit * 0.035} rx={unit * 0.017} fill={soft} />
          <circle cx={width / 2} cy={margin + innerH * 0.62} r={unit * 0.17} fill="none" stroke={bar} strokeWidth={stroke} />
          <circle cx={width / 2} cy={margin + innerH * 0.62} r={unit * 0.08} fill="none" stroke={soft} strokeWidth={stroke} />
        </g>
      ) : null}

      {page.kind === "toc" ? (
        <g>
          <rect x={width / 2 - innerW * 0.2} y={titleY} width={innerW * 0.4} height={unit * 0.05} rx={unit * 0.025} fill={bar} />
          {[0, 1, 2, 3].map((index) => (
            <g key={`toc-${index}`}>
              <rect
                x={margin + innerW * 0.1}
                y={margin + innerH * (0.28 + index * 0.15)}
                width={innerW * 0.5}
                height={unit * 0.028}
                rx={unit * 0.014}
                fill={soft}
              />
              <circle cx={width - margin - innerW * 0.1} cy={margin + innerH * (0.29 + index * 0.15)} r={unit * 0.014} fill={bar} />
            </g>
          ))}
        </g>
      ) : null}

      {page.kind === "decorate" ? (
        <g>
          <circle cx={width / 2} cy={height / 2} r={unit * 0.3} fill="none" stroke={bar} strokeWidth={stroke} />
          {Array.from({ length: 8 }, (_, index) => {
            const angle = (Math.PI * 2 * index) / 8;
            return (
              <circle
                key={`petal-${index}`}
                cx={width / 2 + Math.cos(angle) * unit * 0.38}
                cy={height / 2 + Math.sin(angle) * unit * 0.38}
                r={unit * 0.055}
                fill="none"
                stroke={bar}
                strokeWidth={stroke}
              />
            );
          })}
          <circle cx={width / 2} cy={height / 2} r={unit * 0.08} fill="none" stroke={bar} strokeWidth={stroke} />
        </g>
      ) : null}

      {page.kind === "mystery" ? (
        <g>
          <rect x={width / 2 - innerW * 0.24} y={titleY} width={innerW * 0.48} height={unit * 0.05} rx={unit * 0.025} fill={bar} />
          {[0, 1, 2, 3, 4].map((index) => (
            <g key={`mystery-${index}`}>
              <rect
                x={margin + innerW * 0.04}
                y={margin + innerH * (0.28 + index * 0.13)}
                width={innerW * 0.34}
                height={unit * 0.026}
                rx={unit * 0.013}
                fill={soft}
              />
              <rect
                x={margin + innerW * 0.62}
                y={margin + innerH * (0.28 + index * 0.13) + unit * 0.018}
                width={innerW * 0.32}
                height={stroke}
                fill={bar}
              />
            </g>
          ))}
        </g>
      ) : null}

      {page.kind === "answers" ? (
        <g>
          <rect x={width / 2 - innerW * 0.24} y={titleY} width={innerW * 0.48} height={unit * 0.05} rx={unit * 0.025} fill={bar} />
          {[0, 1, 2, 3, 4].map((index) => (
            <rect
              key={`answers-${index}`}
              x={margin + innerW * 0.04}
              y={margin + innerH * (0.26 + index * 0.1)}
              width={innerW * (index % 2 === 0 ? 0.72 : 0.56)}
              height={unit * 0.022}
              rx={unit * 0.011}
              fill={soft}
            />
          ))}
          <rect
            x={margin + innerW * 0.04}
            y={margin + innerH * 0.78}
            width={innerW * 0.92}
            height={innerH * 0.12}
            rx={unit * 0.02}
            fill={colors[0]}
            opacity={0.25}
          />
        </g>
      ) : null}
    </svg>
  );
}

export default function WordSearchMaker() {
  const [spec, setSpec] = useState<PuzzleSpec>(() => defaultSpec(WORD_THEMES[0].words));
  const [wordsText, setWordsText] = useState(WORD_THEMES[0].words.join("\n"));
  // The spec holds the mystery words; this is only the raw text being typed.
  const [mysteryText, setMysteryText] = useState(() => spec.mysteryWords.join(", "));
  const [design, setDesign] = useState<DesignSpec>(() => defaultDesign());
  const [book, setBook] = useState<BookSpec>({
    title: "My Puzzle Book",
    subtitle: "",
    author: "",
    pages: [],
    mysteryAnswer: "",
  });
  const [savedBookId, setSavedBookId] = useState<string | null>(null);
  const [savedCardDecks, setSavedCardDecks] = useState<SavedCardDeck[]>([]);
  const [savedBoards, setSavedBoards] = useState<SavedBoard[]>([]);

  const [tab, setTab] = useState<Tab>("puzzle");
  const [view, setView] = useState<"puzzle" | "solution">("puzzle");
  const [includeSolution, setIncludeSolution] = useState(true);
  const [previewBookPageId, setPreviewBookPageId] = useState<string | null>(null);

  const [lists, setLists] = useState<SavedList[]>([]);
  const [savedPuzzles, setSavedPuzzles] = useState<SavedPuzzle[]>([]);
  const [savedBooks, setSavedBooks] = useState<SavedBook[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [status, setStatus] = useState<{ message: string; kind: "ok" | "error" | "info" }>({
    message: "",
    kind: "info",
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [listName, setListName] = useState("");
  const [newPattern, setNewPattern] = useState<DecorativePattern>("mandala");
  const statusTimer = useRef<number | null>(null);
  const hydrated = useRef(false);

  const words = useMemo(() => parseWordInput(wordsText), [wordsText]);
  const shape = spec.shape ?? { kind: "rectangle" as const };
  const mysteryWords = spec.mysteryWords ?? [];
  const specWithWords = useMemo<PuzzleSpec>(() => ({ ...spec, words }), [spec, words]);
  const puzzle = useMemo(() => generatePuzzle(specWithWords), [specWithWords]);

  const layout = useMemo(
    () =>
      layoutFor({
        design,
        rows: spec.rows,
        cols: spec.cols,
        words,
        title: spec.title,
        subtitle: spec.subtitle,
      }),
    [design, spec.rows, spec.cols, spec.title, spec.subtitle, words]
  );
  const letterPoints = layout.cell * 0.58 * 72;
  const listPoints = layout.wordListFontSize * 72;
  const tooDense = letterPoints < 6 || (design.showWordList && words.length > 0 && listPoints < 5.5);

  const bookPages = useMemo(() => bookToPdfPages(book, design), [book, design]);
  const previewPage: PdfPage = useMemo(() => {
    if (tab === "book" && previewBookPageId) {
      const index = book.pages.findIndex((page) => page.id === previewBookPageId);
      if (index >= 0 && bookPages[index]) return bookPages[index];
    }
    return { kind: view === "solution" ? "solution" : "puzzle", puzzle };
  }, [tab, previewBookPageId, book, bookPages, view, puzzle]);

  function flash(message: string, kind: "ok" | "error" | "info" = "ok") {
    setStatus({ message, kind });
    if (statusTimer.current) window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus({ message: "", kind }), 6000);
  }

  function patchSpec(patch: Partial<PuzzleSpec>) {
    setSpec((current) => ({ ...current, ...patch }));
  }

  function patchMysteryWords(text: string) {
    setMysteryText(text);
    setSpec((current) => ({ ...current, mysteryWords: parseWordInput(text) }));
  }

  // Whatever changes the spec (draft, saved puzzle, new layout) wins; the text
  // field follows it, so the two can never disagree about the mystery words.
  const mysteryKey = (spec.mysteryWords ?? []).join("|");
  useEffect(() => {
    setMysteryText((text) => {
      if (parseWordInput(text).join("|") === mysteryKey) return text;
      return mysteryKey.split("|").filter(Boolean).join(", ");
    });
  }, [mysteryKey]);

  function patchDesign(patch: Partial<DesignSpec>) {
    setDesign((current) => ({ ...current, ...patch }));
  }

  function regenerate() {
    patchSpec({ seed: Math.floor(Math.random() * 1_000_000) });
    flash("New layout generated with the same words.", "ok");
  }

  useEffect(() => {
    let restoredDraft = false;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as Draft & { mysteryText?: string };
        const restoredSpec = draft.spec ? { ...defaultSpec(), ...draft.spec } : null;
        if (restoredSpec) {
          // Drafts from before the spec owned the mystery words kept them in a
          // separate field; fold that value into the spec on the way in.
          if ((restoredSpec.mysteryWords ?? []).length === 0 && typeof draft.mysteryText === "string") {
            restoredSpec.mysteryWords = parseWordInput(draft.mysteryText);
          }
          setSpec(restoredSpec);
        }
        if (typeof draft.wordsText === "string") setWordsText(draft.wordsText);
        if (draft.design) setDesign({ ...defaultDesign(), ...draft.design });
        if (draft.book) {
          setBook({ ...draft.book, pages: draft.book.pages ?? [], mysteryAnswer: draft.book.mysteryAnswer ?? "" });
        }
        restoredDraft = true;
      }
    } catch {
      // A corrupt draft is not worth interrupting the tool for.
    } finally {
      hydrated.current = true;
    }

    // The first render uses a fixed seed so server and client markup match;
    // give every new visit its own layout once hydration has finished.
    if (!restoredDraft) {
      setSpec((current) => ({ ...current, seed: Math.floor(Math.random() * 1_000_000) }));
    }
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ spec, wordsText, design, book }));
      } catch {
        // Drafts are a convenience; images can make them too large.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [spec, wordsText, design, book]);

  async function refreshSaves() {
    try {
      const [listsResponse, puzzlesResponse, booksResponse] = await Promise.all([
        fetch("/api/word-search/lists"),
        fetch("/api/word-search/puzzles"),
        fetch("/api/word-search/books"),
      ]);

      if (listsResponse.status === 401) {
        setSignedIn(false);
        return;
      }

      setSignedIn(true);
      if (listsResponse.ok) setLists((await listsResponse.json()).lists ?? []);
      if (puzzlesResponse.ok) setSavedPuzzles((await puzzlesResponse.json()).puzzles ?? []);
      if (booksResponse.ok) setSavedBooks((await booksResponse.json()).books ?? []);
    } catch {
      // Offline or the API is not running — the tool still works locally.
    }
  }

  useEffect(() => {
    void refreshSaves();
  }, []);

  async function downloadCurrent() {
    setBusy("pdf");
    try {
      const pages: PdfPage[] = [{ kind: "puzzle", puzzle }];
      if (includeSolution) pages.push({ kind: "solution", puzzle });
      await downloadPdf({ design, pages, title: spec.title, fileName: `${fileBase(spec.title)}.pdf` });
      flash(
        includeSolution
          ? "PDF downloaded with the puzzle and its solution page."
          : "Puzzle PDF downloaded.",
        "ok"
      );
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not build the PDF.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function applyShapeFile(file?: File) {
    if (!file) return;
    setBusy("shape");
    try {
      const raster = await maskFromSvg(await file.text());
      const aspect = raster.height > 0 ? raster.width / raster.height : 1;
      const longest = Math.max(MIN_GRID, Math.min(MAX_GRID, Math.max(spec.rows, spec.cols, 18)));
      const fitted =
        aspect >= 1
          ? { cols: longest, rows: clampGrid(Math.round(longest / aspect)) }
          : { rows: longest, cols: clampGrid(Math.round(longest * aspect)) };
      const nextShape = {
        kind: "custom" as const,
        name: file.name || "Custom shape",
        mask: raster.mask,
      };
      const coverage = maskCoverage(shapeMask(nextShape, fitted.rows, fitted.cols));
      patchSpec({ shape: nextShape, ...fitted });
      flash(
        `Shape applied — ${Math.round(coverage * 100)}% of the grid can hold letters.`,
        coverage < 0.25 ? "info" : "ok"
      );
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not read that SVG.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function savePuzzle() {
    setBusy("puzzle");
    try {
      const response = await fetch("/api/word-search/puzzles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: spec.title, spec: specWithWords, design }),
      });
      if (response.status === 401) {
        setSignedIn(false);
        flash("Create a free account to save puzzles to your library.", "info");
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
    setBusy(`load-${id}`);
    try {
      const response = await fetch(`/api/word-search/puzzles/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that puzzle.");
      const saved = data.puzzle as { spec: PuzzleSpec; design?: DesignSpec; title?: string };
      if (saved.spec) {
        setSpec({ ...defaultSpec(), ...saved.spec, title: saved.title ?? saved.spec.title });
        setWordsText((saved.spec.words ?? []).join("\n"));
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
      const response = await fetch(`/api/word-search/puzzles/${id}`, { method: "DELETE" });
      if (!response.ok && response.status !== 401) throw new Error("Could not delete that puzzle.");
      await refreshSaves();
      flash("Puzzle deleted.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete that puzzle.", "error");
    }
  }

  async function saveList() {
    setBusy("list");
    try {
      const response = await fetch("/api/word-search/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: listName || `${spec.title} words`, words }),
      });
      if (response.status === 401) {
        setSignedIn(false);
        flash("Create a free account to save word lists.", "info");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save that list.");
      setListName("");
      await refreshSaves();
      flash("Word list saved.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not save that list.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function deleteList(id: string) {
    try {
      await fetch(`/api/word-search/lists/${id}`, { method: "DELETE" });
      await refreshSaves();
    } catch {
      flash("Could not delete that list.", "error");
    }
  }

  function addTheme(theme: WordTheme) {
    const merged = prepareWords([...words, ...theme.words]);
    setWordsText(merged.join("\n"));
    flash(`Added ${theme.words.length} words from “${theme.name}”.`, "ok");
  }

  async function uploadImage(file: File | undefined, apply: (dataUrl: string) => void) {
    if (!file) return;
    setBusy("image");
    try {
      const dataUrl = await imageFileToDataUrl(file);
      apply(dataUrl);
      flash("Image added.", "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not read that image.", "error");
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    if (tab !== "book") return;
    const refresh = () => {
      setSavedCardDecks(loadSavedCardDecks());
      setSavedBoards(loadSavedBoards());
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [tab]);

  function addBookPage(kind: BookPageKind) {
    const page = blankPage(kind, newPattern);
    if (kind === "cover") {
      page.title = book.title;
      page.subtitle = book.subtitle;
    }
    if (kind === "title") {
      page.title = book.title;
      page.subtitle = "Word Search Puzzles";
    }
    if (kind === "puzzle" || kind === "solution") {
      page.title = spec.title;
      page.subtitle = spec.subtitle;
      page.puzzle = { title: spec.title, subtitle: spec.subtitle, spec: specWithWords };
    }
    if (kind === "toc") page.title = "Contents";
    if (kind === "decorate") page.title = "Coloring page";
    if (kind === "mystery") {
      page.title = "Collect the words";
      page.note = "Each puzzle hides all its words except one. Write that word on its line — the collected words reveal the final answer.";
    }
    if (kind === "answers") page.title = "Mystery answer key";
    setBook((current) => ({ ...current, pages: [...current.pages, page] }));
    setPreviewBookPageId(page.id);
    flash(`Added a ${kind} page to the book.`, "ok");
  }

  function addCardDeck(deck: SavedCardDeck, side: "cards" | "backs") {
    const config = configForCard(deck.tool);
    if (!config) {
      flash("That card maker is no longer available.", "error");
      return;
    }
    try {
      const build = config.build(deck.spec);
      const cardDeck = buildDeckPages({
        faces: build.deck.faces,
        backs: build.deck.backs,
        cardSize: cardSizeFor(config, deck.spec),
        design,
        includeBacks: Boolean(build.deck.backs?.length),
        cutMarks: true,
      });
      const sheets = side === "cards" ? cardDeck.fronts : cardDeck.backs;
      if (!sheets.length) {
        flash(side === "backs" ? "That deck has no back sheets." : "That deck has no card sheets.", "info");
        return;
      }
      const snapshot: CardDeckSnapshot = { tool: deck.tool, spec: deck.spec };
      const added: BookPage[] = sheets.map((_, index) => ({
        id: uid(),
        kind: side,
        title: `${deck.name}${sheets.length > 1 ? ` — ${side === "cards" ? "sheet" : "back"} ${index + 1}` : ""}`,
        subtitle: "",
        note: "",
        card: snapshot,
        sheet: index,
      }));
      setBook((current) => ({ ...current, pages: [...current.pages, ...added] }));
      setPreviewBookPageId(added[0].id);
      flash(`Added ${added.length} ${side === "cards" ? "card" : "back"} sheet${added.length === 1 ? "" : "s"} from ${deck.name}.`, "ok");
    } catch {
      flash("That card deck could not be built.", "error");
    }
  }

  function addBoardToBook(saved: SavedBoard) {
    const snapshot: BoardSnapshot = { tool: saved.tool, spec: saved.spec };
    const sheets = buildBoardBookSheets(snapshot, design);
    if (!sheets?.length) {
      flash("That board could not be built for this book.", "error");
      return;
    }
    const added: BookPage[] = sheets.map((_, index) => ({
      id: uid(),
      kind: "board",
      title: `${saved.name}${sheets.length > 1 ? ` — page ${index + 1}` : ""}`,
      subtitle: "",
      note: "",
      board: snapshot,
      sheet: index,
    }));
    setBook((current) => ({ ...current, pages: [...current.pages, ...added] }));
    setPreviewBookPageId(added[0].id);
    flash(`Added ${added.length} board page${added.length === 1 ? "" : "s"} from ${saved.name}.`, "ok");
  }

  function movePage(index: number, delta: number) {
    setBook((current) => {
      const pages = [...current.pages];
      const target = index + delta;
      if (target < 0 || target >= pages.length) return current;
      [pages[index], pages[target]] = [pages[target], pages[index]];
      return { ...current, pages };
    });
  }

  function removePage(id: string) {
    setBook((current) => ({ ...current, pages: current.pages.filter((page) => page.id !== id) }));
    setPreviewBookPageId((current) => (current === id ? null : current));
  }

  async function downloadBook() {
    if (book.pages.length === 0) {
      flash("Add at least one page to the book first.", "info");
      return;
    }
    setBusy("book");
    try {
      const pages = bookToPdfPages(book, design);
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
      const response = await fetch(
        savedBookId ? `/api/word-search/books/${savedBookId}` : "/api/word-search/books",
        {
          method: savedBookId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: book.title, book, design }),
        }
      );
      if (response.status === 401) {
        setSignedIn(false);
        flash("Create a free account to save books.", "info");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save that book.");
      if (!savedBookId && data.book?.id) setSavedBookId(String(data.book.id));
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
      const response = await fetch(`/api/word-search/books/${id}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not open that book.");
      if (data.book?.book) {
        const loaded = data.book.book as BookSpec;
        setBook({ ...loaded, pages: loaded.pages ?? [], mysteryAnswer: loaded.mysteryAnswer ?? "" });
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
    const payload = JSON.stringify({ app: "trytools-word-search", version: 1, book, design }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileBase(book.title || "puzzle-book")}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    flash("Book exported — keep the .json as your backup.", "ok");
  }

  async function importBook(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { book?: BookSpec; design?: DesignSpec };
      if (!parsed.book || !Array.isArray(parsed.book.pages)) {
        throw new Error("That file is not a TryTools puzzle book.");
      }
      setBook({
        ...parsed.book,
        pages: parsed.book.pages,
        mysteryAnswer: parsed.book.mysteryAnswer ?? "",
      });
      if (parsed.design) setDesign({ ...defaultDesign(), ...parsed.design });
      setSavedBookId(null);
      setPreviewBookPageId(parsed.book.pages[0]?.id ?? null);
      setTab("book");
      flash(`Imported ${parsed.book.pages.length} pages.`, "ok");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not read that file.", "error");
    }
  }

  async function deleteBook(id: string) {
    try {
      await fetch(`/api/word-search/books/${id}`, { method: "DELETE" });
      if (savedBookId === id) setSavedBookId(null);
      await refreshSaves();
    } catch {
      flash("Could not delete that book.", "error");
    }
  }

  const gridPresets = [10, 12, 15, 18, 20, 25];
  const fitSize = clampGrid(Math.round(Math.min(pageSizeFor(design).width, pageSizeFor(design).height) * 1.9));
  const tooLong = words.filter((word) => word.length > Math.max(spec.rows, spec.cols));
  const bookPreviewIndex = previewBookPageId
    ? book.pages.findIndex((page) => page.id === previewBookPageId)
    : -1;
  const previewNumber = tab === "book" && bookPreviewIndex >= 0 ? bookPreviewIndex + 1 : 1;
  const previewTotal = tab === "book" && book.pages.length > 0 ? book.pages.length : includeSolution ? 2 : 1;

  return (
    <div className="space-y-5">
      <ToolPanel>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => void downloadCurrent()} disabled={busy === "pdf"} className="btn-primary">
            {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download PDF
          </button>
          <button type="button" onClick={() => void savePuzzle()} disabled={busy === "puzzle"} className="btn-secondary">
            {busy === "puzzle" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save puzzle
          </button>
          <button type="button" onClick={regenerate} className="btn-secondary">
            <RefreshCw className="h-4 w-4" /> New layout
          </button>
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-slate-600">
            <input
              type="checkbox"
              checked={includeSolution}
              onChange={(event) => setIncludeSolution(event.target.checked)}
              className="h-3.5 w-3.5 accent-brand-600"
            />
            Include solution page
          </label>
          <span className="ml-auto text-[11px] text-slate-400">
            {words.length} words · {spec.rows}×{spec.cols} grid ·{" "}
            {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
          </span>
        </div>

        {status.message && (
          <div className="mt-3">
            <Notice message={status.message} kind={status.kind} />
          </div>
        )}

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div>
            <Segmented
              value={tab}
              onChange={(value) => setTab(value as Tab)}
              options={[
                { value: "puzzle", label: "Puzzle" },
                { value: "words", label: "Word lists" },
                { value: "design", label: "Design" },
                { value: "book", label: "Book" },
              ]}
            />

            <div className="mt-4 space-y-4">
              {tab === "puzzle" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Puzzle title"
                      value={spec.title}
                      onChange={(event) => patchSpec({ title: event.target.value })}
                      placeholder="Bugs & insects"
                    />
                    <Input
                      label="Subtitle"
                      value={spec.subtitle}
                      onChange={(event) => patchSpec({ subtitle: event.target.value })}
                      placeholder="Word search"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Rows"
                      type="number"
                      min={MIN_GRID}
                      max={MAX_GRID}
                      value={spec.rows}
                      onChange={(event) => patchSpec({ rows: clampGrid(Number(event.target.value)) })}
                    />
                    <Input
                      label="Columns"
                      type="number"
                      min={MIN_GRID}
                      max={MAX_GRID}
                      value={spec.cols}
                      onChange={(event) => patchSpec({ cols: clampGrid(Number(event.target.value)) })}
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {gridPresets.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => patchSpec({ rows: size, cols: size })}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          spec.rows === size && spec.cols === size
                            ? "border-brand-200 bg-brand-50 text-brand-700"
                            : "border-slate-200 text-slate-500 hover:border-slate-300"
                        }`}
                      >
                        {size}×{size}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => patchSpec({ rows: fitSize, cols: fitSize })}
                      className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-500 transition hover:border-slate-300"
                    >
                      Fit to page ({fitSize}×{fitSize})
                    </button>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="label">Grid shape</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SHAPE_OPTIONS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            // Built-in shapes are drawn inside a square, so a
                            // tall or wide grid would only add empty margins.
                            const square =
                              option.id !== "rectangle" && spec.rows !== spec.cols
                                ? { rows: Math.min(spec.rows, spec.cols), cols: Math.min(spec.rows, spec.cols) }
                                : {};
                            patchSpec({ shape: { kind: option.id }, ...square });
                          }}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                            shape.kind === option.id
                              ? "border-brand-200 bg-brand-50 text-brand-700"
                              : "border-slate-200 text-slate-500 hover:border-slate-300"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="btn-secondary cursor-pointer !py-2 text-[12px]">
                        {busy === "shape" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        {shape.kind === "custom" ? "Replace shape SVG" : "Upload a shape SVG"}
                        <input
                          type="file"
                          accept=".svg,image/svg+xml"
                          className="hidden"
                          disabled={busy === "shape"}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            void applyShapeFile(file);
                          }}
                        />
                      </label>
                      {shape.kind === "custom" ? (
                        <button
                          type="button"
                          onClick={() => patchSpec({ shape: { kind: "rectangle" } })}
                          className="chip"
                          title={shape.name}
                        >
                          <X className="h-3 w-3" /> {shapeLabel(shape)}
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
                      Letters stay inside the shape and the cells around it print blank — a circle, a heart or
                      a Santa silhouette. Solid shapes work best; fine line art loses detail.
                    </p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <Toggle
                      label="Allow backwards words"
                      checked={spec.allowReverse}
                      onChange={(value) => patchSpec({ allowReverse: value })}
                    />
                    <Toggle
                      label="Allow diagonals"
                      checked={spec.allowDiagonals}
                      onChange={(value) => patchSpec({ allowDiagonals: value })}
                    />
                    <Toggle
                      label="Words may cross"
                      checked={spec.allowSharedLetters}
                      onChange={(value) => patchSpec({ allowSharedLetters: value })}
                    />
                    <Toggle
                      label="Grid lines"
                      checked={design.gridLines}
                      onChange={(value) => patchDesign({ gridLines: value })}
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <Input
                      label="Mystery words — listed, never hidden"
                      value={mysteryText}
                      onChange={(event) => patchMysteryWords(event.target.value)}
                      placeholder="TREASURE, ISLAND"
                      hint="Solvers see these in the word list but cannot find them in the grid. Collecting one word per puzzle reveals the book's final answer."
                    />
                    {mysteryWords.length > 0 && (
                      <p className="mt-1.5 text-[11px] leading-5 text-emerald-700">
                        {mysteryWords.length} mystery {mysteryWords.length === 1 ? "word" : "words"} —
                        verified missing from the grid.
                        {puzzle.accidental > 0
                          ? " Remove a few words if a filler match remains elsewhere."
                          : ""}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
                    <Select
                      label="Solution marking"
                      value={design.solutionStyle}
                      onChange={(event) => patchDesign({ solutionStyle: event.target.value as SolutionStyle })}
                      options={[
                        { value: "highlight", label: "Coloured highlight bars" },
                        { value: "circle", label: "Circled answers" },
                        { value: "none", label: "No marking" },
                      ]}
                    />
                    <Select
                      label="Answer palette"
                      value={design.palette}
                      onChange={(event) => patchDesign({ palette: event.target.value as PaletteId })}
                      options={Object.entries(PALETTES).map(([value, item]) => ({ value, label: item.label }))}
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                        Saved puzzles
                      </p>
                      {!signedIn && (
                        <a href="/login?next=/tools/word-search-maker" className="text-[11px] font-semibold text-brand-600 hover:underline">
                          Sign in to save
                        </a>
                      )}
                    </div>
                    {savedPuzzles.length === 0 ? (
                      <Hint>Nothing saved yet. Build a layout and press “Save puzzle”.</Hint>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {savedPuzzles.map((item) => (
                          <li key={item.id} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset">
                            <span className="min-w-0 flex-1 truncate text-[12px] text-slate-700">{item.title}</span>
                            <button
                              type="button"
                              onClick={() => void loadPuzzle(item.id)}
                              className="text-[11px] font-semibold text-brand-600 hover:underline"
                            >
                              {busy === `load-${item.id}` ? "Opening…" : "Open"}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => void deletePuzzle(item.id)}
                              className="text-slate-400 transition hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}

              {tab === "words" && (
                <>
                  <TextArea
                    label="Words — one per line, or separated by commas"
                    rows={10}
                    value={wordsText}
                    onChange={(event) => setWordsText(event.target.value)}
                    placeholder={"AIRPORT\nPASSPORT\nTICKET"}
                    mono
                  />

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">{words.length} words</span>
                    <span>·</span>
                    <span>
                      longest {words.reduce((max, word) => Math.max(max, word.length), 0)} letters
                    </span>
                    <span>·</span>
                    <span>
                      {puzzle.placements.length} placed
                      {puzzle.unplaced.length > 0 ? `, ${puzzle.unplaced.length} did not fit` : ""}
                    </span>
                  </div>

                  {tooLong.length > 0 && (
                    <Notice
                      kind="error"
                      message={`These words are longer than the grid allows: ${tooLong.join(", ")}. Make the grid bigger or shorten them.`}
                    />
                  )}

                  <div>
                    <p className="label">Starter word packs</p>
                    <div className="flex flex-wrap gap-1.5">
                      {WORD_THEMES.map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => addTheme(theme)}
                          className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
                        >
                          <Plus className="mr-1 inline h-3 w-3" />
                          {theme.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Saved word lists</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <input
                        value={listName}
                        onChange={(event) => setListName(event.target.value)}
                        placeholder={`${spec.title} words`}
                        className="field h-9 flex-1 !py-1.5 text-[12px]"
                      />
                      <button type="button" onClick={() => void saveList()} disabled={busy === "list"} className="btn-secondary !py-1.5 text-[12px]">
                        {busy === "list" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                        Save list
                      </button>
                    </div>

                    {lists.length === 0 ? (
                      <div className="mt-2">
                        <Hint>
                          {signedIn
                            ? "No saved lists yet. Name this list and press save."
                            : "Sign in to keep word lists between visits."}
                        </Hint>
                      </div>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {lists.map((list) => (
                          <li key={list.id} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset">
                            <span className="min-w-0 flex-1 truncate text-[12px] text-slate-700">
                              {list.name}
                              <span className="ml-1.5 text-[11px] text-slate-400">{list.words.length}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setWordsText(list.words.join("\n"));
                                flash(`Loaded “${list.name}”.`, "ok");
                              }}
                              className="text-[11px] font-semibold text-brand-600 hover:underline"
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${list.name}`}
                              onClick={() => void deleteList(list.id)}
                              className="text-slate-400 transition hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}

              {tab === "design" && (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {(["classroom", "kdp", "coloring", "minimal"] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => patchDesign(designPreset(preset))}
                        className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
                      >
                        <Wand2 className="mr-1 inline h-3 w-3" />
                        {preset === "kdp" ? "KDP book" : preset === "coloring" ? "Coloring page" : preset[0].toUpperCase() + preset.slice(1)}
                      </button>
                    ))}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select
                      label="Page size"
                      value={design.pagePreset}
                      onChange={(event) => patchDesign({ pagePreset: event.target.value as PagePresetId })}
                      options={PAGE_PRESETS.map((preset) => ({ value: preset.id, label: preset.label }))}
                    />
                    <Select
                      label="Font"
                      value={design.font}
                      onChange={(event) => patchDesign({ font: event.target.value as DesignSpec["font"] })}
                      options={FONTS}
                    />
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <Toggle label="Landscape" checked={design.landscape} onChange={(value) => patchDesign({ landscape: value })} />
                    <Toggle
                      label="Show word list"
                      checked={design.showWordList}
                      onChange={(value) => patchDesign({ showWordList: value })}
                    />
                    <Toggle
                      label="Colour the words on solution pages"
                      checked={design.colorizeWordList}
                      onChange={(value) => patchDesign({ colorizeWordList: value })}
                    />
                    <Toggle
                      label="Page numbers"
                      checked={design.pageNumbers}
                      onChange={(value) => patchDesign({ pageNumbers: value })}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="label" htmlFor="bg-color">Background</label>
                      <input
                        id="bg-color"
                        type="color"
                        value={design.background === "transparent" ? "#ffffff" : design.background}
                        onChange={(event) => patchDesign({ background: event.target.value })}
                        className="h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="title-color">Text colour</label>
                      <input
                        id="title-color"
                        type="color"
                        value={design.titleColor}
                        onChange={(event) => patchDesign({ titleColor: event.target.value, gridColor: event.target.value })}
                        className="h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="border-color">Border colour</label>
                      <input
                        id="border-color"
                        type="color"
                        value={design.borderColor}
                        onChange={(event) => patchDesign({ borderColor: event.target.value })}
                        className="h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select
                      label="Border"
                      value={design.border}
                      onChange={(event) => patchDesign({ border: event.target.value as DesignSpec["border"] })}
                      options={BORDERS}
                    />
                    <Select
                      label="Letter case"
                      value={design.letterCase}
                      onChange={(event) => patchDesign({ letterCase: event.target.value as DesignSpec["letterCase"] })}
                      options={[
                        { value: "upper", label: "UPPERCASE" },
                        { value: "lower", label: "lowercase" },
                      ]}
                    />
                  </div>

                  <div>
                    <label className="label" htmlFor="title-scale">
                      Title size — {Math.round(design.titleScale * 100)}%
                    </label>
                    <input
                      id="title-scale"
                      type="range"
                      min={0.7}
                      max={1.6}
                      step={0.05}
                      value={design.titleScale}
                      onChange={(event) => patchDesign({ titleScale: Number(event.target.value) })}
                      className="w-full accent-brand-600"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Artwork</p>

                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                      <label className="btn-secondary cursor-pointer !py-2 text-[12px]">
                        <ImagePlus className="h-3.5 w-3.5" /> Header art
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            void uploadImage(file, (dataUrl) => patchDesign({ headerImage: dataUrl }));
                          }}
                        />
                      </label>
                      <label className="btn-secondary cursor-pointer !py-2 text-[12px]">
                        <ImagePlus className="h-3.5 w-3.5" /> Page background
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            void uploadImage(file, (dataUrl) => patchDesign({ backgroundImage: dataUrl }));
                          }}
                        />
                      </label>
                      <label className="btn-secondary cursor-pointer !py-2 text-[12px]">
                        <ImagePlus className="h-3.5 w-3.5" /> Watermark art
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            void uploadImage(file, (dataUrl) => patchDesign({ watermarkImage: dataUrl }));
                          }}
                        />
                      </label>
                    </div>

                    {busy === "image" && <p className="mt-2 text-[11px] text-slate-400">Processing image…</p>}

                    {(design.headerImage || design.backgroundImage || design.watermarkImage) && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {design.headerImage && (
                          <button type="button" onClick={() => patchDesign({ headerImage: "" })} className="chip">
                            <X className="h-3 w-3" /> Remove header art
                          </button>
                        )}
                        {design.backgroundImage && (
                          <button type="button" onClick={() => patchDesign({ backgroundImage: "" })} className="chip">
                            <X className="h-3 w-3" /> Remove background
                          </button>
                        )}
                        {design.watermarkImage && (
                          <button type="button" onClick={() => patchDesign({ watermarkImage: "" })} className="chip">
                            <X className="h-3 w-3" /> Remove watermark art
                          </button>
                        )}
                      </div>
                    )}

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Input
                        label="Watermark text"
                        value={design.watermarkText}
                        onChange={(event) => patchDesign({ watermarkText: event.target.value })}
                        placeholder="Made with TryTools"
                      />
                      <div>
                        <label className="label" htmlFor="wm-opacity">
                          Watermark opacity — {Math.round(design.watermarkOpacity * 100)}%
                        </label>
                        <input
                          id="wm-opacity"
                          type="range"
                          min={0.03}
                          max={0.5}
                          step={0.01}
                          value={design.watermarkOpacity}
                          onChange={(event) => patchDesign({ watermarkOpacity: Number(event.target.value) })}
                          className="w-full accent-brand-600"
                        />
                      </div>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Input
                        label="Footer text"
                        value={design.footerText}
                        onChange={(event) => patchDesign({ footerText: event.target.value })}
                        placeholder="© 2026 Your name"
                      />
                      <div>
                        <label className="label" htmlFor="bg-opacity">
                          Background image strength — {Math.round(design.backgroundImageOpacity * 100)}%
                        </label>
                        <input
                          id="bg-opacity"
                          type="range"
                          min={0.05}
                          max={1}
                          step={0.01}
                          value={design.backgroundImageOpacity}
                          onChange={(event) => patchDesign({ backgroundImageOpacity: Number(event.target.value) })}
                          className="w-full accent-brand-600"
                        />
                      </div>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="header-height">
                          Header art height — {design.headerImageHeight.toFixed(2)}"
                        </label>
                        <input
                          id="header-height"
                          type="range"
                          min={0.4}
                          max={2.5}
                          step={0.05}
                          value={design.headerImageHeight}
                          onChange={(event) => patchDesign({ headerImageHeight: Number(event.target.value) })}
                          className="w-full accent-brand-600"
                        />
                      </div>
                      <Select
                        label="Word list columns"
                        value={String(design.wordListColumns)}
                        onChange={(event) => patchDesign({ wordListColumns: Number(event.target.value) })}
                        options={[
                          { value: "0", label: "Automatic" },
                          { value: "1", label: "1 column" },
                          { value: "2", label: "2 columns" },
                          { value: "3", label: "3 columns" },
                          { value: "4", label: "4 columns" },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <Toggle
                      label="Print instructions under the title"
                      checked={design.showInstructions}
                      onChange={(value) => patchDesign({ showInstructions: value })}
                    />
                    {design.showInstructions && (
                      <div className="mt-2">
                        <TextArea
                          rows={2}
                          value={design.instructionsText}
                          onChange={(event) => patchDesign({ instructionsText: event.target.value })}
                        />
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <Toggle
                      label="Show the mystery words on solution pages"
                      checked={design.showMysteryAnswers}
                      onChange={(value) => patchDesign({ showMysteryAnswers: value })}
                    />
                    <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
                      Solution pages note which words are deliberately missing from the grid.
                    </p>
                  </div>
                </>
              )}

              {tab === "book" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Book title"
                      value={book.title}
                      onChange={(event) => setBook((current) => ({ ...current, title: event.target.value }))}
                    />
                    <Input
                      label="Subtitle"
                      value={book.subtitle}
                      onChange={(event) => setBook((current) => ({ ...current, subtitle: event.target.value }))}
                      placeholder="100 puzzles for kids"
                    />
                  </div>
                  <Input
                    label="Author / imprint"
                    value={book.author}
                    onChange={(event) => setBook((current) => ({ ...current, author: event.target.value }))}
                    placeholder="Your name"
                  />

                  <Input
                    label="Mystery answer (revealed at the end)"
                    value={book.mysteryAnswer}
                    onChange={(event) =>
                      setBook((current) => ({ ...current, mysteryAnswer: event.target.value }))
                    }
                    placeholder="THE GOLDEN KEY"
                    hint="Printed on the answer-key page. Leave blank to hide it."
                  />

                  <div>
                    <p className="label">Add pages</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => addBookPage("cover")} className="chip">
                        <Plus className="h-3 w-3" /> Cover
                      </button>
                      <button type="button" onClick={() => addBookPage("title")} className="chip">
                        <Plus className="h-3 w-3" /> Title page
                      </button>
                      <button type="button" onClick={() => addBookPage("toc")} className="chip">
                        <Plus className="h-3 w-3" /> Contents
                      </button>
                      <button type="button" onClick={() => addBookPage("puzzle")} className="chip">
                        <Plus className="h-3 w-3" /> Current puzzle
                      </button>
                      <button type="button" onClick={() => addBookPage("solution")} className="chip">
                        <Plus className="h-3 w-3" /> Its solution
                      </button>
                      <button type="button" onClick={() => addBookPage("decorate")} className="chip">
                        <Plus className="h-3 w-3" /> Decorative page
                      </button>
                      <button type="button" onClick={() => addBookPage("mystery")} className="chip">
                        <Plus className="h-3 w-3" /> Collect-the-words page
                      </button>
                      <button type="button" onClick={() => addBookPage("answers")} className="chip">
                        <Plus className="h-3 w-3" /> Mystery answer key
                      </button>
                      <button type="button" onClick={() => addBookPage("blank")} className="chip">
                        <Plus className="h-3 w-3" /> Blank
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Select
                        label="Decorative pattern"
                        value={newPattern}
                        onChange={(event) => setNewPattern(event.target.value as DecorativePattern)}
                        options={PATTERNS}
                        className="!py-2 text-[12px]"
                      />
                      <Hint>Used by the “Decorative page” button.</Hint>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Card decks</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSavedCardDecks(loadSavedCardDecks());
                          setSavedBoards(loadSavedBoards());
                        }}
                        className="text-[11px] font-semibold text-brand-600 hover:underline"
                      >
                        Refresh
                      </button>
                    </div>
                    {savedCardDecks.length === 0 ? (
                      <div className="mt-2 space-y-1">
                        <Hint>
                          Open a card maker, build a deck and press “Save for puzzle books”, then refresh here to add its sheets to this
                          book.
                        </Hint>
                        <a href="/categories/cards" className="text-[11px] font-semibold text-brand-600 hover:underline">
                          Browse card makers
                        </a>
                      </div>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {savedCardDecks.map((deck) => {
                          const name = CARD_TOOLS.find((tool) => tool.slug === deck.tool)?.name ?? deck.tool;
                          return (
                            <li key={deck.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[12px] font-medium text-slate-700">{deck.name}</p>
                                <p className="truncate text-[10px] uppercase tracking-wide text-slate-400">
                                  {name} · saved {(deck.updatedAt ?? "").slice(0, 10)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => addCardDeck(deck, "cards")}
                                className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700"
                              >
                                Add fronts
                              </button>
                              <button
                                type="button"
                                onClick={() => addCardDeck(deck, "backs")}
                                className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700"
                              >
                                Add backs
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Game boards</p>
                      <button
                        type="button"
                        onClick={() => setSavedBoards(loadSavedBoards())}
                        className="text-[11px] font-semibold text-brand-600 hover:underline"
                      >
                        Refresh
                      </button>
                    </div>
                    {savedBoards.length === 0 ? (
                      <div className="mt-2 space-y-1">
                        <Hint>
                          Open a board maker, build a board and press “Save for books”, then refresh here to add its pages to this book.
                        </Hint>
                        <a href="/categories/boards" className="text-[11px] font-semibold text-brand-600 hover:underline">
                          Browse board makers
                        </a>
                      </div>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {savedBoards.map((saved) => {
                          const name = BOARD_TOOLS.find((tool) => tool.boardSlug === saved.tool)?.name ?? saved.tool;
                          return (
                            <li key={saved.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[12px] font-medium text-slate-700">{saved.name}</p>
                                <p className="truncate text-[10px] uppercase tracking-wide text-slate-400">
                                  {name} · saved {(saved.updatedAt ?? "").slice(0, 10)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => addBoardToBook(saved)}
                                className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-brand-300 hover:text-brand-700"
                              >
                                Add pages
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                        Pages · {book.pages.length}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
                        {design.landscape ? " landscape" : ""}
                      </span>
                    </div>

                    {book.pages.length === 0 ? (
                      <div className="mt-2">
                        <Hint>Add the current puzzle, a cover, contents and decorative pages to build a book.</Hint>
                      </div>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {book.pages.map((page, index) => (
                          <li
                            key={page.id}
                            className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ring-1 ring-inset transition ${
                              previewBookPageId === page.id
                                ? "bg-brand-50/60 ring-brand-200"
                                : "bg-white ring-slate-200"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setPreviewBookPageId(page.id)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <span className="block truncate text-[12px] font-medium text-slate-700">
                                {page.title || page.kind}
                              </span>
                              <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                                {page.kind}
                                {page.sheet !== undefined ? ` · sheet ${page.sheet + 1}` : ""} · page {index + 1}
                              </span>
                            </button>
                            <span className="grid h-9 w-7 shrink-0 place-items-center overflow-hidden rounded ring-1 ring-slate-200">
                              <PageThumb page={bookPages[index] ?? { kind: "blank" }} design={design} />
                            </span>
                            <button
                              type="button"
                              aria-label="Move up"
                              onClick={() => movePage(index, -1)}
                              className="text-slate-400 hover:text-slate-700"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move down"
                              onClick={() => movePage(index, 1)}
                              className="text-slate-400 hover:text-slate-700"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Remove page"
                              onClick={() => removePage(page.id)}
                              className="text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => void downloadBook()} disabled={busy === "book"} className="btn-primary !py-2 text-[12px]">
                        {busy === "book" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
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
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Saved books</p>
                    {savedBooks.length === 0 ? (
                      <div className="mt-2">
                        <Hint>{signedIn ? "No books saved yet." : "Sign in to keep books in your library."}</Hint>
                      </div>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {savedBooks.map((item) => (
                          <li key={item.id} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200 ring-inset">
                            <span className="min-w-0 flex-1 truncate text-[12px] text-slate-700">{item.title}</span>
                            <button
                              type="button"
                              onClick={() => void loadBook(item.id)}
                              className="text-[11px] font-semibold text-brand-600 hover:underline"
                            >
                              {busy === `load-book-${item.id}` ? "Opening…" : "Open"}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => void deleteBook(item.id)}
                              className="text-slate-400 transition hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Segmented
                value={view}
                onChange={(value) => {
                  setView(value as "puzzle" | "solution");
                  setPreviewBookPageId(null);
                  if (tab === "book") setTab("puzzle");
                }}
                options={[
                  { value: "puzzle", label: "Puzzle" },
                  { value: "solution", label: "Solution" },
                ]}
              />
              <span className="text-[11px] text-slate-400">
                {tab === "book" && previewNumber > 1 ? `Page ${previewNumber} of ${previewTotal}` : "Print preview"}
              </span>
            </div>

            <PagePreview
              design={design}
              page={previewPage}
              pageNumber={previewNumber}
              totalPages={previewTotal}
            />

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3 w-3" /> Print-ready at{" "}
                {PAGE_PRESETS.find((preset) => preset.id === design.pagePreset)?.label}
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: paletteFor(design.palette)[0] }}
                />
                {puzzle.placements.length} answers placed
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Letters</p>
                <p className={letterPoints < 7 ? "font-semibold text-amber-700" : "font-semibold text-slate-700"}>
                  {letterPoints.toFixed(1)} pt
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Word list</p>
                <p className={design.showWordList && listPoints < 6.5 ? "font-semibold text-amber-700" : "font-semibold text-slate-700"}>
                  {design.showWordList ? `${listPoints.toFixed(1)} pt` : "hidden"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Mystery</p>
                <p className="font-semibold text-slate-700">
                  {puzzle.mystery.length > 0 ? `${puzzle.mystery.length} hidden` : "none"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                <p className="text-[10px] uppercase tracking-wide text-slate-400">Duplicates</p>
                <p className={puzzle.accidental > 0 ? "font-semibold text-amber-700" : "font-semibold text-emerald-700"}>
                  {puzzle.unplaced.length > 0
                    ? `${puzzle.unplaced.length} dropped`
                    : puzzle.accidental > 0
                      ? `${puzzle.accidental} extra`
                      : "clean"}
                </p>
              </div>
            </div>

            {puzzle.unplaced.length > 0 && (
              <div className="mt-2">
                <Notice
                  kind="error"
                  message={`Not enough room for: ${puzzle.unplaced.join(", ")}. Increase the grid or remove a few words.`}
                />
              </div>
            )}

            {tooDense && (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-5 text-amber-800">
                <span className="font-semibold">This page is too tight to print comfortably.</span> Letters
                would print at about {letterPoints.toFixed(1)}pt
                {design.showWordList && words.length > 0
                  ? ` and the word list at ${listPoints.toFixed(1)}pt`
                  : ""}
                . Use a larger page, a smaller grid or fewer words.
              </div>
            )}

            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              The solution page marks every answer with{" "}
              {design.solutionStyle === "circle" ? "circles" : design.solutionStyle === "highlight" ? "coloured bars" : "no marks"}
              {" "}and tints it in{" "}
              <span style={{ color: tintColor(paletteFor(design.palette)[0], 0.1) }}>
                {PALETTES[design.palette].label.toLowerCase()}
              </span>
              .
            </p>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
}
