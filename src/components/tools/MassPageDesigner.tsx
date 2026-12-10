"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Image as ImageIcon,
  Lock,
  Minus,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  X,
} from "lucide-react";
import MassPageCanvas from "@/components/tools/MassPageCanvas";
import { pageFontProblem } from "@/lib/mass-elimination/fontCheck";
import { newPageElement } from "@/lib/mass-elimination/pageDesign";
import {
  MASS_PAGE_TEMPLATES,
  checklistRows,
  gridLines,
  handwritingLines,
  ruledLines,
  templateElements,
  type MassPageTemplate,
} from "@/lib/mass-elimination/pageTemplates";
import {
  MASS_PAGE_FONTS,
  MASS_PAGE_SWATCHES,
  type MassCustomFont,
  type MassExtraPage,
  type MassPageDash,
  type MassPageElement,
  type MassPageFont,
} from "@/lib/mass-elimination/types";

type Props = {
  page: MassExtraPage;
  accent: string;
  aspect: number;
  printWidth: number;
  fontFamily: string;
  fonts: MassCustomFont[];
  onAddFont: (font: MassCustomFont) => void;
  onRemoveFont: (id: string) => void;
  onBackground: (color: string) => void;
  onChange: (elements: MassPageElement[]) => void;
  onClose: () => void;
  /** A picture of the printed page, shown behind the items. */
  basePage?: ReactNode;
  /** Name shown in the header, such as "Front cover". */
  heading?: string;
  /** Page controls shown in the header, such as previous and next page. */
  pageNav?: ReactNode;
  /** Register names for a names block. */
  names?: string[];
  /** Copy this page's items to every register page. */
  onApplyToAll?: (elements: MassPageElement[]) => void;
  /** Put back the register page layouts from before the last apply. */
  onUndoApply?: () => void;
  /** Print margins in percent of the page, drawn over the page as a guide. */
  marginInsets?: { top: number; bottom: number; left: number; right: number };
  /** Bleed edge in percent outside the page. Values are negative. */
  bleedInsets?: { top: number; bottom: number; left: number; right: number };
  /** Item to select as soon as the editor opens. */
  selectId?: string;
};

const TOOLS = [
  { type: "text" as const, label: "Text", Icon: Type },
  { type: "image" as const, label: "Image", Icon: ImageIcon },
  { type: "box" as const, label: "Box", Icon: Square },
  { type: "line" as const, label: "Line", Icon: Minus },
];

const TYPE_LABEL: Record<MassPageElement["type"], string> = {
  text: "Text",
  image: "Image",
  box: "Box",
  line: "Line",
  names: "Names block",
};

/** Text the author adds in one click, already sized for its job. */
const TEXT_PRESETS = [
  { label: "Title", text: "New title", fontSize: 24, h: 10, bold: true, italic: false },
  { label: "Subtitle", text: "New subtitle", fontSize: 14, h: 7, bold: true, italic: false },
  { label: "Body", text: "New text", fontSize: 11, h: 10, bold: false, italic: false },
  { label: "Caption", text: "New caption", fontSize: 9, h: 5, bold: false, italic: true },
] as const;

/** Items copied in the editor. They stay for every page until the tab reloads. */
let copiedItems: MassPageElement[] = [];

/** One line about an item, for the list of items on the page. */
function itemSummary(element: MassPageElement) {
  if (element.type === "text") return element.text?.trim().slice(0, 30) || "Empty text";
  if (element.type === "names") return "Register names";
  if (element.type === "image") return element.src ? "Image" : "Empty image";
  return TYPE_LABEL[element.type];
}

const inputClass =
  "w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-amber-400";

const MAX_HISTORY = 50;
const TEMPLATE_KEY = "trytools:mass-page-templates:v1";

/** A page layout the author saved, kept in the browser for every book. */
type SavedPageTemplate = {
  id: string;
  name: string;
  elements: MassPageElement[];
};

/** Keep only well-formed templates from a file or from browser storage. */
function parseTemplates(parsed: unknown): SavedPageTemplate[] {
  if (!Array.isArray(parsed)) return [];
  return parsed
    .flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const record = item as { id?: unknown; name?: unknown; elements?: unknown };
        if (typeof record.name !== "string" || !Array.isArray(record.elements)) return [];
        const elements = record.elements.filter(
          (element): element is MassPageElement =>
            Boolean(element) &&
            typeof element === "object" &&
            ["text", "box", "line", "image", "names"].includes(
              String((element as { type?: unknown }).type)
            )
        );
        if (elements.length === 0) return [];
        return [
          {
            id: String(record.id ?? crypto.randomUUID()),
            name: record.name.trim().slice(0, 40) || "My page",
            elements,
          },
        ];
    })
    .slice(0, 20);
}

function readSavedTemplates(): SavedPageTemplate[] {
  try {
    const raw = window.localStorage.getItem(TEMPLATE_KEY);
    if (!raw) return [];
    return parseTemplates(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeSavedTemplates(templates: SavedPageTemplate[]) {
  try {
    window.localStorage.setItem(TEMPLATE_KEY, JSON.stringify(templates));
  } catch {
    // A full or blocked storage must not stop the editor.
  }
}

function NumberField({
  label,
  value,
  onChange,
  step = 0.5,
  min = 0,
  max = 100,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
}) {
  return (
    <label className="text-[10px] font-medium text-slate-500">
      {label}
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={Math.round(value * 10) / 10}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
        className={`${inputClass} mt-0.5`}
      />
    </label>
  );
}

function DashPicker({
  value,
  onChange,
}: {
  value?: MassPageDash;
  onChange: (dash: MassPageDash) => void;
}) {
  return (
    <div className="flex gap-1">
      {(["solid", "dashed", "dotted"] as const).map((dash) => (
        <button
          key={dash}
          type="button"
          aria-pressed={(value ?? "solid") === dash}
          onClick={() => onChange(dash)}
          className={`h-7 flex-1 rounded border text-[9px] capitalize ${
            (value ?? "solid") === dash
              ? "border-amber-400 bg-amber-100 text-amber-900"
              : "border-slate-200 bg-white text-slate-600"
          }`}
        >
          {dash}
        </button>
      ))}
    </div>
  );
}

function Swatches({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  return (
    <div className="mt-1 grid grid-cols-10 gap-1">
      {MASS_PAGE_SWATCHES.map((hex) => (
        <button
          key={hex}
          type="button"
          title={hex}
          aria-label={`Use ${hex}`}
          onClick={() => onPick(hex)}
          className={`h-4 w-full rounded-sm border ${
            value.toLowerCase() === hex ? "border-sky-500 ring-2 ring-sky-400" : "border-slate-200"
          }`}
          style={{ backgroundColor: hex }}
        />
      ))}
    </div>
  );
}

export default function MassPageDesigner({
  page,
  accent,
  aspect,
  printWidth,
  fontFamily,
  fonts,
  onAddFont,
  onRemoveFont,
  onBackground,
  onChange,
  onClose,
  basePage,
  heading,
  pageNav,
  names,
  onApplyToAll,
  onUndoApply,
  marginInsets,
  bleedInsets,
  selectId,
}: Props) {
  const elements = page.elements ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(selectId ?? null);
  const [viewGrid, setViewGrid] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  /** Item to select as soon as the page receives it. */
  const pendingSelectRef = useRef<string | null>(null);
  const [viewGuides, setViewGuides] = useState(false);
  const [snap, setSnap] = useState(true);
  /** Snap step in percent of the page. */
  const [snapStep, setSnapStep] = useState(2.5);
  const [clipboardCount, setClipboardCount] = useState(copiedItems.length);
  const [template, setTemplate] = useState<string>("title");
  const [savedTemplates, setSavedTemplates] = useState<SavedPageTemplate[]>([]);
  const [error, setError] = useState("");
  const selected = elements.find((element) => element.id === selectedId) ?? null;
  const editing =
    elements.find((element) => element.id === editingId && element.type === "text") ?? null;
  /** Page width as a container unit, so the editor text matches the canvas text. */
  const cqwPerInch = 100 / printWidth;

  const elementsRef = useRef<MassPageElement[]>(elements);
  elementsRef.current = elements;
  const historyRef = useRef<{ past: MassPageElement[][]; future: MassPageElement[][] }>({
    past: [],
    future: [],
  });
  const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });
  const gestureRef = useRef(false);
  const gesturePushedRef = useRef(false);
  const coalesceRef = useRef<{ key: string; time: number } | null>(null);

  useEffect(() => {
    setSavedTemplates(readSavedTemplates());
  }, []);

  useEffect(() => {
    /* A page opened from a print problem starts with that item selected. */
    setSelectedId(selectId ?? null);
    setEditingId(null);
    setError("");
    historyRef.current = { past: [], future: [] };
    coalesceRef.current = null;
    gestureRef.current = false;
    gesturePushedRef.current = false;
    setHistoryCounts({ past: 0, future: 0 });
  }, [page.id]);

  function syncHistory() {
    setHistoryCounts({
      past: historyRef.current.past.length,
      future: historyRef.current.future.length,
    });
  }

  function pushHistory(coalesceKey?: string) {
    const history = historyRef.current;
    if (coalesceKey) {
      const last = coalesceRef.current;
      if (last && last.key === coalesceKey && Date.now() - last.time < 1200) {
        last.time = Date.now();
        history.future = [];
        syncHistory();
        return;
      }
      coalesceRef.current = { key: coalesceKey, time: Date.now() };
    } else {
      coalesceRef.current = null;
    }
    const snapshot = elementsRef.current;
    if (history.past[history.past.length - 1] === snapshot) return;
    history.past = [...history.past.slice(-(MAX_HISTORY - 1)), snapshot];
    history.future = [];
    syncHistory();
  }

  /** Send a change to the parent and record the state before it for undo. */
  function apply(next: MassPageElement[], coalesceKey?: string) {
    if (gestureRef.current) {
      if (!gesturePushedRef.current) {
        gesturePushedRef.current = true;
        pushHistory();
      }
    } else {
      pushHistory(coalesceKey);
    }
    onChange(next);
  }

  function keepSelection(next: MassPageElement[]) {
    if (selectedId && !next.some((element) => element.id === selectedId)) setSelectedId(null);
  }

  function undo() {
    const history = historyRef.current;
    const previous = history.past[history.past.length - 1];
    if (!previous) return;
    history.past = history.past.slice(0, -1);
    history.future = [...history.future, elementsRef.current].slice(-MAX_HISTORY);
    coalesceRef.current = null;
    gestureRef.current = false;
    gesturePushedRef.current = false;
    syncHistory();
    onChange(previous);
    keepSelection(previous);
  }

  function redo() {
    const history = historyRef.current;
    const next = history.future[history.future.length - 1];
    if (!next) return;
    history.future = history.future.slice(0, -1);
    history.past = [...history.past.slice(-(MAX_HISTORY - 1)), elementsRef.current];
    coalesceRef.current = null;
    gestureRef.current = false;
    gesturePushedRef.current = false;
    syncHistory();
    onChange(next);
    keepSelection(next);
  }

  function removeSelected() {
    if (!selectedId) return;
    apply(elements.filter((element) => element.id !== selectedId));
    setSelectedId(null);
  }

  function update(id: string, patch: Partial<MassPageElement>, coalesceKey?: string) {
    apply(
      elements.map((element) => (element.id === id ? { ...element, ...patch } : element)),
      coalesceKey
    );
  }

  function add(type: MassPageElement["type"]) {
    const element = newPageElement(type, accent);
    pendingSelectRef.current = element.id;
    apply([...elements, element]);
    setSelectedId(element.id);
  }

  useEffect(() => {
    const pending = pendingSelectRef.current;
    if (pending && elements.some((element) => element.id === pending)) {
      pendingSelectRef.current = null;
      setSelectedId(pending);
    }
  }, [elements]);

  function addTextPreset(preset: (typeof TEXT_PRESETS)[number]) {
    const element: MassPageElement = {
      ...newPageElement("text", accent),
      x: 8,
      y: 10,
      w: 84,
      h: preset.h,
      text: preset.text,
      fontSize: preset.fontSize,
      bold: preset.bold,
      italic: preset.italic,
    };
    pendingSelectRef.current = element.id;
    apply([...elements, element]);
    setSelectedId(element.id);
    setEditingId(element.id);
  }

  function addWritingLines() {
    apply([...elements, ...handwritingLines(9)]);
    setSelectedId(null);
  }

  function addChecklist() {
    apply([...elements, ...checklistRows(8)]);
    setSelectedId(null);
  }

  /** Copy the selected item. The copy works on every page until the tab reloads. */
  function copySelected() {
    const source = elements.find((element) => element.id === selectedId);
    if (!source) return;
    copiedItems = [{ ...source }];
    setClipboardCount(copiedItems.length);
    setError("");
  }

  function pasteItems() {
    if (copiedItems.length === 0) return;
    const pasted = copiedItems.map((element) => ({
      ...element,
      id: crypto.randomUUID(),
      x: Math.max(0, Math.min(100 - element.w, Math.round((element.x + 2) * 10) / 10)),
      y: Math.max(0, Math.min(100 - element.h, Math.round((element.y + 2) * 10) / 10)),
    }));
    apply([...elements, ...pasted]);
    setSelectedId(pasted[0]!.id);
    setEditingId(null);
  }

  function duplicateSelected() {
    if (selectedId) duplicate(selectedId);
  }

  /** Move and shrink the item until it sits inside the print margins. */
  function fitInsideMargins(element: MassPageElement) {
    if (!marginInsets) return;
    const width = Math.min(element.w, 100 - marginInsets.left - marginInsets.right);
    const height = Math.min(element.h, 100 - marginInsets.top - marginInsets.bottom);
    const x = Math.min(
      Math.max(element.x, marginInsets.left),
      100 - marginInsets.right - width
    );
    const y = Math.min(
      Math.max(element.y, marginInsets.top),
      100 - marginInsets.bottom - height
    );
    update(element.id, {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      w: Math.round(width * 10) / 10,
      h: Math.round(height * 10) / 10,
    });
  }

  function remove(id: string) {
    apply(elements.filter((element) => element.id !== id));
    if (selectedId === id) setSelectedId(null);
  }

  function duplicate(id: string) {
    const source = elements.find((element) => element.id === id);
    if (!source) return;
    const index = elements.findIndex((element) => element.id === id);
    const copy: MassPageElement = {
      ...source,
      id: crypto.randomUUID(),
      x: Math.min(100 - source.w, source.x + 2),
      y: Math.min(100 - source.h, source.y + 2),
    };
    apply([...elements.slice(0, index + 1), copy, ...elements.slice(index + 1)]);
    setSelectedId(copy.id);
  }

  /** Cover printed words with the page colour, then type new words on top. */
  function addTextPatch() {
    const box: MassPageElement = {
      ...newPageElement("box", accent),
      x: 8,
      y: 40,
      w: 84,
      h: 8,
      // Interior book pages print white; the author can pick another colour.
      fill: "#ffffff",
      borderColor: "",
      radius: 0,
      strokeWidth: 0,
    };
    const text: MassPageElement = {
      ...newPageElement("text", accent),
      x: 8,
      y: 40,
      w: 84,
      h: 8,
      text: "New text",
      fontSize: 12,
    };
    apply([...elements, box, text]);
    setSelectedId(text.id);
    setEditingId(text.id);
  }

  function addTemplate(choice: string) {
    if (choice.startsWith("saved:")) {
      const saved = savedTemplates.find((item) => `saved:${item.id}` === choice);
      if (!saved) return;
      apply([
        ...elements,
        ...saved.elements.map((element) => ({ ...element, id: crypto.randomUUID() })),
      ]);
    } else {
      apply([...elements, ...templateElements(choice as MassPageTemplate, accent)]);
    }
    setSelectedId(null);
  }

  /** Store the items on this page for use in any book. */
  function saveTemplate() {
    if (elements.length === 0) {
      setError("Add items to this page first.");
      return;
    }
    const name = window.prompt("Name for this template", "Register page");
    if (!name || !name.trim()) return;
    const template: SavedPageTemplate = {
      id: crypto.randomUUID(),
      name: name.trim().slice(0, 40),
      elements,
    };
    const next = [template, ...savedTemplates].slice(0, 20);
    setSavedTemplates(next);
    writeSavedTemplates(next);
    setTemplate(`saved:${template.id}`);
    setError("");
  }

  function deleteTemplate(id: string) {
    const next = savedTemplates.filter((item) => item.id !== id);
    setSavedTemplates(next);
    writeSavedTemplates(next);
    setTemplate("title");
  }

  /** Download every saved template as one JSON file. */
  function exportTemplates() {
    if (savedTemplates.length === 0) {
      setError("Save a template before you export.");
      return;
    }
    const payload = {
      app: "trytools",
      kind: "mass-page-templates",
      version: 1,
      templates: savedTemplates,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mass-page-templates.json";
    link.click();
    URL.revokeObjectURL(url);
    setError("");
  }

  /** Read templates from a JSON file and add them to this browser. */
  function importTemplates(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as unknown;
        const list =
          parsed && typeof parsed === "object" && "templates" in parsed
            ? (parsed as { templates: unknown }).templates
            : parsed;
        const imported = parseTemplates(list).map((item) => ({
          ...item,
          id: crypto.randomUUID(),
        }));
        if (imported.length === 0) {
          setError("This file has no page templates.");
          return;
        }
        const next = [...imported, ...savedTemplates].slice(0, 20);
        setSavedTemplates(next);
        writeSavedTemplates(next);
        setTemplate(`saved:${imported[0]!.id}`);
        setError("");
      } catch {
        setError("This file is not a template file.");
      }
    };
    reader.readAsText(file);
  }

  function nudge(dx: number, dy: number) {
    if (!selected || selected.locked) return;
    update(
      selected.id,
      {
        x: Math.max(0, Math.min(100 - selected.w, Math.round((selected.x + dx) * 10) / 10)),
        y: Math.max(0, Math.min(100 - selected.h, Math.round((selected.y + dy) * 10) / 10)),
      },
      `nudge:${selected.id}`
    );
  }

  function layer(id: string, direction: -1 | 1) {
    const index = elements.findIndex((element) => element.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= elements.length) return;
    const next = [...elements];
    [next[index], next[target]] = [next[target]!, next[index]!];
    apply(next);
  }

  function uploadFont(file: File | undefined) {
    if (!file) return;
    if (!/\.ttf$/i.test(file.name)) {
      setError("Use a .ttf font file. OpenType (.otf) and web fonts do not print in the PDF.");
      return;
    }
    if (file.size > 1_000_000) {
      setError("Keep each font file under 1 MB. You can add up to 4 fonts.");
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const id = crypto.randomUUID().replace(/[^a-z0-9]/gi, "").slice(0, 10);
      const name = file.name.replace(/\.[^.]+$/, "").trim().slice(0, 48) || "My font";
      const font: MassCustomFont = { id, name, fileName: `${id}.ttf`, src: reader.result };
      const problem = pageFontProblem(font);
      if (problem) {
        setError(`${problem} Use another .ttf file.`);
        return;
      }
      onAddFont(font);
      if (selected) update(selected.id, { fontId: id, fontFamily: undefined });
    };
    reader.readAsDataURL(file);
  }

  function uploadImage(file: File | undefined) {
    if (!file || !selected) return;
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setError("Use a PNG or JPEG image.");
      return;
    }
    if (file.size > 1_500_000) {
      setError("Keep each image under 1.5 MB.");
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") update(selected.id, { src: reader.result });
    };
    reader.readAsDataURL(file);
  }

  function handleGestureStart() {
    gestureRef.current = true;
    gesturePushedRef.current = false;
  }

  function handleGestureEnd() {
    gestureRef.current = false;
    gesturePushedRef.current = false;
  }

  const actionsRef = useRef({
    undo,
    redo,
    removeSelected,
    nudge,
    copySelected,
    pasteItems,
    duplicateSelected,
  });
  actionsRef.current = {
    undo,
    redo,
    removeSelected,
    nudge,
    copySelected,
    pasteItems,
    duplicateSelected,
  };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase();
        if (key === "z") {
          event.preventDefault();
          if (event.shiftKey) actionsRef.current.redo();
          else actionsRef.current.undo();
          return;
        }
        if (key === "y") {
          event.preventDefault();
          actionsRef.current.redo();
          return;
        }
      }
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable === true;
      if (!typing && (event.ctrlKey || event.metaKey)) {
        const key = event.key.toLowerCase();
        if (key === "c" && selectedId) {
          event.preventDefault();
          actionsRef.current.copySelected();
          return;
        }
        if (key === "v") {
          event.preventDefault();
          actionsRef.current.pasteItems();
          return;
        }
        if (key === "d" && selectedId) {
          event.preventDefault();
          actionsRef.current.duplicateSelected();
          return;
        }
      }
      if (!typing && selectedId && (event.key === "Delete" || event.key === "Backspace")) {
        event.preventDefault();
        actionsRef.current.removeSelected();
        return;
      }
      if (!typing && selectedId) {
        const step = event.shiftKey ? 2.5 : 0.5;
        const moves: Record<string, [number, number]> = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        };
        const move = moves[event.key];
        if (move) {
          event.preventDefault();
          actionsRef.current.nudge(move[0]!, move[1]!);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4">
      <div className="flex h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.14em] text-amber-700 uppercase">
              Page designer
            </p>
            <p className="text-sm font-semibold text-slate-900">
              {heading ??
                `${page.placement === "front" ? "Front matter" : "Back matter"} page`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {pageNav}
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
                disabled={historyCounts.past === 0}
                onClick={undo}
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Redo"
                title="Redo (Ctrl+Shift+Z)"
                disabled={historyCounts.future === 0}
                onClick={redo}
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <span className="text-[10px] text-slate-400">{elements.length} items</span>
            <button type="button" className="btn-primary h-8 px-3 text-[11px]" onClick={onClose}>
              Done
            </button>
            <button
              type="button"
              aria-label="Close page designer"
              className="rounded p-1 text-slate-500 hover:bg-slate-100"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-3 md:grid-cols-[170px_minmax(0,1fr)_270px] md:overflow-hidden">
          <aside className="flex flex-row gap-1.5 md:min-h-0 md:flex-col md:overflow-y-auto md:pr-1 md:pb-2">
            <p className="hidden text-[10px] font-semibold tracking-[0.1em] text-slate-400 uppercase md:block">
              Add
            </p>
            {TOOLS.map((tool) => (
              <button
                key={tool.type}
                type="button"
                onClick={() => add(tool.type)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-medium text-slate-700 hover:border-amber-300 hover:bg-amber-50 md:flex-none md:justify-start"
              >
                <tool.Icon className="h-3.5 w-3.5" />
                {tool.label}
              </button>
            ))}
            <div className="hidden w-full grid-cols-2 gap-1 md:grid">
              {TEXT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => addTextPreset(preset)}
                  className="rounded-md border border-slate-200 bg-white px-1 py-1 text-[9px] text-slate-600 hover:border-amber-300"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {names ? (
              <button
                type="button"
                onClick={() => add("names")}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-2 py-2 text-[11px] font-medium text-sky-900 hover:bg-sky-100 md:flex-none md:justify-start"
              >
                <Type className="h-3.5 w-3.5" />
                Names block
              </button>
            ) : null}
            <button
              type="button"
              onClick={addTextPatch}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-2 text-[11px] font-medium text-amber-900 hover:bg-amber-100 md:flex-none md:justify-start"
            >
              <Type className="h-3.5 w-3.5" />
              Replace text
            </button>
            {onApplyToAll ? (
              <button
                type="button"
                onClick={() => {
                  if (elements.length === 0) {
                    setError("Add items to this page first.");
                    return;
                  }
                  if (
                    window.confirm(
                      "Copy the items on this page to every register page? This replaces their current items."
                    )
                  ) {
                    onApplyToAll(elements);
                  }
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-2 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100 md:flex-none md:justify-start"
              >
                <Copy className="h-3.5 w-3.5" />
                Apply to all word pages
              </button>
            ) : null}
            {onUndoApply ? (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[10px] leading-4 text-emerald-900">
                Layout applied to all word pages.{" "}
                <button
                  type="button"
                  onClick={onUndoApply}
                  className="font-semibold underline"
                >
                  Undo
                </button>
              </div>
            ) : null}
            <p className="hidden text-[9px] leading-4 text-slate-400 md:block">
              Replace text covers the printed words with the page colour. Type your words on top.
            </p>
            <div className="hidden w-full space-y-1.5 pt-2 md:block">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-400 uppercase">
                Templates
              </p>
              <select
                aria-label="Page template"
                value={template}
                onChange={(event) => setTemplate(event.target.value)}
                className={inputClass}
              >
                {MASS_PAGE_TEMPLATES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
                {savedTemplates.length > 0 ? (
                  <optgroup label="My templates">
                    {savedTemplates.map((item) => (
                      <option key={item.id} value={`saved:${item.id}`}>
                        {item.name}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => addTemplate(template)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-medium text-slate-700 hover:border-amber-300 hover:bg-amber-50"
                >
                  Add template
                </button>
                {template.startsWith("saved:") ? (
                  <button
                    type="button"
                    title="Delete this template"
                    onClick={() => deleteTemplate(template.slice(6))}
                    className="rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[10px] font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                onClick={saveTemplate}
                className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-[10px] font-medium text-emerald-900 hover:bg-emerald-100"
              >
                Save this page as template
              </button>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={exportTemplates}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-medium text-slate-700 hover:border-amber-300"
                >
                  Export templates
                </button>
                <label className="flex cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-medium text-slate-700 hover:border-amber-300">
                  Import templates
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      importTemplates(file);
                    }}
                  />
                </label>
              </div>
              <p className="text-[9px] leading-4 text-slate-400">
                My templates stay in this browser and work in every book. Export them to move them
                to another browser.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => apply([...elements, ...ruledLines(14)])}
                  className="rounded-lg border border-slate-200 bg-white px-1 py-1.5 text-[10px] text-slate-600 hover:border-amber-300"
                >
                  Ruled lines
                </button>
                <button
                  type="button"
                  onClick={() => apply([...elements, ...gridLines(10, 14)])}
                  className="rounded-lg border border-slate-200 bg-white px-1 py-1.5 text-[10px] text-slate-600 hover:border-amber-300"
                >
                  Grid
                </button>
                <button
                  type="button"
                  onClick={addWritingLines}
                  className="rounded-lg border border-slate-200 bg-white px-1 py-1.5 text-[10px] text-slate-600 hover:border-amber-300"
                >
                  Handwriting
                </button>
                <button
                  type="button"
                  onClick={addChecklist}
                  className="rounded-lg border border-slate-200 bg-white px-1 py-1.5 text-[10px] text-slate-600 hover:border-amber-300"
                >
                  Checklist
                </button>
              </div>
              <p className="mt-1 text-[10px] font-semibold tracking-[0.1em] text-slate-400 uppercase">
                View
              </p>
              <div className="flex flex-wrap gap-1">
                {[
                  { label: "Grid", on: viewGrid, toggle: () => setViewGrid(!viewGrid) },
                  { label: "Guides", on: viewGuides, toggle: () => setViewGuides(!viewGuides) },
                  { label: "Snap", on: snap, toggle: () => setSnap(!snap) },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={item.on}
                    onClick={item.toggle}
                    className={`rounded-md border px-1.5 py-1 text-[9px] ${
                      item.on
                        ? "border-amber-400 bg-amber-100 text-amber-900"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1 text-[9px] text-slate-500">
                Snap step
                <select
                  aria-label="Snap step"
                  value={snapStep}
                  disabled={!snap}
                  onChange={(event) => setSnapStep(Number(event.target.value))}
                  className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[9px] text-slate-600 disabled:opacity-40"
                >
                  <option value={1}>1%</option>
                  <option value={2.5}>2.5%</option>
                  <option value={5}>5%</option>
                </select>
                of the page
              </label>
            </div>
            <p className="mt-2 hidden text-[10px] leading-4 text-slate-400 md:block">
              Drag on the page to move an item. Use the blue corner handle to resize. Double-click
              a text item to change its words. Delete removes the selected item.
            </p>
          </aside>

          <div className="flex min-h-[320px] items-center justify-center rounded-xl bg-slate-100 p-3">
            <div
              className="relative w-full max-w-[460px] shadow-xl ring-1 ring-slate-200"
              style={{ containerType: "inline-size" }}
            >
              {basePage ? (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  {basePage}
                </div>
              ) : null}
              <MassPageCanvas
                elements={elements}
                accent={accent}
                aspect={aspect}
                printWidth={printWidth}
                fontFamily={fontFamily}
                fonts={fonts}
                names={names}
                background={basePage ? "" : (page.background ?? "")}
                transparent={Boolean(basePage)}
                snapStep={snap ? snapStep : 0}
                interactive
                selectedId={selectedId}
                onSelect={setSelectedId}
                onChangeElement={update}
                onEditText={(id) => {
                  setSelectedId(id);
                  setEditingId(id);
                }}
                onGestureStart={handleGestureStart}
                onGestureEnd={handleGestureEnd}
              />
              {names && !elements.some((element) => element.type === "names") ? (
                <button
                  type="button"
                  onClick={() => add("names")}
                  className="absolute top-2 left-1/2 z-20 -translate-x-1/2 rounded-full bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg hover:bg-sky-700"
                >
                  Make the names movable
                </button>
              ) : null}
              {editing ? (
                <textarea
                  autoFocus
                  aria-label="Edit text on the page"
                  value={editing.text ?? ""}
                  onChange={(event) =>
                    update(editing.id, { text: event.target.value }, `edit:${editing.id}`)
                  }
                  onBlur={() => setEditingId(null)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      setEditingId(null);
                    }
                  }}
                  className="absolute z-20 resize-none whitespace-pre-wrap border-2 border-sky-500 shadow-lg outline-none"
                  style={{
                    left: `${editing.x}%`,
                    top: `${editing.y}%`,
                    width: `${editing.w}%`,
                    height: `${editing.h}%`,
                    padding: `${(0.05 * cqwPerInch).toFixed(4)}cqw`,
                    fontSize: `${(((editing.fontSize ?? 12) * cqwPerInch) / 72).toFixed(4)}cqw`,
                    lineHeight: editing.lineHeight ?? 1.35,
                    color: editing.color || "#25201a",
                    backgroundColor: editing.highlight || "#ffffff",
                    fontWeight: editing.bold ? 700 : 400,
                    fontStyle: editing.italic ? "italic" : "normal",
                    textAlign: editing.align ?? "left",
                  }}
                />
              ) : null}
              {marginInsets ? (
                <div className="pointer-events-none absolute inset-0 z-[5]">
                  {bleedInsets ? (
                    <div
                      className="absolute border border-dashed border-sky-500/80"
                      style={{
                        top: `${bleedInsets.top}%`,
                        bottom: `${bleedInsets.bottom}%`,
                        left: `${bleedInsets.left}%`,
                        right: `${bleedInsets.right}%`,
                      }}
                    />
                  ) : null}
                  <div
                    className="absolute border-2 border-dashed border-fuchsia-500/80"
                    style={{
                      top: `${marginInsets.top}%`,
                      bottom: `${marginInsets.bottom}%`,
                      left: `${marginInsets.left}%`,
                      right: `${marginInsets.right}%`,
                    }}
                  />
                </div>
              ) : null}
              {viewGrid ? (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(to right, rgba(59,130,246,0.22) 0, rgba(59,130,246,0.22) 1px, transparent 1px, transparent 2.5%), repeating-linear-gradient(to bottom, rgba(59,130,246,0.22) 0, rgba(59,130,246,0.22) 1px, transparent 1px, transparent 2.5%)",
                  }}
                />
              ) : null}
              {viewGuides ? (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-[4%] border border-dashed border-rose-400/70" />
                  <div className="absolute top-0 bottom-0 left-1/2 w-px bg-rose-300/60" />
                  <div className="absolute right-0 left-0 top-1/2 h-px bg-rose-300/60" />
                </div>
              ) : null}
            </div>
          </div>

          <aside className="space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            {!basePage ? (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
                  Page
                </p>
                <button
                  type="button"
                  className="text-[9px] text-slate-500 underline"
                  onClick={() => onBackground("")}
                >
                  White
                </button>
              </div>
              <label className="block text-[10px] font-medium text-slate-500">
                Background colour
                <input
                  type="color"
                  value={page.background || "#ffffff"}
                  onChange={(event) => onBackground(event.target.value)}
                  className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white"
                />
              </label>
              <Swatches value={page.background ?? ""} onPick={onBackground} />
            </div>
            ) : null}
            {error ? (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1.5 text-[10px] text-rose-700">
                {error}
              </p>
            ) : null}
            {elements.length > 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-2">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
                    Items ({elements.length})
                  </p>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Copy item (Ctrl+C)"
                      aria-label="Copy selected item"
                      disabled={!selected}
                      onClick={copySelected}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Paste item (Ctrl+V)"
                      aria-label="Paste item"
                      disabled={clipboardCount === 0}
                      onClick={pasteItems}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <ul className="mt-1 max-h-36 space-y-0.5 overflow-y-auto">
                  {[...elements].reverse().map((element) => (
                    <li key={element.id}>
                      <button
                        type="button"
                        aria-pressed={element.id === selectedId}
                        onClick={() => {
                          setSelectedId(element.id);
                          setEditingId(null);
                        }}
                        className={`flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left ${
                          element.id === selectedId
                            ? "bg-amber-100 text-amber-900"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <span className="w-10 shrink-0 text-[8px] uppercase text-slate-400">
                          {TYPE_LABEL[element.type]}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[10px]">
                          {itemSummary(element)}
                        </span>
                        {element.locked ? (
                          <Lock className="h-3 w-3 shrink-0 text-amber-600" />
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {selected ? (
              <>
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
                    {TYPE_LABEL[selected.type]}
                  </p>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title={selected.locked ? "Unlock item" : "Lock item"}
                      aria-pressed={selected.locked === true}
                      className={`rounded p-1 ${
                        selected.locked
                          ? "bg-amber-100 text-amber-800"
                          : "text-slate-500 hover:bg-slate-200"
                      }`}
                      onClick={() => update(selected.id, { locked: !selected.locked })}
                    >
                      {selected.locked ? (
                        <Unlock className="h-3.5 w-3.5" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Duplicate"
                      className="rounded p-1 text-slate-500 hover:bg-slate-200"
                      onClick={() => duplicate(selected.id)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      className="rounded p-1 text-rose-600 hover:bg-rose-100"
                      onClick={() => remove(selected.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {selected.type === "text" || selected.type === "names" ? (
                  <div className="space-y-2">
                    {selected.type === "text" ? (
                      <textarea
                        aria-label="Element text"
                        value={selected.text ?? ""}
                        onChange={(event) =>
                          update(selected.id, { text: event.target.value }, `text:${selected.id}`)
                        }
                        rows={4}
                        placeholder="Type your words"
                        className={inputClass}
                      />
                    ) : (
                      <div className="space-y-2">
                        <p className="rounded-md border border-sky-200 bg-sky-50 px-2 py-1.5 text-[10px] leading-4 text-sky-900">
                          This block shows the register names for this page. Move it, resize it, or
                          change its font.
                        </p>
                        <label className="block text-[10px] font-medium text-slate-500">
                          Background
                          <input
                            type="color"
                            value={selected.fill || "#ffffff"}
                            onChange={(event) => update(selected.id, { fill: event.target.value })}
                            className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white"
                          />
                        </label>
                      </div>
                    )}
                    <label className="block text-[10px] font-medium text-slate-500">
                      Font
                      <select
                        value={selected.fontId ? `font:${selected.fontId}` : (selected.fontFamily ?? "")}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (value.startsWith("font:")) {
                            update(selected.id, { fontId: value.slice(5), fontFamily: undefined });
                          } else {
                            update(selected.id, {
                              fontId: "",
                              fontFamily: (value || undefined) as MassPageFont | undefined,
                            });
                          }
                        }}
                        className={`${inputClass} mt-0.5`}
                      >
                        <option value="">Book font</option>
                        {MASS_PAGE_FONTS.map((font) => (
                          <option key={font.value} value={font.value}>
                            {font.label}
                          </option>
                        ))}
                        {fonts.length > 0 ? (
                          <optgroup label="Your fonts">
                            {fonts.map((font) => (
                              <option key={font.id} value={`font:${font.id}`}>
                                {font.name}
                                {pageFontProblem(font) ? " (cannot print)" : ""}
                              </option>
                            ))}
                          </optgroup>
                        ) : null}
                      </select>
                    </label>
                    <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 hover:border-amber-300">
                      <Upload className="h-3 w-3" /> Upload a font (.ttf)
                      <input
                        type="file"
                        accept=".ttf"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          uploadFont(file);
                        }}
                      />
                    </label>
                    {selected.fontId ? (
                      <div className="flex items-center justify-between gap-1 text-[9px] text-slate-500">
                        <span>
                          Your font:{" "}
                          {fonts.find((font) => font.id === selected.fontId)?.name ?? "missing"}
                        </span>
                        <button
                          type="button"
                          className="rounded border border-rose-200 px-1 py-0.5 text-rose-600 hover:bg-rose-50"
                          onClick={() => {
                            onRemoveFont(selected.fontId!);
                            update(selected.id, { fontId: "" });
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    ) : null}
                    {selected.fontId ? (
                      <p className="text-[9px] leading-4 text-slate-400">
                        Your own font has one weight. Bold and italic do not print with it.
                      </p>
                    ) : null}
                    {selected.fontId &&
                    pageFontProblem(
                      fonts.find((font) => font.id === selected.fontId) ?? {
                        id: selected.fontId,
                        name: "",
                        fileName: "",
                        src: "",
                      }
                    ) ? (
                      <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] leading-4 text-amber-900">
                        This font cannot print in the PDF. Remove it, or upload another .ttf
                        file.
                      </p>
                    ) : null}
                    <div className="grid grid-cols-2 gap-2">
                      <NumberField
                        label="Font size (pt)"
                        value={selected.fontSize ?? 12}
                        min={5}
                        max={96}
                        step={0.5}
                        onChange={(value) => update(selected.id, { fontSize: value })}
                      />
                      <NumberField
                        label="Line spacing"
                        value={selected.lineHeight ?? 1.35}
                        min={0.8}
                        max={3}
                        step={0.05}
                        onChange={(value) =>
                          update(selected.id, { lineHeight: value }, `line:${selected.id}`)
                        }
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-medium text-slate-500">
                        Text colour
                        <input
                          type="color"
                          value={selected.color ?? "#25201a"}
                          onChange={(event) => update(selected.id, { color: event.target.value })}
                          className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white"
                        />
                      </label>
                      <Swatches
                        value={selected.color ?? "#25201a"}
                        onPick={(hex) => update(selected.id, { color: hex })}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        aria-pressed={selected.bold === true}
                        disabled={Boolean(selected.fontId)}
                        onClick={() => update(selected.id, { bold: !selected.bold })}
                        className={`h-7 w-7 rounded border text-[12px] font-bold disabled:cursor-not-allowed disabled:opacity-40 ${
                          selected.bold
                            ? "border-amber-400 bg-amber-100 text-amber-900"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        B
                      </button>
                      <button
                        type="button"
                        aria-pressed={selected.italic === true}
                        disabled={Boolean(selected.fontId)}
                        onClick={() => update(selected.id, { italic: !selected.italic })}
                        className={`h-7 w-7 rounded border text-[12px] italic disabled:cursor-not-allowed disabled:opacity-40 ${
                          selected.italic
                            ? "border-amber-400 bg-amber-100 text-amber-900"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        I
                      </button>
                      {(["left", "center", "right"] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          aria-pressed={(selected.align ?? "left") === align}
                          onClick={() => update(selected.id, { align })}
                          className={`h-7 rounded border px-1.5 text-[9px] capitalize ${
                            (selected.align ?? "left") === align
                              ? "border-amber-400 bg-amber-100 text-amber-900"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          {align}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-8 text-[9px] text-slate-400">Sit</span>
                      {(["top", "middle", "bottom"] as const).map((place) => (
                        <button
                          key={place}
                          type="button"
                          aria-pressed={(selected.valign ?? "top") === place}
                          onClick={() => update(selected.id, { valign: place })}
                          className={`h-7 flex-1 rounded border text-[9px] capitalize ${
                            (selected.valign ?? "top") === place
                              ? "border-amber-400 bg-amber-100 text-amber-900"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          {place}
                        </button>
                      ))}
                    </div>
                    <div>
                      <div className="flex items-end gap-1.5">
                        <label className="flex-1 text-[10px] font-medium text-slate-500">
                          Highlight
                          <input
                            type="color"
                            value={selected.highlight || "#fbf7ee"}
                            onChange={(event) =>
                              update(
                                selected.id,
                                { highlight: event.target.value },
                                `highlight:${selected.id}`
                              )
                            }
                            className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white"
                          />
                        </label>
                        <button
                          type="button"
                          className="mb-0.5 h-7 rounded border border-slate-200 bg-white px-1.5 text-[9px] text-slate-600"
                          onClick={() => update(selected.id, { highlight: "" })}
                        >
                          None
                        </button>
                      </div>
                      <Swatches
                        value={selected.highlight ?? ""}
                        onPick={(hex) => update(selected.id, { highlight: hex })}
                      />
                    </div>
                  </div>
                ) : null}

                {selected.type === "image" ? (
                  <div className="space-y-2">
                    {selected.src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selected.src}
                        alt=""
                        className="max-h-24 w-full rounded border border-slate-200 bg-white object-contain"
                      />
                    ) : null}
                    <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-medium text-slate-700 hover:border-amber-300">
                      {selected.src ? "Change image" : "Choose image"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          uploadImage(file);
                        }}
                      />
                    </label>
                    {selected.src ? (
                      <button
                        type="button"
                        className="w-full rounded-md border border-rose-200 bg-white px-2 py-1 text-[10px] font-medium text-rose-600"
                        onClick={() => update(selected.id, { src: "" })}
                      >
                        Remove image
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {selected.type === "box" ? (
                  <div className="space-y-2">
                    <div className="flex items-end gap-1.5">
                      <label className="flex-1 text-[10px] font-medium text-slate-500">
                        Fill
                        <input
                          type="color"
                          value={selected.fill || "#fbf7ee"}
                          onChange={(event) => update(selected.id, { fill: event.target.value })}
                          className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white"
                        />
                      </label>
                      <button
                        type="button"
                        className="mb-0.5 h-7 rounded border border-slate-200 bg-white px-1.5 text-[9px] text-slate-600"
                        onClick={() => update(selected.id, { fill: "" })}
                      >
                        None
                      </button>
                    </div>
                    <Swatches
                      value={selected.fill ?? ""}
                      onPick={(hex) => update(selected.id, { fill: hex })}
                    />
                    <div className="flex items-end gap-1.5">
                      <label className="flex-1 text-[10px] font-medium text-slate-500">
                        Border
                        <input
                          type="color"
                          value={selected.borderColor || accent}
                          onChange={(event) =>
                            update(selected.id, { borderColor: event.target.value })
                          }
                          className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white"
                        />
                      </label>
                      <button
                        type="button"
                        className="mb-0.5 h-7 rounded border border-slate-200 bg-white px-1.5 text-[9px] text-slate-600"
                        onClick={() => update(selected.id, { borderColor: "" })}
                      >
                        None
                      </button>
                    </div>
                    <Swatches
                      value={selected.borderColor ?? ""}
                      onPick={(hex) => update(selected.id, { borderColor: hex })}
                    />
                    <div>
                      <p className="mb-1 text-[10px] font-medium text-slate-500">Border style</p>
                      <DashPicker
                        value={selected.dash}
                        onChange={(dash) => update(selected.id, { dash })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <NumberField
                        label="Corner radius"
                        value={selected.radius ?? 0}
                        min={0}
                        max={40}
                        step={1}
                        onChange={(value) => update(selected.id, { radius: value })}
                      />
                      <NumberField
                        label="Border width"
                        value={selected.strokeWidth ?? 1}
                        min={0.2}
                        max={8}
                        step={0.2}
                        onChange={(value) => update(selected.id, { strokeWidth: value })}
                      />
                    </div>
                  </div>
                ) : null}

                {selected.type === "line" ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] font-medium text-slate-500">
                        Colour
                        <input
                          type="color"
                          value={selected.color || accent}
                          onChange={(event) => update(selected.id, { color: event.target.value })}
                          className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white"
                        />
                      </label>
                      <NumberField
                        label="Thickness"
                        value={selected.strokeWidth ?? 1}
                        min={0.2}
                        max={8}
                        step={0.2}
                        onChange={(value) => update(selected.id, { strokeWidth: value })}
                      />
                    </div>
                    <Swatches
                      value={selected.color ?? ""}
                      onPick={(hex) => update(selected.id, { color: hex })}
                    />
                    <div>
                      <p className="mb-1 text-[10px] font-medium text-slate-500">Line style</p>
                      <DashPicker
                        value={selected.dash}
                        onChange={(dash) => update(selected.id, { dash })}
                      />
                    </div>
                  </div>
                ) : null}

                <div className="border-t border-slate-200 pt-2">
                  <label className="block text-[10px] font-medium text-slate-500">
                    Opacity {Math.round((selected.opacity ?? 1) * 100)}%
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={Math.round((selected.opacity ?? 1) * 100)}
                      onChange={(event) =>
                        update(
                          selected.id,
                          { opacity: Number(event.target.value) / 100 },
                          `opacity:${selected.id}`
                        )
                      }
                      className="mt-0.5 w-full accent-amber-600"
                    />
                  </label>
                </div>

                <div className="space-y-1 border-t border-slate-200 pt-2">
                  <p className="text-[10px] font-medium text-slate-500">Move on the page</p>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: "Left", patch: { x: 0 } },
                      { label: "Centre", patch: { x: Math.round((100 - selected.w) * 10) / 10 } },
                      { label: "Right", patch: { x: 100 - selected.w } },
                      { label: "Top", patch: { y: 0 } },
                      { label: "Middle", patch: { y: Math.round((100 - selected.h) * 10) / 10 } },
                      { label: "Bottom", patch: { y: 100 - selected.h } },
                    ].map((action) => (
                      <button
                        key={action.label}
                        type="button"
                        onClick={() => update(selected.id, action.patch)}
                        className="rounded border border-slate-200 bg-white px-1 py-1 text-[9px] text-slate-600 hover:border-amber-300"
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => update(selected.id, { x: 0, w: 100 })}
                      className="rounded border border-slate-200 bg-white px-1 py-1 text-[9px] text-slate-600 hover:border-amber-300"
                    >
                      Full width
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        update(selected.id, {
                          w: 50,
                          x: Math.max(0, Math.min(50, selected.x)),
                        })
                      }
                      className="rounded border border-slate-200 bg-white px-1 py-1 text-[9px] text-slate-600 hover:border-amber-300"
                    >
                      Half width
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        update(selected.id, {
                          w: 33,
                          x: Math.max(0, Math.min(67, selected.x)),
                        })
                      }
                      className="rounded border border-slate-200 bg-white px-1 py-1 text-[9px] text-slate-600 hover:border-amber-300"
                    >
                      Third width
                    </button>
                  </div>
                  {marginInsets ? (
                    <button
                      type="button"
                      onClick={() => fitInsideMargins(selected)}
                      className="w-full rounded border border-fuchsia-200 bg-fuchsia-50 px-1 py-1 text-[9px] font-medium text-fuchsia-900 hover:bg-fuchsia-100"
                    >
                      Fit inside margins
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2">
                  <NumberField
                    label="X %"
                    value={selected.x}
                    onChange={(value) =>
                      update(selected.id, {
                        x: Math.max(0, Math.min(100 - selected.w, value)),
                      })
                    }
                  />
                  <NumberField
                    label="Y %"
                    value={selected.y}
                    onChange={(value) =>
                      update(selected.id, {
                        y: Math.max(0, Math.min(100 - selected.h, value)),
                      })
                    }
                  />
                  <NumberField
                    label="Width %"
                    value={selected.w}
                    onChange={(value) =>
                      update(selected.id, {
                        w: Math.max(3, Math.min(100 - selected.x, value)),
                      })
                    }
                  />
                  <NumberField
                    label="Height %"
                    value={selected.h}
                    min={1}
                    onChange={(value) =>
                      update(selected.id, {
                        h: Math.max(1, Math.min(100 - selected.y, value)),
                      })
                    }
                  />
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-600"
                    onClick={() => layer(selected.id, -1)}
                  >
                    <ArrowDown className="h-3 w-3" /> Back
                  </button>
                  <button
                    type="button"
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-600"
                    onClick={() => layer(selected.id, 1)}
                  >
                    <ArrowUp className="h-3 w-3" /> Front
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-slate-700">Make this page yours</p>
                <p className="text-[10px] leading-4 text-slate-500">
                  Add text, an image, a box or a line. Click an item to select it, then drag it on the
                  page. The corner handle changes its size.
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {TOOLS.map((tool) => (
                    <button
                      key={tool.type}
                      type="button"
                      onClick={() => add(tool.type)}
                      className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-medium text-slate-700 hover:border-amber-300"
                    >
                      <tool.Icon className="h-3 w-3" />
                      {tool.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>

        <footer className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-slate-200 px-4 py-2 text-[10px] text-slate-500">
          <span>Drag to move</span>
          <span>Corner handle to resize</span>
          <span>Delete removes the selected item</span>
          <span>Ctrl+C copy</span>
          <span>Ctrl+V paste</span>
          <span>Ctrl+D duplicate</span>
          <span>Ctrl+Z undo</span>
          <span>Ctrl+Shift+Z redo</span>
          <span>Esc closes</span>
        </footer>
      </div>
    </div>
  );
}
