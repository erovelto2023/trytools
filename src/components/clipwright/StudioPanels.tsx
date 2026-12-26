"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Captions,
  Clapperboard,
  Film,
  Grid3x3,
  Image as ImageIcon,
  Keyboard,
  Music,
  PanelBottomClose,
  PanelBottomOpen,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Redo2,
  Search,
  Shield,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sticker,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { formatTimecode } from "@/lib/clipwright";
import { CLIP_EFFECTS, CLIP_FX, CLIP_LOOKS, TRANSITION_GROUPS } from "@/lib/clipwright-timeline";

/** Drag payload written by the asset library and read by the timeline lanes. */
export const LIBRARY_DRAG_TYPE = "application/x-clipwright-asset";

export type StudioAssetKind = "media" | "text" | "sticker" | "caption" | "transition" | "effect" | "fx" | "look";
export type StudioLibraryTabId =
  | "media"
  | "audio"
  | "text"
  | "captions"
  | "transitions"
  | "effects"
  | "filters"
  | "stickers"
  | "stock"
  | "images"
  | "ai";
export type StudioEditMode = "simple" | "advanced";

export type LibraryDragPayload = { asset: StudioAssetKind; id: string };
export type LibraryCatalogItem = { id: string; name: string; kind: "video" | "audio" | "image"; duration: number };
export type LibraryCaption = { id: string; name: string; startSec: number; lengthSec: number };
export type LibraryTextPreset = { id: string; label: string; style?: object };

const FAVORITES_KEY = "clipwright-library-favorites-v1";
const RECENT_KEY = "clipwright-library-recent-v1";

type IconType = typeof Film;
type LibraryCard = {
  key: string;
  id: string;
  label: string;
  sub: string;
  asset: StudioAssetKind;
  group?: string;
  icon?: IconType;
  emoji?: string;
  swatch?: CSSProperties;
  thumbClass?: string;
};
type RecentEntry = { tab: StudioLibraryTabId; asset: StudioAssetKind; id: string; label: string };

const TABS: { id: StudioLibraryTabId; label: string; short: string; icon: IconType }[] = [
  { id: "media", label: "Media", short: "Media", icon: Film },
  { id: "audio", label: "Audio", short: "Audio", icon: Music },
  { id: "text", label: "Text", short: "Text", icon: Type },
  { id: "captions", label: "Captions", short: "Captions", icon: Captions },
  { id: "transitions", label: "Transitions", short: "Transitions", icon: Shuffle },
  { id: "effects", label: "Effects", short: "Effects", icon: Sparkles },
  { id: "filters", label: "Filters", short: "Filters", icon: SlidersHorizontal },
  { id: "stickers", label: "Stickers", short: "Stickers", icon: Sticker },
  { id: "stock", label: "Stock footage", short: "Stock", icon: Clapperboard },
  { id: "images", label: "Images", short: "Images", icon: ImageIcon },
  { id: "ai", label: "AI tools", short: "AI", icon: Wand2 },
];

const STICKERS: { emoji: string; label: string }[] = [
  { emoji: "⭐", label: "Star" },
  { emoji: "❤️", label: "Heart" },
  { emoji: "🔥", label: "Fire" },
  { emoji: "✨", label: "Sparkles" },
  { emoji: "🎉", label: "Party" },
  { emoji: "😀", label: "Smile" },
  { emoji: "👀", label: "Eyes" },
  { emoji: "👍", label: "Thumbs up" },
  { emoji: "💡", label: "Idea" },
  { emoji: "🎬", label: "Clapper" },
  { emoji: "🎵", label: "Note" },
  { emoji: "➡️", label: "Arrow" },
];

const UNAVAILABLE: Partial<Record<StudioLibraryTabId, { title: string; text: string }>> = {
  stock: {
    title: "Stock footage is not connected",
    text: "This studio works offline. Upload your own video files in Media to use them here.",
  },
  images: {
    title: "No built-in image library",
    text: "Add your own photos in Media. They become image clips that you can crop, filter, and animate.",
  },
  ai: {
    title: "AI tools are not connected",
    text: "No AI service is set up in this offline studio. Use Text, Captions, Filters, and Effects instead.",
  },
};

function lookSwatch(grade: { brightness: number; contrast: number; saturation: number; temperature: number }): CSSProperties {
  const sepia = grade.temperature > 0 ? grade.temperature / 100 : 0;
  const hue = grade.temperature < 0 ? grade.temperature * 0.6 : 0;
  return {
    filter: `brightness(${grade.brightness}%) contrast(${grade.contrast}%) saturate(${grade.saturation}%) sepia(${sepia}) hue-rotate(${hue}deg)`,
  };
}

function readStoredList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeStored(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be blocked or full. Favorites and history are optional.
  }
}

export function StudioTopBar({
  projectName,
  saved,
  storageWarning,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  mode,
  onMode,
  libraryVisible,
  onToggleLibrary,
  inspectorVisible,
  onToggleInspector,
  timelineVisible,
  onToggleTimeline,
  canPreview,
  playing,
  onPreview,
  onExport,
  onShortcuts,
}: {
  projectName: string;
  saved: boolean;
  storageWarning: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  mode: StudioEditMode;
  onMode: (mode: StudioEditMode) => void;
  libraryVisible: boolean;
  onToggleLibrary: () => void;
  inspectorVisible: boolean;
  onToggleInspector: () => void;
  timelineVisible: boolean;
  onToggleTimeline: () => void;
  canPreview: boolean;
  playing: boolean;
  onPreview: () => void;
  onExport: () => void;
  onShortcuts: () => void;
}) {
  const chip =
    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#308CF0] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none";
  const idle = "border-[#223650] bg-[#15243A] text-[#E7EFFB] hover:border-[#308CF0] hover:bg-[#1B385A]";
  const active = "border-[#308CF0] bg-[#1B385A] text-[#E7EFFB]";
  const undoTitle = onUndo
    ? "Undo the last change (Ctrl+Z)"
    : "Undo is not available in this view.";
  const redoTitle = onRedo
    ? "Redo the last undone change (Ctrl+Shift+Z)"
    : "Redo is not available in this view.";
  return (
    <div
      role="toolbar"
      aria-label="Studio toolbar"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-[#1c3049] bg-[#101D31] px-3 py-2"
    >
      <span className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#308CF0] text-[#061326]" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M3 10h18M8 6l2 4M14 6l2 4" />
          <path d="M11 12.2l3 1.8-3 1.8z" fill="currentColor" stroke="none" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-[10px] font-semibold tracking-[0.16em] text-[#93A9C5] uppercase">Clipwright Studio</span>
        <span className="block max-w-[220px] truncate text-sm font-semibold text-[#E7EFFB]" title={projectName}>
          {projectName}
        </span>
      </span>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] ${
          saved && !storageWarning
            ? "border-[#1f4d40] bg-[#0e2a24] text-[#22B88A]"
            : "border-[#5a4a26] bg-[#2a2312] text-[#F0A64A]"
        }`}
        title={saved && !storageWarning ? "Every change is saved in this browser." : "The browser could not save the newest changes."}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${saved && !storageWarning ? "bg-[#22B88A]" : "bg-[#F0A64A]"}`} aria-hidden="true" />
        {saved && !storageWarning ? "Saved locally" : "Not saved"}
      </span>

      <span className="mx-1 hidden h-6 w-px bg-[#223650] sm:block" aria-hidden="true" />

      <div className="flex items-center gap-1.5">
        <button type="button" className={`${chip} ${idle}`} onClick={onUndo} disabled={!onUndo || !canUndo} aria-label="Undo edit" title={undoTitle}>
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Undo
        </button>
        <button type="button" className={`${chip} ${idle}`} onClick={onRedo} disabled={!onRedo || !canRedo} aria-label="Redo edit" title={redoTitle}>
          <Redo2 className="h-3.5 w-3.5" aria-hidden="true" /> Redo
        </button>
        <button type="button" className={`${chip} ${idle}`} onClick={onShortcuts} aria-label="Editor shortcuts" title="Show the editor keyboard shortcuts">
          <Keyboard className="h-3.5 w-3.5" aria-hidden="true" /> Shortcuts
        </button>
      </div>

      <span className="mx-1 hidden h-6 w-px bg-[#223650] sm:block" aria-hidden="true" />

      <div className="inline-flex items-center rounded-lg border border-[#223650] bg-[#0c1729] p-0.5" role="group" aria-label="Editing mode">
        <button
          type="button"
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition motion-reduce:transition-none ${
            mode === "simple" ? "bg-[#308CF0] text-[#061326]" : "text-[#93A9C5] hover:text-[#E7EFFB]"
          }`}
          aria-pressed={mode === "simple"}
          aria-label="Simple editing mode"
          title="Simple mode hides the asset library and the advanced timeline tools"
          onClick={() => onMode("simple")}
        >
          Simple
        </button>
        <button
          type="button"
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition motion-reduce:transition-none ${
            mode === "advanced" ? "bg-[#308CF0] text-[#061326]" : "text-[#93A9C5] hover:text-[#E7EFFB]"
          }`}
          aria-pressed={mode === "advanced"}
          aria-label="Advanced editing mode"
          title="Advanced mode shows the asset library and all editing tools"
          onClick={() => onMode("advanced")}
        >
          Advanced
        </button>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <button type="button" className={`${chip} ${libraryVisible ? active : idle}`} onClick={onToggleLibrary} aria-label="Toggle asset library" aria-pressed={libraryVisible} title="Show or hide the asset library">
          {libraryVisible ? <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" /> : <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />}
          Library
        </button>
        <button type="button" className={`${chip} ${inspectorVisible ? active : idle}`} onClick={onToggleInspector} aria-label="Toggle clip inspector" aria-pressed={inspectorVisible} title="Show or hide the inspector">
          {inspectorVisible ? <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" /> : <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />}
          Inspector
        </button>
        <button type="button" className={`${chip} ${timelineVisible ? active : idle}`} onClick={onToggleTimeline} aria-label="Toggle timeline" aria-pressed={timelineVisible} title="Show or hide the timeline">
          {timelineVisible ? <PanelBottomClose className="h-3.5 w-3.5" aria-hidden="true" /> : <PanelBottomOpen className="h-3.5 w-3.5" aria-hidden="true" />}
          Timeline
        </button>
        <button
          type="button"
          className={`${chip} ${idle}`}
          onClick={onPreview}
          disabled={!canPreview}
          title={canPreview ? "Play or pause the timeline preview" : "Add a clip to the timeline first."}
        >
          {playing ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
          {playing ? "Pause" : "Preview"}
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#308CF0] bg-[#308CF0] px-3 py-1.5 text-xs font-semibold text-[#061326] transition hover:bg-[#5aa9ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#308CF0] motion-reduce:transition-none"
          onClick={onExport}
          aria-label="Go to the Export step"
          title="Open the Export step"
        >
          Export
        </button>
      </div>
    </div>
  );
}

export function PreviewGuides({ safeZone, grid }: { safeZone: boolean; grid: boolean }) {
  if (!safeZone && !grid) return null;
  return (
    <>
      {safeZone && (
        <svg
          aria-label="Safe zone overlay"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
        >
          <rect x="5" y="5" width="90" height="90" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
          <rect x="10" y="10" width="80" height="80" fill="none" stroke="#F0A64A" strokeOpacity="0.85" strokeWidth="1" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
          <circle cx="50" cy="50" r="0.8" fill="#F0A64A" />
        </svg>
      )}
      {grid && (
        <svg
          aria-label="Grid overlay"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden"
        >
          {[33.3333, 66.6667].map((pos) => (
            <g key={pos}>
              <line x1={pos} y1="0" x2={pos} y2="100" stroke="#E7EFFB" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              <line x1="0" y1={pos} x2="100" y2={pos} stroke="#E7EFFB" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          <line x1="50" y1="0" x2="50" y2="100" stroke="#308CF0" strokeOpacity="0.4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="#308CF0" strokeOpacity="0.4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </>
  );
}

const EDITOR_SHORTCUTS: { keys: string; label: string }[] = [
  { keys: "Ctrl+Z", label: "Undo the last change" },
  { keys: "Ctrl+Shift+Z or Ctrl+Y", label: "Redo the last undone change" },
  { keys: "Ctrl+C", label: "Copy the selected clip" },
  { keys: "Ctrl+V", label: "Paste the copied clip at the playhead" },
  { keys: "Ctrl+D", label: "Duplicate the selected clip" },
  { keys: "Ctrl+Arrow Up / Down", label: "Move the selected clip to the next track" },
  { keys: "Arrow keys", label: "Move, resize, or rotate the selected object on the preview" },
  { keys: "?", label: "Show or hide the workspace shortcut list" },
  { keys: "Esc", label: "Close this list" },
];

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 pt-16"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editor keyboard shortcuts"
        className="w-full max-w-lg rounded-xl border border-[#223650] bg-[#101D31] p-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#E7EFFB]">Editor shortcuts</h2>
          <button
            type="button"
            aria-label="Close editor shortcuts"
            onClick={onClose}
            className="grid h-7 w-7 place-items-center rounded-lg border border-[#223650] bg-[#15243A] text-[#93A9C5] hover:text-[#E7EFFB]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <dl className="mt-3 grid gap-1.5 text-xs">
          {EDITOR_SHORTCUTS.map((item) => (
            <div key={item.keys} className="flex items-center justify-between gap-3 rounded-lg border border-[#1c3049] bg-[#0c1729] px-3 py-2">
              <dt className="font-semibold text-[#E7EFFB]">{item.keys}</dt>
              <dd className="text-right text-[#93A9C5]">{item.label}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-[11px] text-[#93A9C5]">Shortcuts do not fire while you type in a text box. On a Mac, use ⌘ instead of Ctrl.</p>
      </div>
    </div>
  );
}

export function StudioLibrary({
  catalog,
  textPresets,
  captions,
  busy,
  onUpload,
  onAddCatalog,
  onAddTextPreset,
  onAddCaption,
  onAddSticker,
  onApplyTransition,
  onApplyEffect,
  onApplyFx,
  onApplyLook,
  onJumpCaption,
  onCollapse,
}: {
  catalog: LibraryCatalogItem[];
  textPresets: LibraryTextPreset[];
  captions: LibraryCaption[];
  busy: boolean;
  onUpload: (files: FileList | null) => void;
  onAddCatalog: (id: string) => void;
  onAddTextPreset: (id: string) => void;
  onAddCaption: () => void;
  onAddSticker: (emoji: string) => void;
  onApplyTransition: (id: string) => void;
  onApplyEffect: (id: string) => void;
  onApplyFx: (id: string) => void;
  onApplyLook: (id: string) => void;
  onJumpCaption: (id: string) => void;
  onCollapse: () => void;
}) {
  const uploadRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<StudioLibraryTabId>("media");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [favOnly, setFavOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setFavorites(readStoredList<string>(FAVORITES_KEY).filter((entry) => typeof entry === "string"));
    setRecent(
      readStoredList<RecentEntry>(RECENT_KEY).filter(
        (entry) => entry && typeof entry.id === "string" && typeof entry.label === "string" && typeof entry.asset === "string"
      )
    );
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) writeStored(FAVORITES_KEY, favorites);
  }, [hydrated, favorites]);

  useEffect(() => {
    if (hydrated) writeStored(RECENT_KEY, recent);
  }, [hydrated, recent]);

  function selectTab(next: StudioLibraryTabId) {
    setTab(next);
    setCategory("all");
    setQuery("");
  }

  function remember(entry: RecentEntry) {
    setRecent((previous) => [entry, ...previous.filter((item) => !(item.asset === entry.asset && item.id === entry.id))].slice(0, 6));
  }

  function perform(asset: StudioAssetKind, id: string) {
    if (asset === "media") onAddCatalog(id);
    else if (asset === "text") onAddTextPreset(id);
    else if (asset === "sticker") onAddSticker(id);
    else if (asset === "caption") onAddCaption();
    else if (asset === "transition") onApplyTransition(id);
    else if (asset === "effect") onApplyEffect(id);
    else if (asset === "fx") onApplyFx(id);
    else if (asset === "look") onApplyLook(id);
  }

  function activate(entry: RecentEntry) {
    perform(entry.asset, entry.id);
    remember({ ...entry, tab });
  }

  function toggleFavorite(key: string) {
    setFavorites((previous) => (previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key]));
  }

  function applyLabel(asset: StudioAssetKind, label: string): string {
    if (asset === "media") return `Add ${label} to timeline`;
    if (asset === "text") return `Add ${label} text`;
    if (asset === "sticker") return `Add ${label} sticker`;
    if (asset === "transition") return `Apply ${label} transition`;
    if (asset === "effect") return `Apply ${label} animation`;
    if (asset === "fx") return `Apply ${label} effect`;
    return `Apply ${label} filter`;
  }

  const q = query.trim().toLowerCase();
  const matches = (...values: string[]) => !q || values.some((value) => value.toLowerCase().includes(q));

  let cards: LibraryCard[] = [];
  let categories: { id: string; label: string }[] = [];

  if (tab === "media" || tab === "audio") {
    categories = tab === "media" ? [{ id: "all", label: "All" }, { id: "video", label: "Video" }, { id: "image", label: "Image" }, { id: "audio", label: "Audio" }] : [];
    cards = catalog
      .filter((item) => (tab === "audio" ? item.kind === "audio" : category === "all" || item.kind === category))
      .filter((item) => matches(item.name, item.kind))
      .map((item) => ({
        key: `${tab}:${item.id}`,
        id: item.id,
        label: item.name,
        sub: `${item.kind === "video" ? "Video" : item.kind === "image" ? "Image" : "Audio"} · ${formatTimecode(item.duration)}`,
        asset: "media" as StudioAssetKind,
        group: item.kind,
        icon: item.kind === "video" ? Film : item.kind === "image" ? ImageIcon : Music,
        thumbClass: item.kind === "audio" ? "bg-[#0f2a33] text-[#22B88A]" : "bg-[#1B385A] text-[#5aa9ff]",
      }));
  } else if (tab === "text") {
    categories = [{ id: "all", label: "All" }, { id: "title", label: "Titles" }, { id: "caption", label: "Captions" }, { id: "lower", label: "Lower thirds" }];
    const blank: LibraryCard = { key: "text:blank", id: "blank", label: "Blank title", sub: "New text clip", asset: "text", icon: Type, group: "title", thumbClass: "bg-[#1B385A] text-[#E7EFFB]" };
    cards = [
      blank,
      ...textPresets.map((preset) => ({
        key: `text:${preset.id}`,
        id: preset.id,
        label: preset.label,
        sub: "Text preset",
        asset: "text" as StudioAssetKind,
        icon: Type,
        group: preset.id,
        thumbClass: "bg-[#1B385A] text-[#F0A64A]",
      })),
    ]
      .filter((card) => category === "all" || card.group === category)
      .filter((card) => matches(card.label, card.sub));
  } else if (tab === "transitions") {
    categories = [{ id: "all", label: "All" }, ...TRANSITION_GROUPS.map((group) => ({ id: group.id, label: group.label }))];
    cards = TRANSITION_GROUPS.filter((group) => category === "all" || group.id === category)
      .flatMap((group) => group.items.map((item) => ({ item, group })))
      .filter(({ item, group }) => matches(item.label, group.label))
      .map(({ item, group }) => ({
        key: `transition:${item.id}`,
        id: item.id,
        label: item.label,
        sub: group.label,
        asset: "transition" as StudioAssetKind,
        icon: Shuffle,
        group: group.id,
        thumbClass: "bg-[#1e2b52] text-[#9db4ff]",
      }));
  } else if (tab === "effects") {
    categories = [{ id: "all", label: "All" }, { id: "anim", label: "Animations" }, { id: "fx", label: "Picture FX" }];
    const anim = CLIP_EFFECTS.map((entry, index) => ({
      key: `effect:${entry.id}`,
      id: entry.id,
      label: index === 0 ? "No animation" : entry.label,
      sub: "Clip animation",
      asset: "effect" as StudioAssetKind,
      icon: Sparkles,
      group: "anim",
      thumbClass: "bg-[#2a1f4d] text-[#c4a8ff]",
    }));
    const fx = CLIP_FX.map((entry, index) => ({
      key: `fx:${entry.id}`,
      id: entry.id,
      label: index === 0 ? "No picture effect" : entry.label,
      sub: "Picture effect",
      asset: "fx" as StudioAssetKind,
      icon: SlidersHorizontal,
      group: "fx",
      thumbClass: "bg-[#3a2440] text-[#ff9ad5]",
    }));
    cards = [...anim, ...fx].filter((card) => category === "all" || card.group === category).filter((card) => matches(card.label, card.sub));
  } else if (tab === "filters") {
    cards = CLIP_LOOKS.filter((look) => matches(look.label)).map((look) => ({
      key: `look:${look.id}`,
      id: look.id,
      label: look.label,
      sub: "Colour filter",
      asset: "look" as StudioAssetKind,
      swatch: lookSwatch(look.grade),
      thumbClass: "bg-[#1c3557]",
    }));
  } else if (tab === "stickers") {
    cards = STICKERS.filter((sticker) => matches(sticker.label)).map((sticker) => ({
      key: `sticker:${sticker.emoji}`,
      id: sticker.emoji,
      label: sticker.label,
      sub: "Sticker",
      asset: "sticker" as StudioAssetKind,
      emoji: sticker.emoji,
      thumbClass: "bg-[#1B385A] text-[#E7EFFB]",
    }));
  }

  if (favOnly) cards = cards.filter((card) => favorites.includes(card.key));

  const unavailable = UNAVAILABLE[tab];
  const filteredCaptions = captions.filter((caption) => matches(caption.name));
  const panelBox = "rounded-lg border border-[#1c3049] bg-[#15243A]";
  const smallBtn =
    "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2a4468] bg-[#15243A] px-2.5 py-1.5 text-[11px] font-medium text-[#E7EFFB] transition hover:border-[#308CF0] hover:bg-[#1B385A] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none";

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#E7EFFB]">Assets</h2>
        <button type="button" onClick={onCollapse} aria-label="Collapse asset library" title="Hide the asset library" className="grid h-6 w-6 place-items-center rounded-md border border-[#223650] bg-[#15243A] text-[#93A9C5] hover:text-[#E7EFFB]">
          <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex min-w-0 items-start gap-2">
        <div
          role="tablist"
          aria-label="Asset library tabs"
          aria-orientation="vertical"
          className="flex w-[76px] shrink-0 flex-col gap-0.5 rounded-xl border border-[#14263d] bg-[#0a1526] p-1"
        >
          {TABS.map((entry) => {
            const Icon = entry.icon;
            const on = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={`${entry.label} assets`}
                title={entry.label}
                onClick={() => selectTab(entry.id)}
                className={`flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] leading-tight font-medium transition motion-reduce:transition-none ${
                  on ? "bg-[#1B385A] text-[#E7EFFB] shadow-[inset_2px_0_0_#308CF0]" : "text-[#93A9C5] hover:bg-[#101f35] hover:text-[#E7EFFB]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{entry.short}</span>
              </button>
            );
          })}
        </div>
        <div className="min-w-0 flex-1 space-y-2.5">

      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#93A9C5]" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search assets"
          placeholder={`Search ${TABS.find((entry) => entry.id === tab)?.label.toLowerCase() ?? "assets"}…`}
          className="w-full rounded-lg border border-[#223650] bg-[#0c1729] py-1.5 pr-2 pl-8 text-xs text-[#E7EFFB] placeholder:text-[#6f88a8] focus:border-[#308CF0] focus:outline-none"
        />
      </label>

      {recent.length > 0 && (
        <div className="flex flex-wrap items-center gap-1" aria-label="Recently used assets">
          <span className="text-[10px] font-semibold tracking-wide text-[#93A9C5] uppercase">Recent</span>
          {recent.map((entry) => (
            <button
              key={`${entry.asset}:${entry.id}`}
              type="button"
              onClick={() => activate(entry)}
              title={`Use ${entry.label} again`}
              className="max-w-full truncate rounded-full border border-[#223650] bg-[#0c1729] px-2 py-0.5 text-[10px] text-[#c5d8f0] hover:border-[#308CF0] hover:text-[#E7EFFB]"
            >
              {entry.label}
            </button>
          ))}
        </div>
      )}

      {tab !== "stock" && tab !== "images" && tab !== "ai" && (
        <div className="flex flex-wrap items-center gap-1">
          {categories.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={category === entry.id}
              onClick={() => setCategory(entry.id)}
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition motion-reduce:transition-none ${
                category === entry.id ? "border-[#308CF0] bg-[#1B385A] text-[#E7EFFB]" : "border-[#1c3049] bg-[#0c1729] text-[#93A9C5] hover:text-[#E7EFFB]"
              }`}
            >
              {entry.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={favOnly}
            aria-label="Show favorites only"
            title="Show only favorite assets"
            onClick={() => setFavOnly((value) => !value)}
            className={`ml-auto inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition motion-reduce:transition-none ${
              favOnly ? "border-[#F0A64A] bg-[#2a2312] text-[#F0A64A]" : "border-[#1c3049] bg-[#0c1729] text-[#93A9C5] hover:text-[#F0A64A]"
            }`}
          >
            <Star className="h-3 w-3" aria-hidden="true" /> Favorites
          </button>
        </div>
      )}

      {(tab === "media" || tab === "audio") && (
        <div>
          <button type="button" className={smallBtn} onClick={() => uploadRef.current?.click()} disabled={busy} aria-label="Add files to the asset library">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? "Reading…" : "Add files"}
          </button>
          <input
            ref={uploadRef}
            type="file"
            accept="video/*,audio/*,image/*"
            multiple
            className="sr-only"
            aria-label="Choose files for the asset library"
            onChange={(event) => {
              onUpload(event.target.files);
              event.target.value = "";
            }}
          />
        </div>
      )}

      {unavailable ? (
        <div className={`${panelBox} space-y-2 p-3`}>
          <p className="text-xs font-semibold text-[#F0A64A]">{unavailable.title}</p>
          <p className="text-[11px] leading-relaxed text-[#93A9C5]">{unavailable.text}</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={smallBtn} onClick={() => selectTab("media")}>
              Open Media
            </button>
            {tab === "ai" && (
              <button type="button" className={smallBtn} onClick={() => selectTab("text")}>
                Open Text
              </button>
            )}
          </div>
        </div>
      ) : tab === "captions" ? (
        <div className="space-y-2">
          <button
            type="button"
            className={smallBtn}
            aria-label="Add caption clip"
            onClick={() => {
              onAddCaption();
              remember({ tab: "captions", asset: "caption", id: "caption", label: "Caption" });
            }}
          >
            <Captions className="h-3.5 w-3.5" aria-hidden="true" /> Add caption clip
          </button>
          {filteredCaptions.length === 0 ? (
            <p className={`${panelBox} px-3 py-4 text-center text-[11px] text-[#93A9C5]`}>
              {captions.length === 0
                ? "No captions yet. Add a caption clip here, or make captions in the Captions and transcript panel under the timeline."
                : "No captions match your search."}
            </p>
          ) : (
            <ul className="max-h-[420px] space-y-1 overflow-y-auto pr-0.5">
              {filteredCaptions.map((caption) => (
                <li key={caption.id} className={`${panelBox} flex items-center gap-1.5 p-1.5`}>
                  <button
                    type="button"
                    onClick={() => onJumpCaption(caption.id)}
                    aria-label={`Jump to caption ${caption.name} at ${formatTimecode(caption.startSec)}`}
                    title="Move the playhead to this caption and select it"
                    className="min-w-0 flex-1 rounded-md px-1 py-0.5 text-left hover:bg-[#1B385A]"
                  >
                    <span className="block truncate text-[11px] font-medium text-[#E7EFFB]">{caption.name}</span>
                    <span className="block text-[10px] text-[#93A9C5]">
                      {formatTimecode(caption.startSec)} · {formatTimecode(caption.lengthSec)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : cards.length === 0 ? (
        <p className={`${panelBox} px-3 py-4 text-center text-[11px] text-[#93A9C5]`}>
          {favOnly
            ? "No favorite assets here yet. Press the star on an asset to keep it."
            : q
              ? "No assets match your search."
              : tab === "audio"
                ? "No audio yet. Use Add files to upload music or sound."
                : "Nothing here yet."}
        </p>
      ) : tab === "stickers" ? (
        <ul className="grid grid-cols-3 gap-1.5">
          {cards.map((card) => {
            const on = favorites.includes(card.key);
            return (
              <li key={card.key} className={`${panelBox} relative p-1`}>
                <button
                  type="button"
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData(LIBRARY_DRAG_TYPE, JSON.stringify({ asset: card.asset, id: card.id } satisfies LibraryDragPayload));
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  aria-label={applyLabel(card.asset, card.label)}
                  title={`Click to add the ${card.label} sticker at the playhead, or drag it to a text track.`}
                  onClick={() => {
                    perform(card.asset, card.id);
                    remember({ tab, asset: card.asset, id: card.id, label: card.label });
                  }}
                  className="flex w-full cursor-grab flex-col items-center gap-0.5 rounded-md px-1 py-2 hover:bg-[#1B385A] active:cursor-grabbing"
                >
                  <span className="text-2xl leading-none" aria-hidden="true">{card.emoji}</span>
                  <span className="text-[10px] text-[#93A9C5]">{card.label}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Favorite ${card.label}`}
                  aria-pressed={on}
                  title="Favorite"
                  onClick={() => toggleFavorite(card.key)}
                  className={`absolute top-1 right-1 grid h-4 w-4 place-items-center rounded ${on ? "text-[#F0A64A]" : "text-[#6f88a8] hover:text-[#F0A64A]"}`}
                >
                  <Star className="h-3 w-3" aria-hidden="true" fill={on ? "currentColor" : "none"} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="max-h-[520px] space-y-1.5 overflow-y-auto pr-0.5">
          {cards.map((card) => {
            const Icon = card.icon;
            const on = favorites.includes(card.key);
            return (
              <li key={card.key} className={`${panelBox} flex items-stretch gap-1 p-1`}>
                <button
                  type="button"
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData(LIBRARY_DRAG_TYPE, JSON.stringify({ asset: card.asset, id: card.id } satisfies LibraryDragPayload));
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  aria-label={applyLabel(card.asset, card.label)}
                  title={
                    card.asset === "media" || card.asset === "text" || card.asset === "sticker"
                      ? `Click to add ${card.label} at the playhead, or drag it to the timeline.`
                      : `Click to apply ${card.label} to the selected clip, or drag it onto a clip.`
                  }
                  onClick={() => {
                    perform(card.asset, card.id);
                    remember({ tab, asset: card.asset, id: card.id, label: card.label });
                  }}
                  className="flex min-w-0 flex-1 cursor-grab items-center gap-2 rounded-md px-1 py-1 text-left transition hover:bg-[#1B385A] active:cursor-grabbing motion-reduce:transition-none"
                >
                  <span className={`grid h-9 w-12 shrink-0 place-items-center overflow-hidden rounded-md ${card.thumbClass ?? "bg-[#1B385A] text-[#E7EFFB]"}`} aria-hidden="true">
                    {card.emoji ? (
                      <span className="text-lg leading-none">{card.emoji}</span>
                    ) : card.swatch ? (
                      <span className="h-full w-full" style={{ background: "linear-gradient(135deg, #f4b183, #5aa9ff 55%, #16304f)", ...card.swatch }} />
                    ) : Icon ? (
                      <Icon className="h-4 w-4" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-[#E7EFFB]" title={card.label}>{card.label}</span>
                    <span className="block truncate text-[10px] text-[#93A9C5]">{card.sub}</span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Favorite ${card.label}`}
                  aria-pressed={on}
                  title="Favorite"
                  onClick={() => toggleFavorite(card.key)}
                  className={`grid w-6 shrink-0 place-items-center rounded-md ${on ? "text-[#F0A64A]" : "text-[#6f88a8] hover:text-[#F0A64A]"}`}
                >
                  <Star className="h-3.5 w-3.5" aria-hidden="true" fill={on ? "currentColor" : "none"} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[10px] leading-relaxed text-[#93A9C5]">
        Click an asset to add or apply it. Drag media, text, or stickers straight onto a timeline track. Drag transitions,
        effects, and filters onto a clip.
      </p>
        </div>
      </div>
    </div>
  );
}

/** Small preview toggle buttons used by the preview control bar. */
export function GuideToggle({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition motion-reduce:transition-none ${
        pressed ? "border-[#308CF0] bg-[#1B385A] text-[#E7EFFB]" : "border-[#223650] bg-[#15243A] text-[#93A9C5] hover:text-[#E7EFFB]"
      }`}
    >
      {children}
    </button>
  );
}
