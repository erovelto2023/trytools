"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FilePlus2,
  Image as ImageIcon,
  Pencil,
  Plus,
  Printer,
  Redo2,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import MassPageCanvas from "@/components/tools/MassPageCanvas";
import MassPageDesigner from "@/components/tools/MassPageDesigner";
import { defaultMassEliminationSettings } from "@/lib/mass-elimination/engine";
import {
  downloadWorksheetPdf,
  downloadWorksheetTestPage,
} from "@/lib/mass-elimination/pdf";
import {
  downloadWorksheetPageImage,
  downloadWorksheetPageImages,
  type WorksheetImageFormat,
} from "@/lib/mass-elimination/worksheetImage";
import {
  AMAZON_BOTTOM_INCHES,
  AMAZON_MIN_PAGES,
  AMAZON_OUTSIDE_INCHES,
  AMAZON_TOP_INCHES,
  WORKSHEET_SIZES,
  amazonGutterInches,
  blankSheets,
  bleedPageGeometry,
  elementsOnBleedPage,
  clearWorksheetDraft,
  imageQualityProblems,
  marginInsetsFor,
  newSheet,
  outsideMargins,
  parseWorksheetTemplates,
  readWorksheetDraft,
  readWorksheetTemplates,
  trimBoxOnBleedPage,
  writeWorksheetDraft,
  writeWorksheetTemplates,
  type ImageSize,
  type MarginInsets,
  type SavedWorksheetTemplate,
  type WorksheetPageSize,
  type WorksheetSheet,
} from "@/lib/mass-elimination/worksheet";
import type {
  MassCustomFont,
  MassExtraPage,
  MassPageElement,
} from "@/lib/mass-elimination/types";

const FONT_FAMILY = '"Times New Roman", Times, serif';
const STRIP_ITEM_WIDTH = 88;

/** One small page picture. It skips a redraw when its page has not changed. */
const ThumbnailCanvas = memo(function ThumbnailCanvas({
  elements,
  background,
  aspect,
  width,
  accent,
  fonts,
}: {
  elements: MassPageElement[];
  background: string;
  aspect: number;
  width: number;
  accent: string;
  fonts: MassCustomFont[];
}) {
  return (
    <MassPageCanvas
      elements={elements}
      accent={accent}
      aspect={aspect}
      printWidth={width}
      fontFamily={FONT_FAMILY}
      fonts={fonts}
      background={background}
    />
  );
});

/** Dashed guide for the print margins and the bleed, drawn over the page preview. */
function MarginGuides({ insets, bleed }: { insets: MarginInsets; bleed?: MarginInsets }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[5]" aria-hidden="true">
      {bleed ? (
        <div
          className="absolute border border-dashed border-sky-500/80"
          style={{
            top: `${bleed.top}%`,
            bottom: `${bleed.bottom}%`,
            left: `${bleed.left}%`,
            right: `${bleed.right}%`,
          }}
        />
      ) : null}
      <div
        className="absolute border-2 border-dashed border-fuchsia-500/80"
        style={{
          top: `${insets.top}%`,
          bottom: `${insets.bottom}%`,
          left: `${insets.left}%`,
          right: `${insets.right}%`,
        }}
      />
    </div>
  );
}

/** Small footer line that shows where the printed page number will sit. */
function PageFooterPreview({
  pageNumber,
  footer,
  bottomPercent,
  leftPercent = 5,
  rightPercent = 5,
}: {
  pageNumber: number | null;
  footer: string;
  bottomPercent: number;
  leftPercent?: number;
  rightPercent?: number;
}) {
  if (pageNumber === null && !footer.trim()) return null;
  return (
    <div
      className="pointer-events-none absolute z-[4] flex items-end justify-between"
      style={{
        bottom: `${bottomPercent}%`,
        left: `${leftPercent}%`,
        right: `${rightPercent}%`,
      }}
      aria-hidden="true"
    >
      <span className="text-[9px] leading-none text-slate-500">{footer}</span>
      {pageNumber !== null ? (
        <span className="text-[9px] leading-none text-slate-500">{pageNumber}</span>
      ) : (
        <span />
      )}
    </div>
  );
}

export default function WorksheetBuilder() {
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("Untitled worksheet");
  const [pages, setPages] = useState<WorksheetSheet[]>([newSheet()]);
  const [current, setCurrent] = useState(0);
  const [pageSize, setPageSize] = useState<WorksheetPageSize>("letter");
  const [firstPageRecto, setFirstPageRecto] = useState(true);
  const [bleed, setBleed] = useState(false);
  const [showBleedPage, setShowBleedPage] = useState(false);
  const [printMargins, setPrintMargins] = useState(false);
  const [grayscale, setGrayscale] = useState(false);
  const [pageNumbers, setPageNumbers] = useState(false);
  const [footer, setFooter] = useState("");
  const [fonts, setFonts] = useState<MassCustomFont[]>([]);
  const [editing, setEditing] = useState(false);
  const [editSelectId, setEditSelectId] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [imageFormat, setImageFormat] = useState<WorksheetImageFormat>("png");
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savedTemplates, setSavedTemplates] = useState<SavedWorksheetTemplate[]>([]);
  const [draftSaved, setDraftSaved] = useState(false);
  const [history, setHistory] = useState<{
    past: WorksheetSheet[][];
    future: WorksheetSheet[][];
  }>({ past: [], future: [] });
  const [imageSizes, setImageSizes] = useState<Record<string, ImageSize>>({});
  const [stripRange, setStripRange] = useState<[number, number]>([0, 30]);

  const stripRef = useRef<HTMLDivElement | null>(null);
  const loadedImages = useRef<Set<string>>(new Set());
  /* The latest lists, so quick repeated clicks never read an old one. */
  const pagesRef = useRef(pages);
  const historyRef = useRef(history);
  pagesRef.current = pages;
  historyRef.current = history;

  useEffect(() => {
    setSavedTemplates(readWorksheetTemplates());
    const draft = readWorksheetDraft();
    if (draft) {
      setPages(
        draft.pages.map((item) => ({
          id: crypto.randomUUID(),
          background: item.background,
          elements: item.elements,
        }))
      );
      setName(draft.name);
      setPageSize(draft.pageSize);
      setBleed(draft.bleed);
      setFirstPageRecto(draft.firstPageRecto);
      setPageNumbers(draft.pageNumbers);
      setFooter(draft.footer);
      setDraftSaved(true);
    }
    setReady(true);
  }, []);

  /* Save the worksheet in this browser as the user works. */
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      writeWorksheetDraft({
        name,
        pageSize,
        bleed,
        firstPageRecto,
        pageNumbers,
        footer,
        pages: pages.map((item) => ({
          elements: item.elements,
          background: item.background,
        })),
        savedAt: Date.now(),
      });
      setDraftSaved(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [ready, name, pageSize, bleed, firstPageRecto, pageNumbers, footer, pages]);

  /* Read the natural size of each image to check its print quality. */
  useEffect(() => {
    pages.forEach((page) => {
      page.elements.forEach((element) => {
        if (element.type !== "image" || !element.src || loadedImages.current.has(element.src)) {
          return;
        }
        loadedImages.current.add(element.src);
        const image = new Image();
        image.onload = () =>
          setImageSizes((map) => ({
            ...map,
            [element.src!]: { width: image.naturalWidth, height: image.naturalHeight },
          }));
        image.src = element.src;
      });
    });
  }, [pages]);

  const design = useMemo(
    () => ({ ...defaultMassEliminationSettings().design, pageFonts: fonts }),
    [fonts]
  );
  const size = WORKSHEET_SIZES[pageSize];
  const aspect = size.width / size.height;
  const index = Math.min(current, pages.length - 1);
  const sheet = pages[index]!;
  const gutterInches = amazonGutterInches(Math.max(AMAZON_MIN_PAGES, pages.length));
  const currentMargins = marginInsetsFor(index, pages.length, size, firstPageRecto);
  const recto = firstPageRecto ? index % 2 === 0 : index % 2 === 1;
  const bleedGeo = bleedPageGeometry(size, recto);
  const bleedPageSize = { width: bleedGeo.width, height: bleedGeo.height };
  const bleedInsets = {
    top: -(0.125 / bleedPageSize.height) * 100,
    bottom: -(0.125 / bleedPageSize.height) * 100,
    left: recto ? 0 : -(0.125 / bleedPageSize.width) * 100,
    right: recto ? -(0.125 / bleedPageSize.width) * 100 : 0,
  };
  const bleedElements = useMemo(
    () => elementsOnBleedPage(sheet.elements, size, recto),
    [sheet.elements, size, recto]
  );
  const trimBox = trimBoxOnBleedPage(size, recto);
  const safeBoxOnBleed = {
    left: ((bleedGeo.offsetX + (currentMargins.left / 100) * size.width) / bleedGeo.width) * 100,
    top: ((bleedGeo.offsetY + (currentMargins.top / 100) * size.height) / bleedGeo.height) * 100,
    right:
      ((bleedGeo.width -
        (bleedGeo.offsetX + size.width - (currentMargins.right / 100) * size.width)) /
        bleedGeo.width) *
      100,
    bottom:
      ((bleedGeo.height -
        (bleedGeo.offsetY + size.height - (currentMargins.bottom / 100) * size.height)) /
        bleedGeo.height) *
      100,
  };
  const bleedFooterBottom =
    ((0.125 + (Math.max(0.8, currentMargins.bottom / 2) / 100) * size.height) /
      bleedGeo.height) *
    100;
  const marginProblems = pages.flatMap((item, pageIndex) => {
    /* With bleed, images may run to the page edge. Text must stay inside. */
    const items = bleed
      ? item.elements.filter((element) => element.type !== "image")
      : item.elements;
    const bad = outsideMargins(
      items,
      marginInsetsFor(pageIndex, pages.length, size, firstPageRecto)
    );
    return bad.length > 0 ? [{ page: pageIndex + 1, count: bad.length, id: bad[0]!.id }] : [];
  });
  const imageProblems = imageQualityProblems(pages, size, imageSizes);
  const needMorePages = pages.length < AMAZON_MIN_PAGES || pages.length % 2 !== 0;
  const blankPagesNeeded = (() => {
    let target = Math.max(AMAZON_MIN_PAGES, pages.length);
    if (target % 2 !== 0) target += 1;
    return target - pages.length;
  })();
  const thumbHeight = Math.round(80 / aspect);

  /* ---- Page history ---------------------------------------------------- */

  /** Set a new page list from the latest one. Every page action uses this. */
  function applyPages(next: WorksheetSheet[]) {
    const previous = pagesRef.current;
    pagesRef.current = next;
    setPages(next);
    const nextHistory = {
      past: [...historyRef.current.past, previous].slice(-30),
      future: [] as WorksheetSheet[][],
    };
    historyRef.current = nextHistory;
    setHistory(nextHistory);
    setSelectedIds((ids) => ids.filter((id) => next.some((page) => page.id === id)));
  }

  function undo() {
    const past = historyRef.current.past;
    if (past.length === 0) return;
    const previous = past[past.length - 1]!;
    const nextHistory = {
      past: past.slice(0, -1),
      future: [pagesRef.current, ...historyRef.current.future].slice(0, 30),
    };
    historyRef.current = nextHistory;
    setHistory(nextHistory);
    pagesRef.current = previous;
    setPages(previous);
    setCurrent((value) => Math.max(0, Math.min(value, previous.length - 1)));
  }

  function redo() {
    const future = historyRef.current.future;
    if (future.length === 0) return;
    const next = future[0]!;
    const nextHistory = {
      past: [...historyRef.current.past, pagesRef.current].slice(-30),
      future: future.slice(1),
    };
    historyRef.current = nextHistory;
    setHistory(nextHistory);
    pagesRef.current = next;
    setPages(next);
    setCurrent((value) => Math.max(0, Math.min(value, next.length - 1)));
  }

  /* ---- Page actions ---------------------------------------------------- */

  function updateSheet(patch: Partial<Pick<WorksheetSheet, "elements" | "background">>) {
    setPages((list) => {
      const next = list.map((page, pageIndex) =>
        pageIndex === index ? { ...page, ...patch } : page
      );
      pagesRef.current = next;
      return next;
    });
  }

  function addPage() {
    const list = pagesRef.current;
    applyPages([...list, newSheet()]);
    setCurrent(list.length);
  }

  function addBlankPages() {
    if (blankPagesNeeded <= 0) return;
    applyPages([...pagesRef.current, ...blankSheets(blankPagesNeeded)]);
  }

  function deletePage() {
    const list = pagesRef.current;
    const at = Math.min(current, list.length - 1);
    if (list.length <= 1) return;
    applyPages(list.filter((_, pageIndex) => pageIndex !== at));
    setCurrent((value) => Math.max(0, Math.min(value, list.length - 2)));
  }

  /** Copy this page and put the copy right after it. */
  function duplicatePage() {
    const list = pagesRef.current;
    const at = Math.min(current, list.length - 1);
    const source = list[at]!;
    const copy: WorksheetSheet = {
      id: crypto.randomUUID(),
      background: source.background,
      elements: source.elements.map((element) => ({ ...element, id: crypto.randomUUID() })),
    };
    applyPages([...list.slice(0, at + 1), copy, ...list.slice(at + 1)]);
    setCurrent(at + 1);
  }

  /** Move this page one place earlier or later. */
  function movePage(direction: -1 | 1) {
    const list = pagesRef.current;
    const at = Math.min(current, list.length - 1);
    const target = at + direction;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    [next[at], next[target]] = [next[target]!, next[at]!];
    applyPages(next);
    setCurrent(target);
  }

  /** Put the dragged page at another place in the worksheet. */
  function movePageTo(from: number, to: number) {
    const list = pagesRef.current;
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    applyPages(next);
    setCurrent(to);
  }

  function toggleSelected(id: string) {
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
    );
  }

  /** Move every selected page one place earlier or later. */
  function moveSelected(direction: -1 | 1) {
    const list = pagesRef.current;
    const indices = list
      .map((page, pageIndex) => (selectedIds.includes(page.id) ? pageIndex : -1))
      .filter((value) => value >= 0);
    if (indices.length === 0) return;
    const next = [...list];
    const order = direction === -1 ? indices : [...indices].reverse();
    let moved = false;
    order.forEach((from) => {
      const to = from + direction;
      if (to < 0 || to >= next.length) return;
      if (selectedIds.includes(next[to]!.id)) return;
      [next[from], next[to]] = [next[to]!, next[from]!];
      moved = true;
    });
    if (!moved) return;
    applyPages(next);
  }

  function deleteSelected() {
    const list = pagesRef.current;
    const remaining = list.filter((page) => !selectedIds.includes(page.id));
    if (remaining.length === 0) {
      setError("Keep at least one page.");
      return;
    }
    applyPages(remaining);
    setSelectedIds([]);
    setCurrent((value) => Math.max(0, Math.min(value, remaining.length - 1)));
  }

  function newWorksheet() {
    if (
      pagesRef.current.some((item) => item.elements.length > 0) &&
      !window.confirm("Start a new worksheet and clear this one?")
    ) {
      return;
    }
    clearWorksheetDraft();
    const fresh = [newSheet()];
    pagesRef.current = fresh;
    setPages(fresh);
    setCurrent(0);
    setName("Untitled worksheet");
    setSelectedIds([]);
    const emptyHistory = { past: [] as WorksheetSheet[][], future: [] as WorksheetSheet[][] };
    historyRef.current = emptyHistory;
    setHistory(emptyHistory);
    setDraftSaved(false);
    setError("");
  }

  /* ---- Templates ------------------------------------------------------- */

  function saveWorksheetTemplate() {
    const list = pagesRef.current;
    if (list.every((item) => item.elements.length === 0)) {
      setError("Add something to a page first.");
      return;
    }
    const answer = window.prompt("Name for this worksheet template", name || "My worksheet");
    if (!answer || !answer.trim()) return;
    const template: SavedWorksheetTemplate = {
      id: crypto.randomUUID(),
      name: answer.trim().slice(0, 40),
      pageSize,
      bleed,
      pages: list.map((item) => ({ elements: item.elements, background: item.background })),
    };
    const next = [template, ...savedTemplates].slice(0, 20);
    setSavedTemplates(next);
    writeWorksheetTemplates(next);
    setError("");
  }

  /** Replace a saved template with the worksheet on the screen. */
  function updateWorksheetTemplate(id: string) {
    if (!window.confirm("Replace this saved worksheet with the one on the screen?")) return;
    const next = savedTemplates.map((item) =>
      item.id === id
        ? {
            ...item,
            pageSize,
            bleed,
            pages: pagesRef.current.map((page) => ({
              elements: page.elements,
              background: page.background,
            })),
          }
        : item
    );
    setSavedTemplates(next);
    writeWorksheetTemplates(next);
    setError("");
  }

  function renameWorksheetTemplate(id: string) {
    const current = savedTemplates.find((item) => item.id === id);
    if (!current) return;
    const answer = window.prompt("New name for this saved worksheet", current.name);
    if (!answer || !answer.trim()) return;
    const next = savedTemplates.map((item) =>
      item.id === id ? { ...item, name: answer.trim().slice(0, 40) } : item
    );
    setSavedTemplates(next);
    writeWorksheetTemplates(next);
  }

  /** Replace the current pages with a saved worksheet. */
  function loadWorksheetTemplate(template: SavedWorksheetTemplate) {
    const hasContent = pagesRef.current.some((item) => item.elements.length > 0);
    if (
      hasContent &&
      !window.confirm(`Load "${template.name}" and replace the current worksheet?`)
    ) {
      return;
    }
    applyPages(
      template.pages.map((item) => ({
        id: crypto.randomUUID(),
        background: item.background,
        elements: item.elements.map((element) => ({ ...element, id: crypto.randomUUID() })),
      }))
    );
    setPageSize(template.pageSize);
    setBleed(template.bleed);
    setName(template.name);
    setCurrent(0);
    setError("");
  }

  function deleteWorksheetTemplate(id: string) {
    const next = savedTemplates.filter((item) => item.id !== id);
    setSavedTemplates(next);
    writeWorksheetTemplates(next);
  }

  /** Download every saved worksheet as one JSON file. */
  function exportWorksheetTemplates() {
    if (savedTemplates.length === 0) {
      setError("Save a worksheet before you export.");
      return;
    }
    const payload = {
      app: "trytools",
      kind: "worksheet-templates",
      version: 1,
      templates: savedTemplates,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "worksheet-templates.json";
    link.click();
    URL.revokeObjectURL(url);
    setError("");
  }

  /** Read worksheets from a JSON file and add them to this browser. */
  function importWorksheetTemplates(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as unknown;
        const list =
          parsed && typeof parsed === "object" && "templates" in parsed
            ? (parsed as { templates: unknown }).templates
            : parsed;
        const imported = parseWorksheetTemplates(list).map((item) => ({
          ...item,
          id: crypto.randomUUID(),
        }));
        if (imported.length === 0) {
          setError("This file has no worksheet templates.");
          return;
        }
        const next = [...imported, ...savedTemplates].slice(0, 20);
        setSavedTemplates(next);
        writeWorksheetTemplates(next);
        setError("");
      } catch {
        setError("This file is not a worksheet template file.");
      }
    };
    reader.readAsText(file);
  }

  /* ---- Print ----------------------------------------------------------- */

  const page: MassExtraPage = {
    id: sheet.id,
    placement: "front",
    kind: "text",
    heading: "",
    body: "",
    blocks: [],
    elements: sheet.elements,
    background: sheet.background,
  };

  /** Save one page, or every page, as a picture for a listing or a thumbnail. */
  async function savePageImage(allPages: boolean) {
    const list = pagesRef.current;
    const currentIndex = Math.min(current, list.length - 1);
    if (allPages ? list.every((item) => item.elements.length === 0) : list[currentIndex]!.elements.length === 0) {
      setError("Add something to a page first.");
      return;
    }
    setImageBusy(true);
    setError("");
    try {
      const options = {
        pageSize,
        format: imageFormat,
        pageNumbers,
        footer,
        fonts,
        name,
      };
      const images = list.map((item) => ({
        elements: item.elements,
        background: item.background,
      }));
      if (allPages) await downloadWorksheetPageImages(images, options);
      else await downloadWorksheetPageImage(images, currentIndex, options);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The image could not be saved.");
    } finally {
      setImageBusy(false);
    }
  }

  async function downloadPdf() {
    const list = pagesRef.current;
    if (list.every((item) => item.elements.length === 0)) {
      setError("Add something to a page first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const printDesign = grayscale ? { ...design, grayscale: true } : design;
      await downloadWorksheetPdf(
        list.map((item) => ({ elements: item.elements, background: item.background })),
        printDesign,
        {
          fileName: `worksheet-${pageSize}${bleed ? "-bleed" : ""}.pdf`,
          pageSize,
          bleed,
          pageNumbers,
          footer,
          firstPageRecto,
        }
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not build the PDF.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadTestPage() {
    setError("");
    try {
      await downloadWorksheetTestPage({
        pageSize,
        fileName: `worksheet-test-${pageSize}.pdf`,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not build the test page.");
    }
  }

  const stripStart = stripRange[0];
  const stripEnd = stripRange[1];

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-[11px] font-medium text-slate-500">
              Worksheet name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                className="mt-0.5 block h-9 w-56 rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-800"
              />
            </label>
            <label className="text-[11px] font-medium text-slate-500">
              Page size
              <select
                value={pageSize}
                onChange={(event) => setPageSize(event.target.value as WorksheetPageSize)}
                className="mt-0.5 block h-9 rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-700"
              >
                {Object.entries(WORKSHEET_SIZES).map(([value, item]) => (
                  <option key={value} value={value}>
                    {item.label} ({item.detail})
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1 self-end">
              <button
                type="button"
                className="btn-secondary h-9 px-2"
                aria-label="Undo the last page change"
                title="Undo the last page change"
                disabled={history.past.length === 0}
                onClick={undo}
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="btn-secondary h-9 px-2"
                aria-label="Redo the page change"
                title="Redo the page change"
                disabled={history.future.length === 0}
                onClick={redo}
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <button type="button" className="btn-secondary h-9" onClick={newWorksheet}>
            <FilePlus2 className="h-4 w-4" />
            New worksheet
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Page {index + 1} of {pages.length}
            </p>
            <p className="mt-1 text-[12px] text-slate-600">
              {size.label} size, {size.detail}. {draftSaved ? "Draft saved in this browser." : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="btn-secondary h-9 px-2"
                aria-label="Previous page"
                disabled={index <= 0}
                onClick={() => setCurrent((value) => Math.max(0, value - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-14 text-center text-[12px] text-slate-600">
                {index + 1} / {pages.length}
              </span>
              <button
                type="button"
                className="btn-secondary h-9 px-2"
                aria-label="Next page"
                disabled={index >= pages.length - 1}
                onClick={() => setCurrent((value) => Math.min(pages.length - 1, value + 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button type="button" className="btn-secondary h-9" onClick={addPage}>
              <Plus className="h-4 w-4" />
              Add page
            </button>
            <button
              type="button"
              className="btn-secondary h-9"
              aria-label="Duplicate this page"
              title="Duplicate this page"
              onClick={duplicatePage}
            >
              <Copy className="h-4 w-4" />
              Duplicate
            </button>
            <button
              type="button"
              className="btn-secondary h-9 px-2"
              aria-label="Move this page earlier"
              title="Move this page earlier"
              disabled={index <= 0}
              onClick={() => movePage(-1)}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="btn-secondary h-9 px-2"
              aria-label="Move this page later"
              title="Move this page later"
              disabled={index >= pages.length - 1}
              onClick={() => movePage(1)}
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="btn-secondary h-9 px-2"
              aria-label="Delete this page"
              disabled={pages.length <= 1}
              onClick={deletePage}
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button type="button" className="btn-secondary h-9" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
              Edit page
            </button>
            <button type="button" className="btn-secondary h-9" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </button>
            <div className="flex items-center gap-1">
              <select
                aria-label="Image format"
                value={imageFormat}
                onChange={(event) =>
                  setImageFormat(event.target.value === "jpeg" ? "jpeg" : "png")
                }
                className="h-9 rounded-lg border border-slate-200 bg-white px-1.5 text-[12px] text-slate-700"
              >
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
              </select>
              <button
                type="button"
                className="btn-secondary h-9"
                title="Save this page as an image at 300 DPI, without bleed."
                onClick={() => void savePageImage(false)}
                disabled={imageBusy}
              >
                <ImageIcon className="h-4 w-4" />
                {imageBusy ? "Saving..." : "Save image"}
              </button>
              {pages.length > 1 ? (
                <button
                  type="button"
                  className="btn-secondary h-9"
                  title="Save every page as its own image file at 300 DPI, without bleed."
                  onClick={() => void savePageImage(true)}
                  disabled={imageBusy}
                >
                  All images
                </button>
              ) : null}
            </div>
            <button
              type="button"
              className="btn-primary h-9"
              onClick={() => void downloadPdf()}
              disabled={busy}
            >
              <Download className="h-4 w-4" />
              {busy ? "Building PDF..." : "Download PDF"}
            </button>
          </div>
        </div>
        {pageSize === "a4" ? (
          <p className="text-[10px] text-amber-700">
            A4 is not sold in every Amazon marketplace. Letter is the safer choice for most.
          </p>
        ) : null}
        <p className="text-[10px] text-slate-400">
          Images save at 300 DPI. They show the trim page only, with no bleed. Use them for a
          listing picture or a thumbnail.
        </p>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
          {error}
        </p>
      ) : null}

      <div className="card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
            Pages
          </p>
          {selectedIds.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-medium text-slate-600">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                className="btn-secondary h-7 px-2"
                aria-label="Move selected pages earlier"
                title="Move selected pages earlier"
                onClick={() => moveSelected(-1)}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className="btn-secondary h-7 px-2"
                aria-label="Move selected pages later"
                title="Move selected pages later"
                onClick={() => moveSelected(1)}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className="btn-secondary h-7"
                aria-label="Delete selected pages"
                onClick={deleteSelected}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className="text-[10px] text-slate-500 underline"
                onClick={() => setSelectedIds([])}
              >
                Clear
              </button>
            </div>
          ) : (
            <p className="text-[10px] text-slate-400">
              Click a page to open it. Drag a page to move it. Select pages to move several at once.
            </p>
          )}
        </div>
        <div
          ref={stripRef}
          onScroll={() => {
            const element = stripRef.current;
            if (!element) return;
            const start = Math.max(0, Math.floor(element.scrollLeft / STRIP_ITEM_WIDTH) - 3);
            const end = Math.min(
              pages.length,
              Math.ceil((element.scrollLeft + element.clientWidth) / STRIP_ITEM_WIDTH) + 3
            );
            setStripRange((range) =>
              range[0] === start && range[1] === end ? range : [start, end]
            );
          }}
          className="mt-2 flex gap-2 overflow-x-auto pb-1"
        >
          {pages.map((item, pageIndex) => {
            const visible = pageIndex >= stripStart && pageIndex < stripEnd;
            return (
              <div
                key={item.id}
                draggable
                onDragStart={(event) => {
                  setDragIndex(pageIndex);
                  event.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragIndex !== null) movePageTo(dragIndex, pageIndex);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                onClick={() => setCurrent(pageIndex)}
                className={`relative w-20 shrink-0 cursor-pointer rounded-md border-2 p-0.5 ${
                  pageIndex === index
                    ? "border-brand-500 bg-brand-50"
                    : dragIndex === pageIndex
                      ? "border-slate-300 bg-slate-100"
                      : "border-transparent hover:border-slate-300"
                }`}
                aria-label={`Page ${pageIndex + 1}`}
              >
                <label
                  className="absolute top-1 left-1 z-10 flex h-4 w-4 cursor-pointer items-center justify-center rounded bg-white/90 shadow"
                  onClick={(event) => event.stopPropagation()}
                  title={`Select page ${pageIndex + 1}`}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleSelected(item.id)}
                    className="h-3 w-3 accent-sky-600"
                    aria-label={`Select page ${pageIndex + 1}`}
                  />
                </label>
                {visible ? (
                  <div
                    className="pointer-events-none overflow-hidden rounded-sm bg-white shadow-sm"
                    style={grayscale ? { filter: "grayscale(1)" } : undefined}
                  >
                    <ThumbnailCanvas
                      elements={item.elements}
                      accent={design.accentColor}
                      aspect={aspect}
                      width={size.width}
                      fonts={fonts}
                      background={item.background}
                    />
                  </div>
                ) : (
                  <div
                    className="rounded-sm bg-slate-100"
                    style={{ height: thumbHeight }}
                    aria-hidden="true"
                  />
                )}
                <span className="mt-0.5 block text-center text-[10px] text-slate-500">
                  {pageIndex + 1}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
              Amazon print check
            </p>
            <p className="text-[10px] text-slate-400">
              Margins, bleed, page count and image quality for a paperback.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={printMargins}
                onChange={(event) => setPrintMargins(event.target.checked)}
                className="h-4 w-4 accent-fuchsia-600"
              />
              Show margins
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={bleed}
                onChange={(event) => setBleed(event.target.checked)}
                className="h-4 w-4 accent-sky-600"
              />
              Bleed 0.125 in
            </label>
            {bleed ? (
              <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={showBleedPage}
                  onChange={(event) => setShowBleedPage(event.target.checked)}
                  className="h-4 w-4 accent-rose-600"
                />
                Show bleed page
              </label>
            ) : null}
            <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={grayscale}
                onChange={(event) => setGrayscale(event.target.checked)}
                className="h-4 w-4 accent-slate-600"
              />
              Black and white
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={pageNumbers}
                onChange={(event) => setPageNumbers(event.target.checked)}
                className="h-4 w-4 accent-slate-600"
              />
              Page numbers
            </label>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-[11px] text-slate-600">
            Page 1 is a
            <select
              value={firstPageRecto ? "right" : "left"}
              onChange={(event) => setFirstPageRecto(event.target.value === "right")}
              className="h-7 rounded border border-slate-200 bg-white px-1 text-[11px]"
            >
              <option value="right">right page</option>
              <option value="left">left page</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-[11px] text-slate-600">
            Footer text
            <input
              value={footer}
              onChange={(event) => setFooter(event.target.value)}
              maxLength={120}
              placeholder="Name or date"
              className="h-7 w-40 rounded border border-slate-200 bg-white px-1.5 text-[11px]"
            />
          </label>
        </div>

        {bleed ? (
          <p className="mt-2 text-[11px] text-slate-600">
            Bleed on. The PDF page grows to {bleedPageSize.width.toFixed(2)} x{" "}
            {bleedPageSize.height.toFixed(2)} in: 0.125 in on the top, bottom and outside edges.
            Full-page images can reach the page edge.
          </p>
        ) : null}

        <div className="mt-2 space-y-1">
          {needMorePages ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5">
              <p className="text-[11px] text-amber-800">
                Amazon needs at least {AMAZON_MIN_PAGES} pages and an even page count. This
                worksheet has {pages.length}.
              </p>
              <button
                type="button"
                className="btn-secondary mt-1 h-7"
                onClick={addBlankPages}
              >
                Add {blankPagesNeeded} blank {blankPagesNeeded === 1 ? "page" : "pages"}
              </button>
            </div>
          ) : (
            <p className="text-[11px] font-medium text-emerald-700">
              {pages.length} pages. The page count is ready for Amazon.
            </p>
          )}

          {printMargins ? (
            <>
              <p className="text-[11px] text-slate-600">
                Inside {gutterInches} in · Outside {AMAZON_OUTSIDE_INCHES} in · Top and bottom{" "}
                {AMAZON_TOP_INCHES} in · {size.label}
              </p>
              <p className="text-[10px] text-slate-400">
                The inside margin changes on left and right pages.
                {bleed ? " Images may reach the page edge." : ""}
              </p>
              {marginProblems.length === 0 ? (
                <p className="text-[11px] font-medium text-emerald-700">
                  All pages fit inside the margins.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {marginProblems.slice(0, 8).map((problem) => (
                    <li key={problem.page}>
                      <button
                        type="button"
                        className="text-left text-[11px] text-rose-700 underline decoration-rose-300 underline-offset-2"
                        onClick={() => {
                          setCurrent(problem.page - 1);
                          setEditSelectId(problem.id);
                          setEditing(true);
                        }}
                      >
                        Page {problem.page}: {problem.count}{" "}
                        {problem.count === 1 ? "item sticks" : "items stick"} out of the
                        margins. Open it.
                      </button>
                    </li>
                  ))}
                  {marginProblems.length > 8 ? (
                    <li className="text-[11px] text-rose-700">
                      And {marginProblems.length - 8} more pages.
                    </li>
                  ) : null}
                </ul>
              )}
            </>
          ) : null}

          {imageProblems.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5">
              <p className="text-[11px] font-medium text-amber-800">
                Some images print soft. Amazon asks for about 300 dpi.
              </p>
              <ul className="space-y-0.5">
                {imageProblems.slice(0, 4).map((problem) => (
                  <li key={problem.page}>
                    <button
                      type="button"
                      className="text-left text-[10px] text-amber-800 underline decoration-amber-300 underline-offset-2"
                      onClick={() => setCurrent(problem.page - 1)}
                    >
                      Page {problem.page}:{" "}
                      {problem.count === 1 ? "an image" : `${problem.count} images`} at about{" "}
                      {problem.dpi} dpi. Open it.
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button type="button" className="btn-secondary h-8" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print this page at 100%
            </button>
            <button
              type="button"
              className="btn-secondary h-8"
              onClick={() => void downloadTestPage()}
            >
              <Download className="h-4 w-4" />
              Test page PDF
            </button>
            <span className="text-[10px] text-slate-400">
              Use the test page to check a printer or measure a 1 inch mark.
            </span>
          </div>
        </div>
      </div>

      <div className="card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
              Worksheet templates
            </p>
            <p className="text-[10px] text-slate-400">
              Save every page and open it again later. Export the list to move it to another
              computer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary h-8" onClick={exportWorksheetTemplates}>
              Export
            </button>
            <label className="btn-secondary h-8 cursor-pointer">
              Import
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  importWorksheetTemplates(file);
                }}
              />
            </label>
            <button type="button" className="btn-secondary h-8" onClick={saveWorksheetTemplate}>
              <Save className="h-4 w-4" />
              Save worksheet
            </button>
          </div>
        </div>
        {savedTemplates.length === 0 ? (
          <p className="mt-2 text-[11px] text-slate-500">No saved worksheets yet.</p>
        ) : (
          <ul className="mt-1 divide-y divide-slate-100">
            {savedTemplates.map((item) => {
              const templateSize = WORKSHEET_SIZES[item.pageSize];
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-9 shrink-0 overflow-hidden rounded-sm border border-slate-200 bg-white">
                      <ThumbnailCanvas
                        elements={item.pages[0]?.elements ?? []}
                        background={item.pages[0]?.background ?? ""}
                        accent={design.accentColor}
                        aspect={templateSize.width / templateSize.height}
                        width={templateSize.width}
                        fonts={fonts}
                      />
                    </div>
                    <div>
                      <p className="text-[12px] font-medium text-slate-700">{item.name}</p>
                      <p className="text-[10px] text-slate-400">
                        {item.pages.length} {item.pages.length === 1 ? "page" : "pages"} ·{" "}
                        {templateSize.label}
                        {item.bleed ? " · Bleed" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="btn-secondary h-8"
                      onClick={() => loadWorksheetTemplate(item)}
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      className="btn-secondary h-8"
                      title="Replace this saved worksheet with the current one"
                      onClick={() => updateWorksheetTemplate(item.id)}
                    >
                      Update
                    </button>
                    <button
                      type="button"
                      className="btn-secondary h-8 px-2"
                      aria-label={`Rename ${item.name}`}
                      onClick={() => renameWorksheetTemplate(item.id)}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="btn-secondary h-8 px-2"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => deleteWorksheetTemplate(item.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 sm:p-8">
        {bleed && showBleedPage ? (
          <div
            className="relative mx-auto w-full max-w-[640px] shadow-xl ring-1 ring-slate-200"
            style={grayscale ? { filter: "grayscale(1)" } : undefined}
          >
            <MassPageCanvas
              elements={bleedElements}
              accent={design.accentColor}
              aspect={bleedGeo.width / bleedGeo.height}
              printWidth={bleedGeo.width}
              fontFamily={FONT_FAMILY}
              fonts={fonts}
              background={sheet.background}
            />
            {printMargins ? (
              <div className="pointer-events-none absolute inset-0 z-[5]" aria-hidden="true">
                <div
                  className="absolute border-2 border-dashed border-fuchsia-500/80"
                  style={{
                    left: `${safeBoxOnBleed.left}%`,
                    top: `${safeBoxOnBleed.top}%`,
                    right: `${safeBoxOnBleed.right}%`,
                    bottom: `${safeBoxOnBleed.bottom}%`,
                  }}
                />
              </div>
            ) : null}
            <div
              className="pointer-events-none absolute z-[6] border-2 border-dashed border-rose-500"
              style={{
                left: `${trimBox.left}%`,
                top: `${trimBox.top}%`,
                width: `${trimBox.width}%`,
                height: `${trimBox.height}%`,
              }}
              aria-hidden="true"
            />
            <PageFooterPreview
              pageNumber={pageNumbers ? index + 1 : null}
              footer={footer}
              bottomPercent={bleedFooterBottom}
              leftPercent={((bleedGeo.offsetX + 0.05 * size.width) / bleedGeo.width) * 100}
              rightPercent={
                ((bleedGeo.width - (bleedGeo.offsetX + size.width - 0.05 * size.width)) /
                  bleedGeo.width) *
                100
              }
            />
          </div>
        ) : (
          <div
            className="relative mx-auto w-full max-w-[640px] shadow-xl ring-1 ring-slate-200"
            style={grayscale ? { filter: "grayscale(1)" } : undefined}
          >
            <MassPageCanvas
              elements={sheet.elements}
              accent={design.accentColor}
              aspect={aspect}
              printWidth={size.width}
              fontFamily={FONT_FAMILY}
              fonts={fonts}
              background={sheet.background}
            />
            {printMargins ? (
              <MarginGuides insets={currentMargins} bleed={bleed ? bleedInsets : undefined} />
            ) : null}
            <PageFooterPreview
              pageNumber={pageNumbers ? index + 1 : null}
              footer={footer}
              bottomPercent={Math.max(0.8, currentMargins.bottom / 2)}
            />
          </div>
        )}
        {bleed && showBleedPage ? (
          <p className="mt-3 text-center text-[10px] text-slate-500">
            Full bleed page, {bleedGeo.width.toFixed(2)} x {bleedGeo.height.toFixed(2)} in. The rose
            dashed line is the cut. Everything outside it is trimmed away.
          </p>
        ) : null}
      </div>

      <p className="text-center text-[12px] text-slate-500">
        {sheet.elements.length === 0
          ? "Click Edit page to add your first item."
          : "Click Edit page to change this page."}
      </p>

      <style>{`@media print{body *{visibility:hidden !important}.worksheet-print,.worksheet-print *{visibility:visible !important}.worksheet-print{position:fixed;left:0;top:0}@page{size:${size.width}in ${size.height}in;margin:0}}`}</style>
      <div
        className="worksheet-print hidden print:block"
        style={{
          position: "relative",
          width: `${size.width}in`,
          height: `${size.height}in`,
          backgroundColor: "#ffffff",
        }}
      >
        <MassPageCanvas
          elements={sheet.elements}
          accent={design.accentColor}
          aspect={aspect}
          printWidth={size.width}
          fontFamily={FONT_FAMILY}
          fonts={fonts}
          background={sheet.background}
        />
        <PageFooterPreview
          pageNumber={pageNumbers ? index + 1 : null}
          footer={footer}
          bottomPercent={Math.max(0.8, currentMargins.bottom / 2)}
        />
      </div>

      {editing ? (
        <MassPageDesigner
          page={page}
          accent={design.accentColor}
          aspect={aspect}
          printWidth={size.width}
          fontFamily={FONT_FAMILY}
          fonts={fonts}
          onAddFont={(font) => setFonts((currentFonts) => [...currentFonts, font])}
          onRemoveFont={(id) =>
            setFonts((currentFonts) => currentFonts.filter((font) => font.id !== id))
          }
          onBackground={(color) => updateSheet({ background: color })}
          onChange={(elements) => updateSheet({ elements })}
          onClose={() => {
            setEditing(false);
            setEditSelectId(undefined);
          }}
          heading={`Worksheet page ${index + 1} of ${pages.length}`}
          marginInsets={printMargins ? currentMargins : undefined}
          bleedInsets={printMargins && bleed ? bleedInsets : undefined}
          selectId={editSelectId}
        />
      ) : null}
    </div>
  );
}

