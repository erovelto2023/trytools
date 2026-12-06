"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  KeyRound,
  Layers,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import {
  emptyBookSettings,
  generateBook,
  moveChapter,
  regenerateChapter,
  regenerateSection,
  revalidateBook,
} from "@/lib/deduction/book";
import { datasetSummary, datasetTemplate, validateDatasetCsv, type DatasetValidationResult } from "@/lib/deduction/datasets";
import { attributeCode, difficultyLabel, sectionAnswer } from "@/lib/deduction/engine";
import { bookMarkdown, candidateCsv, downloadDeductionBookPdf, slug, trimSize } from "@/lib/deduction/pdf";
import { BOOK_THEMES, CATEGORY_LIBRARY, ENTITY_SCHEMAS } from "@/lib/deduction/templates";
import type {
  BookSettings,
  DeductionBook,
  DeductionChapter,
  DeductionSection,
  EntityKind,
  GenerationProgress,
  QualityCheck,
  SavedDataset,
  TrimSizeId,
} from "@/lib/deduction/types";
import { ErrorNote, Hint, Input, Select, Stat, TextArea, Toggle } from "./ui";

type View = "setup" | "book";
type Tab = "build" | "investigate" | "quality" | "export" | "saved";
type SavedSetup = { id: string; title: string; updatedAt: string; settings: BookSettings };

const STORAGE_KEY = "trytools-deduction-projects";
const DATASET_STORAGE_KEY = "trytools-deduction-datasets";

type Preset = {
  id: string;
  themeId: string;
  label: string;
  title: string;
  subtitle: string;
  description: string;
  chapters?: number;
  sectionsPerChapter?: number;
  pageStyle?: "illustrated" | "roster";
};

const PRINT_PRESETS = [
  { value: "digital", label: "Digital — use the selected trim size" },
  { value: "kdp-6x9", label: "Amazon KDP — 6 × 9 in" },
];

const PRINT_BORDERS = [
  { value: "none", label: "No border" },
  { value: "hairline", label: "Single hairline" },
  { value: "double", label: "Double rule" },
];

const INVESTIGATION_GROUPS: { entity: EntityKind; label: string }[] = [
  { entity: "person", label: "People & identity" },
  { entity: "object", label: "Objects & evidence" },
  { entity: "location", label: "Places & locations" },
  { entity: "animal", label: "Animals & nature" },
  { entity: "word", label: "Words & codes" },
  { entity: "number", label: "Numbers & sequences" },
  { entity: "food", label: "Food & ingredients" },
];

const PRESETS: Preset[] = [
  {
    id: "detective",
    themeId: "murder",
    label: "Detective case book",
    title: "The Case at Blackwood Manor",
    subtitle: "Five linked investigations. One thousand candidates. One verified answer key.",
    description:
      "A single detective case book: find the killer, the victim, the weapon, the accomplice and the crime scene. Every investigation contains a thousand candidates, ten verified clues and a private answer key.",
    chapters: 1,
    sectionsPerChapter: 5,
    pageStyle: "illustrated",
  },
  {
    id: "single",
    themeId: "murder",
    label: "Single puzzle",
    title: "A Detective Puzzle",
    subtitle: "One investigation. One thousand candidates. One verified answer.",
    description:
      "A single stand-alone detective puzzle with a searchable candidate roster, ten verified clues and a private answer key. Generate it, inspect the elimination proof and export a one-puzzle book or answer sheet.",
    chapters: 1,
    sectionsPerChapter: 1,
    pageStyle: "illustrated",
  },
  {
    id: "murder",
    themeId: "murder",
    label: "Murder mystery",
    title: "The Ultimate Murder Mystery Challenge",
    subtitle: "Five chapters. Twenty-five investigations. One thousand suspects at a time.",
    description:
      "Five chapters of five linked investigations. Every section contains a thousand candidates, ten verified clues and a private answer key.",
  },
  {
    id: "animal",
    themeId: "animal",
    label: "Animal detective",
    title: "The Great Animal Detective Challenge",
    subtitle: "A vanished creature, five trails and a sanctuary full of decoys.",
    description:
      "Use the same deduction engine to track a missing animal through species, habitat, food-source, missing-species and trait investigations.",
  },
  {
    id: "treasure",
    themeId: "treasure",
    label: "Treasure hunter",
    title: "The Lost Treasure Archive",
    subtitle: "Five trails through a vault of convincing fakes.",
    description:
      "Follow a lost treasure through object, location, artifact, vehicle and historical-figure investigations, with a verified key for every section.",
  },
];

const TABS: { id: Tab; label: string; icon: typeof BookOpen }[] = [
  { id: "build", label: "Book build", icon: Layers },
  { id: "investigate", label: "Investigate", icon: Search },
  { id: "quality", label: "Quality control", icon: ShieldCheck },
  { id: "export", label: "Export", icon: Download },
  { id: "saved", label: "Saved projects", icon: FolderOpen },
];

function updateSetting<K extends keyof BookSettings>(settings: BookSettings, key: K, value: BookSettings[K]): BookSettings {
  return { ...settings, [key]: value };
}

function candidateCode(section: DeductionSection, candidate: { attributes: Record<string, string> }): string {
  return section.attributes
    .map((attribute) => {
      const index = attribute.values.indexOf(candidate.attributes[attribute.key]);
      return index >= 0 ? attributeCode(index) : "?";
    })
    .join(" ");
}

function downloadText(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function QualityRow({ check }: { check: QualityCheck }) {
  return (
    <div className="flex items-start gap-2 text-[12px] leading-5">
      {check.passed ? (
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
      ) : (
        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
      )}
      <span className={check.passed ? "text-slate-600" : "text-rose-700"}>
        {check.label}
        {check.detail ? <span className="text-slate-400"> · {check.detail}</span> : null}
      </span>
    </div>
  );
}

export default function MassDeductionMaker({ initialPreset }: { initialPreset?: string } = {}) {
  const [settings, setSettings] = useState<BookSettings>(() => emptyBookSettings());
  const presetApplied = useRef(false);
  const [book, setBook] = useState<DeductionBook | null>(null);
  const [view, setView] = useState<View>("setup");
  const [tab, setTab] = useState<Tab>("build");
  const [chapterIndex, setChapterIndex] = useState(0);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [notice, setNotice] = useState("");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [projects, setProjects] = useState<SavedSetup[]>([]);
  const [datasets, setDatasets] = useState<SavedDataset[]>([]);
  const [datasetEntity, setDatasetEntity] = useState<EntityKind>("person");
  const [datasetName, setDatasetName] = useState("");
  const [datasetCsvText, setDatasetCsvText] = useState("");
  const [datasetDraft, setDatasetDraft] = useState<DatasetValidationResult | null>(null);
  const [filter, setFilter] = useState("");
  const [editingClue, setEditingClue] = useState<{ sectionId: string; number: number; text: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setProjects(JSON.parse(raw) as SavedSetup[]);
      const savedDatasets = localStorage.getItem(DATASET_STORAGE_KEY);
      if (savedDatasets) {
        const parsed = JSON.parse(savedDatasets) as SavedDataset[];
        if (Array.isArray(parsed)) setDatasets(parsed.filter((dataset) => dataset && Array.isArray(dataset.rows) && Array.isArray(dataset.columns)));
      }
    } catch {
      // Saved setups and datasets are a convenience, not a requirement.
    }
  }, []);

  const chapter = book?.chapters[chapterIndex];
  const section = chapter?.sections[sectionIndex];
  const answer = section ? sectionAnswer(section) : null;
  const theme = BOOK_THEMES.find((item) => item.id === settings.themeId);
  const trim = trimSize(settings.trim);
  const printLabel = settings.printPreset === "kdp-6x9" ? "Amazon KDP 6 × 9 in" : trim.label;
  const selectedCategoryIds = settings.categoryIds?.length ? settings.categoryIds : theme?.categoryIds ?? [];

  const libraryGroups = useMemo(() => {
    const query = libraryQuery.trim().toLowerCase();
    return INVESTIGATION_GROUPS.map((group) => {
      const items = CATEGORY_LIBRARY.filter((item) => {
        if (item.entity !== group.entity) return false;
        if (!query) return true;
        return `${item.name} ${item.description} ${item.entity} ${group.label}`.toLowerCase().includes(query);
      });
      return { ...group, items };
    }).filter((group) => group.items.length > 0);
  }, [libraryQuery]);
  const filteredLibraryCount = libraryGroups.reduce((total, group) => total + group.items.length, 0);

  const filteredCandidates = useMemo(() => {
    if (!section) return [];
    const query = filter.trim().toLowerCase();
    return query
      ? section.candidates.filter((candidate) => candidate.name.toLowerCase().includes(query))
      : section.candidates;
  }, [section, filter]);

  function selectChapter(index: number) {
    setChapterIndex(index);
    setSectionIndex(0);
    setRevealed(false);
    setFilter("");
  }

  function selectSection(index: number) {
    setSectionIndex(index);
    setRevealed(false);
    setFilter("");
  }

  async function generate(nextSettings: BookSettings) {
    setGenerating(true);
    setError("");
    setNotice("");
    setProgress({ completed: 0, total: Math.max(1, nextSettings.chapters * nextSettings.sectionsPerChapter), message: "Preparing the candidate records..." });
    await new Promise((resolve) => setTimeout(resolve, 40));
    try {
      const generated = await generateBook(nextSettings, datasets, setProgress);
      setBook(generated);
      setSettings(generated.settings);
      setView("book");
      setChapterIndex(0);
      setSectionIndex(0);
      setRevealed(false);
      setTab("build");
      setProgress({ completed: generated.quality.totals.sections, total: generated.quality.totals.sections, message: "Every section verified" });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The book could not be generated. Try a smaller candidate count.");
      setProgress(null);
    } finally {
      setGenerating(false);
    }
  }

  function applyPreset(preset: Preset) {
    const chapters = preset.chapters ?? 5;
    const sectionsPerChapter = preset.sectionsPerChapter ?? 5;
    const presetTheme = BOOK_THEMES.find((item) => item.id === preset.themeId);
    const categoryIds = sectionsPerChapter === 1 ? presetTheme?.categoryIds.slice(0, 1) : undefined;
    setSettings((current) => ({
      ...current,
      themeId: preset.themeId,
      categoryIds,
      datasetByCategory: undefined,
      title: preset.title,
      subtitle: preset.subtitle,
      description: preset.description,
      chapters,
      sectionsPerChapter,
      pageStyle: preset.pageStyle ?? "roster",
      candidatesPerSection: 1000,
      clueCount: 10,
      difficulty: "medium",
    }));
    setNotice(`${preset.label} preset loaded. Generate the book to verify all ${chapters * sectionsPerChapter} sections.`);
    setView("setup");
  }

  useEffect(() => {
    if (!initialPreset || presetApplied.current) return;
    const preset = PRESETS.find((item) => item.id === initialPreset);
    if (!preset) return;
    presetApplied.current = true;
    applyPreset(preset);
    // Presets are applied once on open; settings remain editable afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPreset]);

  function saveProject() {
    const source = book?.settings ?? settings;
    const entry: SavedSetup = {
      id: book?.id ?? `setup-${source.seed}`,
      title: book?.title ?? source.title,
      updatedAt: new Date().toISOString(),
      settings: { ...source },
    };
    const next = [entry, ...projects.filter((project) => project.id !== entry.id)].slice(0, 12);
    setProjects(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setNotice("Project setup saved. Opening it rebuilds the same verified book.");
    } catch {
      setNotice("The browser could not save this project. Use Project JSON instead.");
    }
  }

  function deleteProject(id: string) {
    const next = projects.filter((project) => project.id !== id);
    setProjects(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Best effort only.
    }
  }

  function openProject(project: SavedSetup) {
    setSettings(project.settings);
    void generate(project.settings);
  }

  function persistDatasets(next: SavedDataset[]): boolean {
    try {
      localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }

  async function readDatasetFile(file: File) {
    setError("");
    try {
      const text = await file.text();
      setDatasetCsvText(text);
      const result = validateDatasetCsv(text, {
        entity: datasetEntity,
        name: datasetName.trim() || file.name.replace(/\.[^.]+$/, ""),
        sourceName: file.name,
      });
      setDatasetDraft(result);
    } catch {
      setError("That file could not be read as a CSV.");
    }
  }

  function validatePastedDataset() {
    setError("");
    if (!datasetCsvText.trim()) {
      setDatasetDraft(null);
      setError("Paste a CSV or choose a file first.");
      return;
    }
    setDatasetDraft(
      validateDatasetCsv(datasetCsvText, {
        entity: datasetEntity,
        name: datasetName.trim() || "Pasted dataset",
      })
    );
  }

  function saveDatasetDraft() {
    if (!datasetDraft?.dataset) return;
    const next = [datasetDraft.dataset, ...datasets].slice(0, 20);
    const persisted = persistDatasets(next);
    setDatasets(next);
    setDatasetDraft(null);
    setDatasetCsvText("");
    setDatasetName("");
    setNotice(
      persisted
        ? `Dataset “${datasetDraft.dataset.name}” saved with ${datasetDraft.dataset.rows.length.toLocaleString()} validated candidates.`
        : "The dataset is available for this session, but the browser could not store it. Keep the CSV file as a backup."
    );
  }

  function deleteDataset(id: string) {
    const next = datasets.filter((dataset) => dataset.id !== id);
    const persisted = persistDatasets(next);
    setDatasets(next);
    setSettings((current) => {
      const map = { ...(current.datasetByCategory ?? {}) };
      Object.keys(map).forEach((categoryId) => {
        if (map[categoryId] === id) delete map[categoryId];
      });
      return { ...current, datasetByCategory: Object.keys(map).length > 0 ? map : undefined };
    });
    setNotice(
      persisted
        ? "Dataset deleted and removed from section assignments."
        : "Dataset removed from this session, but the browser could not update its saved copy."
    );
  }

  function assignDataset(categoryId: string, datasetId: string) {
    setSettings((current) => {
      const map = { ...(current.datasetByCategory ?? {}) };
      if (datasetId) map[categoryId] = datasetId;
      else delete map[categoryId];
      return { ...current, datasetByCategory: Object.keys(map).length > 0 ? map : undefined };
    });
  }

  function handleChapterMove(index: number, delta: number) {
    if (!book) return;
    const next = moveChapter(book, index, delta);
    setBook(next);
    setChapterIndex(Math.max(0, Math.min(next.chapters.length - 1, index + delta)));
    setSectionIndex(0);
  }

  function handleRegenerateSection() {
    if (!book || !chapter || !section) return;
    let dataset: SavedDataset | undefined;
    if (section.datasetId) {
      dataset = datasets.find((item) => item.id === section.datasetId);
      if (!dataset) {
        setError("The dataset used by this section is no longer in the library. Choose another source or use generated candidates.");
        return;
      }
    }
    try {
      const next = regenerateSection(book, chapter.id, section.id, dataset);
      setBook(next);
      setRevealed(false);
      setError("");
      setNotice("That section was rebuilt and re-verified.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That section could not be rebuilt.");
    }
  }

  function handleRegenerateChapter(target?: DeductionChapter) {
    const selected = target ?? chapter;
    if (!book || !selected) return;
    const next = regenerateChapter(book, selected.id, datasets);
    setBook(next);
    setRevealed(false);
    setNotice(`Chapter ${selected.number} was rebuilt and re-verified.`);
  }

  function handleDatasetForSection(datasetId: string) {
    if (!book || !chapter || !section) return;
    const dataset = datasetId ? datasets.find((item) => item.id === datasetId) : null;
    if (datasetId && !dataset) {
      setError("That dataset is no longer available.");
      return;
    }
    if (dataset && dataset.entity !== section.entity) {
      setError(`This section needs ${section.entityLabel.toLowerCase()} candidates. Choose a dataset of the same type.`);
      return;
    }
    try {
      const next = regenerateSection(book, chapter.id, section.id, dataset);
      setBook(next);
      setRevealed(false);
      setError("");
      setNotice(dataset ? `Section now uses “${dataset.name}”.` : "Section now uses generated candidates.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That dataset could not build this section.");
    }
  }

  function saveClue() {
    if (!book || !chapter || !section || !editingClue) return;
    const chapters = book.chapters.map((item) => {
      if (item.id !== chapter.id) return item;
      return {
        ...item,
        sections: item.sections.map((current) => {
          if (current.id !== section.id) return current;
          return {
            ...current,
            clues: current.clues.map((clue) =>
              clue.number === editingClue.number ? { ...clue, text: editingClue.text.trim() || clue.text } : clue
            ),
          };
        }),
      };
    });
    setBook(revalidateBook({ ...book, chapters }));
    setEditingClue(null);
    setNotice("Clue text updated. The answer and elimination chain are unchanged.");
  }

  async function exportPdf(kind: "book" | "answers" | "chapter") {
    if (!book) return;
    setBusy(kind);
    setError("");
    try {
      await downloadDeductionBookPdf(book, {
        answersOnly: kind === "answers",
        chapterNumber: kind === "chapter" ? chapter?.number : undefined,
      });
      setNotice(
        kind === "answers"
          ? "Answer key PDF generated."
          : kind === "chapter"
            ? `Chapter ${chapter?.number ?? ""} PDF generated.`
            : "Print-ready interior generated."
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The PDF could not be generated.");
    } finally {
      setBusy("");
    }
  }

  function renderDatasetLibrary() {
    const entityOptions = Object.values(ENTITY_SCHEMAS).map((schema) => ({ value: schema.id, label: schema.label }));
    const exampleHeaders = ["name", ...ENTITY_SCHEMAS[datasetEntity].attributes.slice(0, 4).map((attribute) => attribute.key)].join(",");
    const selectedCategories = selectedCategoryIds
      .map((id) => CATEGORY_LIBRARY.find((category) => category.id === id))
      .filter((category): category is (typeof CATEGORY_LIBRARY)[number] => Boolean(category));
    const assignedCount = Object.keys(settings.datasetByCategory ?? {}).length;

    return (
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
              <Database className="h-3.5 w-3.5" /> Candidate datasets
            </p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">Use your own candidate lists</h3>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">
              Upload a CSV with a <span className="font-mono text-[11px] text-slate-700">name</span> column and one column per attribute. Built-in
              attributes are validated against their allowed values; extra columns become custom attributes with generic clues. Duplicate names and
              duplicate attribute rows are rejected.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            {datasets.length} saved dataset{datasets.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label="Candidate type"
            value={datasetEntity}
            onChange={(event) => {
              setDatasetEntity(event.target.value as EntityKind);
              setDatasetDraft(null);
            }}
            options={entityOptions}
          />
          <Input
            label="Dataset name"
            value={datasetName}
            placeholder="e.g. Guest list — spring gala"
            onChange={(event) => setDatasetName(event.target.value)}
          />
          <div>
            <label className="label">CSV file</label>
            <label className="flex h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700">
              <Upload className="h-4 w-4" /> Choose CSV
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void readDatasetFile(file);
                  event.currentTarget.value = "";
                }}
              />
            </label>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-secondary !px-2.5 !py-1.5 !text-[11px]"
            onClick={() => downloadText(datasetTemplate(datasetEntity), `${datasetEntity}-candidates-template.csv`, "text/csv")}
          >
            <Download className="h-3.5 w-3.5" /> Download {ENTITY_SCHEMAS[datasetEntity].label} template
          </button>
          <p className="text-[11px] text-slate-400">
            Expected columns: <span className="font-mono text-slate-500">{exampleHeaders}</span> plus any extra attributes.
          </p>
        </div>

        <div className="mt-3">
          <TextArea
            label="Or paste CSV"
            rows={4}
            mono
            value={datasetCsvText}
            placeholder={`${exampleHeaders}\nCandidate A,...`}
            onChange={(event) => setDatasetCsvText(event.target.value)}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={validatePastedDataset}>
              <ShieldCheck className="h-4 w-4" /> Validate CSV
            </button>
            <p className="text-[11px] text-slate-400">Nothing is uploaded to a server; validation and storage stay in this browser.</p>
          </div>
        </div>

        {datasetDraft ? (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[11px] text-slate-600">
              <span><span className="font-semibold text-slate-800">{datasetDraft.rowCount.toLocaleString()}</span> rows scanned</span>
              <span><span className="font-semibold text-emerald-700">{datasetDraft.validRowCount.toLocaleString()}</span> valid</span>
              <span>{datasetDraft.headers.length} columns</span>
              <span>{datasetDraft.dataset ? "Ready to save" : "Needs fixes"}</span>
            </div>

            {datasetDraft.issues.length > 0 ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] leading-5 text-rose-700">
                <p className="font-semibold">Validation found {datasetDraft.issues.length} issue{datasetDraft.issues.length === 1 ? "" : "s"}.</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {datasetDraft.issues.slice(0, 8).map((issue, index) => (
                    <li key={`${issue.row ?? ""}-${issue.column ?? ""}-${index}`}>
                      {issue.row ? `Row ${issue.row}: ` : ""}{issue.column ? `${issue.column} — ` : ""}{issue.message}
                    </li>
                  ))}
                </ul>
                {datasetDraft.issues.length > 8 ? <p className="mt-1 text-rose-500">Plus {datasetDraft.issues.length - 8} more. Fix the file and validate again.</p> : null}
              </div>
            ) : null}

            {datasetDraft.warnings.length > 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-5 text-amber-800">
                {datasetDraft.warnings.map((warning) => <p key={warning}>{warning}</p>)}
              </div>
            ) : null}

            {datasetDraft.dataset ? (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                  <p className="text-[11px] font-semibold text-slate-700">Preview · {datasetDraft.dataset.name}</p>
                  <p className="text-[10px] text-slate-400">{datasetSummary(datasetDraft.dataset)}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[10px]">
                    <thead className="bg-white text-slate-500">
                      <tr>
                        <th className="px-3 py-1.5 font-medium">Name</th>
                        {datasetDraft.dataset.columns.slice(0, 5).map((column) => (
                          <th key={column.key} className="px-3 py-1.5 font-medium">{column.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {datasetDraft.dataset.rows.slice(0, 4).map((row) => (
                        <tr key={row.name}>
                          <td className="px-3 py-1.5 font-medium text-slate-700">{row.name}</td>
                          {datasetDraft.dataset!.columns.slice(0, 5).map((column) => (
                            <td key={column.key} className="px-3 py-1.5 text-slate-500">{row.attributes[column.key]}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <button type="button" className="btn-primary" onClick={saveDatasetDraft} disabled={!datasetDraft.dataset}>
              <Save className="h-4 w-4" /> Save dataset to library
            </button>
          </div>
        ) : null}

        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">Saved datasets</p>
            {assignedCount > 0 ? <p className="text-[10px] text-slate-400">{assignedCount} investigation assignment{assignedCount === 1 ? "" : "s"}</p> : null}
          </div>
          {datasets.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-4 text-center text-[11px] text-slate-400">
              No datasets saved yet. Validate a CSV above to add one.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {datasets.map((dataset) => (
                <div key={dataset.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{dataset.name}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{datasetSummary(dataset)}</p>
                  </div>
                  <button type="button" className="btn-secondary !px-2 !py-1.5" aria-label={`Delete ${dataset.name}`} onClick={() => deleteDataset(dataset.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {datasets.length > 0 && selectedCategories.length > 0 ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
            <p className="text-[11px] font-semibold tracking-wide text-slate-600 uppercase">Assign datasets to investigations</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              This applies the dataset to every section of that investigation. You can override a single section in the Investigate tab.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {selectedCategories.map((category) => {
                const compatible = datasets.filter((dataset) => dataset.entity === category.entity);
                const assigned = settings.datasetByCategory?.[category.id];
                const value = compatible.some((dataset) => dataset.id === assigned) ? assigned : "";
                return (
                  <Select
                    key={category.id}
                    label={`${category.name} · ${ENTITY_SCHEMAS[category.entity].label}`}
                    value={value}
                    disabled={compatible.length === 0}
                    onChange={(event) => assignDataset(category.id, event.target.value)}
                    options={[
                      { value: "", label: "Generated candidates" },
                      ...compatible.map((dataset) => ({ value: dataset.id, label: `${dataset.name} (${dataset.rows.length.toLocaleString()} rows)` })),
                    ]}
                  />
                );
              })}
            </div>
            {assignedCount > 0 ? (
              <p className="mt-2 text-[11px] leading-5 text-amber-700">
                Assigned sections use their dataset&apos;s row count instead of “Candidates per section”. Generation will stop with a clear message if a dataset cannot support the chosen clue count.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  function renderSetup() {
    return (
      <div className="space-y-5">
        <div className="card p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-brand-600 uppercase">Mass deduction studio</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Build a verified puzzle book</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                Start with a theme, choose how many investigations each chapter contains, and let the engine build a unique answer, a
                non-redundant clue chain and a complete elimination key for every section.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Unique-answer validation
            </div>
          </div>

          <div className="mb-5 flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button key={preset.id} type="button" onClick={() => applyPreset(preset)} className="btn-secondary">
                <Sparkles className="h-3.5 w-3.5" /> {preset.label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Book title" value={settings.title} onChange={(event) => setSettings(updateSetting(settings, "title", event.target.value))} />
            <Input label="Author" value={settings.author} onChange={(event) => setSettings(updateSetting(settings, "author", event.target.value))} />
            <Input
              label="Subtitle"
              className="sm:col-span-2"
              value={settings.subtitle}
              onChange={(event) => setSettings(updateSetting(settings, "subtitle", event.target.value))}
            />
            <div className="sm:col-span-2">
              <TextArea
                label="Book description"
                rows={3}
                value={settings.description}
                onChange={(event) => setSettings(updateSetting(settings, "description", event.target.value))}
              />
            </div>
            <Select
              label="Book theme"
              value={settings.themeId}
              onChange={(event) => setSettings({ ...settings, themeId: event.target.value, categoryIds: undefined, datasetByCategory: undefined })}
              options={BOOK_THEMES.map((item) => ({ value: item.id, label: item.name }))}
            />
            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-slate-600 uppercase">Investigation library</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {selectedCategoryIds.length} selected · choose up to 8 per chapter. The theme supplies the story and default list.
                  </p>
                </div>
                {settings.categoryIds ? (
                  <button
                    type="button"
                    className="btn-secondary !px-2.5 !py-1.5 !text-[11px]"
                    onClick={() => setSettings({ ...settings, categoryIds: undefined, sectionsPerChapter: BOOK_THEMES.find((item) => item.id === settings.themeId)?.categoryIds.length ?? 5, datasetByCategory: undefined })}
                  >
                    Reset to theme
                  </button>
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="relative min-w-[190px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={libraryQuery}
                    onChange={(event) => setLibraryQuery(event.target.value)}
                    placeholder="Filter by name, description or answer type"
                    aria-label="Filter investigations"
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-8 pl-8 text-[11px] text-slate-700 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
                  />
                  {libraryQuery ? (
                    <button
                      type="button"
                      onClick={() => setLibraryQuery("")}
                      aria-label="Clear investigation filter"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
                <span className="text-[10px] tabular-nums text-slate-400">
                  {filteredLibraryCount} of {CATEGORY_LIBRARY.length}
                </span>
              </div>
              <div className="mt-2 max-h-64 overflow-auto pr-1">
                {libraryGroups.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-6 text-center">
                    <p className="text-[11px] text-slate-500">No investigations match “{libraryQuery.trim()}”.</p>
                    <button type="button" className="mt-2 text-[11px] font-medium text-brand-600 hover:underline" onClick={() => setLibraryQuery("")}>
                      Clear filter
                    </button>
                  </div>
                ) : (
                  libraryGroups.map((group) => (
                    <div key={group.entity} className="mb-3 last:mb-0">
                      <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between bg-slate-50/95 px-1 py-1 backdrop-blur-sm">
                        <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">{group.label}</p>
                        <span className="text-[9px] tabular-nums text-slate-400">{group.items.length}</span>
                      </div>
                      <div className="mt-1 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                        {group.items.map((item) => {
                          const checked = selectedCategoryIds.includes(item.id);
                          return (
                            <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-0.5 text-[11px] text-slate-600 hover:bg-white">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const current = selectedCategoryIds;
                                  const next = checked ? current.filter((id) => id !== item.id) : [...current, item.id];
                                  if (next.length === 0) return;
                                  if (next.length > 8) {
                                    setNotice("A chapter supports up to eight investigations. Remove one before adding another.");
                                    return;
                                  }
                                  const assignments = settings.datasetByCategory
                                    ? Object.fromEntries(Object.entries(settings.datasetByCategory).filter(([id]) => next.includes(id)))
                                    : undefined;
                                  setSettings({
                                    ...settings,
                                    categoryIds: next,
                                    sectionsPerChapter: next.length,
                                    datasetByCategory: assignments && Object.keys(assignments).length > 0 ? assignments : undefined,
                                  });
                                }}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                              />
                              <span className="min-w-0 flex-1 truncate">{item.name}</span>
                              <span className="shrink-0 text-[9px] tracking-wide text-slate-400 uppercase">{item.entity}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <Select
              label="Difficulty"
              value={settings.difficulty}
              onChange={(event) => setSettings(updateSetting(settings, "difficulty", event.target.value as BookSettings["difficulty"]))}
              options={[
                { value: "easy", label: "Easy" },
                { value: "medium", label: "Medium" },
                { value: "hard", label: "Hard" },
                { value: "expert", label: "Expert" },
              ]}
            />
            <Input
              label="Chapters"
              type="number"
              min={1}
              max={30}
              value={settings.chapters}
              onChange={(event) => setSettings(updateSetting(settings, "chapters", Math.max(1, Math.min(30, Number(event.target.value) || 1))))}
            />
            <Input
              label="Sections per chapter"
              type="number"
              min={1}
              max={8}
              value={settings.sectionsPerChapter}
              onChange={(event) =>
                setSettings(updateSetting(settings, "sectionsPerChapter", Math.max(1, Math.min(8, Number(event.target.value) || 1))))
              }
            />
            <Input
              label="Candidates per section"
              type="number"
              min={100}
              max={100000}
              step={100}
              value={settings.candidatesPerSection}
              onChange={(event) =>
                setSettings(
                  updateSetting(
                    settings,
                    "candidatesPerSection",
                    Math.max(100, Math.min(100000, Math.round(Number(event.target.value) || 1000)))
                  )
                )
              }
            />
            <Input
              label="Clues per section"
              type="number"
              min={5}
              max={20}
              value={settings.clueCount}
              onChange={(event) =>
                setSettings(updateSetting(settings, "clueCount", Math.max(5, Math.min(20, Math.round(Number(event.target.value) || 10)))))
              }
            />
            <Select
              label="Trim size"
              value={settings.trim}
              onChange={(event) => setSettings(updateSetting(settings, "trim", event.target.value as TrimSizeId))}
              options={[
                { value: "letter", label: "Letter · 8.5 × 11 in" },
                { value: "sixByNine", label: "6 × 9 in" },
                { value: "a4", label: "A4" },
                { value: "digest", label: "Digest · 5.5 × 8.5 in" },
              ]}
            />
            <Select
              label="Print preset"
              value={settings.printPreset ?? "digital"}
              onChange={(event) =>
                setSettings(updateSetting(settings, "printPreset", event.target.value as BookSettings["printPreset"]))
              }
              options={PRINT_PRESETS}
            />
            {settings.printPreset === "kdp-6x9" && (
              <Toggle
                label="Include 0.125 in bleed"
                checked={settings.kdpBleed !== false}
                onChange={(value) => setSettings(updateSetting(settings, "kdpBleed", value))}
              />
            )}
            <Select
              label="Page border"
              value={settings.pageBorder ?? "hairline"}
              onChange={(event) =>
                setSettings(updateSetting(settings, "pageBorder", event.target.value as BookSettings["pageBorder"]))
              }
              options={PRINT_BORDERS}
            />
            <Toggle
              label="White print-friendly pages"
              checked={settings.printFriendlyPages !== false}
              onChange={(value) => setSettings(updateSetting(settings, "printFriendlyPages", value))}
            />
            <Select
              label="Page style"
              value={settings.pageStyle ?? "roster"}
              onChange={(event) => setSettings(updateSetting(settings, "pageStyle", event.target.value as BookSettings["pageStyle"]))}
              options={[
                { value: "illustrated", label: "Illustrated case file" },
                { value: "roster", label: "Full candidate roster" },
              ]}
            />
            <Input
              label="Seed"
              type="number"
              value={settings.seed}
              onChange={(event) => setSettings(updateSetting(settings, "seed", Math.round(Number(event.target.value) || 1)))}
              hint="The same seed rebuilds the same candidates and answers."
            />
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-slate-600">
              <span className="font-medium text-slate-800">This book</span>
              <span>{settings.chapters * settings.sectionsPerChapter} investigations</span>
              <span>{settings.chapters * settings.sectionsPerChapter * settings.clueCount} clues</span>
              <span>{(settings.chapters * settings.sectionsPerChapter * settings.candidatesPerSection).toLocaleString()} candidates</span>
              <span>{printLabel}</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
              {theme?.tagline ?? "Every section gets its own answer, clue chain, elimination history and answer-key entry."}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary" onClick={() => void generate(settings)} disabled={generating}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
              {generating ? "Generating & verifying..." : "Generate verified book"}
            </button>
            <button type="button" className="btn-secondary" onClick={saveProject}>
              <Save className="h-4 w-4" /> Save setup
            </button>
            <Hint>Generation runs locally. There is no AI call per candidate.</Hint>
          </div>
          {progress && generating ? (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500">
                <span>{progress.message}</span>
                <span>
                  {progress.completed} / {progress.total}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${Math.max(3, (progress.completed / Math.max(1, progress.total)) * 100)}%` }}
                />
              </div>
            </div>
          ) : null}
          <div className="mt-3">
            <ErrorNote message={error} />
          </div>
        </div>

        {renderDatasetLibrary()}

        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["1", "Choose the shape", "Theme, chapters, sections, candidate count and clue count."],
            ["2", "Every section verified", "The engine rejects a section unless exactly one candidate survives."],
            ["3", "Review and export", "Inspect the chain, edit clue text, then print the interior and key."],
          ].map(([number, title, copy]) => (
            <div key={number} className="card p-4">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-xs font-semibold text-brand-700">{number}</div>
              <p className="mt-3 text-sm font-semibold text-slate-800">{title}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{copy}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function renderBookHeader() {
    if (!book) return null;
    const validSections = book.chapters.flatMap((item) => item.sections).filter((item) => item.quality.valid).length;
    return (
      <>
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-brand-600 uppercase">{book.themeName} · verified interior</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{book.title}</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">{book.subtitle}</p>
              <p className="mt-2 text-[11px] text-slate-400">
                {book.author} · {book.settings.printPreset === "kdp-6x9" ? "Amazon KDP 6 × 9 in" : trimSize(book.settings.trim).label} · {book.settings.pageStyle === "illustrated" ? "Illustrated case files" : "Full candidate rosters"} · seed {book.settings.seed}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => setView("setup")}>
                <ArrowLeft className="h-4 w-4" /> Setup
              </button>
              <button type="button" className="btn-secondary" onClick={saveProject}>
                <Save className="h-4 w-4" /> Save project
              </button>
              <button type="button" className="btn-primary" onClick={() => void exportPdf("book")} disabled={Boolean(busy)}>
                {busy === "book" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF interior
              </button>
            </div>
          </div>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Chapters" value={book.quality.totals.chapters} />
            <Stat label="Investigations" value={book.quality.totals.sections} />
            <Stat label="Clues" value={book.quality.totals.clues.toLocaleString()} />
            <Stat label="Verified answers" value={`${validSections}/${book.quality.totals.sections}`} />
            <Stat label="Candidates" value={book.quality.totals.candidates.toLocaleString()} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                book.quality.valid ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
              }`}
            >
              {book.quality.valid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
              {book.quality.valid ? "All quality checks passed" : "Quality check needs attention"}
            </span>
            <Hint>Answer keys are private to the back of the interior and to the separate answer-key PDF.</Hint>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5">
          {TABS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-medium transition ${
                  tab === item.id ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
        </div>
      </>
    );
  }

  function renderBuild() {
    if (!book) return null;
    return (
      <div className="mt-4 space-y-4">
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Book configuration</h3>
              <p className="mt-1 text-xs text-slate-500">Change the shape and regenerate. Every section is rebuilt from a deterministic seed.</p>
            </div>
            <button type="button" className="btn-primary" onClick={() => void generate(settings)} disabled={generating}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Apply & regenerate
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Chapters" type="number" min={1} max={30} value={settings.chapters} onChange={(event) => setSettings(updateSetting(settings, "chapters", Math.max(1, Math.min(30, Number(event.target.value) || 1))))} />
            <Input label="Sections" type="number" min={1} max={8} value={settings.sectionsPerChapter} onChange={(event) => setSettings(updateSetting(settings, "sectionsPerChapter", Math.max(1, Math.min(8, Number(event.target.value) || 1))))} />
            <Input label="Candidates" type="number" min={100} max={100000} value={settings.candidatesPerSection} onChange={(event) => setSettings(updateSetting(settings, "candidatesPerSection", Math.max(100, Math.min(100000, Math.round(Number(event.target.value) || 1000))))) } />
            <Input label="Clues" type="number" min={5} max={20} value={settings.clueCount} onChange={(event) => setSettings(updateSetting(settings, "clueCount", Math.max(5, Math.min(20, Math.round(Number(event.target.value) || 10))))) } />
            <Select
              label="Page style"
              value={settings.pageStyle ?? "roster"}
              onChange={(event) => setSettings(updateSetting(settings, "pageStyle", event.target.value as BookSettings["pageStyle"]))}
              options={[
                { value: "illustrated", label: "Illustrated case file" },
                { value: "roster", label: "Full candidate roster" },
              ]}
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Difficulty"
              value={settings.difficulty}
              onChange={(event) => setSettings(updateSetting(settings, "difficulty", event.target.value as BookSettings["difficulty"]))}
              options={[
                { value: "easy", label: "Easy" },
                { value: "medium", label: "Medium" },
                { value: "hard", label: "Hard" },
                { value: "expert", label: "Expert" },
              ]}
            />
            <Select
              label="Trim"
              value={settings.trim}
              onChange={(event) => setSettings(updateSetting(settings, "trim", event.target.value as TrimSizeId))}
              options={[
                { value: "letter", label: "Letter" },
                { value: "sixByNine", label: "6 × 9" },
                { value: "a4", label: "A4" },
                { value: "digest", label: "Digest" },
              ]}
            />
            <Input label="Seed" type="number" value={settings.seed} onChange={(event) => setSettings(updateSetting(settings, "seed", Number(event.target.value) || 1))} />
            <div className="flex items-end">
              <button type="button" className="btn-secondary w-full" onClick={() => setTab("investigate")}>
                <Search className="h-4 w-4" /> Review investigations
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {book.chapters.map((item, index) => (
            <div key={item.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tracking-wide text-brand-600 uppercase">Chapter {item.number}</p>
                  <p className="truncate text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-slate-500">{item.story[0]}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" aria-label="Move chapter up" className="btn-secondary !p-2" disabled={index === 0} onClick={() => handleChapterMove(index, -1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" aria-label="Move chapter down" className="btn-secondary !p-2" disabled={index === book.chapters.length - 1} onClick={() => handleChapterMove(index, 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => { selectChapter(index); setTab("investigate"); }}>
                    Open <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => { setChapterIndex(index); setSectionIndex(0); handleRegenerateChapter(item); }}>
                    <RefreshCw className="h-3.5 w-3.5" /> Regenerate
                  </button>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {item.sections.map((current, currentIndex) => (
                  <div key={current.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-semibold text-slate-500">
                      {currentIndex + 1}
                    </span>
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate text-left font-medium text-slate-700 hover:text-brand-700"
                      onClick={() => { selectChapter(index); selectSection(currentIndex); setTab("investigate"); }}
                    >
                      {current.categoryName}
                    </button>
                    <span className="text-slate-400">{current.candidateCount.toLocaleString()} candidates</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-400">{current.clues.length} clues</span>
                    {current.datasetName ? (
                      <span className="max-w-[9rem] truncate rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700" title={`Dataset: ${current.datasetName}`}>
                        {current.datasetName}
                      </span>
                    ) : null}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${current.quality.valid ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {current.quality.valid ? "Verified" : "Review"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function renderInvestigate() {
    if (!book || !chapter || !section) return null;
    const compatibleDatasets = datasets.filter((dataset) => dataset.entity === section.entity);
    const sourceValue = compatibleDatasets.some((dataset) => dataset.id === section.datasetId) ? section.datasetId ?? "" : "";
    return (
      <div className="mt-4 space-y-4">
        <div className="card p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Chapter"
              value={String(chapterIndex)}
              onChange={(event) => selectChapter(Number(event.target.value))}
              options={book.chapters.map((item, index) => ({ value: String(index), label: `${item.number}. ${item.title}` }))}
            />
            <Select
              label="Investigation"
              value={String(sectionIndex)}
              onChange={(event) => selectSection(Number(event.target.value))}
              options={chapter.sections.map((item, index) => ({ value: String(index), label: `${index + 1}. ${item.categoryName}` }))}
            />
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-brand-600 uppercase">
                  Chapter {chapter.number} · Investigation {sectionIndex + 1}
                </p>
                <h3 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{section.categoryName}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  {section.entityLabel} · {difficultyLabel(section.difficulty)} · {section.candidateCount.toLocaleString()} candidates · {section.clues.length} clues
                  {section.datasetName ? ` · dataset “${section.datasetName}”` : " · generated candidates"}
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="w-full sm:w-52">
                  <label className="label">Candidate source</label>
                  <select
                    className="field !py-2 !text-[11px]"
                    value={sourceValue}
                    onChange={(event) => handleDatasetForSection(event.target.value)}
                    title="Choose a saved dataset for this section"
                  >
                    <option value="">Generated candidates</option>
                    {compatibleDatasets.map((dataset) => (
                      <option key={dataset.id} value={dataset.id}>{dataset.name} ({dataset.rows.length.toLocaleString()} rows)</option>
                    ))}
                  </select>
                </div>
                <button type="button" className="btn-secondary" onClick={handleRegenerateSection}>
                  <RefreshCw className="h-4 w-4" /> Rebuild section
                </button>
                <button type="button" className="btn-secondary" onClick={() => void exportPdf("chapter")} disabled={Boolean(busy)}>
                  {busy === "chapter" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Chapter PDF
                </button>
              </div>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">{section.prompt}</p>
            <p className="mt-2 line-clamp-2 text-[12px] leading-5 text-slate-400">{chapter.story[0]}</p>
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          </div>

          <div className="grid gap-0 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="border-b border-slate-100 p-5 lg:border-r lg:border-b-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Clue chain</h4>
                <span className="text-[11px] text-slate-400">Every clue eliminates at least one</span>
              </div>
              <p className="mt-2 text-[10px] leading-4 text-slate-400">Text edits are cosmetic: the verified attribute condition, answer and elimination chain stay fixed.</p>
              <div className="mt-3 space-y-2">
                {section.clues.map((clue) => {
                  const isEditing = editingClue?.sectionId === section.id && editingClue.number === clue.number;
                  return (
                    <div key={clue.number} className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-semibold text-slate-500">
                          {clue.number}
                        </span>
                        {isEditing ? (
                          <div className="min-w-0 flex-1 space-y-2">
                            <input
                              className="field text-xs"
                              value={editingClue.text}
                              onChange={(event) => setEditingClue({ ...editingClue, text: event.target.value })}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") saveClue();
                                if (event.key === "Escape") setEditingClue(null);
                              }}
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button type="button" className="btn-primary !px-2.5 !py-1.5 !text-[11px]" onClick={saveClue}>Save clue</button>
                              <button type="button" className="btn-secondary !px-2.5 !py-1.5 !text-[11px]" onClick={() => setEditingClue(null)}>Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="min-w-0 flex-1 text-left text-[12px] leading-5 text-slate-700 hover:text-brand-700"
                            onClick={() => setEditingClue({ sectionId: section.id, number: clue.number, text: clue.text })}
                            title="Edit clue text"
                          >
                            {clue.text}
                          </button>
                        )}
                      </div>
                      <p className="mt-2 pl-7 text-[10px] text-slate-400">
                        {clue.eliminated.toLocaleString()} eliminated · {clue.remaining.toLocaleString()} remain
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <LockKeyhole className="h-3.5 w-3.5" /> Answer
                </div>
                {revealed ? (
                  <p className="mt-2 text-sm font-semibold text-emerald-700">{answer?.name}</p>
                ) : (
                  <p className="mt-1 text-xs leading-5 text-slate-400">Hidden until you choose to reveal it. The PDF answer key stores the proof.</p>
                )}
                <button type="button" className="btn-secondary mt-2.5 !px-2.5 !py-1.5 !text-[11px]" onClick={() => setRevealed((current) => !current)}>
                  {revealed ? "Hide answer" : "Reveal answer"}
                </button>
              </div>
            </div>

            <div className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Elimination proof</h4>
                <span className="text-[11px] text-slate-400">Start → final</span>
              </div>
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Stage</th>
                      <th className="px-3 py-2 text-right font-medium">Removed</th>
                      <th className="px-3 py-2 text-right font-medium">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {section.history.map((step) => (
                      <tr key={step.stage}>
                        <td className="px-3 py-1.5 text-slate-600">{step.label}</td>
                        <td className="px-3 py-1.5 text-right text-slate-400">{step.eliminated ? step.eliminated.toLocaleString() : "—"}</td>
                        <td className="px-3 py-1.5 text-right font-medium text-slate-800">{step.remaining.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Candidate preview</h4>
              <p className="mt-1 text-xs text-slate-500">
                {section.candidates.length.toLocaleString()} entries. The PDF prints the complete roster; this preview shows the first 180 matches.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input className="field !pl-8 text-xs" placeholder="Find a candidate..." value={filter} onChange={(event) => setFilter(event.target.value)} />
            </div>
          </div>

          {section.rosterMode === "attributes" ? (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">Roster key</p>
              <div className="mt-1.5 grid gap-x-5 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                {section.attributes.map((attribute) => (
                  <p key={attribute.key} className="text-[10px] leading-4 text-slate-500">
                    <span className="font-medium text-slate-700">{attribute.label}:</span>{" "}
                    {attribute.values.map((value, index) => `${attributeCode(index)} ${value}`).join(" · ")}
                  </p>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-3 grid grid-cols-1 gap-x-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCandidates.slice(0, 180).map((candidate) => (
              <div key={candidate.id} className="flex items-baseline gap-2 border-b border-slate-100 py-1 text-[11px] leading-5">
                <span className="min-w-0 flex-1 truncate text-slate-700">{candidate.name}</span>
                {section.rosterMode === "attributes" ? <span className="shrink-0 font-mono text-[9px] text-slate-400">{candidateCode(section, candidate)}</span> : null}
                {candidate.id === section.answerId ? <KeyRound className="h-3 w-3 shrink-0 text-amber-500" /> : null}
              </div>
            ))}
          </div>
          {filteredCandidates.length > 180 ? (
            <p className="mt-3 text-[11px] text-slate-400">Showing 180 of {filteredCandidates.length.toLocaleString()} matches. Export the book to print every entry.</p>
          ) : null}
        </div>
      </div>
    );
  }

  function renderQuality() {
    if (!book) return null;
    return (
      <div className="mt-4 space-y-4">
        <div className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Publication quality report</h3>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
                A book is exportable only while every section has one surviving answer, every clue eliminates at least one candidate, and every answer key entry matches the generated data.
              </p>
            </div>
            <button type="button" className="btn-secondary" onClick={() => { setBook(revalidateBook(book)); setNotice("Every section revalidated against its full candidate list."); }}>
              <ShieldCheck className="h-4 w-4" /> Revalidate all
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {book.quality.checks.map((check) => <QualityRow key={check.label} check={check} />)}
          </div>
          <p className="mt-4 text-[11px] leading-5 text-slate-400">
            Totals: {book.quality.totals.chapters} chapters · {book.quality.totals.sections} sections · {book.quality.totals.clues} clues · {book.quality.totals.answers} answers · {book.quality.totals.candidates.toLocaleString()} candidates.
          </p>
        </div>

        <div className="space-y-3">
          {book.chapters.map((item, index) => (
            <div key={item.id} className="card p-4">
              <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => { selectChapter(index); setTab("investigate"); }}>
                <span className="text-sm font-semibold text-slate-800">Chapter {item.number} · {item.title}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${item.sections.every((current) => current.quality.valid) ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                  {item.sections.filter((current) => current.quality.valid).length}/{item.sections.length} verified
                </span>
              </button>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {item.sections.map((current) => (
                  <div key={current.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-slate-700">{current.categoryName}</p>
                      <span className={`text-[10px] font-medium ${current.quality.valid ? "text-emerald-600" : "text-rose-600"}`}>{current.quality.valid ? "Pass" : "Fail"}</span>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">{current.candidateCount.toLocaleString()} candidates · {current.clues.length} clues</p>
                    <div className="mt-2 space-y-1">
                      {current.quality.checks.map((check) => <QualityRow key={check.label} check={check} />)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function renderExport() {
    if (!book) return null;
    const actions: { key: string; label: string; copy: string; icon: typeof Download; onClick: () => void; busy: boolean }[] = [
      { key: "book", label: "Print-ready interior", copy: "Full book, candidate rosters, clues and answer key.", icon: Download, onClick: () => void exportPdf("book"), busy: busy === "book" },
      { key: "answers", label: "Answer key PDF", copy: "Compact key with every answer and elimination trail.", icon: KeyRound, onClick: () => void exportPdf("answers"), busy: busy === "answers" },
      { key: "chapter", label: "Current chapter PDF", copy: `Chapter ${chapter?.number ?? ""} only, with its answer key.`, icon: FileText, onClick: () => void exportPdf("chapter"), busy: busy === "chapter" },
      { key: "markdown", label: "Editable manuscript", copy: "Markdown with stories, clues, rosters and solutions.", icon: FileText, onClick: () => downloadText(bookMarkdown(book), `${slug(book.title)}.md`, "text/markdown"), busy: false },
      { key: "csv", label: "Candidate data (current section)", copy: "CSV with attributes and an answer flag for this section.", icon: Table2, onClick: () => chapter && section && downloadText(candidateCsv(book, { chapterId: chapter.id, sectionId: section.id }), `${slug(book.title)}-candidates.csv`, "text/csv"), busy: false },
      { key: "json", label: "Project JSON", copy: "Full book object including clues and elimination history.", icon: FileJson, onClick: () => downloadText(JSON.stringify(book, null, 2), `${slug(book.title)}.json`, "application/json"), busy: false },
    ];
    return (
      <div className="mt-4 space-y-4">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900">Export center</h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
            The interior uses {printLabel}, prints every candidate in the roster and places the complete answer key at the back. The answer-key PDF is a separate, compact file for authors and teachers.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <button key={action.key} type="button" onClick={action.onClick} disabled={Boolean(busy)} className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-brand-200 hover:bg-brand-50/30 disabled:opacity-60">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    {action.busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-800">{action.label}</span>
                    <span className="mt-0.5 block text-[11px] leading-5 text-slate-500">{action.copy}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4">
            <ErrorNote message={error} />
          </div>
          <p className="mt-3 text-[11px] leading-5 text-slate-400">
            PDF generation can take a few seconds for a 25-section book because every candidate is drawn into the roster. Your answer key is never printed in the puzzle pages.
          </p>
        </div>
      </div>
    );
  }

  function renderSaved() {
    return (
      <div className="mt-4 space-y-4">
        <div className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Saved project setups</h3>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
                Saving stores the book configuration, not a frozen multi-megabyte candidate list. Opening a setup regenerates the identical candidates, clues and answers from its seed.
              </p>
            </div>
            <button type="button" className="btn-primary" onClick={saveProject}>
              <Save className="h-4 w-4" /> Save current setup
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">No saved setups yet. Save one from the setup screen or from a generated book.</div>
            ) : (
              projects.map((project) => (
                <div key={project.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{project.title}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {project.settings.chapters} chapters · {project.settings.sectionsPerChapter} sections · {project.settings.candidatesPerSection.toLocaleString()} candidates · {project.settings.clueCount} clues
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400">{new Date(project.updatedAt).toLocaleDateString()}</span>
                  <button type="button" className="btn-secondary !px-2.5 !py-1.5 !text-[11px]" onClick={() => openProject(project)}>Open</button>
                  <button type="button" className="btn-secondary !px-2 !py-1.5" aria-label="Delete saved setup" onClick={() => deleteProject(project.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
          <p className="mt-4 text-[11px] leading-5 text-slate-400">For a portable archive, use Project JSON in the Export tab. It contains the full generated book.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {notice ? (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] leading-5 text-emerald-800">
          <span className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {notice}</span>
          <button type="button" className="text-emerald-600 hover:text-emerald-900" onClick={() => setNotice("")} aria-label="Dismiss">×</button>
        </div>
      ) : null}
      {view === "setup" || !book ? renderSetup() : (
        <>
          {renderBookHeader()}
          {tab === "build" ? renderBuild() : null}
          {tab === "investigate" ? renderInvestigate() : null}
          {tab === "quality" ? renderQuality() : null}
          {tab === "export" ? renderExport() : null}
          {tab === "saved" ? renderSaved() : null}
        </>
      )}
    </div>
  );
}
