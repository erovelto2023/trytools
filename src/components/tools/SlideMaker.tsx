"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Code,
  Copy,
  Download,
  Image as ImageIcon,
  Plus,
  Play,
  Redo2,
  Square,
  StickyNote,
  Table as TableIcon,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import SlideCanvas from "@/lib/slides/SlideCanvas";
import {
  FONTS,
  LAYOUTS,
  SLIDE_HEIGHT_IN,
  SLIDE_WIDTH_IN,
  THEMES,
  TRANSITIONS,
  clamp,
  defaultRows,
  htmlElement,
  imageElement,
  newDeck,
  newId,
  newSlide,
  recolourDeck,
  sanitizeDeck,
  shapeElement,
  tableElement,
  textElement,
  themeById,
  type Deck,
  type ElementType,
  type FontId,
  type HAlign,
  type LayoutId,
  type Slide,
  type SlideElement,
  type ThemeId,
  type Transition,
  type VAlign,
} from "@/lib/slides/types";
import { renderHtmlCover } from "@/lib/slides/cover";
import { measureTextFit } from "@/lib/slides/fit";
import { htmlHasList, htmlToPlainText, parseHtml } from "@/lib/slides/html";
import { buildPptx, deckFileName } from "@/lib/slides/pptx";
import { buildPdf } from "@/lib/slides/pdf";

const DECK_KEY = "tt-slide-deck-v1";
const MAX_HISTORY = 40;
const MAX_PIXELS = 1600;

function loadDeck(): Deck | null {
  try {
    const raw = localStorage.getItem(DECK_KEY);
    return raw ? sanitizeDeck(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Reads a picture the user picked and turns it into a PNG no wider than 1600 px. */
async function prepareImage(file: File): Promise<{ src: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_PIXELS / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return { src: canvas.toDataURL("image/png"), width, height };
}

/** A picture box in percent that keeps the picture's own shape. */
function textToRows(text: string): string[][] {
  const rows = text
    .split("\n")
    .slice(0, 12)
    .map((line) =>
      line
        .split("|")
        .slice(0, 8)
        .map((cell) => cell.trim().slice(0, 300))
    );
  const width = Math.max(1, ...rows.map((row) => row.length));
  return rows.map((row) => [...row, ...Array<string>(width - row.length).fill("")]);
}

function imageBox(width: number, height: number): { w: number; h: number } {
  const w = 36;
  const heightIn = (w / 100) * SLIDE_WIDTH_IN * (height / width);
  return { w, h: clamp(Math.round((heightIn / SLIDE_HEIGHT_IN) * 1000) / 10, 8, 82) };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-3 last:border-b-0">
      <p className="mb-2 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{title}</p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function NumberBox({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 0.5,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-medium text-slate-500">{label}</span>
      <input
        type="number"
        value={Math.round(value * 10) / 10}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(clamp(next, min, max));
        }}
        className="field !px-2 !py-1.5 text-[12px]"
      />
    </label>
  );
}

function ColourBox({
  label,
  value,
  onChange,
  allowNone = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  allowNone?: boolean;
}) {
  return (
    <label className="flex items-center justify-between gap-2">
      <span className="text-[11.5px] text-slate-600">{label}</span>
      <span className="flex items-center gap-1.5">
        {allowNone ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className={`rounded-md border px-1.5 py-0.5 text-[10px] ${
              value ? "border-slate-200 text-slate-500" : "border-sky-400 bg-sky-50 text-sky-700"
            }`}
          >
            None
          </button>
        ) : null}
        <input
          type="color"
          value={value || "#ffffff"}
          onChange={(event) => onChange(event.target.value)}
          aria-label={label}
          className="h-7 w-9 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5"
        />
      </span>
    </label>
  );
}

export function SlideMaker() {
  const [deck, setDeck] = useState<Deck | null>(null);
  const [currentId, setCurrentId] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<
    { elementId: string; row: number; col: number } | null
  >(null);
  const [history, setHistory] = useState<Deck[]>([]);
  const [future, setFuture] = useState<Deck[]>([]);
  const [presenting, setPresenting] = useState(false);
  const [presentIndex, setPresentIndex] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [busy, setBusy] = useState<"pptx" | "pdf" | null>(null);
  const [status, setStatus] = useState("");
  const [coverState, setCoverState] = useState<"idle" | "drawing" | "error">("idle");
  /** Slide that asked to clear its boxes after a cover was drawn. */
  const [clearPrompt, setClearPrompt] = useState<string | null>(null);
  const coverRun = useRef(0);
  /** Slides that already asked once, so typing does not ask again and again. */
  const clearAsked = useRef<Set<string>>(new Set());
  /** Last cover code seen for each slide, to tell an edit from a first load. */
  const coverSeen = useRef<Map<string, string>>(new Map());

  const deckRef = useRef<Deck | null>(null);
  deckRef.current = deck;
  const fileRef = useRef<HTMLInputElement>(null);
  const pickFor = useRef<{ kind: "slide" } | { kind: "element"; id: string } | null>(null);
  const railRef = useRef<HTMLElement>(null);
  /** Time of the last rail drop, so its click does not open a slide. */
  const justDragged = useRef(0);
  const dragRef = useRef<{
    id: string;
    index: number;
    startX: number;
    startY: number;
    active: boolean;
    over?: number;
  } | null>(null);
  const [dragSlide, setDragSlide] = useState<{ id: string; over: number } | null>(null);

  useEffect(() => {
    const saved = loadDeck();
    const start = saved ?? newDeck("My presentation");
    setDeck(start);
    setCurrentId(start.slides[0]?.id ?? "");
    setStatus(saved ? "Your last deck is open." : "A new deck is open. Change anything you like.");
  }, []);

  /* The deck is kept in this browser between visits. */
  useEffect(() => {
    if (!deck) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(DECK_KEY, JSON.stringify(deck));
      } catch {
        setStatus("This deck is too large to keep in the browser. Download the PowerPoint file to keep it.");
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [deck]);

  const theme = useMemo(() => themeById(deck?.theme), [deck?.theme]);
  const slide = useMemo<Slide | null>(() => {
    if (!deck) return null;
    return deck.slides.find((item) => item.id === currentId) ?? deck.slides[0] ?? null;
  }, [deck, currentId]);
  const selected = slide?.elements.find((element) => element.id === selectedId) ?? null;
  const selectedHtml = selected && selected.type === "html" ? parseHtml(selected.html ?? "") : null;
  const textFit =
    selected && selected.type === "text"
      ? measureTextFit(selected)
      : selectedHtml
        ? measureTextFit({
            text: htmlToPlainText(selectedHtml),
            font: selected?.font,
            size: selected?.size ?? 16,
            lineHeight: selected?.lineHeight,
            w: selected?.w,
            h: selected?.h,
            bullets: htmlHasList(selectedHtml),
          })
        : null;

  useEffect(() => {
    if (!deck) return;
    if (deck.slides.some((item) => item.id === currentId)) return;
    setCurrentId(deck.slides[0]?.id ?? "");
  }, [deck, currentId]);

  /* A cell editor never follows you to another slide. */
  useEffect(() => {
    setEditingCell(null);
  }, [currentId]);

  const commit = useCallback((next: Deck) => {
    const previous = deckRef.current;
    if (previous) {
      setHistory((items) => [...items.slice(-(MAX_HISTORY - 1)), previous]);
      setFuture([]);
    }
    setDeck(next);
  }, []);

  const patchDeck = useCallback(
    (recipe: (deck: Deck) => Deck, options: { record?: boolean } = {}) => {
      const previous = deckRef.current;
      if (!previous) return;
      const next = recipe(previous);
      if (options.record === false) setDeck(next);
      else commit(next);
    },
    [commit]
  );

  const patchSlide = useCallback(
    (patch: Partial<Slide>, record = true) => {
      if (!slide) return;
      patchDeck(
        (current) => ({
          ...current,
          slides: current.slides.map((item) => (item.id === slide.id ? { ...item, ...patch } : item)),
        }),
        { record }
      );
    },
    [patchDeck, slide]
  );

  const patchElement = useCallback(
    (id: string, patch: Partial<SlideElement>, record = true) => {
      if (!slide) return;
      patchDeck(
        (current) => ({
          ...current,
          slides: current.slides.map((item) =>
            item.id === slide.id
              ? {
                  ...item,
                  elements: item.elements.map((element) =>
                    element.id === id ? { ...element, ...patch } : element
                  ),
                }
              : item
          ),
        }),
        { record }
      );
    },
    [patchDeck, slide]
  );

  async function drawCoverFor(slideId: string, html: string, options: { ask?: boolean } = {}) {
    const run = coverRun.current + 1;
    coverRun.current = run;
    setCoverState("drawing");
    try {
      const image = await renderHtmlCover(html);
      if (coverRun.current !== run) return;
      patchDeck(
        (current) => ({
          ...current,
          slides: current.slides.map((item) =>
            item.id === slideId ? { ...item, coverImage: image } : item
          ),
        }),
        { record: false }
      );
      setCoverState("idle");
      /* The boxes would sit on top of the cover, so offer to clear them. */
      if (options.ask && !clearAsked.current.has(slideId)) {
        const target = deckRef.current?.slides.find((item) => item.id === slideId);
        if (target && target.elements.length > 0) {
          clearAsked.current.add(slideId);
          setClearPrompt(slideId);
        }
      }
    } catch {
      if (coverRun.current !== run) return;
      setCoverState("error");
    }
  }

  /* Redraw a cover shortly after the code stops changing. */
  useEffect(() => {
    const html = slide?.coverHtml?.trim() ?? "";
    const slideId = slide?.id;
    if (!slideId) return;
    const seen = coverSeen.current;
    const first = !seen.has(slideId);
    seen.set(slideId, html);
    if (!html) return;
    const timer = setTimeout(() => {
      void drawCoverFor(slideId, html, { ask: !first });
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide?.id, slide?.coverHtml, patchDeck]);

  function drawCoverNow() {
    if (!slide) return;
    const html = (slide.coverHtml ?? "").trim();
    if (!html) {
      setStatus("Write some HTML in the box first.");
      return;
    }
    clearAsked.current.delete(slide.id);
    void drawCoverFor(slide.id, html, { ask: true });
  }

  function removeCover() {
    coverRun.current += 1;
    if (slide) clearAsked.current.delete(slide.id);
    setClearPrompt(null);
    patchSlide({ coverHtml: "", coverImage: "" });
    setCoverState("idle");
    setStatus("The HTML cover is removed.");
  }

  function clearBoxesForCover() {
    if (!slide) return;
    patchSlide({ elements: [] });
    setSelectedId(null);
    setEditingId(null);
    setEditingCell(null);
    setClearPrompt(null);
    setStatus("The slide boxes are cleared. The cover shows alone.");
  }

  function keepBoxesForCover() {
    setClearPrompt(null);
    setStatus("The slide boxes are kept.");
  }

  const startGesture = useCallback(() => {
    if (deckRef.current) {
      setHistory((items) => [...items.slice(-(MAX_HISTORY - 1)), deckRef.current as Deck]);
      setFuture([]);
    }
  }, []);

  function undo() {
    const previous = history.at(-1);
    if (!previous || !deck) return;
    setFuture((items) => [deck, ...items].slice(0, MAX_HISTORY));
    setHistory((items) => items.slice(0, -1));
    setDeck(previous);
    setStatus("Undone.");
  }

  function redo() {
    const next = future[0];
    if (!next || !deck) return;
    setHistory((items) => [...items, deck].slice(-MAX_HISTORY));
    setFuture((items) => items.slice(1));
    setDeck(next);
    setStatus("Redone.");
  }

  function addSlide(layout: LayoutId) {
    if (!deck) return;
    const fresh = newSlide(layout, theme, deck.title);
    const index = deck.slides.findIndex((item) => item.id === currentId);
    patchDeck((current) => {
      const copy = [...current.slides];
      copy.splice(index + 1, 0, fresh);
      return { ...current, slides: copy };
    });
    setCurrentId(fresh.id);
    setSelectedId(null);
    setAddOpen(false);
    setStatus("Slide added.");
  }

  function duplicateSlide(id = currentId) {
    if (!deck) return;
    const source = deck.slides.find((item) => item.id === id);
    if (!source) return;
    const index = deck.slides.findIndex((item) => item.id === id);
    const copy: Slide = {
      ...source,
      id: newId("slide"),
      elements: source.elements.map((element) => ({
        ...element,
        id: newId("el"),
        rows: element.rows?.map((row) => [...row]),
      })),
    };
    patchDeck((current) => {
      const slides = [...current.slides];
      slides.splice(index + 1, 0, copy);
      return { ...current, slides };
    });
    setCurrentId(copy.id);
    setSelectedId(null);
    setEditingCell(null);
    setStatus(`Slide copied to position ${index + 2}.`);
  }

  function removeSlide() {
    if (!deck || deck.slides.length <= 1) {
      setStatus("A deck needs at least one slide.");
      return;
    }
    const index = deck.slides.findIndex((item) => item.id === currentId);
    patchDeck((current) => ({
      ...current,
      slides: current.slides.filter((item) => item.id !== currentId),
    }));
    const next = deck.slides[index + 1] ?? deck.slides[index - 1];
    setCurrentId(next?.id ?? "");
    setSelectedId(null);
    setStatus("Slide deleted.");
  }

  function moveSlideTo(from: number, to: number) {
    if (!deck || from < 0 || from >= deck.slides.length) return;
    const target = clamp(to, 0, deck.slides.length - 1);
    if (from === target) return;
    patchDeck((current) => {
      const slides = [...current.slides];
      const [item] = slides.splice(from, 1);
      slides.splice(target, 0, item);
      return { ...current, slides };
    });
    setStatus(`Slide moved to position ${target + 1}.`);
  }

  function startSlideDrag(event: React.PointerEvent, id: string, index: number) {
    if (event.button !== 0) return;
    dragRef.current = { id, index, startX: event.clientX, startY: event.clientY, active: false };

    function onMove(moveEvent: PointerEvent) {
      const drag = dragRef.current;
      if (!drag) return;
      if (!drag.active) {
        if (Math.hypot(moveEvent.clientX - drag.startX, moveEvent.clientY - drag.startY) < 6) return;
        drag.active = true;
      }
      const items = railRef.current?.querySelectorAll<HTMLElement>("[data-slide-item]");
      if (!items?.length) return;
      let over = drag.index;
      let best = Number.POSITIVE_INFINITY;
      items.forEach((node, itemIndex) => {
        const rect = node.getBoundingClientRect();
        const dx = moveEvent.clientX - (rect.left + rect.width / 2);
        const dy = moveEvent.clientY - (rect.top + rect.height / 2);
        const distance = dx * dx + dy * dy;
        if (distance < best) {
          best = distance;
          over = itemIndex;
        }
      });
      drag.over = over;
      setDragSlide({ id: drag.id, over });
    }

    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const drag = dragRef.current;
      dragRef.current = null;
      setDragSlide(null);
      if (!drag?.active) return;
      /* The click that follows a drag must not change the open slide. */
      justDragged.current = Date.now();
      if (typeof drag.over === "number") moveSlideTo(drag.index, drag.over);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function addElement(type: ElementType) {
    if (!slide) return;
    const next =
      type === "text"
        ? textElement("New text", theme, { x: 28, y: 44, w: 44, h: 12 })
        : type === "html"
          ? htmlElement(theme)
          : type === "table"
            ? tableElement(theme, { x: 8, y: 26, w: 84, h: 48 })
            : type === "shape"
              ? shapeElement(theme, { x: 35, y: 35, w: 22, h: 14 })
              : imageElement({ src: "" });
    patchSlide({ elements: [...slide.elements, next] });
    setSelectedId(next.id);
    if (type === "text") setEditingId(next.id);
    setStatus(
      type === "text"
        ? "Text box added."
        : type === "html"
          ? "HTML block added. Write the code on the right."
          : type === "table"
            ? "Table added. Edit the cells on the right."
            : type === "shape"
              ? "Shape added."
              : "Picture box added. Use the panel on the right."
    );
  }

  function setTableRows(rows: string[][]) {
    if (!selected) return;
    patchElement(selected.id, { rows: rows.slice(0, 12) });
  }

  function addTableRow() {
    if (!selected) return;
    const rows = (selected.rows ?? defaultRows()).map((row) => [...row]);
    rows.push(Array<string>(rows[0]?.length ?? 1).fill(""));
    setTableRows(rows);
  }

  function removeTableRow() {
    if (!selected) return;
    const rows = (selected.rows ?? defaultRows()).map((row) => [...row]);
    if (rows.length <= 2) {
      setStatus("A table keeps a header row and one more row.");
      return;
    }
    rows.pop();
    setTableRows(rows);
  }

  function addTableColumn() {
    if (!selected) return;
    const rows = (selected.rows ?? defaultRows()).map((row) => [...row]);
    if ((rows[0]?.length ?? 0) >= 8) {
      setStatus("A table holds up to eight columns.");
      return;
    }
    setTableRows(rows.map((row) => [...row, ""]));
  }

  function removeTableColumn() {
    if (!selected) return;
    const rows = (selected.rows ?? defaultRows()).map((row) => [...row]);
    if ((rows[0]?.length ?? 0) <= 1) return;
    setTableRows(rows.map((row) => row.slice(0, -1)));
  }

  function duplicateElement() {
    if (!slide || !selected) return;
    const copy: SlideElement = {
      ...selected,
      id: `${selected.id}-copy-${Date.now().toString(36)}`,
      x: clamp(selected.x + 3, 0, 100 - selected.w),
      y: clamp(selected.y + 3, 0, 100 - selected.h),
    };
    patchSlide({ elements: [...slide.elements, copy] });
    setSelectedId(copy.id);
    setStatus("Box copied.");
  }

  function removeElement(id = selectedId) {
    if (!slide || !id) return;
    patchSlide({ elements: slide.elements.filter((element) => element.id !== id) });
    setSelectedId(null);
    setEditingId(null);
    setEditingCell(null);
    setStatus("Box deleted.");
  }

  function reorderElement(toFront: boolean) {
    if (!slide || !selected) return;
    const rest = slide.elements.filter((element) => element.id !== selected.id);
    patchSlide({ elements: toFront ? [...rest, selected] : [selected, ...rest] });
  }

  function beginTextEdit(id: string) {
    if (deckRef.current) {
      setHistory((items) => [...items.slice(-(MAX_HISTORY - 1)), deckRef.current as Deck]);
      setFuture([]);
    }
    setSelectedId(id);
    setEditingId(id);
    setEditingCell(null);
  }

  function beginCellEdit(id: string, row: number, col: number) {
    /* A Tab move keeps the same undo step, so one undo removes the whole run. */
    if (!editingCell && deckRef.current) {
      setHistory((items) => [...items.slice(-(MAX_HISTORY - 1)), deckRef.current as Deck]);
      setFuture([]);
    }
    setSelectedId(id);
    setEditingId(null);
    setEditingCell({ elementId: id, row, col });
  }

  function setCellText(id: string, row: number, col: number, text: string) {
    if (!slide) return;
    const target = slide.elements.find((element) => element.id === id);
    if (!target?.rows) return;
    const rows = target.rows.map((cells, rowIndex) =>
      rowIndex === row
        ? cells.map((cell, colIndex) => (colIndex === col ? text.slice(0, 300) : cell))
        : cells
    );
    patchElement(id, { rows }, false);
  }

  function chooseImage(target: { kind: "slide" } | { kind: "element"; id: string }) {
    pickFor.current = target;
    fileRef.current?.click();
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !slide) return;
    const target = pickFor.current;
    pickFor.current = null;
    try {
      const image = await prepareImage(file);
      if (target?.kind === "element") {
        patchElement(target.id, { src: image.src });
        setStatus("Picture replaced.");
        return;
      }
      if (target?.kind !== "slide") return;
      if (selected?.type === "image" && !selected.src) {
        const box = imageBox(image.width, image.height);
        patchElement(selected.id, { src: image.src, ...box });
      } else {
        const box = imageBox(image.width, image.height);
        const next = imageElement({
          src: image.src,
          ...box,
          x: clamp(100 - box.w - 6, 0, 100 - box.w),
          y: clamp((100 - box.h) / 2, 0, 100 - box.h),
        });
        patchSlide({ elements: [...slide.elements, next] });
        setSelectedId(next.id);
      }
      setStatus("Picture added.");
    } catch {
      setStatus("That file is not a picture this browser can read.");
    }
  }

  function applySlideBackgroundImage() {
    chooseImage({ kind: "slide" });
    setStatus("Pick a picture for the slide background.");
  }

  async function exportFile(kind: "pptx" | "pdf") {
    if (!deck) return;
    setBusy(kind);
    setStatus(kind === "pptx" ? "Building the PowerPoint file…" : "Building the PDF…");
    try {
      const blob = kind === "pptx" ? await buildPptx(deck) : await buildPdf(deck);
      const name = deckFileName(deck, kind);
      download(blob, name);
      setStatus(`${name} is ready. Check your downloads folder.`);
    } catch {
      setStatus(`The ${kind === "pptx" ? "PowerPoint file" : "PDF"} could not be built. Try fewer pictures.`);
    } finally {
      setBusy(null);
    }
  }

  function startPresent() {
    if (!deck) return;
    const index = Math.max(0, deck.slides.findIndex((item) => item.id === currentId));
    setPresentIndex(index);
    setPresenting(true);
    try {
      void document.documentElement.requestFullscreen?.();
    } catch {
      /* The full screen view still works inside the browser window. */
    }
  }

  function stopPresent() {
    setPresenting(false);
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
    } catch {
      /* Nothing to leave. */
    }
  }

  function startOver() {
    if (!deck) return;
    if (!window.confirm("Start a new deck? The current deck is replaced. Download it first if you want to keep it.")) {
      return;
    }
    const fresh = newDeck("My presentation");
    commit(fresh);
    setCurrentId(fresh.slides[0].id);
    setSelectedId(null);
    setEditingId(null);
    setStatus("New deck. The old one is gone from this browser.");
  }

  /* Keyboard shortcuts in the editor. */
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      const mod = event.ctrlKey || event.metaKey;
      if (presenting || typing) return;

      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (mod && event.key.toLowerCase() === "d" && selected) {
        event.preventDefault();
        duplicateElement();
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selected) {
        event.preventDefault();
        removeElement();
        return;
      }
      if (event.key === "Escape") {
        setSelectedId(null);
        setEditingId(null);
        setAddOpen(false);
        return;
      }
      if (event.key.startsWith("Arrow") && selected) {
        event.preventDefault();
        const step = event.shiftKey ? 5 : 1;
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        patchElement(selected.id, {
          x: clamp(selected.x + dx, 0, 100 - selected.w),
          y: clamp(selected.y + dy, 0, 100 - selected.h),
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  /* Keyboard and scroll lock in the full screen view. */
  useEffect(() => {
    if (!presenting || !deck) return;
    const total = deck.slides.length;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        stopPresent();
      } else if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
        event.preventDefault();
        setPresentIndex((index) => Math.min(total - 1, index + 1));
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        setPresentIndex((index) => Math.max(0, index - 1));
      } else if (event.key === "Home") {
        setPresentIndex(0);
      } else if (event.key === "End") {
        setPresentIndex(total - 1);
      } else if (event.key.toLowerCase() === "n") {
        setShowNotes((value) => !value);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [presenting, deck]);

  if (!deck || !slide) {
    return (
      <div className="card p-10 text-center">
        <p className="text-sm text-slate-500">Opening your deck…</p>
      </div>
    );
  }

  const presentationSlide = deck.slides[Math.min(presentIndex, deck.slides.length - 1)];
  const animClass =
    presentationSlide.transition === "fade"
      ? "tt-slide-fade"
      : presentationSlide.transition === "push"
        ? "tt-slide-push"
        : presentationSlide.transition === "wipe"
          ? "tt-slide-wipe"
          : "";

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5 sm:px-4">
        <input
          value={deck.title}
          onChange={(event) => patchDeck((current) => ({ ...current, title: event.target.value.slice(0, 120) }), { record: false })}
          aria-label="Deck title"
          className="field !w-auto min-w-0 flex-1 !py-1.5 text-[13px] font-semibold sm:max-w-[260px]"
        />
        <select
          value={deck.theme}
          onChange={(event) => patchDeck((current) => recolourDeck(current, event.target.value as ThemeId))}
          aria-label="Deck theme"
          className="field !w-auto !py-1.5 text-[12px]"
        >
          {THEMES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={!history.length}
            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!future.length}
            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={startOver} className="btn-ghost !px-2.5 !py-1.5 text-[12px]">
            New deck
          </button>
          <button type="button" onClick={startPresent} className="btn-secondary !px-3 !py-1.5 text-[12px]">
            <Play className="h-3.5 w-3.5" /> Present
          </button>
          <button
            type="button"
            onClick={() => exportFile("pptx")}
            disabled={busy !== null}
            className="btn-secondary !px-3 !py-1.5 text-[12px]"
          >
            <Download className="h-3.5 w-3.5" /> {busy === "pptx" ? "Building…" : "Download .pptx"}
          </button>
          <button
            type="button"
            onClick={() => exportFile("pdf")}
            disabled={busy !== null}
            className="btn-primary !px-3 !py-1.5 text-[12px]"
          >
            <Download className="h-3.5 w-3.5" /> {busy === "pdf" ? "Building…" : "Download PDF"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[168px_minmax(0,1fr)_296px]">
        <aside
          ref={railRef}
          className="flex gap-2 overflow-x-auto border-b border-slate-200 p-2 lg:block lg:overflow-visible lg:border-r lg:border-b-0"
        >
          {deck.slides.map((item, index) => {
            const dragging = dragSlide?.id === item.id;
            const dropTarget = Boolean(dragSlide) && dragSlide?.over === index && !dragging;
            return (
            <div
              key={item.id}
              data-slide-item
              className={`w-28 shrink-0 lg:mb-2 lg:w-full ${dragging ? "opacity-50" : ""} ${
                dropTarget ? "outline-2 outline-offset-2 outline-dashed outline-brand-500" : ""
              }`}
            >
              <button
                type="button"
                onPointerDown={(event) => startSlideDrag(event, item.id, index)}
                onClick={() => {
                  if (Date.now() - justDragged.current < 300) return;
                  setCurrentId(item.id);
                  setSelectedId(null);
                  setEditingId(null);
                  setEditingCell(null);
                }}
                title="Click to open. Drag to reorder."
                className={`block w-full cursor-grab overflow-hidden rounded-lg ring-1 transition ${
                  item.id === currentId ? "ring-2 ring-brand-500" : "ring-slate-200 hover:ring-slate-300"
                }`}
                aria-label={`Open slide ${index + 1}`}
                aria-current={item.id === currentId ? "true" : undefined}
              >
                <SlideCanvas
                  slide={item}
                  theme={theme}
                  label={`Slide ${index + 1} thumbnail`}
                  className="pointer-events-none"
                />
              </button>
              <div className="mt-1 flex items-center justify-between px-0.5 text-[10.5px] text-slate-500">
                <span>
                  {index + 1}
                  {item.notes.trim() ? <span className="ml-1 text-slate-400">notes</span> : null}
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => duplicateSlide(item.id)}
                    aria-label={`Copy slide ${index + 1}`}
                    title="Copy this slide"
                    className="rounded p-0.5 hover:bg-slate-100"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSlideTo(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`Move slide ${index + 1} up`}
                    className="rounded p-0.5 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ChevronUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSlideTo(index, index + 1)}
                    disabled={index === deck.slides.length - 1}
                    aria-label={`Move slide ${index + 1} down`}
                    className="rounded p-0.5 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </span>
              </div>
            </div>
            );
          })}

          <div className="w-28 shrink-0 lg:w-full">
            <button
              type="button"
              onClick={() => setAddOpen((value) => !value)}
              className="btn-secondary w-full !rounded-lg !px-2 !py-1.5 text-[12px]"
              aria-expanded={addOpen}
            >
              <Plus className="h-3.5 w-3.5" /> Add slide
            </button>
            {addOpen ? (
              <div className="mt-1 space-y-1 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
                {LAYOUTS.map((layout) => (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() => addSlide(layout.id)}
                    className="block w-full rounded-md px-2 py-1.5 text-left text-[11.5px] text-slate-700 hover:bg-slate-50"
                  >
                    <span className="block font-medium">{layout.label}</span>
                    <span className="block text-[10px] leading-4 text-slate-500">{layout.hint}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </aside>

        <main className="min-w-0 border-b border-slate-200 p-3 sm:p-5 lg:border-b-0">
          <div className="flex flex-wrap items-center gap-1.5 pb-2">
            <button type="button" onClick={() => addElement("text")} className="btn-secondary !px-2.5 !py-1.5 text-[11.5px]">
              <Type className="h-3.5 w-3.5" /> Text
            </button>
            <button
              type="button"
              onClick={() => {
                if (selected?.type === "image") chooseImage({ kind: "element", id: selected.id });
                else {
                  chooseImage({ kind: "slide" });
                }
              }}
              className="btn-secondary !px-2.5 !py-1.5 text-[11.5px]"
            >
              <ImageIcon className="h-3.5 w-3.5" /> Picture
            </button>
            <button type="button" onClick={() => addElement("shape")} className="btn-secondary !px-2.5 !py-1.5 text-[11.5px]">
              <Square className="h-3.5 w-3.5" /> Shape
            </button>
            <button type="button" onClick={() => addElement("table")} className="btn-secondary !px-2.5 !py-1.5 text-[11.5px]">
              <TableIcon className="h-3.5 w-3.5" /> Table
            </button>
            <button type="button" onClick={() => addElement("html")} className="btn-secondary !px-2.5 !py-1.5 text-[11.5px]">
              <Code className="h-3.5 w-3.5" /> HTML
            </button>
            <span className="ml-auto text-[11px] text-slate-500">
              {deck.slides.length} {deck.slides.length === 1 ? "slide" : "slides"}
            </span>
          </div>

          <SlideCanvas
            slide={slide}
            theme={theme}
            interactive
            selectedId={selectedId}
            editingId={editingId}
            onSelect={(id) => {
              setSelectedId(id);
              if (!id) setEditingId(null);
              setEditingCell(null);
            }}
            onChange={(id, patch) => patchElement(id, patch, false)}
            onEditText={beginTextEdit}
            onText={(id, text) => patchElement(id, { text }, false)}
            onEndEdit={() => setEditingId(null)}
            editingCell={editingCell}
            onEditCell={beginCellEdit}
            onCellText={setCellText}
            onEndCellEdit={() => setEditingCell(null)}
            onGestureStart={startGesture}
            label={`Slide ${deck.slides.findIndex((item) => item.id === slide.id) + 1} of ${deck.slides.length}`}
            className="rounded-lg shadow-sm ring-1 ring-slate-200"
          />

          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => setShowNotes((value) => !value)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-slate-100"
              aria-expanded={showNotes}
            >
              <StickyNote className="h-3.5 w-3.5" />
              {showNotes ? "Hide notes" : "Speaker notes"}
              {slide.notes.trim() ? " ·" : ""}
            </button>
            <span>
              Click a box to select it. Double-click text or a table cell to type. Arrow keys nudge.
            </span>
          </div>

          {showNotes ? (
            <label className="mt-2 block">
              <span className="label !mb-1">Speaker notes for this slide</span>
              <textarea
                value={slide.notes}
                onChange={(event) => patchSlide({ notes: event.target.value }, false)}
                onFocus={startGesture}
                rows={3}
                placeholder="What will you say here? Only you see these notes."
                className="field !text-[12.5px]"
              />
            </label>
          ) : null}
        </main>

        <aside className="min-w-0 p-3">
          {selected ? (
            <>
              <div className="mb-1 flex items-center justify-between">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  {selected.type === "text"
                    ? "Text box"
                    : selected.type === "html"
                      ? "HTML"
                      : selected.type === "image"
                        ? "Picture"
                        : selected.type === "table"
                          ? "Table"
                          : "Shape"}
                </p>
                <div className="flex gap-1">
                  <button type="button" onClick={() => reorderElement(true)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Bring to front" title="Bring to front">
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => reorderElement(false)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Send to back" title="Send to back">
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={duplicateElement} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Copy box" title="Copy box">
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => removeElement()} className="rounded p-1 text-rose-600 hover:bg-rose-50" aria-label="Delete box" title="Delete box">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <Section title="Position">
                <div className="grid grid-cols-2 gap-1.5">
                  <NumberBox label="X" value={selected.x} onChange={(x) => patchElement(selected.id, { x })} />
                  <NumberBox label="Y" value={selected.y} onChange={(y) => patchElement(selected.id, { y })} />
                  <NumberBox label="Width" value={selected.w} min={1} onChange={(w) => patchElement(selected.id, { w })} />
                  <NumberBox label="Height" value={selected.h} min={0.5} onChange={(h) => patchElement(selected.id, { h })} />
                </div>
                <label className="block">
                  <span className="mb-1 flex items-center justify-between text-[11px] text-slate-600">
                    <span>Opacity</span>
                    <span className="tabular-nums text-slate-400">{Math.round((selected.opacity ?? 1) * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round((selected.opacity ?? 1) * 100)}
                    onChange={(event) => patchElement(selected.id, { opacity: Number(event.target.value) / 100 }, false)}
                    className="w-full accent-brand-600"
                  />
                </label>
              </Section>

              {selected.type === "text" ? (
                <Section title="Text">
                  <textarea
                    value={selected.text ?? ""}
                    onChange={(event) => patchElement(selected.id, { text: event.target.value }, false)}
                    onFocus={startGesture}
                    rows={4}
                    aria-label="Text content"
                    className="field !text-[12.5px]"
                  />
                  {textFit && textFit.scale < 1 ? (
                    <p
                      className={`text-[10.5px] leading-4 ${
                        textFit.fits ? "text-slate-500" : "text-rose-600"
                      }`}
                    >
                      {textFit.fits
                        ? `The font shrinks to ${Math.round(textFit.scale * 100)}% so the text fits this box.`
                        : "This text is too long for its box. Make the box bigger or the text shorter."}
                    </p>
                  ) : null}
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-slate-600">Font</span>
                    <select
                      value={selected.font ?? theme.body}
                      onChange={(event) => patchElement(selected.id, { font: event.target.value as SlideElement["font"] })}
                      className="field !py-1.5 text-[12px]"
                    >
                      {FONTS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1">
                      <span className="mb-1 block text-[11px] text-slate-600">Size (pt)</span>
                      <input
                        type="number"
                        value={selected.size ?? 20}
                        min={6}
                        max={200}
                        onChange={(event) => patchElement(selected.id, { size: clamp(Number(event.target.value) || 20, 6, 200) })}
                        className="field !px-2 !py-1.5 text-[12px]"
                      />
                    </label>
                    <div className="flex gap-1 pt-4">
                      {(
                        [
                          ["bold", "B", "Bold"],
                          ["italic", "I", "Italic"],
                          ["underline", "U", "Underline"],
                        ] as const
                      ).map(([key, label, title]) => (
                        <button
                          key={key}
                          type="button"
                          title={title}
                          aria-label={title}
                          aria-pressed={Boolean(selected[key])}
                          onClick={() =>
                            patchElement(
                              selected.id,
                              key === "bold"
                                ? { bold: !selected.bold }
                                : key === "italic"
                                  ? { italic: !selected.italic }
                                  : { underline: !selected.underline }
                            )
                          }
                          className={`grid h-7 w-7 place-items-center rounded-md border text-[12px] ${
                            selected[key]
                              ? "border-sky-400 bg-sky-50 text-sky-700"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          } ${key === "bold" ? "font-bold" : key === "italic" ? "italic" : "underline"}`}
                        >
                          {label}
                        </button>
                      ))}
                      <button
                        type="button"
                        title="Bullet list"
                        aria-label="Bullet list"
                        aria-pressed={Boolean(selected.bullets)}
                        onClick={() => patchElement(selected.id, { bullets: !selected.bullets })}
                        className={`grid h-7 w-7 place-items-center rounded-md border text-[13px] ${
                          selected.bullets
                            ? "border-sky-400 bg-sky-50 text-sky-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        •
                      </button>
                    </div>
                  </div>
                  <ColourBox label="Colour" value={selected.color ?? theme.ink} onChange={(color) => patchElement(selected.id, { color })} />
                  <ColourBox label="Highlight" value={selected.fill ?? ""} onChange={(fill) => patchElement(selected.id, { fill })} allowNone />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1">
                      {(["left", "center", "right"] as HAlign[]).map((align) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => patchElement(selected.id, { align })}
                          aria-pressed={selected.align === align}
                          className={`rounded-md border px-2 py-1 text-[10.5px] capitalize ${
                            selected.align === align
                              ? "border-sky-400 bg-sky-50 text-sky-700"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {align}
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-1 text-[11px] text-slate-600">
                      Up/down
                      <select
                        value={selected.valign ?? "top"}
                        onChange={(event) => patchElement(selected.id, { valign: event.target.value as VAlign })}
                        className="field !w-auto !px-1.5 !py-1 text-[11px]"
                      >
                        <option value="top">Top</option>
                        <option value="middle">Middle</option>
                        <option value="bottom">Bottom</option>
                      </select>
                    </label>
                  </div>
                </Section>
              ) : null}

              {selected.type === "html" ? (
                <Section title="HTML">
                  <textarea
                    value={selected.html ?? ""}
                    onChange={(event) => patchElement(selected.id, { html: event.target.value }, false)}
                    onFocus={startGesture}
                    rows={8}
                    spellCheck={false}
                    aria-label="HTML source"
                    className="field font-mono !text-[11.5px]"
                  />
                  <p className="text-[10px] leading-4 text-slate-500">
                    Use p, br, strong, em, u, ul, ol, li and a. Other tags are dropped. Links
                    start with http, https or mailto.
                  </p>
                  {textFit && textFit.scale < 1 ? (
                    <p
                      className={`text-[10.5px] leading-4 ${
                        textFit.fits ? "text-slate-500" : "text-rose-600"
                      }`}
                    >
                      {textFit.fits
                        ? `The font shrinks to ${Math.round(textFit.scale * 100)}% so the text fits this box.`
                        : "This text is too long for its box. Make the box bigger or the text shorter."}
                    </p>
                  ) : null}
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-slate-600">Font</span>
                    <select
                      value={selected.font ?? theme.body}
                      onChange={(event) =>
                        patchElement(selected.id, { font: event.target.value as FontId })
                      }
                      aria-label="HTML font"
                      className="field !py-1.5 text-[12px]"
                    >
                      {FONTS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                      Size
                      <input
                        type="number"
                        min={6}
                        max={96}
                        value={selected.size ?? 16}
                        onChange={(event) =>
                          patchElement(selected.id, {
                            size: clamp(Number(event.target.value) || 16, 6, 96),
                          })
                        }
                        className="field !w-16 !px-2 !py-1 text-[11px]"
                      />
                    </label>
                    <ColourBox
                      label="Text"
                      value={selected.color ?? theme.ink}
                      onChange={(color) => patchElement(selected.id, { color })}
                    />
                  </div>
                  <div className="flex gap-1">
                    {(["left", "center", "right"] as HAlign[]).map((align) => (
                      <button
                        key={align}
                        type="button"
                        aria-pressed={selected.align === align}
                        onClick={() => patchElement(selected.id, { align })}
                        className={`rounded-md border px-2 py-1 text-[10.5px] ${
                          selected.align === align
                            ? "border-sky-400 bg-sky-50 text-sky-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {align === "left" ? "Left" : align === "center" ? "Center" : "Right"}
                      </button>
                    ))}
                  </div>
                </Section>
              ) : null}

              {selected.type === "table" ? (
                <Section title="Table">
                  <textarea
                    value={(selected.rows ?? []).map((row) => row.join(" | ")).join("\n")}
                    onChange={(event) =>
                      patchElement(selected.id, { rows: textToRows(event.target.value) }, false)
                    }
                    onFocus={startGesture}
                    rows={5}
                    aria-label="Table cells"
                    className="field !text-[12.5px]"
                  />
                  <p className="text-[10px] leading-4 text-slate-500">
                    One row per line. Split cells with |. The first row is the header. You can also
                    double-click a cell on the slide to type in it. Press Tab to go to the next cell, and Shift+Tab to go back.
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={addTableRow} className="btn-secondary !px-2 !py-1.5 text-[11.5px]">
                      Add row
                    </button>
                    <button type="button" onClick={removeTableRow} className="btn-secondary !px-2 !py-1.5 text-[11.5px]">
                      Remove row
                    </button>
                    <button type="button" onClick={addTableColumn} className="btn-secondary !px-2 !py-1.5 text-[11.5px]">
                      Add column
                    </button>
                    <button type="button" onClick={removeTableColumn} className="btn-secondary !px-2 !py-1.5 text-[11.5px]">
                      Remove column
                    </button>
                  </div>
                  <ColourBox
                    label="Header fill"
                    value={selected.headerFill ?? theme.accent}
                    onChange={(headerFill) => patchElement(selected.id, { headerFill })}
                  />
                  <ColourBox
                    label="Text"
                    value={selected.color ?? theme.ink}
                    onChange={(color) => patchElement(selected.id, { color })}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                      Size
                      <input
                        type="number"
                        min={8}
                        max={40}
                        value={selected.size ?? 14}
                        onChange={(event) =>
                          patchElement(selected.id, {
                            size: clamp(Number(event.target.value) || 14, 8, 40),
                          })
                        }
                        className="field !w-16 !px-2 !py-1 text-[11px]"
                      />
                    </label>
                    <button
                      type="button"
                      aria-pressed={selected.stripe !== false}
                      onClick={() => patchElement(selected.id, { stripe: selected.stripe === false })}
                      className={`rounded-md border px-2 py-1 text-[10.5px] ${
                        selected.stripe !== false
                          ? "border-sky-400 bg-sky-50 text-sky-700"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      Shade rows
                    </button>
                  </div>
                </Section>
              ) : null}

              {selected.type === "shape" ? (
                <Section title="Shape">
                  <ColourBox label="Fill" value={selected.fill ?? ""} onChange={(fill) => patchElement(selected.id, { fill })} allowNone />
                  <ColourBox
                    label="Border"
                    value={selected.borderColor ?? ""}
                    onChange={(borderColor) => patchElement(selected.id, { borderColor })}
                    allowNone
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <NumberBox
                      label="Border (pt)"
                      value={selected.borderWidth ?? 0}
                      min={0}
                      max={24}
                      onChange={(borderWidth) => patchElement(selected.id, { borderWidth })}
                    />
                    <NumberBox
                      label="Corner (pt)"
                      value={selected.radius ?? 0}
                      min={0}
                      max={200}
                      onChange={(radius) => patchElement(selected.id, { radius })}
                    />
                  </div>
                </Section>
              ) : null}

              {selected.type === "image" ? (
                <Section title="Picture">
                  <button
                    type="button"
                    onClick={() => chooseImage({ kind: "element", id: selected.id })}
                    className="btn-secondary w-full !px-2 !py-1.5 text-[12px]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" /> Replace picture
                  </button>
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-slate-600">Fit</span>
                    <select
                      value={selected.fit ?? "contain"}
                      onChange={(event) => patchElement(selected.id, { fit: event.target.value as SlideElement["fit"] })}
                      className="field !py-1.5 text-[12px]"
                    >
                      <option value="contain">Show the whole picture</option>
                      <option value="cover">Fill the box (crop)</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => patchElement(selected.id, { src: "" })}
                    className="btn-ghost w-full !px-2 !py-1.5 text-[12px]"
                  >
                    Remove picture
                  </button>
                </Section>
              ) : null}
            </>
          ) : (
            <>
              <p className="mb-1 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Slide</p>
              <p className="mb-2 text-[11.5px] text-slate-500">
                {LAYOUTS.find((layout) => layout.id === slide.layout)?.label ?? "Slide"} · click a box on the slide to edit it.
              </p>

              <Section title="Background">
                <ColourBox label="Colour" value={slide.background || theme.bg} onChange={(background) => patchSlide({ background })} />
                <button
                  type="button"
                  onClick={() => {
                    patchSlide({ background: "" });
                    setStatus("The theme background is back.");
                  }}
                  className="btn-ghost w-full !px-2 !py-1 text-[11.5px]"
                >
                  Use the theme colour
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={applySlideBackgroundImage} className="btn-secondary !px-2 !py-1.5 text-[11.5px]">
                    <ImageIcon className="h-3.5 w-3.5" /> Picture
                  </button>
                  <button
                    type="button"
                    onClick={() => patchSlide({ backgroundImage: "" })}
                    disabled={!slide.backgroundImage}
                    className="btn-ghost !px-2 !py-1.5 text-[11.5px]"
                  >
                    Remove
                  </button>
                </div>
              </Section>

              <Section title="HTML cover">
                <textarea
                  value={slide.coverHtml ?? ""}
                  onChange={(event) => patchSlide({ coverHtml: event.target.value }, false)}
                  onFocus={startGesture}
                  rows={6}
                  spellCheck={false}
                  aria-label="HTML cover source"
                  placeholder="<h1>Any HTML</h1><p>This becomes one picture on the slide.</p>"
                  className="field font-mono !text-[11px]"
                />
                <p className="text-[10px] leading-4 text-slate-500">
                  Write any HTML and CSS. It becomes one picture that fills the slide. Web fonts and
                  web pictures do not load.
                </p>
                {coverState === "drawing" ? (
                  <p className="text-[10.5px] text-slate-500">Drawing the page…</p>
                ) : null}
                {coverState === "error" ? (
                  <p className="text-[10.5px] text-rose-600">
                    The browser could not draw this HTML. Try simpler code.
                  </p>
                ) : null}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={drawCoverNow}
                    aria-label="Draw HTML cover"
                    className="btn-secondary !px-2 !py-1.5 text-[11.5px]"
                  >
                    Draw now
                  </button>
                  <button
                    type="button"
                    onClick={removeCover}
                    aria-label="Remove HTML cover"
                    disabled={!slide.coverHtml && !slide.coverImage}
                    className="btn-secondary !px-2 !py-1.5 text-[11.5px] !text-rose-600 disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
                {clearPrompt === slide.id && slide.elements.length > 0 ? (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-900">
                    <p className="leading-4">
                      This slide has {slide.elements.length}{" "}
                      {slide.elements.length === 1 ? "box" : "boxes"} on top of the cover. Clear them
                      so the cover shows alone?
                    </p>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={clearBoxesForCover}
                        aria-label="Clear slide boxes"
                        className="btn-secondary !px-2 !py-1.5 text-[11.5px]"
                      >
                        Clear boxes
                      </button>
                      <button
                        type="button"
                        onClick={keepBoxesForCover}
                        aria-label="Keep slide boxes"
                        className="btn-secondary !px-2 !py-1.5 text-[11.5px]"
                      >
                        Keep boxes
                      </button>
                    </div>
                  </div>
                ) : null}
              </Section>

              <Section title="Transition">
                <select
                  value={slide.transition}
                  onChange={(event) => patchSlide({ transition: event.target.value as Transition })}
                  aria-label="Slide transition"
                  className="field !py-1.5 text-[12px]"
                >
                  {TRANSITIONS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10.5px] leading-4 text-slate-500">It plays in the full screen view and in the PowerPoint file.</p>
              </Section>

              <Section title="This slide">
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => duplicateSlide()} className="btn-secondary !px-2 !py-1.5 text-[11.5px]">
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                  <button type="button" onClick={removeSlide} className="btn-secondary !px-2 !py-1.5 text-[11.5px] !text-rose-600">
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </Section>
            </>
          )}
        </aside>
      </div>

      <p role="status" aria-live="polite" className="border-t border-slate-100 px-3 py-2 text-[11.5px] text-slate-500 sm:px-4">
        {status}
      </p>

      <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" aria-hidden="true" tabIndex={-1} />

      {presenting ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Slide presentation">
          {/* The site dark theme turns --color-white into a surface colour, so the
              presenter chrome uses explicit white values. */}
          <div className="flex items-center justify-between gap-3 px-4 py-2 text-[11.5px] text-[#ffffffb3]">
            <span className="truncate">{deck.title}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowNotes((value) => !value)}
                aria-pressed={showNotes}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[#ffffffb3] hover:bg-[#ffffff1a]"
              >
                <StickyNote className="h-3.5 w-3.5" /> Notes
              </button>
              <button
                type="button"
                onClick={stopPresent}
                aria-label="Exit presentation"
                className="rounded-md p-1 text-[#ffffffb3] hover:bg-[#ffffff1a]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="flex min-h-0 flex-1 items-center justify-center"
            onClick={(event) => {
              const half = window.innerWidth / 2;
              setPresentIndex((index) =>
                event.clientX < half ? Math.max(0, index - 1) : Math.min(deck.slides.length - 1, index + 1)
              );
            }}
          >
            <div
              key={presentationSlide.id}
              className={`overflow-hidden shadow-2xl ${animClass}`}
              style={{ width: `min(96vw, calc((100vh - 120px) * ${SLIDE_WIDTH_IN / SLIDE_HEIGHT_IN}))` }}
            >
              <SlideCanvas
                slide={presentationSlide}
                theme={themeById(deck.theme)}
                label={`Slide ${presentIndex + 1} of ${deck.slides.length}`}
              />
            </div>
          </div>

          {showNotes ? (
            <div className="max-h-[22vh] overflow-auto border-t border-[#ffffff1a] px-5 py-3 text-[13px] leading-6 whitespace-pre-wrap text-[#ffffffbf]">
              {presentationSlide.notes || "No speaker notes on this slide."}
            </div>
          ) : null}

          <div className="flex items-center justify-center gap-3 py-2 text-[#ffffffb3]">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setPresentIndex((index) => Math.max(0, index - 1));
              }}
              disabled={presentIndex === 0}
              aria-label="Previous slide"
              className="rounded-full p-1.5 hover:bg-[#ffffff1a] disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="text-[11.5px] tabular-nums">
              {presentIndex + 1} / {deck.slides.length}
            </span>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setPresentIndex((index) => Math.min(deck.slides.length - 1, index + 1));
              }}
              disabled={presentIndex >= deck.slides.length - 1}
              aria-label="Next slide"
              className="rounded-full p-1.5 hover:bg-[#ffffff1a] disabled:opacity-30"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <span className="ml-2 text-[10.5px] text-[#ffffff66]">Esc to exit · N for notes</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default SlideMaker;
