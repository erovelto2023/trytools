"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Layers3,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import {
  MASS_ELIMINATION_REFERENCES,
  defaultMassEliminationSettings,
  generateMassEliminationBook,
  normalizeMassEliminationSettings,
} from "@/lib/mass-elimination/engine";
import { pageFontProblems } from "@/lib/mass-elimination/fontCheck";
import {
  downloadMassEliminationCoverPdf,
  downloadMassEliminationPdf,
  massEliminationPdfPreview,
} from "@/lib/mass-elimination/pdf";
import { downloadMassEliminationCoverPng } from "@/lib/mass-elimination/png";
import { downloadMassEliminationPptx } from "@/lib/mass-elimination/pptx";
import {
  caseDetails,
  castCards as castCardsForBook,
  chapterStory,
  fillCaseText,
  storyScenesFit,
} from "@/lib/mass-elimination/caseFile";
import { WORKED_EXAMPLE, clueLead, howToSteps } from "@/lib/mass-elimination/content";
import { evidenceCardTitles, evidenceRows } from "@/lib/mass-elimination/evidence";
import { sideCasePuzzles, type SideCase } from "@/lib/mass-elimination/sideCase";
import { buildListingKit, listingKitText } from "@/lib/mass-elimination/listing";
import {
  entryLabel,
  MASS_BODY_FONTS,
  MASS_CLUE_COMPLEXITIES,
  MASS_CLUE_KINDS,
  MASS_CLUE_SECTIONS,
  MASS_COLOUR_THEMES,
  MASS_DIFFICULTIES,
  MASS_MYSTERY_TYPES,
  MASS_THEMES,
  massMysteryNoun,
  massThemeInfo,
} from "@/lib/mass-elimination/types";
import MassExtraPagesPanel from "@/components/tools/MassExtraPagesPanel";
import MassPageCanvas from "@/components/tools/MassPageCanvas";
import MassPageDesigner from "@/components/tools/MassPageDesigner";
import type {
  MassBookDesign,
  MassClueKind,
  MassEliminationBook,
  MassEliminationSettings,
  MassExtraPage,
  MassPage,
  MassPageElement,
  MassPageOverlay,
} from "@/lib/mass-elimination/types";
import { AUDIENCE_PRESETS, type AudiencePreset } from "@/lib/mass-elimination/presets";
import { ErrorNote, Hint, Input, Select, Stat, TextArea, Toggle } from "./ui";

const initialSettings = defaultMassEliminationSettings();

const STORAGE_KEY = "trytools-mass-elimination-setups";

type SavedSetup = {
  id: string;
  title: string;
  updatedAt: string;
  settings: MassEliminationSettings;
};

function readSavedSetups(): SavedSetup[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedSetup =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as SavedSetup).id === "string" &&
          Boolean((item as SavedSetup).settings)
      )
      .slice(0, 40);
  } catch {
    return [];
  }
}

function writeSavedSetups(list: SavedSetup[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    // A full storage quota must not stop the tool.
    return false;
  }
}

const CLUE_KIND_DETAILS: Record<MassClueKind, string> = {
  "Name characteristics": "Letters, length, vowels and the unique sequence.",
  "Syllable characteristics": "How many syllables the answer's first name contains.",
  "Phonetic clues": "Opening sounds and sound-alike relationships.",
  "Rhyming relationships": "Names that rhyme with, or sound unlike, the answer.",
  "Word patterns": "Repeated letters, first and last letters, and letter shapes.",
  "Initial combinations": "First-and-last letter pairs and their order.",
  "Anagrams and hidden words": "Words hidden inside the answer or rearranged from it.",
  "Letter frequency": "Which letters repeat most often in the answer.",
  "Page characteristics": "Page numbers, repeated names and page contents.",
  Proximity: "Distance from named anchors in the register.",
  "Alphabetical relationships": "Whether the name comes before or after a reference.",
  "External knowledge": "Presidents, the Kardashian family and the Beatles.",
  "Chapter relationships": "Chapter titles, positions and chapter contents.",
  "Book layout relationships": "Facing pages and other printed-page relationships.",
  "Page positions": "Thirds and bands of the page, not printed columns.",
  "Entry positions": "The answer's place in the printed sequence of names.",
  "Boundary positions": "First or last entries and chapter boundaries.",
  "Page density and distribution": "Exact page counts, halves and page-to-page comparisons.",
  "Position symmetry": "Mirrored positions across facing pages.",
  "Combination clues": "Two true facts combined into a single harder question.",
  "Shared characteristics": "Letters shared with named reference candidates.",
  "Group membership": "Belonging to a defined name or page group.",
  "Relative ranking": "The answer's rank on its page by length or alphabet.",
  "Nearest neighbor": "Which named reference the answer sits closest to.",
  "Exclusion relationships": "Traits or initials the answer does not share.",
  "Multiple reference relationships": "Conditions involving two or more reference names.",
  "Page mathematics": "Divisibility, factors and arithmetic on the page number.",
  "Number sequences": "Prime, Fibonacci and other page-number sequences.",
  "Digit relationships": "Digit sums, products and digit positions.",
  "Counting patterns": "Exact counts of initials, vowels or name lengths on a page.",
  "Odd and even patterns": "Page, chapter and position parity.",
  "Pattern recognition": "Repeated numerical patterns across page numbers.",
  "Geographical knowledge": "Country and city names hidden in the answer.",
  "Historical and literary references": "Shared first names with historical or literary figures.",
  "Pop culture and sports references": "Shared first names with musicians, actors or athletes.",
  "Scientific knowledge": "Shared first names with scientists or element symbols.",
  "Cipher and decoding": "A small letter shift that reveals the answer's initial.",
  "Acrostics": "Initial letters from reference names reveal the answer's opening letter.",
  "Conditional logic": "If the answer has one trait, it must also have another.",
  "Negative logic": "The answer satisfies none of several listed traits.",
  "Cross-chapter deductions": "Comparisons between the answer's chapter and reference chapters.",
};

const COVER_STYLES = [
  { value: "classic", label: "Classic — warm paper and centered type" },
  { value: "modern", label: "Modern — left-aligned with an accent bar" },
  { value: "minimal", label: "Minimal — clean white with a thin frame" },
];

const PRINT_PRESETS = [
  { value: "digital", label: "Digital — US Letter 8.5 × 11 in" },
  { value: "kdp-6x9", label: "Amazon KDP — 6 × 9 in" },
];

const PAGE_BORDERS = [
  { value: "none", label: "No border" },
  { value: "hairline", label: "Single hairline" },
  { value: "double", label: "Double rule" },
];

const WIZARD_STEPS = ["Case and size", "Questions", "Design and pages"];

type PreviewEntry =
  | { kind: "cover" }
  | { kind: "copyright" }
  | { kind: "extra"; page: MassExtraPage }
  | { kind: "contents" }
  | { kind: "case-file" }
  | { kind: "cast-cards" }
  | { kind: "how-to" }
  | { kind: "worked-example" }
  | { kind: "clues-title" }
  | { kind: "questions" }
  | { kind: "evidence-cards" }
  | { kind: "side-case"; puzzle: SideCase }
  | { kind: "register"; page: MassPage }
  | { kind: "challenge" }
  | { kind: "answer" }
  | { kind: "epilogue" }
  | { kind: "notes" }
  | { kind: "back" };

const PREVIEW_LABELS: Record<PreviewEntry["kind"], string> = {
  cover: "Front cover",
  copyright: "Copyright",
  extra: "Extra page",
  contents: "Contents",
  "case-file": "Case file",
  "cast-cards": "The cast",
  "how-to": "How to solve",
  "worked-example": "A worked example",
  "clues-title": "The clues",
  questions: "The questions",
  "evidence-cards": "Evidence cards",
  "side-case": "Side case",
  register: "Register",
  challenge: "Challenge",
  answer: "Answer key",
  epilogue: "Epilogue",
  notes: "Notes",
  back: "About the book",
};

const CAST_SLOTS = ["Lead investigator", "Witness 1", "Witness 2", "Witness 3"];


const PAGE_NOTE_LINES = [
  { value: "0", label: "No ruled lines" },
  { value: "3", label: "3 ruled lines" },
  { value: "4", label: "4 ruled lines" },
  { value: "5", label: "5 ruled lines" },
  { value: "8", label: "8 ruled lines" },
];

const PAGE_SIZE_VARIATIONS = [
  { value: "0", label: "Fixed page size" },
  { value: "10", label: "Slight variation (+10%)" },
  { value: "25", label: "Moderate variation (+25%)" },
  { value: "40", label: "Wide variation (+40%)" },
];

export default function MassEliminationMaker() {
  const [settings, setSettings] = useState<MassEliminationSettings>(initialSettings);
  const [book, setBook] = useState<MassEliminationBook | null>(null);
  const [pageEditor, setPageEditor] = useState<{
    url: string;
    pageNumber: number;
    pages: number;
    keys: Record<number, string>;
  } | null>(null);
  const [pagePreviewLoading, setPagePreviewLoading] = useState(false);
  const [lastApply, setLastApply] = useState<MassPageOverlay[] | null>(null);
  const [pagePreview, setPagePreview] = useState<{
    url: string;
    pages: number;
    keys: Record<number, string>;
    slots: Record<string, { page: number; pages: number }>;
  } | null>(null);
  const [busy, setBusy] = useState<"book" | "key" | "cover" | "png" | "pptx" | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [answerVisible, setAnswerVisible] = useState(false);
  const [saved, setSaved] = useState<SavedSetup[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [notice, setNotice] = useState("");
  const [formatError, setFormatError] = useState("");
  const [listingNotice, setListingNotice] = useState("");
  const [setupStep, setSetupStep] = useState(0);
  const [previewPage, setPreviewPage] = useState(1);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSaved(readSavedSetups());
  }, []);

  function update<K extends keyof MassEliminationSettings>(key: K, value: MassEliminationSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
    setAnswerVisible(false);
  }

  function toggleClueKind(kind: MassClueKind) {
    if (kind === "Name characteristics") return;
    setSettings((current) => {
      const hasKind = current.clueKinds.includes(kind);
      return {
        ...current,
        clueKinds: hasKind
          ? current.clueKinds.filter((item) => item !== kind)
          : MASS_CLUE_KINDS.filter((item) => item === kind || current.clueKinds.includes(item)),
      };
    });
    setAnswerVisible(false);
  }

  function updateMystery(value: MassEliminationSettings["mystery"]) {
    setSettings((current) => {
      const currentType = MASS_MYSTERY_TYPES.find((item) => item.value === current.mystery);
      const nextType = MASS_MYSTERY_TYPES.find((item) => item.value === value);
      const titleIsDefault = currentType ? current.title === currentType.title : false;
      return {
        ...current,
        mystery: value,
        title: titleIsDefault && nextType ? nextType.title : current.title,
      };
    });
    setAnswerVisible(false);
  }

  function updateDesign<K extends keyof MassBookDesign>(key: K, value: MassBookDesign[K]) {
    // The printed pages change with the design, so the page preview must be rebuilt.
    if (key !== "pageOverlays") setPagePreview(null);
    setSettings((current) => ({
      ...current,
      design: { ...current.design, [key]: value },
    }));
    setAnswerVisible(false);
  }

  function applyPreset(preset: AudiencePreset) {
    setSettings((current) => {
      const theme = preset.settings.theme;
      const themedSubtitle = theme ? massThemeInfo(theme).tagline : current.subtitle;
      const plainSubtitle =
        current.subtitle.trim() === "" || current.subtitle === "A mass elimination mystery";
      return normalizeMassEliminationSettings({
        ...current,
        ...preset.settings,
        subtitle: plainSubtitle ? themedSubtitle : current.subtitle,
        design: { ...current.design, ...preset.design },
      });
    });
    setAnswerVisible(false);
    setNotice(`Applied the ${preset.label} preset.`);
  }

  function changeExtraPages(updater: (pages: MassExtraPage[]) => MassExtraPage[]) {
    setSettings((current) => ({
      ...current,
      design: { ...current.design, extraPages: updater(current.design.extraPages) },
    }));
  }

  function addExtraPage(placement: "front" | "back", kind: MassExtraPage["kind"]) {
    changeExtraPages((pages) => [
      ...pages,
      { id: crypto.randomUUID(), placement, kind, heading: "", body: "", blocks: [], elements: [] },
    ]);
    setFormatError("");
  }

  function updateExtraPage(id: string, patch: Partial<MassExtraPage>) {
    changeExtraPages((pages) =>
      pages.map((page) => (page.id === id ? { ...page, ...patch } : page))
    );
  }

  function moveExtraPage(id: string, direction: -1 | 1) {
    changeExtraPages((pages) => {
      const page = pages.find((item) => item.id === id);
      if (!page) return pages;
      const next = [...pages];
      const groupIndexes = next
        .map((item, index) => (item.placement === page.placement ? index : -1))
        .filter((index) => index >= 0);
      const position = groupIndexes.findIndex((index) => next[index]?.id === id);
      const target = position + direction;
      if (position < 0 || target < 0 || target >= groupIndexes.length) return pages;
      const first = groupIndexes[position]!;
      const second = groupIndexes[target]!;
      [next[first], next[second]] = [next[second]!, next[first]!];
      return next;
    });
  }

  function removeExtraPage(id: string) {
    changeExtraPages((pages) => pages.filter((page) => page.id !== id));
  }

  function duplicateExtraPage(id: string) {
    changeExtraPages((pages) => {
      const index = pages.findIndex((page) => page.id === id);
      if (index < 0) return pages;
      const source = pages[index]!;
      const copy: MassExtraPage = {
        ...source,
        id: crypto.randomUUID(),
        elements: (source.elements ?? []).map((element) => ({
          ...element,
          id: crypto.randomUUID(),
        })),
      };
      const next = [...pages];
      next.splice(index + 1, 0, copy);
      return next;
    });
  }

  async function generate() {
    setGenerating(true);
    setError("");
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const next = generateMassEliminationBook(settings);
      setPagePreview(null);
      setBook(next);
      setAnswerVisible(false);
      setPreviewPage(1);
      setNotice("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate the mystery book.");
    } finally {
      setGenerating(false);
    }
  }

  /** The book holds a design snapshot; apply the latest pages before export. */
  function bookForExport(source: MassEliminationBook): MassEliminationBook {
    return {
      ...source,
      settings: {
        ...source.settings,
        design: {
          ...source.settings.design,
          extraPages: settings.design.extraPages,
          pageOverlays: settings.design.pageOverlays,
        },
      },
    };
  }

  function setPageOverlay(key: string, elements: MassPageElement[]) {
    if (!key) return;
    const others = (settings.design.pageOverlays ?? []).filter((item) => item.key !== key);
    updateDesign("pageOverlays", [...others, { key, elements, background: "" }]);
  }

  /** Copy one register page layout to every register page. */
  function applyRegisterLayout(elements: MassPageElement[]) {
    if (!book) return;
    setLastApply(settings.design.pageOverlays ?? []);
    const others = (settings.design.pageOverlays ?? []).filter(
      (item) => !item.key.startsWith("register:")
    );
    const copies = book.pages.map((_, index) => ({
      key: `register:${index}`,
      background: "",
      elements: elements.map((element) => ({ ...element, id: crypto.randomUUID() })),
    }));
    updateDesign("pageOverlays", [...others, ...copies]);
  }

  /** Put back the register page layouts from before the last apply. */
  function undoApplyRegisterLayout() {
    if (!lastApply) return;
    updateDesign("pageOverlays", lastApply);
    setLastApply(null);
  }

  /** Printed page that matches the preview entry on screen. */
  function previewStartPage(
    entry: PreviewEntry | undefined,
    slots: Record<string, { page: number; pages: number }>,
    sideCaseIndex: number
  ): number {
    if (!entry) return 1;
    switch (entry.kind) {
      case "cover":
        return 1;
      case "copyright":
        return slots.copyright?.page ?? 1;
      case "contents":
        return slots.toc?.page ?? 1;
      case "case-file":
        return slots["case-file"]?.page ?? 1;
      case "cast-cards":
        return slots["cast-cards"]?.page ?? 1;
      case "how-to":
        return slots["how-to"]?.page ?? 1;
      case "worked-example":
        return slots["worked-example"]?.page ?? 1;
      case "clues-title":
        return slots["clues-title"]?.page ?? 1;
      case "questions":
        return slots.questions?.page ?? 1;
      case "evidence-cards":
        return slots["evidence-cards"]?.page ?? 1;
      case "side-case":
        return (slots["side-case"]?.page ?? 1) + sideCaseIndex;
      case "register":
        return (slots.register?.page ?? 1) + (entry.page.pageNumber - 1);
      case "challenge":
        return slots.challenge?.page ?? 1;
      case "answer":
        return slots.answer?.page ?? 1;
      case "epilogue":
        return slots.epilogue?.page ?? 1;
      case "notes":
        return slots.notes?.page ?? 1;
      case "back":
        return slots.back?.page ?? 1;
      default:
        return 1;
    }
  }

  async function openPageEditor() {
    if (!book) return;
    setPagePreviewLoading(true);
    setError("");
    try {
      let preview = pagePreview;
      if (!preview) {
        const { bytes, pages, slots } = await massEliminationPdfPreview(bookForExport(book));
        // Move items saved with an old page number to their section key.
        const overlays = settings.design.pageOverlays ?? [];
        let moved = false;
        const migrated = overlays.map((overlay) => {
          const match = /^page:(\d{1,3})$/.exec(overlay.key);
          if (!match) return overlay;
          const page = Number(match[1]);
          const found = Object.entries(slots).find(
            ([, slot]) => page >= slot.page && page < slot.page + slot.pages
          );
          if (!found) return overlay;
          moved = true;
          return { ...overlay, key: `${found[0]}:${page - found[1].page}` };
        });
        if (moved) updateDesign("pageOverlays", migrated);
        const keys: Record<number, string> = {};
        for (const [section, slot] of Object.entries(slots)) {
          for (let index = 0; index < slot.pages; index += 1) {
            keys[slot.page + index] = `${section}:${index}`;
          }
        }
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        preview = { url, pages, keys, slots };
        setPagePreview(preview);
      }
      const sideCaseIndex = previewEntries
        .slice(0, previewIndex - 1)
        .filter((entry) => entry.kind === "side-case").length;
      const start = previewStartPage(previewEntry, preview.slots, sideCaseIndex);
      setPageEditor({
        url: preview.url,
        pageNumber: Math.min(preview.pages, Math.max(1, start)),
        pages: preview.pages,
        keys: preview.keys,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not build the page preview.");
    } finally {
      setPagePreviewLoading(false);
    }
  }

  function closePageEditor() {
    setPageEditor(null);
  }

  async function exportPdf(answersOnly: boolean) {
    if (!book) return;
    if (!answersOnly) {
      const badFonts = pageFontProblems(settings.design.pageFonts ?? []);
      if (badFonts.length > 0) {
        setError(
          `These fonts cannot print in the PDF: ${badFonts.join(
            ", "
          )}. Open the page designer, remove the font, then export again.`
        );
        return;
      }
    }
    setBusy(answersOnly ? "key" : "book");
    setError("");
    try {
      await downloadMassEliminationPdf(bookForExport(book), { answersOnly });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the PDF.");
    } finally {
      setBusy(null);
    }
  }

  async function exportCover() {
    if (!book) return;
    setBusy("cover");
    setError("");
    try {
      await downloadMassEliminationCoverPdf(bookForExport(book));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the cover.");
    } finally {
      setBusy(null);
    }
  }

  async function exportCoverPng() {
    if (!book) return;
    setBusy("png");
    setError("");
    try {
      await downloadMassEliminationCoverPng(book);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the cover image.");
    } finally {
      setBusy(null);
    }
  }

  async function exportPptx() {
    if (!book) return;
    setBusy("pptx");
    setError("");
    try {
      await downloadMassEliminationPptx(book);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the slide deck.");
    } finally {
      setBusy(null);
    }
  }

  function saveSetup() {
    const entry: SavedSetup = {
      id: `setup-${Date.now()}`,
      title: settings.title || "Untitled mystery",
      updatedAt: new Date().toISOString(),
      settings,
    };
    const next = [entry, ...saved].slice(0, 40);
    if (!writeSavedSetups(next)) {
      setError("This setup is too large for this device. Use Export .json instead.");
      return;
    }
    setSaved(next);
    setNotice(`Saved "${entry.title}".`);
  }

  function loadSetup(entry: SavedSetup) {
    const loaded = normalizeMassEliminationSettings(entry.settings);
    setSettings(loaded);
    setPagePreview(null);
    setBook(null);
    setAnswerVisible(false);
    setError("");
    setShowSaved(false);
    try {
      setBook(generateMassEliminationBook(loaded));
      setPreviewPage(1);
      setNotice(`Loaded "${loaded.title}".`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load this setup.");
    }
  }

  function deleteSetup(id: string) {
    const next = saved.filter((entry) => entry.id !== id);
    setSaved(next);
    writeSavedSetups(next);
    setNotice("Removed the saved setup.");
  }

  async function setCastPortrait(index: number, file: File) {
    setError("");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("Could not read that picture."));
        element.src = dataUrl;
      });
      // Crop to the 3:4 card frame, so no picture is stretched on the page.
      const target = 3 / 4;
      let sourceX = 0;
      let sourceY = 0;
      let sourceW = image.width;
      let sourceH = image.height;
      if (sourceW / sourceH > target) {
        sourceW = sourceH * target;
        sourceX = (image.width - sourceW) / 2;
      } else {
        sourceH = sourceW / target;
        sourceY = (image.height - sourceH) / 2;
      }
      const canvas = document.createElement("canvas");
      canvas.width = 600;
      canvas.height = 800;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot resize the picture.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, sourceX, sourceY, sourceW, sourceH, 0, 0, canvas.width, canvas.height);
      const next = [...settings.design.castPortraits];
      while (next.length < 4) next.push("");
      next[index] = canvas.toDataURL("image/jpeg", 0.82);
      updateDesign("castPortraits", next);
      setNotice(`Added a picture for ${CAST_SLOTS[index]}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not use that picture.");
    }
  }

  function clearCastPortrait(index: number) {
    const next = [...settings.design.castPortraits];
    next[index] = "";
    updateDesign("castPortraits", next);
  }

  function exportSetup() {
    const payload = JSON.stringify({ tool: "mass-elimination", version: 1, settings }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${
      (settings.title || "mass-elimination-setup")
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase() || "mass-elimination-setup"
    }.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Exported the setup file.");
  }

  function listingBlock(label: string, value: string, mono = false) {
    return (
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
          <button
            type="button"
            className="text-[11px] font-semibold text-amber-700 underline-offset-2 hover:underline"
            onClick={() => void copyListing(value, label.toLowerCase())}
          >
            Copy
          </button>
        </div>
        <pre
          className={`mt-2 max-h-64 overflow-auto break-words whitespace-pre-wrap text-[12px] leading-5 text-slate-700 ${
            mono ? "font-mono text-[11px]" : "font-sans"
          }`}
        >
          {value}
        </pre>
      </div>
    );
  }

  async function copyListing(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setListingNotice(`Copied ${label}.`);
    } catch {
      setListingNotice("Could not copy. Select the text and copy it by hand.");
    }
  }

  async function importSetup(file: File) {
    try {
      const parsed = JSON.parse(await file.text()) as { settings?: unknown } | unknown;
      const raw =
        parsed && typeof parsed === "object" && "settings" in parsed
          ? (parsed as { settings: unknown }).settings
          : parsed;
      if (!raw || typeof raw !== "object") throw new Error("This file is not a saved setup.");
      const loaded = normalizeMassEliminationSettings(raw as MassEliminationSettings);
      setSettings(loaded);
      setPagePreview(null);
      setBook(generateMassEliminationBook(loaded));
      setPreviewPage(1);
      setAnswerVisible(false);
      setError("");
      setNotice(`Imported "${loaded.title}".`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read this file.");
    }
  }

  const pageCount = settings.chapters * 5;
  const nameCount = pageCount * settings.namesPerPage;
  const nameCountLabel = settings.pageSizeVariation > 0 ? `${nameCount.toLocaleString()}+` : nameCount.toLocaleString();
  const mysteryNoun = massMysteryNoun(settings.mystery);
  const themeWords = massThemeInfo(settings.theme);
  const extraPages = settings.design.extraPages;
  const pageFonts = settings.design.pageFonts ?? [];
  const pageAspect = settings.design.printPreset === "kdp-6x9" ? 6 / 9 : 8.5 / 11;
  const pagePrintWidth = settings.design.printPreset === "kdp-6x9" ? 6 : 8.5;
  const pageFontFamily =
    settings.design.bodyFont === "sans"
      ? "Helvetica, Arial, sans-serif"
      : settings.design.bodyFont === "typewriter"
        ? '"Courier New", monospace'
        : '"Times New Roman", Times, serif';
  const appliedPreset = AUDIENCE_PRESETS.find((preset) =>
    (Object.keys(preset.settings) as (keyof MassEliminationSettings)[]).every(
      (key) => settings[key] === preset.settings[key]
    )
  );
  const difficulty =
    MASS_DIFFICULTIES.find((item) => item.value === settings.difficulty) ?? MASS_DIFFICULTIES[2];
  const listing = book ? buildListingKit(book) : null;
  const caseFileInfo = book ? caseDetails(book) : null;
  const castList = book ? castCardsForBook(book) : [];
  const cardTitles = book ? evidenceCardTitles(book.clues) : {};
  const sideCases = book && book.settings.design.sideCases ? sideCasePuzzles(book) : [];
  const castPortraits = settings.design.castPortraits;
  const previewEntries: PreviewEntry[] = book
    ? [
        { kind: "cover" as const },
        ...settings.design.extraPages
          .filter((page) => page.placement === "front")
          .map((page) => ({ kind: "extra" as const, page })),
        ...(book.settings.design.showCopyright || book.settings.design.dedication.trim()
          ? [{ kind: "copyright" as const }]
          : []),
        ...(book.settings.design.showToc ? [{ kind: "contents" as const }] : []),
        ...(book.settings.design.showCaseFile ? [{ kind: "case-file" as const }] : []),
        ...(book.settings.design.showCastCards ? [{ kind: "cast-cards" as const }] : []),
        { kind: "how-to" as const },
        { kind: "worked-example" as const },
        ...(book.settings.design.cluesTitlePage ? [{ kind: "clues-title" as const }] : []),
        { kind: "questions" as const },
        ...(book.settings.design.evidenceCards ? [{ kind: "evidence-cards" as const }] : []),
        ...sideCases.map((puzzle) => ({ kind: "side-case" as const, puzzle })),
        ...book.pages.map((page) => ({ kind: "register" as const, page })),
        ...(book.settings.design.showChallenge ? [{ kind: "challenge" as const }] : []),
        { kind: "answer" as const },
        ...(book.settings.design.showEpilogue ? [{ kind: "epilogue" as const }] : []),
        ...(book.settings.design.showNotesPage ? [{ kind: "notes" as const }] : []),
        ...(book.settings.design.backMatterText.trim() ? [{ kind: "back" as const }] : []),
        ...settings.design.extraPages
          .filter((page) => page.placement === "back")
          .map((page) => ({ kind: "extra" as const, page })),
      ]
    : [];
  const previewIndex = Math.min(Math.max(1, previewPage), previewEntries.length || 1);
  const previewEntry = previewEntries[previewIndex - 1];
  const pageEditorKey = pageEditor ? (pageEditor.keys[pageEditor.pageNumber] ?? "") : "";
  const editorNames =
    book && pageEditorKey.startsWith("register:")
      ? (book.pages[Number(pageEditorKey.split(":")[1])]?.candidates.map(entryLabel) ?? [])
      : undefined;
  const previewPuzzle = previewEntry?.kind === "side-case" ? previewEntry.puzzle : null;
  const previewPageData = previewEntry?.kind === "register" ? previewEntry.page : undefined;
  const previewChapter =
    book && previewPageData
      ? book.chapters.find((chapter) => chapter.pageStart === previewPageData.pageNumber)
      : undefined;
  const previewStory =
    book && previewChapter && caseFileInfo && book.settings.design.storyMode
      ? chapterStory(previewChapter, book, caseFileInfo)
      : "";
  const previewStoryFits = book && previewStory ? storyScenesFit(book, book.settings.design) : false;
  const epiloguePlace = book?.chapters.find((chapter) => chapter.hasPlace)?.place ?? "final";
  const previewLabel = !previewEntry
    ? ""
    : previewEntry.kind === "register"
      ? `Preview ${previewIndex} of ${previewEntries.length} · ${themeWords.register} page ${previewPageData?.pageNumber ?? 1} · Chapter ${previewPageData?.chapterNumber ?? 1}`
      : previewEntry.kind === "side-case"
        ? `Preview ${previewIndex} of ${previewEntries.length} · ${previewEntry.puzzle.label}`
        : `Preview ${previewIndex} of ${previewEntries.length} · ${PREVIEW_LABELS[previewEntry.kind]}`;
  const previewAnswer = book?.candidates.find((candidate) => candidate.id === book.answerId);
  const answerLabel = previewAnswer ? entryLabel(previewAnswer) : (book?.answerName ?? "");
  const previewAnswerChapter = book?.chapters.find(
    (chapter) => chapter.number === previewAnswer?.chapterNumber
  );
  const coverAccent = book
    ? book.settings.design.grayscale
      ? "#585858"
      : book.settings.design.accentColor
    : "#9d773f";
  const tocRows: { label: string; level?: number; page?: string }[] = book
    ? [
        ...(book.settings.design.showCaseFile
          ? [{ label: book.settings.design.caseFileHeading || "The case file" }]
          : []),
        ...(book.settings.design.showCastCards ? [{ label: "The cast" }] : []),
        { label: "How to solve" },
        { label: "A worked example" },
        { label: book.settings.design.cluesHeading || "The questions" },
        ...(book.settings.design.evidenceCards ? [{ label: "Evidence cards" }] : []),
        ...(book.settings.design.sideCases ? [{ label: "Side cases" }] : []),
        ...book.chapters.map((chapter) => ({
          label: `Chapter ${chapter.number}. ${chapter.title}`,
          level: 1,
          page: String(chapter.pageStart),
        })),
        ...(book.settings.design.showChallenge
          ? [{ label: book.settings.design.challengeHeading || "Challenge to the reader" }]
          : []),
        { label: book.settings.design.answerKeyHeading || "Answer key" },
        ...(book.settings.design.showEpilogue
          ? [{ label: book.settings.design.epilogueHeading || "Epilogue" }]
          : []),
        ...(book.settings.design.showNotesPage
          ? [{ label: book.settings.design.notesHeading || "Notes" }]
          : []),
        ...(book.settings.design.backMatterText.trim()
          ? [{ label: book.settings.design.backMatterHeading || "About the book" }]
          : []),
      ]
    : [];

  function downloadListing() {
    if (!listing) return;
    const url = URL.createObjectURL(new Blob([listingKitText(listing)], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${listing.title
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "listing"}-listing.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setListingNotice("Downloaded the listing kit.");
  }

  return (
    <div className="space-y-5">
      <div className="card overflow-hidden">
        <div className="border-b border-amber-200/70 bg-[#fbf7ee] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-3xl">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                Mass elimination mystery
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                Mass Elimination Mystery Book Maker
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Build one mystery book with a long register of first names, printed one after another across
                virtual pages and chapters. The questions leave exactly one {mysteryNoun}; readers cross off names
                until only the answer survives. Entries are first names, or first and last names when you turn
                on surnames; every question tests the first name.
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white px-4 py-3 text-[11px] leading-5 text-amber-900 shadow-sm">
              <strong className="block">Questions first. Pictures if you want them.</strong>
              No grids. Just a register, the clues and one answer, plus optional cast cards with your own
              portraits.
            </div>
          </div>
        </div>

        {!book ? (
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5">
              <button type="button" className="btn-secondary" onClick={saveSetup}>
                <Save className="h-4 w-4" /> Save setup
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowSaved((value) => !value)}>
                <FolderOpen className="h-4 w-4" /> My books ({saved.length})
              </button>
              <button type="button" className="btn-secondary" onClick={exportSetup}>
                <Download className="h-4 w-4" /> Export .json
              </button>
              <button type="button" className="btn-secondary" onClick={() => importRef.current?.click()}>
                <Upload className="h-4 w-4" /> Import
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void importSetup(file);
                }}
              />
              {notice ? <span className="text-[11px] font-medium text-emerald-700">{notice}</span> : null}
            </div>

            {showSaved ? (
              <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Saved setups</p>
                  <span className="text-[11px] text-slate-400">{saved.length} saved</span>
                </div>
                {saved.length === 0 ? (
                  <p className="mt-2 text-[12px] text-slate-500">
                    No saved setups yet. Save one to keep it on this device. A setup rebuilds the same book from
                    its seed.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {saved.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-medium text-slate-800">{entry.title}</p>
                          <p className="text-[10px] text-slate-400">
                            {entry.settings.chapters * 5} pages · seed {entry.settings.seed} ·{" "}
                            {new Date(entry.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            className="btn-secondary h-8 px-2.5 text-[11px]"
                            onClick={() => loadSetup(entry)}
                          >
                            <FolderOpen className="h-3.5 w-3.5" /> Load
                          </button>
                          <button
                            type="button"
                            className="btn-secondary h-8 px-2.5 text-[11px]"
                            onClick={() => deleteSetup(entry.id)}
                            aria-label={`Delete ${entry.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="mb-4 rounded-xl border border-slate-200 bg-white p-2">
              <div className="grid gap-1 sm:grid-cols-3">
                {WIZARD_STEPS.map((label, index) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSetupStep(index)}
                    className={`rounded-lg px-3 py-2 text-left transition ${
                      setupStep === index ? "bg-amber-50 text-amber-900" : "text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    <span className="block text-[9px] font-semibold tracking-[0.12em] uppercase">
                      Step {index + 1}
                    </span>
                    <span className="block text-[12px] font-semibold">{label}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  className="btn-secondary h-8 px-3 text-[11px]"
                  onClick={() => setSetupStep((step) => Math.max(0, step - 1))}
                  disabled={setupStep === 0}
                >
                  Back
                </button>
                <span className="text-[11px] text-slate-400">
                  Step {setupStep + 1} of {WIZARD_STEPS.length}
                </span>
                <button
                  type="button"
                  className="btn-secondary h-8 px-3 text-[11px]"
                  onClick={() => setSetupStep((step) => Math.min(WIZARD_STEPS.length - 1, step + 1))}
                  disabled={setupStep === WIZARD_STEPS.length - 1}
                >
                  Next
                </button>
              </div>
            </div>

            {setupStep === 0 ? (
              <>
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-amber-800 uppercase">
                Audience preset
              </p>
              <p className="mt-1 text-[12px] text-slate-600">
                Set a starting point for length, difficulty and design. Every value stays editable.
              </p>
              <div className="mt-3 space-y-3">
                {Array.from(new Set(AUDIENCE_PRESETS.map((preset) => preset.category))).map((category) => (
                  <div key={category}>
                    <p className="mb-1.5 text-[10px] font-semibold tracking-[0.1em] text-slate-400 uppercase">
                      {category}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {AUDIENCE_PRESETS.filter((preset) => preset.category === category).map((preset) => {
                        const isApplied = appliedPreset?.value === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            aria-pressed={isApplied}
                            onClick={() => applyPreset(preset)}
                            className={`rounded-lg border px-3 py-2 text-left transition ${
                              isApplied
                                ? "border-emerald-400 bg-emerald-50/70 ring-1 ring-emerald-300"
                                : "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/60"
                            }`}
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-semibold text-slate-800">
                                {preset.label}
                              </span>
                              {isApplied ? (
                                <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[8px] font-semibold text-white uppercase">
                                  Selected
                                </span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">
                              {preset.detail}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <p
                className={`mt-2 text-[11px] ${
                  appliedPreset ? "font-medium text-emerald-700" : "text-slate-400"
                }`}
              >
                {appliedPreset
                  ? `${appliedPreset.label} is selected. The settings below are updated.`
                  : "Choose a preset to set the length, difficulty and design."}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <Input
                  label="Book title"
                  value={settings.title}
                  onChange={(event) => update("title", event.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="Subtitle"
                  value={settings.subtitle}
                  onChange={(event) => update("subtitle", event.target.value)}
                />
              </div>
              <Input
                label="Chapters"
                type="number"
                min={4}
                max={80}
                value={settings.chapters}
                onChange={(event) =>
                  update("chapters", Math.max(4, Math.min(80, Number(event.target.value) || 8)))
                }
                hint="Five virtual pages per chapter, up to 400 register pages."
              />
              <Input
                label={`Minimum ${themeWords.many} per page`}
                type="number"
                min={40}
                max={300}
                value={settings.namesPerPage}
                onChange={(event) =>
                  update("namesPerPage", Math.max(40, Math.min(300, Number(event.target.value) || 240)))
                }
                hint={`The minimum size. Variation can add ${themeWords.many}, up to 360 per page.`}
              />
              <Select
                label="Page size variation"
                value={String(settings.pageSizeVariation)}
                onChange={(event) => update("pageSizeVariation", Number(event.target.value))}
                options={PAGE_SIZE_VARIATIONS}
              />
              <Input
                label="Questions"
                type="number"
                min={8}
                max={40}
                value={settings.questionCount}
                onChange={(event) =>
                  update("questionCount", Math.max(8, Math.min(40, Number(event.target.value) || 18)))
                }
                hint="Every question is true for the answer."
              />
              <Input
                label="Seed"
                type="number"
                value={settings.seed}
                onChange={(event) => update("seed", Math.round(Number(event.target.value) || 1))}
                hint="The same seed rebuilds the same book."
              />
              <div className="sm:col-span-2">
                <Input
                  label="Solution name"
                  value={settings.answerName}
                  onChange={(event) => update("answerName", event.target.value)}
                  placeholder="Leave blank to let the seed choose"
                  maxLength={14}
                  hint={`Type the first name you want as the ${mysteryNoun}. Reference names (Asasha, Anna, Zach, Kim, Franklin, John, Paul, George, Ringo, Nora) are reserved.`}
                />
              </div>
              <div className="sm:col-span-2">
                <Toggle
                  label="Print surnames after first names"
                  checked={settings.useSurnames}
                  onChange={(value) => {
                    setSettings((current) =>
                      normalizeMassEliminationSettings({
                        ...current,
                        useSurnames: value,
                        namesPerPage: value ? Math.min(200, current.namesPerPage) : current.namesPerPage,
                      })
                    );
                    setAnswerVisible(false);
                  }}
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Names print as "First Surname". Every question still tests the first name only. Surnames take
                  space, so 160 to 200 names a page works best.
                </p>
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Mystery objective"
                  value={settings.mystery}
                  onChange={(event) => updateMystery(event.target.value as MassEliminationSettings["mystery"])}
                  options={MASS_MYSTERY_TYPES.map((item) => ({ value: item.value, label: item.label }))}
                />
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Theme and words"
                  value={settings.theme}
                  onChange={(event) => update("theme", event.target.value as MassEliminationSettings["theme"])}
                  options={MASS_THEMES.map((item) => ({
                    value: item.value,
                    label: `${item.label} - ${item.many}`,
                  }))}
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Changes the words around the puzzles, such as {themeWords.many}. Presets also set themed page
                  headings.
                </p>
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Difficulty"
                  value={settings.difficulty}
                  onChange={(event) =>
                    update("difficulty", event.target.value as MassEliminationSettings["difficulty"])
                  }
                  options={MASS_DIFFICULTIES.map((item) => ({ value: item.value, label: item.label }))}
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {difficulty.detail} Clue complexity controls the combination mix.
                </p>
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Clue complexity"
                  value={settings.clueComplexity}
                  onChange={(event) =>
                    update("clueComplexity", event.target.value as MassEliminationSettings["clueComplexity"])
                  }
                  options={MASS_CLUE_COMPLEXITIES.map((item) => ({ value: item.value, label: item.label }))}
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {MASS_CLUE_COMPLEXITIES.find((item) => item.value === settings.clueComplexity)?.detail}
                </p>
              </div>
            </div>
              </>
            ) : null}

            {setupStep === 1 ? (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                    Question types
                  </p>
                  <p className="mt-1 text-[12px] text-slate-600">
                    Choose the clue families this book may use.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    {settings.clueKinds.length} of {MASS_CLUE_KINDS.length} selected
                  </span>
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-amber-700 underline-offset-2 hover:underline"
                    onClick={() => update("clueKinds", [...MASS_CLUE_KINDS])}
                  >
                    Select all
                  </button>
                </div>
              </div>
              <div className="mt-3 space-y-4">
                {MASS_CLUE_SECTIONS.map((section) => {
                  const selectedInSection = section.kinds.filter((kind) =>
                    settings.clueKinds.includes(kind)
                  ).length;
                  return (
                    <div key={section.title}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[10px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                          {section.title}
                        </p>
                        <span className="text-[10px] text-slate-400">
                          {selectedInSection} of {section.kinds.length}
                        </span>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {section.kinds.map((kind) => {
                          const checked = settings.clueKinds.includes(kind);
                          const required = kind === "Name characteristics";
                          return (
                            <label
                              key={kind}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition ${
                                checked
                                  ? "border-amber-300 bg-white shadow-xs"
                                  : "border-slate-200 bg-white/60 hover:border-slate-300"
                              } ${required ? "cursor-default" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={required}
                                onChange={() => toggleClueKind(kind)}
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-amber-600"
                              />
                              <span>
                                <span className="block text-[12px] font-medium text-slate-800">
                                  {kind}
                                  {required ? " (required)" : ""}
                                </span>
                                <span className="mt-0.5 block text-[10px] leading-4 text-slate-400">
                                  {CLUE_KIND_DETAILS[kind]}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3">
                <Hint>
                  Name characteristics stays on because its unique letter sequence is the final clue that
                  guarantees exactly one name survives. Page characteristics adds page-size and repeated-name
                  clues. Clue complexity controls the combination mix; the seed rotates which selected families
                  appear first.
                </Hint>
              </div>
            </div>
            ) : null}

            {setupStep === 2 ? (
            <>
            <div className="mt-4">
              <MassExtraPagesPanel
                variant="setup"
                pages={extraPages}
                error={formatError}
                accent={settings.design.accentColor}
                aspect={pageAspect}
                printWidth={pagePrintWidth}
                fontFamily={pageFontFamily}
                fonts={pageFonts}
                onAddFont={(font) => updateDesign("pageFonts", [...pageFonts, font])}
                onRemoveFont={(id) =>
                  updateDesign(
                    "pageFonts",
                    pageFonts.filter((font) => font.id !== id)
                  )
                }
                onAddPage={addExtraPage}
                onUpdatePage={updateExtraPage}
                onMovePage={moveExtraPage}
                onRemovePage={removeExtraPage}
                onDuplicatePage={duplicateExtraPage}
              />
            </div>
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                  Book design
                </p>
                <p className="mt-1 text-[12px] text-slate-600">
                  Shape the cover, front matter, clue pages, page frames and back matter. The table of contents
                  lists the first register page of each chapter.
                </p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <Select
                    label="Print preset"
                    value={settings.design.printPreset}
                    onChange={(event) =>
                      updateDesign("printPreset", event.target.value as MassBookDesign["printPreset"])
                    }
                    options={PRINT_PRESETS}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    KDP uses a 6 × 9 in trim, 0.75 in head/foot margins, and a mirrored gutter sized from the
                    finished page count. Bleed adds 0.125 in to the page size.
                  </p>
                </div>
                {settings.design.printPreset === "kdp-6x9" && (
                  <Toggle
                    label="Include 0.125 in bleed"
                    checked={settings.design.kdpBleed}
                    onChange={(value) => updateDesign("kdpBleed", value)}
                  />
                )}
                <Select
                  label="Cover style"
                  value={settings.design.coverStyle}
                  onChange={(event) =>
                    updateDesign("coverStyle", event.target.value as MassBookDesign["coverStyle"])
                  }
                  options={COVER_STYLES}
                />
                <div className="sm:col-span-2">
                  <p className="label">Colour theme</p>
                  <div className="flex flex-wrap gap-1.5">
                    {MASS_COLOUR_THEMES.map((theme) => {
                      const active = settings.design.accentColor.toLowerCase() === theme.accent;
                      return (
                        <button
                          key={theme.value}
                          type="button"
                          onClick={() => updateDesign("accentColor", theme.accent)}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                            active
                              ? "border-slate-800 bg-white text-slate-900"
                              : "border-slate-200 bg-white/70 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-black/10"
                            style={{ backgroundColor: theme.accent }}
                          />
                          {theme.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">Sets the cover, border and heading colour.</p>
                </div>
                <div>
                  <Input
                    label="Custom colour"
                    type="color"
                    value={settings.design.accentColor}
                    onChange={(event) => updateDesign("accentColor", event.target.value)}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">Used for cover, borders and headings.</p>
                </div>
                <Select
                  label="Book type"
                  value={settings.design.bodyFont}
                  onChange={(event) =>
                    updateDesign("bodyFont", event.target.value as MassBookDesign["bodyFont"])
                  }
                  options={MASS_BODY_FONTS}
                />
                <Select
                  label="Interior page border"
                  value={settings.design.pageBorder}
                  onChange={(event) =>
                    updateDesign("pageBorder", event.target.value as MassBookDesign["pageBorder"])
                  }
                  options={PAGE_BORDERS}
                />
                <div className="sm:col-span-2 lg:col-span-3">
                  <Input
                    label="Cover tagline"
                    value={settings.design.coverTagline}
                    onChange={(event) => updateDesign("coverTagline", event.target.value)}
                    hint="Printed beneath the cover subtitle."
                  />
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 bg-white/70 p-3">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                  Register page notes
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Adds a small note panel to the spare space at the bottom of every name-register page.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Toggle
                    label="Page note panel"
                    checked={settings.design.showRegisterPageExtras}
                    onChange={(value) => updateDesign("showRegisterPageExtras", value)}
                  />
                  <Select
                    label="Blank note lines"
                    value={String(settings.design.pageNoteLines)}
                    onChange={(event) => updateDesign("pageNoteLines", Number(event.target.value))}
                    options={PAGE_NOTE_LINES}
                  />
                  <Input
                    label="Page note heading"
                    value={settings.design.pageNoteHeading}
                    onChange={(event) => updateDesign("pageNoteHeading", event.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <TextArea
                      label="Note printed on every register page"
                      value={settings.design.pageNoteText}
                      onChange={(event) => updateDesign("pageNoteText", event.target.value)}
                      rows={2}
                      placeholder="Optional: add a clue tip, a reminder or a page-specific instruction"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Toggle
                  label="White print-friendly pages"
                  checked={settings.design.printFriendlyPages}
                  onChange={(value) => updateDesign("printFriendlyPages", value)}
                />
                <Toggle
                  label="Greyscale cover and pages"
                  checked={settings.design.grayscale}
                  onChange={(value) => updateDesign("grayscale", value)}
                />
                <Toggle label="Table of contents" checked={settings.design.showToc} onChange={(value) => updateDesign("showToc", value)} />
                <Toggle label="Copyright page" checked={settings.design.showCopyright} onChange={(value) => updateDesign("showCopyright", value)} />
                <Toggle label="Notes pages" checked={settings.design.showNotesPage} onChange={(value) => updateDesign("showNotesPage", value)} />
                <Toggle label="Clue-type labels" checked={settings.design.showClueTypes} onChange={(value) => updateDesign("showClueTypes", value)} />
                <Toggle label="The clues title page" checked={settings.design.cluesTitlePage} onChange={(value) => updateDesign("cluesTitlePage", value)} />
                <Toggle label="Evidence cards" checked={settings.design.evidenceCards} onChange={(value) => updateDesign("evidenceCards", value)} />
                <Toggle
                  label="Side cases and mini puzzles"
                  checked={settings.design.sideCases}
                  onChange={(value) => updateDesign("sideCases", value)}
                />
                <Toggle label="Answer-key audit" checked={settings.design.showAudit} onChange={(value) => updateDesign("showAudit", value)} />
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                White pages are safest for Amazon KDP-style printing. Turn this off for a decorative, coloured PDF.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextArea
                    label="Copyright text"
                    value={settings.design.copyrightText}
                    onChange={(event) => updateDesign("copyrightText", event.target.value)}
                    rows={3}
                  />
                </div>
                <TextArea
                  label="Dedication"
                  value={settings.design.dedication}
                  onChange={(event) => updateDesign("dedication", event.target.value)}
                  rows={2}
                  placeholder="Optional dedication"
                />
                <TextArea
                  label="Introduction note"
                  value={settings.design.introduction}
                  onChange={(event) => updateDesign("introduction", event.target.value)}
                  rows={2}
                  placeholder="Optional note before the rules"
                />
                <Input
                  label="Clue page heading"
                  value={settings.design.cluesHeading}
                  onChange={(event) => updateDesign("cluesHeading", event.target.value)}
                />
                <Input
                  label="Answer-key heading"
                  value={settings.design.answerKeyHeading}
                  onChange={(event) => updateDesign("answerKeyHeading", event.target.value)}
                />
                <div className="sm:col-span-2">
                  <TextArea
                    label="Clue page introduction"
                    value={settings.design.cluesIntro}
                    onChange={(event) => updateDesign("cluesIntro", event.target.value)}
                    rows={2}
                  />
                </div>
                <Toggle
                  label="Challenge page"
                  checked={settings.design.showChallenge}
                  onChange={(value) => updateDesign("showChallenge", value)}
                />
                <Toggle
                  label="Epilogue page"
                  checked={settings.design.showEpilogue}
                  onChange={(value) => updateDesign("showEpilogue", value)}
                />
                <Input
                  label="Challenge heading"
                  value={settings.design.challengeHeading}
                  onChange={(event) => updateDesign("challengeHeading", event.target.value)}
                />
                <Input
                  label="Epilogue heading"
                  value={settings.design.epilogueHeading}
                  onChange={(event) => updateDesign("epilogueHeading", event.target.value)}
                />
                <div className="sm:col-span-2">
                  <TextArea
                    label="Challenge text"
                    value={settings.design.challengeText}
                    onChange={(event) => updateDesign("challengeText", event.target.value)}
                    rows={2}
                  />
                </div>
                <div className="sm:col-span-2">
                  <TextArea
                    label="Epilogue text"
                    value={settings.design.epilogueText}
                    onChange={(event) => updateDesign("epilogueText", event.target.value)}
                    rows={3}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Use {"{name}"}, {"{noun}"} and {"{place}"} to fill in the answer, the mystery word and the
                    chapter place.
                  </p>
                </div>
                <div className="mt-4 rounded-lg border border-slate-200 bg-white/70 p-3 sm:col-span-2 lg:col-span-3">
                  <p className="text-[11px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                    Case file and story
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    A short case file opens the book. Story mode adds a two-sentence scene to each chapter
                    opener.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Toggle
                      label="Case file page"
                      checked={settings.design.showCaseFile}
                      onChange={(value) => updateDesign("showCaseFile", value)}
                    />
                    <Toggle
                      label="Story mode (chapter intros)"
                      checked={settings.design.storyMode}
                      onChange={(value) => updateDesign("storyMode", value)}
                    />
                    <Input
                      label="Case file heading"
                      value={settings.design.caseFileHeading}
                      onChange={(event) => updateDesign("caseFileHeading", event.target.value)}
                    />
                    <div className="sm:col-span-2 lg:col-span-3">
                      <TextArea
                        label="Case file text"
                        value={settings.design.caseFileText}
                        onChange={(event) => updateDesign("caseFileText", event.target.value)}
                        rows={3}
                      />
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        Use {"{victim}"}, {"{place}"}, {"{date}"} and {"{noun}"} to fill in a name from the register,
                        the chapter place, the case date and time, and the mystery word.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 rounded-lg border border-slate-200 bg-white/70 p-3 sm:col-span-2 lg:col-span-3">
                  <Toggle
                    label="Cast cards page"
                    checked={settings.design.showCastCards}
                    onChange={(value) => updateDesign("showCastCards", value)}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Adds a page of picture cards for the detective and the three witnesses, each with a name, a
                    role and a short note. A slot with no picture prints the person's initials in a frame.
                  </p>
                  {settings.design.showCastCards ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {CAST_SLOTS.map((slot, index) => (
                        <div key={slot} className="rounded-md border border-slate-200 bg-white p-2.5">
                          <p className="text-[11px] font-semibold text-slate-700">
                            {castList[index]?.name ?? slot}
                          </p>
                          <p className="text-[10px] text-slate-400">{slot}</p>
                          {settings.design.castPortraits[index] ? (
                            <div className="mt-2 flex items-center gap-2">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={settings.design.castPortraits[index]}
                                alt=""
                                className="h-12 w-10 rounded border border-slate-200 object-cover"
                              />
                              <button
                                type="button"
                                className="text-[11px] font-medium text-rose-600"
                                onClick={() => clearCastPortrait(index)}
                              >
                                Remove picture
                              </button>
                            </div>
                          ) : (
                            <input
                              type="file"
                              accept="image/*"
                              className="mt-2 block w-full text-[11px] text-slate-500"
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file) void setCastPortrait(index, file);
                                event.target.value = "";
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
                <Input
                  label="Back-matter heading"
                  value={settings.design.backMatterHeading}
                  onChange={(event) => updateDesign("backMatterHeading", event.target.value)}
                />
                <Input
                  label="Notes heading"
                  value={settings.design.notesHeading}
                  onChange={(event) => updateDesign("notesHeading", event.target.value)}
                />
                <div className="sm:col-span-2">
                  <TextArea
                    label="Back-matter text"
                    value={settings.design.backMatterText}
                    onChange={(event) => updateDesign("backMatterText", event.target.value)}
                    rows={3}
                  />
                </div>
              </div>
            </div>
                        </>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-100 bg-amber-50/60 px-4 py-3">
              <div className="flex flex-wrap items-center gap-3 text-[12px] text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                  <Users className="h-3.5 w-3.5 text-amber-700" />
                  {nameCountLabel} {themeWords.many}
                </span>
                <span className="text-amber-700/40">/</span>
                <span>{pageCount} pages</span>
                <span className="text-amber-700/40">/</span>
                <span>{settings.questionCount} questions</span>
              </div>
              <button type="button" className="btn-primary" onClick={() => void generate()} disabled={generating}>
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
                {generating ? "Building the mystery..." : "Generate mystery book"}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Hint>
                Each book is checked for exactly one surviving name. Questions use name, page, proximity,
                chapter and reference-book logic.
              </Hint>
            </div>
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          </div>
        ) : (
          <>
            {pageEditor && book ? (
              <MassPageDesigner
                page={{
                  id: `overlay-${pageEditorKey || pageEditor.pageNumber}`,
                  placement: "front",
                  kind: "text",
                  heading: "",
                  body: "",
                  blocks: [],
                  elements:
                    (settings.design.pageOverlays ?? []).find(
                      (item) => item.key === pageEditorKey
                    )?.elements ?? [],
                  background: "",
                }}
                accent={settings.design.accentColor}
                aspect={pageAspect}
                printWidth={pagePrintWidth}
                fontFamily={pageFontFamily}
                fonts={pageFonts}
                names={editorNames}
                onApplyToAll={
                  pageEditorKey.startsWith("register:") ? applyRegisterLayout : undefined
                }
                onUndoApply={lastApply ? undoApplyRegisterLayout : undefined}
                onAddFont={(font) => updateDesign("pageFonts", [...pageFonts, font])}
                onRemoveFont={(id) =>
                  updateDesign(
                    "pageFonts",
                    pageFonts.filter((font) => font.id !== id)
                  )
                }
                onBackground={() => {}}
                onChange={(elements) => setPageOverlay(pageEditorKey, elements)}
                onClose={closePageEditor}
                heading={`Printed page ${pageEditor.pageNumber} of ${pageEditor.pages}`}
                pageNav={
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="btn-secondary h-7 px-2 text-[11px]"
                      disabled={pageEditor.pageNumber <= 1}
                      onClick={() =>
                        setPageEditor((current) =>
                          current
                            ? { ...current, pageNumber: Math.max(1, current.pageNumber - 1) }
                            : current
                        )
                      }
                    >
                      Prev
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={pageEditor.pages}
                      value={pageEditor.pageNumber}
                      aria-label="Printed page"
                      onChange={(event) => {
                        const next = Math.min(
                          pageEditor.pages,
                          Math.max(1, Number(event.target.value) || 1)
                        );
                        setPageEditor((current) =>
                          current ? { ...current, pageNumber: next } : current
                        );
                      }}
                      className="h-7 w-14 rounded-md border border-slate-200 px-1 text-center text-[11px]"
                    />
                    <button
                      type="button"
                      className="btn-secondary h-7 px-2 text-[11px]"
                      disabled={pageEditor.pageNumber >= pageEditor.pages}
                      onClick={() =>
                        setPageEditor((current) =>
                          current
                            ? {
                                ...current,
                                pageNumber: Math.min(current.pages, current.pageNumber + 1),
                              }
                            : current
                        )
                      }
                    >
                      Next
                    </button>
                  </div>
                }
                basePage={
                  <iframe
                    key={pageEditor.pageNumber}
                    src={`${pageEditor.url}#page=${pageEditor.pageNumber}&toolbar=0&navpanes=0&scrollbar=0&view=Fit`}
                    title={`Printed page ${pageEditor.pageNumber}`}
                    className="h-full w-full border-0"
                  />
                }
              />
            ) : null}
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                    Verified mystery book
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{book.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">{book.subtitle}</p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    {book.author} · seed {book.settings.seed} · {book.settings.questionCount} questions ·{" "}
                    {book.settings.clueKinds.length} clue types
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary" onClick={() => setBook(null)}>
                    <RefreshCw className="h-4 w-4" /> Edit setup
                  </button>
                  <button type="button" className="btn-secondary" onClick={saveSetup}>
                    <Save className="h-4 w-4" /> Save setup
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void exportCover()}
                    disabled={Boolean(busy)}
                    title="Full wrap cover with back cover, spine and front cover"
                  >
                    {busy === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers3 className="h-4 w-4" />}
                    Cover PDF
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void exportCoverPng()}
                    disabled={Boolean(busy)}
                    title="Front cover as a 300 DPI PNG image"
                  >
                    {busy === "png" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    Cover PNG
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void exportPptx()}
                    disabled={Boolean(busy)}
                    title="Text slide deck for a book pitch or a preview"
                  >
                    {busy === "pptx" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    Book PPTX
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void exportPdf(true)}
                    disabled={Boolean(busy)}
                  >
                    {busy === "key" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    Answer key PDF
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void exportPdf(false)}
                    disabled={Boolean(busy)}
                  >
                    {busy === "book" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    PDF interior
                  </button>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                The cover uses your print preset: 6 × 9 in or 8.5 × 11 in. It has a back cover, a spine
                sized to the page count, and a clear barcode area. Cover PNG saves the front cover at 300 DPI.
                Book PPTX builds a text slide deck: cover, contents, case file, rules, example, questions,
                answer key and epilogue.
              </p>

              <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Entries" value={book.quality.totals.candidates.toLocaleString()} />
                <Stat label="Questions" value={book.quality.totals.clues} />
                <Stat label="Pages" value={book.quality.totals.pages} />
                <Stat label="Chapters" value={book.quality.totals.chapters} />
              </div>

              <div className="mt-4 flex items-center gap-2 text-[12px] text-emerald-700">
                {book.quality.valid ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4 text-rose-600" />}
                {book.quality.valid
                  ? "Exactly one name survives the full set of questions."
                  : "The questions need attention before export."}
              </div>
              <div className="mt-3">
                <ErrorNote message={error} />
              </div>
            </div>

            <MassExtraPagesPanel
              pages={extraPages}
              error={formatError}
              accent={settings.design.accentColor}
              aspect={pageAspect}
              printWidth={pagePrintWidth}
              fontFamily={pageFontFamily}
              fonts={pageFonts}
              onAddFont={(font) => updateDesign("pageFonts", [...pageFonts, font])}
              onRemoveFont={(id) =>
                updateDesign(
                  "pageFonts",
                  pageFonts.filter((font) => font.id !== id)
                )
              }
              onAddPage={addExtraPage}
              onUpdatePage={updateExtraPage}
              onMovePage={moveExtraPage}
              onRemovePage={removeExtraPage}
              onDuplicatePage={duplicateExtraPage}
            />

            <div className="border-t border-slate-100 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                    The register
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900">
                    {book.candidates.length.toLocaleString()} names across {book.pages.length} virtual pages
                  </h3>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setAnswerVisible((visible) => !visible)}
                >
                  {answerVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {answerVisible ? "Hide answer" : "Reveal answer"}
                </button>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Book map</p>
                  <div className="mt-3 space-y-2">
                    {book.chapters.map((chapter) => (
                      <div key={chapter.number} className="flex items-center justify-between gap-3 text-[12px]">
                        <span className="truncate text-slate-700">
                          <span className="mr-2 font-semibold text-slate-900">{chapter.number}.</span>
                          {chapter.title}
                        </span>
                        <span className="shrink-0 text-slate-400">pp. {chapter.pageStart}–{chapter.pageEnd}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#fbf7ee] p-4 text-[12px] leading-6 text-slate-600">
                  <p className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">At a glance</p>
                  <p className="mt-2">
                    Every question is true for the {massMysteryNoun(book.settings.mystery)}. Page clues refer to
                    the printed page numbers; facing pages are paired 1–2, 3–4, and so on.
                  </p>
                  <p className="mt-2">
                    The register contains one repeated first name. Each printed entry is a separate candidate.
                  </p>
                  <p className="mt-2">
                    References include US presidents' first names, the Kardashian family and all four Beatles.
                  </p>
                  <p className="mt-2">
                    Every register page prints its register page number at the top and in the footer. The
                    questions use those same numbers.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Page preview
                    </p>
                    <p className="mt-1 text-[12px] text-slate-500">{previewLabel}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="btn-secondary h-8 px-2.5 text-[11px]"
                      disabled={pagePreviewLoading}
                      onClick={() => void openPageEditor()}
                    >
                      {pagePreviewLoading ? "Building pages..." : "Edit pages"}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary h-8 px-2"
                      onClick={() => setPreviewPage((page) => Math.max(1, page - 1))}
                      disabled={previewIndex <= 1}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={previewEntries.length}
                      value={previewIndex}
                      onChange={(event) =>
                        setPreviewPage(
                          Math.min(previewEntries.length, Math.max(1, Number(event.target.value) || 1))
                        )
                      }
                      className="h-8 w-16 rounded-md border border-slate-200 px-2 text-center text-[12px] text-slate-700"
                      aria-label="Preview page"
                    />
                    <button
                      type="button"
                      className="btn-secondary h-8 px-2"
                      onClick={() => setPreviewPage((page) => Math.min(previewEntries.length, page + 1))}
                      disabled={previewIndex >= previewEntries.length}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 rounded-lg border border-slate-200 bg-[#fdfbf6] px-5 py-4 shadow-inner">
                  {previewEntry?.kind === "cover" ? (
                    <div className="text-slate-800">
                      <div className="flex justify-center">
                        <div
                          className={`w-full max-w-[300px] px-6 py-8 ${
                            book.settings.design.coverStyle === "classic"
                              ? "border-2"
                              : book.settings.design.coverStyle === "minimal"
                                ? "border"
                                : "border-l-4 text-left"
                          }`}
                          style={{
                            borderColor: coverAccent,
                            backgroundColor:
                              book.settings.design.printFriendlyPages || book.settings.design.grayscale
                                ? "#ffffff"
                                : "#f7f3ea",
                          }}
                        >
                          <div
                            className={
                              book.settings.design.coverStyle === "classic" ? "border px-4 py-6" : ""
                            }
                            style={
                              book.settings.design.coverStyle === "classic"
                                ? { borderColor: coverAccent }
                                : undefined
                            }
                          >
                            <p
                              className="text-[8px] font-semibold tracking-[0.22em] uppercase"
                              style={{ color: coverAccent }}
                            >
                              Mass elimination {massThemeInfo(book.settings.theme).story}
                            </p>
                            <p className="mt-5 text-2xl font-semibold leading-tight text-slate-900">
                              {book.title}
                            </p>
                            <p className="mt-2 text-[11px] italic text-slate-600">
                              {book.subtitle || massThemeInfo(book.settings.theme).tagline}
                            </p>
                            <div
                              className="mt-4 mb-3 h-px w-16"
                              style={{ backgroundColor: coverAccent }}
                            />
                            <p className="text-[9px] text-slate-600">
                              {book.candidates.length.toLocaleString()}{" "}
                              {massThemeInfo(book.settings.theme).many} · {book.pages.length} pages ·{" "}
                              {book.clues.length} questions
                            </p>
                            <p className="mt-2 text-[10px] italic text-slate-600">
                              {book.settings.design.coverTagline || massThemeInfo(book.settings.theme).tagline}
                            </p>
                            <p className="mt-7 text-[10px] text-slate-800">
                              {book.author || "TryTools Press"}
                            </p>
                          </div>
                        </div>
                      </div>
                      <p className="mt-3 text-center text-[10px] text-slate-500">
                        Front cover only. The cover export adds the back cover and spine:{" "}
                        {book.settings.design.printPreset === "kdp-6x9" ? "6 × 9 in" : "8.5 × 11 in"} trim.
                      </p>
                    </div>
                  ) : previewEntry?.kind === "extra" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        {previewEntry.page.placement === "front" ? "Front matter" : "Back matter"}
                      </p>
                      {previewEntry.page.kind === "blank" ? (
                        <p className="mt-6 text-center text-[11px] italic text-slate-400">
                          This page is blank.
                        </p>
                      ) : (
                        <>
                          <h4 className="mt-1 text-lg font-semibold text-slate-900">
                            {previewEntry.page.heading.trim() ||
                              (previewEntry.page.kind === "notes" ? "Notes" : "A note")}
                          </h4>
                          {previewEntry.page.kind === "notes" ? (
                            <div className="mt-4 space-y-3">
                              {Array.from({ length: 12 }).map((_, index) => (
                                <div key={index} className="h-px bg-amber-900/15" />
                              ))}
                            </div>
                          ) : previewEntry.page.kind === "text" &&
                            (previewEntry.page.elements ?? []).length > 0 ? (
                            <div className="mt-2 border border-amber-900/10">
                              <MassPageCanvas
                                elements={previewEntry.page.elements ?? []}
                                accent={coverAccent}
                                aspect={pageAspect}
                                printWidth={pagePrintWidth}
                                fontFamily={pageFontFamily}
                                fonts={pageFonts}
                                background={previewEntry.page.background ?? ""}
                              />
                            </div>
                          ) : previewEntry.page.kind === "text" &&
                            previewEntry.page.blocks.length > 0 ? (
                            <div className="mt-3 space-y-3">
                              {previewEntry.page.blocks.map((block) => {
                                if (block.type === "divider") {
                                  return <hr key={block.id} className="border-amber-900/15" />;
                                }
                                if (block.type === "quote") {
                                  return (
                                    <blockquote
                                      key={block.id}
                                      className="border-l-2 pl-3 text-[11px] leading-5 italic text-slate-700"
                                      style={{ borderColor: coverAccent }}
                                    >
                                      {block.text}
                                      {block.source.trim() ? (
                                        <span className="mt-1 block text-[9px] not-italic text-slate-500">
                                          - {block.source}
                                        </span>
                                      ) : null}
                                    </blockquote>
                                  );
                                }
                                if (block.type === "clue") {
                                  return (
                                    <div
                                      key={block.id}
                                      className="rounded-lg border bg-[#fbf7ee] px-3 py-2.5"
                                      style={{ borderColor: coverAccent }}
                                    >
                                      {block.title.trim() ? (
                                        <p className="text-[11px] font-semibold text-slate-900">
                                          {block.title}
                                        </p>
                                      ) : null}
                                      {block.text.trim() ? (
                                        <p className="mt-1 whitespace-pre-wrap text-[10px] leading-5 text-slate-700">
                                          {block.text}
                                        </p>
                                      ) : null}
                                      {block.lines > 0 ? (
                                        <div className="mt-2 space-y-2">
                                          {Array.from({ length: block.lines }).map((_, index) => (
                                            <div key={index} className="h-px bg-amber-900/15" />
                                          ))}
                                        </div>
                                      ) : null}
                                    </div>
                                  );
                                }
                                if (block.type === "image") {
                                  return (
                                    <figure key={block.id}>
                                      {block.src ? (
                                        <img
                                          src={block.src}
                                          alt={block.caption || "Page image"}
                                          className="max-h-56 w-full rounded border border-amber-900/10 object-contain"
                                        />
                                      ) : (
                                        <div className="rounded border border-dashed border-slate-300 p-4 text-center text-[10px] text-slate-400">
                                          Image not chosen
                                        </div>
                                      )}
                                      {block.caption.trim() ? (
                                        <figcaption className="mt-1 text-center text-[9px] italic text-slate-500">
                                          {block.caption}
                                        </figcaption>
                                      ) : null}
                                    </figure>
                                  );
                                }
                                return (
                                  <p
                                    key={block.id}
                                    className="whitespace-pre-wrap text-[11px] leading-5 text-slate-800"
                                  >
                                    {block.text}
                                  </p>
                                );
                              })}
                            </div>
                          ) : previewEntry.page.body.trim() ? (
                            <p className="mt-2 whitespace-pre-wrap text-[11px] leading-5">
                              {previewEntry.page.body}
                            </p>
                          ) : (
                            <p className="mt-2 text-[11px] italic text-slate-400">
                              This page has no text yet.
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  ) : previewEntry?.kind === "copyright" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        {book.settings.design.showCopyright ? "Copyright" : "Dedication"}
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.showCopyright ? "Copyright" : "Dedication"}
                      </h4>
                      {book.settings.design.showCopyright ? (
                        <>
                          <p className="mt-2 text-[11px] leading-5">{book.settings.design.copyrightText}</p>
                          <p className="mt-3 text-[10px] text-slate-500">
                            First edition · {new Date().getFullYear()}
                          </p>
                        </>
                      ) : null}
                      {book.settings.design.dedication.trim() ? (
                        <p className="mt-6 text-[12px] italic leading-6 text-slate-700">
                          {book.settings.design.dedication}
                        </p>
                      ) : null}
                    </div>
                  ) : previewEntry?.kind === "contents" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        Contents
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">Contents</h4>
                      <ul className="mt-3 space-y-1.5 text-[11px]">
                        {tocRows.map((row, index) => (
                          <li
                            key={`${row.label}-${index}`}
                            className={`flex items-baseline gap-2 ${row.level ? "pl-5" : ""}`}
                          >
                            <span className={row.level ? "text-slate-700" : "font-semibold text-slate-900"}>
                              {row.label}
                            </span>
                            <span className="mb-0.5 h-px flex-1 border-b border-dotted border-slate-300" />
                            {row.page ? <span className="text-[10px] text-slate-500">{row.page}</span> : null}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-3 text-[10px] italic text-slate-500">
                        Page numbers are the register page numbers printed in the footer of each register page.
                      </p>
                    </div>
                  ) : previewEntry?.kind === "cast-cards" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        The cast
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">The cast</h4>
                      <p className="mt-1 text-[10px] italic text-slate-500">
                        Four people. One long register. Every card is a face to keep in mind.
                      </p>
                      <div className="mt-4 space-y-4">
                        {castList.map((person, index) => {
                          const portrait = castPortraits[index] ?? "";
                          const initials = person.name
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part) => part.charAt(0).toUpperCase())
                            .join("");
                          return (
                            <div key={`${person.name}-${index}`}>
                              <div className="flex gap-3">
                                <div
                                  className="flex h-[104px] w-[84px] shrink-0 items-center justify-center overflow-hidden border-2"
                                  style={{ borderColor: coverAccent, backgroundColor: "#f8f4ec" }}
                                >
                                  {portrait ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={portrait}
                                      alt={person.name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-2xl font-semibold" style={{ color: coverAccent }}>
                                      {initials}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p
                                    className="text-[8px] font-semibold tracking-[0.14em] uppercase"
                                    style={{ color: coverAccent }}
                                  >
                                    {person.role}
                                  </p>
                                  <p className="mt-1 text-[15px] font-semibold text-slate-900">{person.name}</p>
                                  <div className="my-2 h-px w-14" style={{ backgroundColor: coverAccent }} />
                                  <p className="text-[11px] leading-5 text-slate-700">{person.bio}</p>
                                </div>
                              </div>
                              <div className="mt-3 h-px bg-amber-900/10" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : previewEntry?.kind === "how-to" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        The rules
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">How to solve</h4>
                      <p className="mt-2 text-[11px] leading-5">
                        {book.settings.design.introduction.trim() || book.description}
                      </p>
                      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[11px] leading-5">
                        {howToSteps(
                          massMysteryNoun(book.settings.mystery),
                          book.settings.useSurnames,
                          massThemeInfo(book.settings.theme)
                        ).map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                      <p className="mt-3 text-[10px] font-semibold tracking-[0.08em] text-slate-500 uppercase">
                        Reference notes
                      </p>
                      <div className="mt-1 space-y-1 text-[10px] leading-4 text-slate-600">
                        <p>US presidents' first names: {MASS_ELIMINATION_REFERENCES.presidents.join(", ")}.</p>
                        <p>The Beatles: {MASS_ELIMINATION_REFERENCES.beatles.join(", ")}.</p>
                        <p>The Kardashian family: {MASS_ELIMINATION_REFERENCES.kardashians.join(", ")}.</p>
                        <p className="italic">
                          A repeated name can appear more than once in the register. Each printed entry is a
                          separate candidate.
                        </p>
                      </div>
                      <p className="mt-4 text-[10px] text-slate-500">Answer box</p>
                      <div className="mt-1 h-px bg-amber-900/25" />
                    </div>
                  ) : previewEntry?.kind === "worked-example" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        A worked example
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">A worked example</h4>
                      <p className="mt-2 text-[11px] leading-5 text-slate-600">{WORKED_EXAMPLE.intro}</p>
                      <div className="mt-3 rounded-lg border border-amber-900/10 bg-white/60 px-3 py-2.5">
                        <p className="text-[8px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                          {WORKED_EXAMPLE.caption}
                        </p>
                        <p className="mt-1.5 text-[13px] tracking-wide text-slate-800">
                          {WORKED_EXAMPLE.names.join("   ")}
                        </p>
                        <p className="mt-1 text-[9px] text-slate-400">{WORKED_EXAMPLE.note}</p>
                      </div>
                      <div className="mt-3 space-y-2">
                        {WORKED_EXAMPLE.steps.map(([question, result]) => (
                          <div key={question}>
                            <p className="text-[11px] font-semibold text-slate-900">{question}</p>
                            <p className="pl-4 text-[10px] text-slate-600">{result}</p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-3 border-t border-amber-900/10 pt-2 text-[12px] italic text-slate-900">
                        {WORKED_EXAMPLE.answer}
                      </p>
                      <p className="mt-2 text-[10px] text-slate-500">{WORKED_EXAMPLE.closing}</p>
                    </div>
                  ) : previewEntry?.kind === "clues-title" ? (
                    <div className="py-4 text-center text-slate-900">
                      <div
                        className="mx-auto w-full max-w-[300px] border px-6 py-10"
                        style={{ borderColor: coverAccent }}
                      >
                        <div className="flex items-center justify-center gap-3">
                          <span className="h-px w-10" style={{ backgroundColor: coverAccent }} />
                          <span className="text-[10px] font-semibold tracking-[0.2em]">THE</span>
                          <span className="h-px w-10" style={{ backgroundColor: coverAccent }} />
                        </div>
                        <p className="mt-3 text-4xl font-black tracking-tight">CLUES</p>
                        <div className="mt-3 flex items-center justify-center gap-2">
                          <span className="h-px w-16" style={{ backgroundColor: coverAccent }} />
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: coverAccent }}
                          />
                          <span className="h-px w-16" style={{ backgroundColor: coverAccent }} />
                        </div>
                        <svg
                          viewBox="0 0 120 120"
                          className="mx-auto mt-8 h-24 w-24"
                          fill="none"
                          stroke="#2a2722"
                          strokeWidth="3"
                        >
                          <circle cx="50" cy="50" r="28" />
                          <circle cx="50" cy="50" r="23" strokeWidth="1" />
                          <line x1="70" y1="70" x2="96" y2="96" strokeWidth="8" />
                        </svg>
                      </div>
                      <p className="mt-3 text-[10px] text-slate-500">
                        Section title page before the questions.
                      </p>
                    </div>
                  ) : previewEntry?.kind === "questions" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        The questions
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.cluesHeading || "The questions"}
                      </h4>
                      <p className="mt-2 text-[11px] leading-5 text-slate-600">
                        {book.settings.design.cluesIntro}
                      </p>
                      <ol className="mt-4 space-y-3 text-[11px] leading-5">
                        {book.clues.map((clue) => {
                          const { lead, rest } = clueLead(clue.text);
                          return (
                            <li key={clue.number} className="border-b border-amber-900/10 pb-3">
                              <div className="flex gap-3">
                                <span
                                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-semibold"
                                  style={{ borderColor: coverAccent, color: coverAccent }}
                                >
                                  {clue.number}
                                </span>
                                <span className="flex-1">
                                  {lead ? (
                                    <span className="font-semibold text-slate-900">{lead} </span>
                                  ) : null}
                                  <span className="text-slate-700">{rest}</span>
                                  {book.settings.design.showClueTypes ? (
                                    <span className="mt-1 block text-[9px] tracking-wide text-slate-400 uppercase">
                                      {clue.kind}
                                    </span>
                                  ) : null}
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                      <p className="mt-3 text-[10px] italic text-slate-500">
                        {book.clues.length} questions. Every question is true for the{" "}
                        {massMysteryNoun(book.settings.mystery)}.
                      </p>
                    </div>
                  ) : previewEntry?.kind === "evidence-cards" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        Evidence cards
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">Evidence cards</h4>
                      <p className="mt-1 text-[11px] leading-5 text-slate-500">
                        Take one card at a time. Apply the rule, cross off every name that fails it, then tick
                        the card.
                      </p>
                      <div className="mt-4 space-y-4">
                        {book.clues.map((clue, index) => {
                          const number = String(index + 1).padStart(2, "0");
                          const rows = evidenceRows(book, clue.number);
                          return (
                            <div key={clue.number} className="border" style={{ borderColor: coverAccent }}>
                              <div
                                className="flex items-center justify-between px-2 py-1 text-[8px] font-semibold tracking-[0.12em] text-white uppercase"
                                style={{ backgroundColor: coverAccent }}
                              >
                                <span>Evidence card {number}</span>
                                <span className="opacity-80">Apply to the register</span>
                              </div>
                              <div className="px-2.5 py-2">
                                <p className="line-clamp-2 text-[15px] font-semibold leading-5 text-slate-900">
                                  {cardTitles[clue.number] ?? clue.kind}
                                </p>
                                <p
                                  className="mt-2 text-[8px] font-semibold tracking-[0.12em] uppercase"
                                  style={{ color: coverAccent }}
                                >
                                  The rule
                                </p>
                                <p className="mt-0.5 text-[10.5px] leading-4 text-slate-700">{clue.text}</p>
                                <table className="mt-2 w-full table-fixed border-collapse text-left text-[9.5px]">
                                  <colgroup>
                                    <col style={{ width: "14%" }} />
                                    <col style={{ width: "18%" }} />
                                    <col style={{ width: "12%" }} />
                                    <col style={{ width: "56%" }} />
                                  </colgroup>
                                  <thead>
                                    <tr className="bg-[#ece7dd] text-[7.5px] tracking-wide text-slate-500 uppercase">
                                      <th className="py-1 pl-1 font-semibold">Entry</th>
                                      <th className="font-semibold">Chapter</th>
                                      <th className="font-semibold">Page</th>
                                      <th className="font-semibold">Name</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {rows.map((row) => (
                                      <tr key={row.entry} className="border-b border-amber-900/10">
                                        <td className="py-1 pl-1">{row.entry}</td>
                                        <td>{row.chapter}</td>
                                        <td>{row.page}</td>
                                        <td className="truncate pr-1" title={row.name}>
                                          {row.name}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                                <div className="mt-2 flex items-center gap-2 text-[9.5px] text-slate-600">
                                  <span className="inline-block h-3 w-3 border border-slate-700" />
                                  Card {number} complete
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : previewEntry?.kind === "side-case" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        {previewEntry.puzzle.label}
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {previewEntry.puzzle.title}
                      </h4>
                      <p className="mt-2 text-[11px] leading-5 text-slate-600">
                        {previewEntry.puzzle.intro}
                      </p>
                      <div className="mt-3 space-y-3">
                        {previewEntry.puzzle.sections.map((section, sectionIndex) => {
                          const heading = section.kind === "note" ? undefined : section.heading;
                          return (
                            <div key={sectionIndex}>
                              {heading ? (
                                <p
                                  className="text-[8px] font-semibold tracking-[0.12em] uppercase"
                                  style={{ color: coverAccent }}
                                >
                                  {heading}
                                </p>
                              ) : null}
                              {section.kind === "note" ? (
                                <p className="text-[10px] italic leading-4 text-slate-500">{section.text}</p>
                              ) : null}
                              {section.kind === "text" ? (
                                <div className="mt-1 space-y-1">
                                  {section.lines.map((line, lineIndex) => (
                                    <p
                                      key={lineIndex}
                                      className={`text-[10.5px] leading-4 ${
                                        section.italic ? "italic text-slate-500" : "text-slate-700"
                                      }`}
                                    >
                                      {line}
                                    </p>
                                  ))}
                                </div>
                              ) : null}
                              {section.kind === "grid" ? (
                                <table className="mx-auto mt-1 border-collapse font-mono text-[11px]">
                                  <tbody>
                                    {section.letters.map((row, rowIndex) => (
                                      <tr key={rowIndex}>
                                        {row.map((letter, colIndex) => (
                                          <td
                                            key={colIndex}
                                            className="h-6 w-6 border border-amber-900/15 text-center align-middle"
                                          >
                                            {letter}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              ) : null}
                              {section.kind === "list" ? (
                                <div
                                  className={`mt-1 gap-x-3 gap-y-1 text-[10.5px] leading-4 text-slate-700 ${
                                    section.mono ? "font-mono" : ""
                                  }`}
                                  style={{
                                    display: "grid",
                                    gridTemplateColumns: `repeat(${section.columns ?? 1}, minmax(0, 1fr))`,
                                  }}
                                >
                                  {section.items.map((item, itemIndex) => (
                                    <span key={itemIndex} className="break-words">
                                      {item}
                                    </span>
                                  ))}
                                </div>
                              ) : null}
                              {section.kind === "table" ? (
                                <table className="mt-1 w-full table-fixed border-collapse text-[9.5px]">
                                  {section.widths ? (
                                    <colgroup>
                                      {section.widths.map((width, widthIndex) => (
                                        <col key={widthIndex} style={{ width: `${width * 100}%` }} />
                                      ))}
                                    </colgroup>
                                  ) : null}
                                  <thead>
                                    <tr className="bg-[#ece7dd] text-[7.5px] tracking-wide text-slate-500 uppercase">
                                      {section.head.map((label, index) => (
                                        <th
                                          key={index}
                                          className={`py-1 pr-1 text-left font-semibold ${
                                            index === 0 ? "pl-1" : "pl-1.5"
                                          }`}
                                        >
                                          {label}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {section.rows.map((row, rowIndex) => (
                                      <tr key={rowIndex} className="border-b border-amber-900/10">
                                        {row.map((cell, cellIndex) => (
                                          <td
                                            key={cellIndex}
                                            className={`break-words py-1 pr-1 ${
                                              cellIndex === 0
                                                ? "font-semibold text-slate-900"
                                                : "text-slate-700"
                                            }`}
                                            title={cell}
                                          >
                                            {cell}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              ) : null}
                              {section.kind === "lines" ? (
                                <div className="mt-1 space-y-2">
                                  {section.items.map((label, labelIndex) => (
                                    <div
                                      key={labelIndex}
                                      className="flex items-end gap-2 text-[10px] text-slate-500"
                                    >
                                      <span>{label}</span>
                                      <span className="flex-1 border-b border-amber-900/20" />
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-3 border px-3 py-2" style={{ borderColor: coverAccent }}>
                        <p
                          className="text-[8px] font-semibold tracking-[0.12em] uppercase"
                          style={{ color: coverAccent }}
                        >
                          Reward
                        </p>
                        <p className="mt-1 text-[10px] leading-4 text-slate-600">
                          One true fact about the answer waits in the answer key, under Side cases. Solve
                          this case first.
                        </p>
                      </div>
                    </div>
                  ) : previewEntry?.kind === "register" ? (
                    <>
                      {previewStory ? (
                        <div
                          className={`mb-3 rounded-lg border px-3 py-2 ${
                            previewStoryFits
                              ? "border-amber-900/10 bg-white/40"
                              : "border-dashed border-slate-300 bg-slate-50"
                          }`}
                        >
                          {!previewStoryFits ? (
                            <p className="mb-1 text-[9px] font-semibold tracking-[0.08em] text-slate-500 uppercase">
                              Not printed in the PDF - this opener is too full
                            </p>
                          ) : null}
                          <p
                            className={`text-center text-[11px] italic leading-5 ${
                              previewStoryFits ? "text-slate-600" : "text-slate-400"
                            }`}
                          >
                            {previewStory}
                          </p>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between gap-3 text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        <span>Page {String(previewPageData?.pageNumber ?? 1).padStart(2, "0")}</span>
                        <span>
                          Chapter {previewPageData?.chapterNumber ?? 1} · facing page{" "}
                          {previewPageData?.facingPage ?? 2}
                        </span>
                      </div>
                      <div className="my-2 h-px bg-amber-900/10" />
                      <p className="text-[12px] leading-6 break-words text-slate-800">
                        {(previewPageData?.candidates ?? []).map(entryLabel).join(" ")}
                      </p>
                      {book.settings.design.showRegisterPageExtras ? (
                        <div
                          className="mt-4 rounded-md border bg-[#fcf9f2] px-3 py-2.5"
                          style={{ borderColor: coverAccent }}
                        >
                          <p
                            className="text-[9px] font-semibold tracking-wide uppercase"
                            style={{ color: coverAccent }}
                          >
                            {book.settings.design.pageNoteHeading || "Page notes"}
                          </p>
                          <div
                            className="mt-1 h-px"
                            style={{ backgroundColor: coverAccent, opacity: 0.45 }}
                          />
                          {book.settings.design.pageNoteText.trim() ? (
                            <p className="mt-1 text-[11px] leading-5 text-slate-600">
                              {book.settings.design.pageNoteText}
                            </p>
                          ) : null}
                          <div className="mt-2 space-y-2.5">
                            {Array.from({
                              length: Math.max(0, Math.min(4, book.settings.design.pageNoteLines)),
                            }).map((_, index) => (
                              <div key={index} className="h-px bg-amber-900/15" />
                            ))}
                          </div>
                        </div>
                      ) : null}
                      <p className="mt-4 text-right text-[10px] text-slate-400">
                        Page {previewPageData?.pageNumber ?? 1}
                      </p>
                    </>
                  ) : previewEntry?.kind === "case-file" && caseFileInfo ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        Case file
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.caseFileHeading || "The case file"}
                      </h4>
                      <p className="mt-2 text-[12px] leading-6">
                        {fillCaseText(book, book.settings.design.caseFileText)}
                      </p>
                      <dl className="mt-4 grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-1.5 border-t border-amber-900/10 pt-3 text-[11px]">
                        <dt className="font-semibold tracking-wide text-amber-800 uppercase">Victim</dt>
                        <dd>{caseFileInfo.victim}</dd>
                        <dt className="font-semibold tracking-wide text-amber-800 uppercase">Scene</dt>
                        <dd>{caseFileInfo.place}</dd>
                        <dt className="font-semibold tracking-wide text-amber-800 uppercase">Found</dt>
                        <dd>{caseFileInfo.date}</dd>
                        <dt className="font-semibold tracking-wide text-amber-800 uppercase">Case no.</dt>
                        <dd>{caseFileInfo.caseNumber}</dd>
                      </dl>
                      <p className="mt-4 text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        Cast of characters
                      </p>
                      <ul className="mt-1.5 space-y-1 text-[11px] leading-5">
                        <li>
                          <span className="font-semibold">{caseFileInfo.detective}</span> — Lead investigator.
                          Wrote down every name.
                        </li>
                        <li>
                          <span className="font-semibold">{caseFileInfo.witnesses[0]}</span> — Booked the room
                          next door.
                        </li>
                        <li>
                          <span className="font-semibold">{caseFileInfo.witnesses[1]}</span> — Heard the argument
                          just after midnight.
                        </li>
                        <li>
                          <span className="font-semibold">{caseFileInfo.witnesses[2]}</span> — Found the door open
                          at dawn.
                        </li>
                      </ul>
                      <p className="mt-3 text-[10px] italic text-slate-500">
                        Every name in the cast also appears in the register.
                      </p>
                    </div>
                  ) : previewEntry?.kind === "challenge" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        Your turn
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.challengeHeading || "Challenge to the reader"}
                      </h4>
                      <p className="mt-2 text-[12px] leading-6">{book.settings.design.challengeText}</p>
                      <div className="mt-5 space-y-5">
                        {["The answer is", "Printed on page", "Chapter"].map((label) => (
                          <div key={label} className="flex items-end gap-3 text-[11px]">
                            <span className="w-28 shrink-0 italic text-slate-700">{label}</span>
                            <span className="h-px flex-1 bg-amber-900/25" />
                          </div>
                        ))}
                      </div>
                      <p className="mt-5 text-[10px] italic text-slate-500">
                        The answer key starts on the next page.
                      </p>
                    </div>
                  ) : previewEntry?.kind === "answer" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        The solution
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.answerKeyHeading || "Answer key"}
                      </h4>
                      <p className="mt-3 text-[11px] italic text-slate-600">
                        The {massMysteryNoun(book.settings.mystery)} is
                      </p>
                      <p className="text-2xl font-semibold text-slate-900">{answerLabel}</p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        Page {previewAnswer?.pageNumber ?? "?"}
                        {previewAnswerChapter
                          ? ` · Chapter ${previewAnswerChapter.number}: ${previewAnswerChapter.title}`
                          : ""}
                      </p>
                      <p className="mt-2 text-[10px] italic text-slate-500">
                        {book.clues.length} questions leave exactly one name standing.
                      </p>
                      {book.settings.design.sideCases ? (
                        <div className="mt-3 border-t border-amber-900/10 pt-3">
                          <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                            Side cases
                          </p>
                          {sideCases.map((puzzle) => (
                            <div key={puzzle.id} className="mt-2">
                              <p className="text-[10px] font-semibold text-slate-900">
                                {puzzle.label}. {puzzle.title}
                              </p>
                              {puzzle.answer.map((line) => (
                                <p key={line} className="text-[10px] leading-4 text-slate-600">
                                  {line}
                                </p>
                              ))}
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {book.settings.design.showAudit ? (
                        <div className="mt-4 border-t border-amber-900/10 pt-3">
                          <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                            Question audit
                          </p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            Rule-out counts are measured against the full register.
                          </p>
                          <ul className="mt-2 space-y-1 text-[10px] leading-4 text-slate-600">
                            {book.clues.map((clue) => (
                              <li key={clue.number} className="flex gap-2">
                                <span className="w-5 shrink-0 font-semibold text-amber-800">
                                  {clue.number}.
                                </span>
                                <span className="flex-1">{clue.text}</span>
                                <span className="shrink-0 text-slate-400">
                                  {clue.ruleOutCount.toLocaleString()} out
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : previewEntry?.kind === "epilogue" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        After the case
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.epilogueHeading || "Epilogue"}
                      </h4>
                      <p className="mt-2 text-[12px] leading-6">
                        {book.settings.design.epilogueText
                          .replace(/\{name\}/g, answerLabel)
                          .replace(/\{noun\}/g, massMysteryNoun(book.settings.mystery))
                          .replace(/\{place\}/g, epiloguePlace)}
                      </p>
                      <p className="mt-4 border-t border-amber-900/10 pt-3 text-[10px] italic text-slate-500">
                        Case file closed.
                      </p>
                    </div>
                  ) : previewEntry?.kind === "notes" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        Notes
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.notesHeading || "Notes"}
                      </h4>
                      <div className="mt-5 space-y-4">
                        {Array.from({ length: 20 }).map((_, index) => (
                          <div key={index} className="h-px bg-amber-900/15" />
                        ))}
                      </div>
                    </div>
                  ) : previewEntry?.kind === "back" ? (
                    <div className="text-slate-800">
                      <p className="text-[9px] font-semibold tracking-[0.1em] text-amber-800 uppercase">
                        Afterword
                      </p>
                      <h4 className="mt-1 text-lg font-semibold text-slate-900">
                        {book.settings.design.backMatterHeading || "About the book"}
                      </h4>
                      <p className="mt-2 text-[11px] leading-5">{book.settings.design.backMatterText}</p>
                      <p className="mt-4 border-t border-amber-900/10 pt-3 text-[10px] text-slate-500">
                        Generated by TryTools · {book.author || "TryTools Press"}
                      </p>
                    </div>
                  ) : null}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">
                  The preview now follows the whole book: cover, copyright, contents, case file, rules, worked
                  example, questions, register, challenge, answer key, epilogue, notes and about the book. The PDF
                  sets the final type. A story scene prints on a chapter opener only when the page has room; a
                  scene marked "Not printed in the PDF" is left out of the export.
                </p>
              </div>

              {answerVisible ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] leading-6 text-emerald-900">
                  <strong>The {massMysteryNoun(book.settings.mystery)} is {answerLabel}.</strong>{" "}
                  {(() => {
                    const answer = book.candidates.find((candidate) => candidate.id === book.answerId);
                    const chapter = book.chapters.find((item) => item.number === answer?.chapterNumber);
                    return `Page ${answer?.pageNumber ?? "?"}${chapter ? `, Chapter ${chapter.number}: ${chapter.title}` : ""}.`;
                  })()}
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>

      {book ? (
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                The questions
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">
                {book.clues.length} questions, one answer
              </h3>
              <p className="mt-1 text-[12px] text-slate-500">
                All questions are true for the {massMysteryNoun(book.settings.mystery)}. The answer is kept out of this list.
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
              <Layers3 className="h-3.5 w-3.5" />
              {book.pages.length} virtual pages
            </div>
          </div>

          <div className="mt-4 grid gap-2.5 lg:grid-cols-2">
            {book.clues.map((clue) => (
              <div key={clue.number} className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-700">{String(clue.number).padStart(2, "0")}</span>
                  <span className="truncate text-[9px] font-semibold tracking-wide text-slate-400 uppercase">
                    {clue.kind}
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] leading-5 text-slate-700">{clue.text}</p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[11px] leading-5 text-slate-400">
            The PDF prints the full register in page order, the questions, a separate answer key and the rule-out
            audit. Everything is generated locally in your browser.
          </p>
        </div>
      ) : null}

      {book && listing ? (
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                Amazon listing kit
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">Copy for your KDP page</h3>
              <p className="mt-1 text-[12px] text-slate-500">
                Title, subtitle, description and 7 backend keywords, built from this book. Copy a block, or
                download the whole kit as a text file.
              </p>
            </div>
            <button type="button" className="btn-secondary" onClick={downloadListing}>
              <Download className="h-4 w-4" /> Download .txt
            </button>
          </div>
          {listingNotice ? (
            <p className="mt-2 text-[11px] font-medium text-emerald-700">{listingNotice}</p>
          ) : null}

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {listingBlock("Title", listing.title)}
            {listingBlock("Subtitle", listing.subtitle)}
            {listingBlock("Description", listing.description)}
            {listingBlock("Description (HTML)", listing.descriptionHtml, true)}
            <div className="lg:col-span-2">
              {listingBlock(
                "Backend keywords (7)",
                listing.keywords.map((keyword, index) => `${index + 1}. ${keyword}`).join("\n")
              )}
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            KDP gives you 7 keyword slots of up to 50 characters each. The HTML block uses tags Amazon accepts.
          </p>
        </div>
      ) : null}
    </div>
  );
}
