"use client";

import { useRef, useState } from "react";
import {
  Download,
  FileDown,
  FileUp,
  Leaf,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  EMPTY_NOTEBOOK,
  SOURCE_CATEGORIES,
  allTags,
  applyImport,
  buildBackup,
  cautionCount,
  categoryLabel,
  filterEntries,
  formatDay,
  hasAllergyNote,
  hasAlternative,
  newEntry,
  newSource,
  parseBackup,
  sourceSummary,
  toMarkdownArchive,
  type Category,
  type Filters,
  type ImportMode,
  type MaterialEntry,
  type Notebook,
  type ParsedBackup,
  type Source,
} from "@/lib/herbs/model";
import {
  clearNotebook,
  downloadText,
  loadNotebook,
  markBackup,
  readNotebook,
  storageBytes,
  unusedSourceCount,
} from "@/lib/herbs/storage";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { MaterialEditor } from "./herbs/MaterialEditor";

type View = "welcome" | "library" | "editor" | "sources" | "data";

const EMPTY_FILTERS: Filters = {
  query: "",
  category: "all",
  cautionOnly: false,
  allergyOnly: false,
  alternativeOnly: false,
  sourceCategory: "",
  sort: "edited",
  archived: false,
};

type ImportPreview = { backup: ParsedBackup; name: string; bytes: number };

export default function HerbNotebook() {
  const {
    store: notebook,
    setStore: setNotebook,
    signedIn,
    loading,
    loadFailed,
    reload,
    status,
    error,
    saveNow,
    clearRemote,
  } = useAccountSave<Notebook>({
    slug: "herb-notebook",
    empty: EMPTY_NOTEBOOK,
    parse: readNotebook,
    hasData: (value) => value.entries.length > 0 || value.sources.length > 0,
    legacyLoad: loadNotebook,
    clearLegacy: clearNotebook,
  });
  const [view, setView] = useState<View>("welcome");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sourceDraft, setSourceDraft] = useState<Source | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");
  const [importMessage, setImportMessage] = useState("");
  const [importError, setImportError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const editing = editingId ? notebook.entries.find((entry) => entry.id === editingId) ?? null : null;
  const visible = filterEntries(notebook.entries, notebook.sources, filters);
  const archivedCount = notebook.entries.filter((entry) => entry.archived).length;
  const tags = allTags(notebook.entries);
  const bytes = storageBytes(notebook);
  const sizeWarning =
    bytes > 3.5 * 1024 * 1024
      ? "Your saved data is large. Export a backup and remove entries or shorten long notes."
      : "";

  function openEntry(id: string) {
    setEditingId(id);
    setView("editor");
  }

  function startEntry() {
    const entry = newEntry("herb");
    setNotebook((previous) => ({ ...previous, entries: [entry, ...previous.entries] }));
    setEditingId(entry.id);
    setView("editor");
  }

  function patchEditing(patch: Partial<MaterialEntry>) {
    if (!editingId) return;
    setNotebook((previous) => ({
      ...previous,
      entries: previous.entries.map((entry) =>
        entry.id === editingId ? { ...entry, ...patch, updatedAt: new Date().toISOString() } : entry
      ),
    }));
  }

  function deleteEditing() {
    if (!editing) return;
    const name = editing.commonName || "this untitled entry";
    if (!window.confirm(`Delete “${name}”? This removes its notes and cautions from your account.`)) return;
    setNotebook((previous) => ({
      ...previous,
      entries: previous.entries.filter((entry) => entry.id !== editing.id),
    }));
    setEditingId(null);
    setView("library");
  }

  function toggleArchive() {
    if (!editing) return;
    patchEditing({ archived: !editing.archived });
  }

  function startSource() {
    setSourceDraft(newSource());
    setView("sources");
  }

  function saveSource() {
    if (!sourceDraft) return;
    if (!sourceDraft.title.trim() && !sourceDraft.authorOrOrganization.trim() && !sourceDraft.urlOrIdentifier.trim()) {
      window.alert("Add a title, an author or organization, or a URL or identifier before you save.");
      return;
    }
    const stamp = new Date().toISOString();
    const draft = { ...sourceDraft, updatedAt: stamp };
    setNotebook((previous) => {
      const exists = previous.sources.some((source) => source.id === draft.id);
      return {
        ...previous,
        sources: exists
          ? previous.sources.map((source) => (source.id === draft.id ? draft : source))
          : [draft, ...previous.sources],
      };
    });
    setSourceDraft(null);
  }

  function deleteSource(source: Source) {
    if (!window.confirm(`Delete the source “${source.title || "Untitled source"}”? Entries that used it keep their notes but lose this link.`)) return;
    setNotebook((previous) => ({
      ...previous,
      sources: previous.sources.filter((item) => item.id !== source.id),
      entries: previous.entries.map((entry) => ({
        ...entry,
        sourceIds: entry.sourceIds.filter((id) => id !== source.id),
        cautions: entry.cautions.map((caution) =>
          caution.sourceId === source.id ? { ...caution, sourceId: "" } : caution
        ),
      })),
    }));
  }

  function exportBackup() {
    downloadText("herb-notebook-backup.json", buildBackup(notebook), "application/json");
    setNotebook((previous) => ({ ...previous, lastBackupAt: markBackup() }));
  }

  function exportMarkdown() {
    downloadText(
      "herb-notebook-archive.md",
      toMarkdownArchive(notebook.entries, notebook.sources),
      "text/markdown;charset=utf-8"
    );
    setNotebook((previous) => ({ ...previous, lastBackupAt: markBackup() }));
  }

  async function readBackup(file: File) {
    setImportError("");
    setImportMessage("");
    if (file.size > 8 * 1024 * 1024) {
      setImportError("The file is too large. The limit is 8 MB.");
      return;
    }
    const text = await file.text();
    const { backup, error } = parseBackup(text);
    if (!backup) {
      setImportError(error ?? "This backup could not be read.");
      setPreview(null);
      return;
    }
    setPreview({ backup, name: file.name, bytes: file.size });
    setImportMode("merge");
  }

  function commitImport() {
    if (!preview) return;
    const result = applyImport(notebook, preview.backup, importMode);
    setNotebook(result.notebook);
    setImportMessage(
      `Import done. Added ${result.added} entries and updated ${result.updated}. Skipped ${result.skipped}.`
    );
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function clearAll() {
    if (
      !window.confirm(
        "Delete all notebook data in your account? This removes every entry, caution note, allergy note and source. It cannot be undone without a backup."
      )
    )
      return;
    clearNotebook();
    void clearRemote();
    setNotebook(EMPTY_NOTEBOOK);
    setEditingId(null);
    setView("library");
  }

  function navButton(target: View, label: string, icon: React.ReactNode) {
    return (
      <button type="button" onClick={() => setView(target)} className="btn-secondary h-8 px-2.5 text-[11.5px]">
        {icon} {label}
      </button>
    );
  }

  if (loading) {
    return (
      <div>
        <AccountSaveBar slug="herb-notebook" toolName="Herb and Incense Notebook" status={status} error={error} />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Herb and Incense Notebook" error={error} onRetry={reload} />;
  }

  if (view === "welcome") {
    return (
      <div>
        <AccountSaveBar slug="herb-notebook" toolName="Herb and Incense Notebook" status={status} error={error} />
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="chip">Planner</span>
          <span className="chip">New</span>
          <span className="chip">Free tool</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
          Herb and Incense Reference Notebook
        </h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-slate-600">
          Keep spiritual associations, sources, personal notes, substitutions, allergies and cautions
          organized. Each kind of note has its own section, so a symbolic meaning is never shown as a
          health claim.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Separate notes, separate sections</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Spiritual associations, cultural notes, personal experience and safety notes stay apart.
              Each safety note can carry a source and a review date.
            </p>
          </div>
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Saved to your account</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Entries save to your account, so they load on any device. Sign-in is needed before anything
              is saved, and your notes are not sent to analytics.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[11.5px] leading-5 text-amber-900">
          This notebook organizes information. It does not determine what is safe for you, and it gives
          no medical advice. For exposure or suspected poisoning, contact local emergency services or a
          poison control centre.
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setView("library")} className="btn-primary h-10 px-4 text-xs">
            <Leaf className="h-4 w-4" /> Open my notebook
          </button>
          <label className="btn-secondary h-10 cursor-pointer px-4 text-xs">
            <FileUp className="h-4 w-4" /> Import a backup
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void readBackup(file);
                  setView("data");
                }
              }}
            />
          </label>
        </div>
        {renderImportPanel()}
        <p className="mt-5 text-[11px] leading-5 text-slate-400">
          <ShieldCheck className="mr-1 inline h-3 w-3" /> Your notebook is saved to your account. Nothing
          is saved until you sign in. Export a backup when your notes matter.
        </p>
      </div>
    );
  }

  function renderImportPanel() {
    return (
      <div className="mt-4">
        {importError ? (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[11.5px] text-rose-800">
            {importError}
          </p>
        ) : null}
        {preview ? (
          <div className="card mt-2 p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Preview: {preview.name}</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              {preview.backup.entries.length} entries and {preview.backup.sources.length} sources. Includes
              spiritual notes, safety notes, allergy notes, substitutions and sources. Nothing has changed
              yet.
            </p>
            {preview.backup.entries
              .filter((entry) => notebook.entries.some((current) => current.id === entry.id))
              .length > 0 ? (
              <div className="mt-2">
                <p className="text-[11.5px] text-slate-600">
                  Some entries already exist with the same identifier. Choose what to do:
                </p>
                <label className="mt-1 block">
                  <span className="sr-only">Import mode</span>
                  <select
                    value={importMode}
                    onChange={(event) => setImportMode(event.target.value as ImportMode)}
                    className="field h-8 w-full text-[11.5px]"
                  >
                    <option value="merge">Merge with my copy</option>
                    <option value="skip">Skip it</option>
                    <option value="duplicate">Add as a new entry</option>
                  </select>
                </label>
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={commitImport} className="btn-primary h-8 px-3 text-[11.5px]">
                Import now
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="btn-ghost h-8 px-3 text-[11.5px]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
        {importMessage ? (
          <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-800">
            {importMessage}
          </p>
        ) : null}
      </div>
    );
  }

  if (view === "editor" && editing) {
    return (
      <div>
        <AccountSaveBar slug="herb-notebook" toolName="Herb and Incense Notebook" status={status} error={error} />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] text-slate-500">
            Your notes save to your account. The notebook does not assess safety.
          </p>
          <div className="flex gap-2">
            {navButton("library", "Notebook", <Leaf className="h-3.5 w-3.5" />)}
            {navButton("sources", `Sources (${notebook.sources.length})`, <FileDown className="h-3.5 w-3.5" />)}
            {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
          </div>
        </div>
        <MaterialEditor
          entry={editing}
          sources={notebook.sources}
          savedLabel={status === "saving" ? "Saving to your account…" : status === "saved" ? "Saved to your account" : ""}
          onPatch={patchEditing}
          onBack={() => setView("library")}
          onSave={async () => {
            if (!signedIn) {
              window.alert("Sign in to save. Nothing has been saved yet.");
              return;
            }
            await saveNow();
          }}
          onArchive={toggleArchive}
          onDelete={deleteEditing}
          onOpenSources={() => setView("sources")}
          onLinkSource={(id) =>
            patchEditing({ sourceIds: [...new Set([...editing.sourceIds, id])] })
          }
          onUnlinkSource={(id) => patchEditing({ sourceIds: editing.sourceIds.filter((item) => item !== id) })}
        />
      </div>
    );
  }

  return (
    <div>
      <AccountSaveBar slug="herb-notebook" toolName="Herb and Incense Notebook" status={status} error={error} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Herb and Incense Notebook
          </h1>
          <p className="mt-1 text-[12px] text-slate-500">
            Reference notes saved to your account. Safety notes are your notes, not an assessment.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {view !== "library"
            ? navButton("library", "Notebook", <Leaf className="h-3.5 w-3.5" />)
            : null}
          <button type="button" onClick={startEntry} className="btn-primary h-8 px-3 text-[11.5px]">
            <Plus className="h-3.5 w-3.5" /> New entry
          </button>
          {navButton("sources", `Sources (${notebook.sources.length})`, <FileDown className="h-3.5 w-3.5" />)}
          {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
        </div>
      </div>

      {view === "library" ? (
        <>
          <section className="card mt-3 p-4">
            <label className="relative block">
              <span className="sr-only">Search the notebook</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={filters.query}
                onChange={(event) => setFilters({ ...filters, query: event.target.value })}
                placeholder="Search names, notes, cautions, tags and sources"
                className="field h-9 w-full pl-9 text-[12px]"
              />
            </label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="sr-only">Category</span>
                <select
                  value={filters.category}
                  onChange={(event) =>
                    setFilters({ ...filters, category: event.target.value as Category | "all" })
                  }
                  className="field h-9 w-full text-[12px]"
                >
                  <option value="all">Any category</option>
                  {CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="sr-only">Source category</span>
                <select
                  value={filters.sourceCategory}
                  onChange={(event) => setFilters({ ...filters, sourceCategory: event.target.value })}
                  className="field h-9 w-full text-[12px]"
                >
                  <option value="">Any source type</option>
                  {SOURCE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="sr-only">Tag</span>
                <select
                  value=""
                  onChange={(event) => {
                    if (!event.target.value) return;
                    setFilters({ ...filters, query: event.target.value });
                  }}
                  className="field h-9 w-full text-[12px]"
                >
                  <option value="">Any tag</option>
                  {tags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="herb-sort">
                  Sort
                </label>
                <select
                  id="herb-sort"
                  value={filters.sort}
                  onChange={(event) =>
                    setFilters({ ...filters, sort: event.target.value as Filters["sort"] })
                  }
                  className="field h-9 w-full text-[12px]"
                >
                  <option value="edited">Recently edited</option>
                  <option value="title">Name</option>
                  <option value="reviewed">Last reviewed</option>
                </select>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                <input
                  type="checkbox"
                  checked={filters.cautionOnly}
                  onChange={(event) => setFilters({ ...filters, cautionOnly: event.target.checked })}
                  className="h-3.5 w-3.5 accent-brand-600"
                />
                Has a caution note
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                <input
                  type="checkbox"
                  checked={filters.allergyOnly}
                  onChange={(event) => setFilters({ ...filters, allergyOnly: event.target.checked })}
                  className="h-3.5 w-3.5 accent-brand-600"
                />
                Has an allergy note
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                <input
                  type="checkbox"
                  checked={filters.alternativeOnly}
                  onChange={(event) => setFilters({ ...filters, alternativeOnly: event.target.checked })}
                  className="h-3.5 w-3.5 accent-brand-600"
                />
                Has a smoke-free or fragrance-free option
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                <input
                  type="checkbox"
                  checked={filters.archived}
                  onChange={(event) => setFilters({ ...filters, archived: event.target.checked })}
                  className="h-3.5 w-3.5 accent-brand-600"
                />
                Archived only ({archivedCount})
              </label>
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="text-[11.5px] text-slate-500 hover:underline"
              >
                Reset filters
              </button>
            </div>
          </section>

          <p className="mt-3 text-[11.5px] text-slate-500" aria-live="polite">
            {visible.length} {visible.length === 1 ? "entry" : "entries"}
          </p>

          {visible.length === 0 ? (
            <div className="card mt-2 p-6 text-center">
              <p className="text-[13px] text-slate-600">
                {notebook.entries.length === 0
                  ? "No entries yet. Add your first herb, incense or blend."
                  : "No entries match these filters."}
              </p>
              <button type="button" onClick={startEntry} className="btn-primary mt-3 h-8 px-3 text-[11.5px]">
                <Plus className="h-3.5 w-3.5" /> New entry
              </button>
            </div>
          ) : (
            <ul className="mt-2 space-y-2">
              {visible.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => openEntry(entry.id)}
                    className="card w-full p-4 text-left transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                        {categoryLabel(entry.category)}
                      </span>
                      <span className="text-[14px] font-semibold text-slate-900">
                        {entry.commonName || "Untitled material"}
                      </span>
                      {entry.botanicalName ? (
                        <span className="text-[11.5px] text-slate-500 italic">{entry.botanicalName}</span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                      {cautionCount(entry) > 0 ? (
                        <span className="rounded-full border border-slate-300 px-2 py-0.5">
                          Caution note ({cautionCount(entry)})
                        </span>
                      ) : null}
                      {hasAllergyNote(entry) ? (
                        <span className="rounded-full border border-slate-300 px-2 py-0.5">Allergy note</span>
                      ) : null}
                      {hasAlternative(entry) ? (
                        <span className="rounded-full border border-slate-300 px-2 py-0.5">Alternative</span>
                      ) : null}
                      <span>
                        {entry.sourceIds.length} source{entry.sourceIds.length === 1 ? "" : "s"}
                      </span>
                      <span>Last reviewed: {entry.lastReviewedAt ? formatDay(entry.lastReviewedAt) : "not set"}</span>
                      {entry.archived ? <span>Archived</span> : null}
                    </div>
                    {entry.tags.length ? (
                      <p className="mt-1 text-[11px] text-slate-400">
                        {entry.tags.map((tag) => `#${tag}`).join("  ")}
                      </p>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      {view === "sources" ? (
        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-slate-800">Sources</h2>
              <button type="button" onClick={startSource} className="btn-secondary h-8 px-2.5 text-[11.5px]">
                <Plus className="h-3.5 w-3.5" /> New source
              </button>
            </div>
            <p className="mt-1 text-[11px] leading-4 text-slate-500">
              {notebook.sources.length} saved. {unusedSourceCount(notebook)} not linked to an entry.
            </p>
            {notebook.sources.length === 0 ? (
              <p className="mt-3 text-[11.5px] text-slate-400">No sources yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {notebook.sources.map((source) => (
                  <li key={source.id} className="rounded-lg border border-slate-200 p-2">
                    <p className="text-[12px] font-medium text-slate-800">{source.title || "Untitled source"}</p>
                    <p className="text-[11px] text-slate-500">
                      {[sourceSummary(source), source.accessDate && `accessed ${source.accessDate}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {source.supports ? (
                      <p className="mt-0.5 text-[11px] text-slate-500">Supports: {source.supports}</p>
                    ) : null}
                    <div className="mt-1 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSourceDraft(source)}
                        className="text-[11px] text-brand-700 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSource(source)}
                        className="text-[11px] text-rose-700 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-4">
            {sourceDraft ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13px] font-semibold text-slate-800">
                    {notebook.sources.some((source) => source.id === sourceDraft.id) ? "Edit source" : "New source"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSourceDraft(null)}
                    aria-label="Close source form"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Title</span>
                    <input
                      value={sourceDraft.title}
                      onChange={(event) => setSourceDraft({ ...sourceDraft, title: event.target.value.slice(0, 300) })}
                      className="field mt-1 h-9 w-full text-[12px]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      Author or organization
                    </span>
                    <input
                      value={sourceDraft.authorOrOrganization}
                      onChange={(event) =>
                        setSourceDraft({ ...sourceDraft, authorOrOrganization: event.target.value.slice(0, 300) })
                      }
                      className="field mt-1 h-9 w-full text-[12px]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      Source category
                    </span>
                    <select
                      value={sourceDraft.sourceCategory}
                      onChange={(event) => setSourceDraft({ ...sourceDraft, sourceCategory: event.target.value })}
                      className="field mt-1 h-9 w-full text-[12px]"
                    >
                      {SOURCE_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      Publisher or site
                    </span>
                    <input
                      value={sourceDraft.publisher}
                      onChange={(event) => setSourceDraft({ ...sourceDraft, publisher: event.target.value.slice(0, 200) })}
                      className="field mt-1 h-9 w-full text-[12px]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      URL or identifier
                    </span>
                    <input
                      value={sourceDraft.urlOrIdentifier}
                      onChange={(event) =>
                        setSourceDraft({ ...sourceDraft, urlOrIdentifier: event.target.value.slice(0, 2000) })
                      }
                      className="field mt-1 h-9 w-full text-[12px]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Published</span>
                    <input
                      type="date"
                      value={sourceDraft.publicationDate}
                      onChange={(event) => setSourceDraft({ ...sourceDraft, publicationDate: event.target.value })}
                      className="field mt-1 h-9 w-full text-[12px]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Accessed</span>
                    <input
                      type="date"
                      value={sourceDraft.accessDate}
                      onChange={(event) => setSourceDraft({ ...sourceDraft, accessDate: event.target.value })}
                      className="field mt-1 h-9 w-full text-[12px]"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      Page, section or quoted location
                    </span>
                    <input
                      value={sourceDraft.locator}
                      onChange={(event) => setSourceDraft({ ...sourceDraft, locator: event.target.value.slice(0, 200) })}
                      className="field mt-1 h-9 w-full text-[12px]"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      What this source supports
                    </span>
                    <textarea
                      value={sourceDraft.supports}
                      onChange={(event) => setSourceDraft({ ...sourceDraft, supports: event.target.value.slice(0, 4000) })}
                      rows={2}
                      className="field mt-1 w-full text-[12px]"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                      Limits or context (optional)
                    </span>
                    <textarea
                      value={sourceDraft.limitations}
                      onChange={(event) =>
                        setSourceDraft({ ...sourceDraft, limitations: event.target.value.slice(0, 4000) })
                      }
                      rows={2}
                      className="field mt-1 w-full text-[12px]"
                    />
                  </label>
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={saveSource} className="btn-primary h-8 px-3 text-[11.5px]">
                    Save source
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceDraft(null)}
                    className="btn-ghost h-8 px-3 text-[11.5px]"
                  >
                    Cancel
                  </button>
                </div>
                <p className="mt-2 text-[11px] leading-4 text-slate-400">
                  The category describes the source. It does not score its accuracy.
                </p>
              </>
            ) : (
              <div>
                <h2 className="text-[13px] font-semibold text-slate-800">How sources work</h2>
                <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                  Add a source once, then link it to an entry or to a specific safety note. Record the date
                  you checked it. Source categories are descriptive, not a ranking.
                </p>
                <button type="button" onClick={startSource} className="btn-primary mt-3 h-8 px-3 text-[11.5px]">
                  <Plus className="h-3.5 w-3.5" /> New source
                </button>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {view === "data" ? (
        <>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <section className="card p-4">
              <h2 className="text-[13px] font-semibold text-slate-800">Backup and privacy</h2>
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                Your entries, cautions, allergy notes and sources are stored in your account. The server
                keeps them so they load on any device. They are not sent to analytics or AI services.
                Export a backup to keep your own copy.
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[11.5px] text-slate-600">
                <div>
                  <dt className="text-slate-400">Entries</dt>
                  <dd>{notebook.entries.length}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Sources</dt>
                  <dd>{notebook.sources.length}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Saved data size</dt>
                  <dd>{Math.round(bytes / 1024)} KB</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Last backup</dt>
                  <dd>{notebook.lastBackupAt ? formatDay(notebook.lastBackupAt) : "Never"}</dd>
                </div>
              </dl>
              {sizeWarning ? (
                <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">{sizeWarning}</p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={exportBackup} className="btn-primary h-8 px-3 text-[11.5px]">
                  <Download className="h-3.5 w-3.5" /> Export JSON backup
                </button>
                <button type="button" onClick={exportMarkdown} className="btn-secondary h-8 px-3 text-[11.5px]">
                  <FileDown className="h-3.5 w-3.5" /> Export Markdown archive
                </button>
              </div>
              <p className="mt-2 text-[11px] leading-4 text-slate-400">
                The backup includes every field: notes, cautions, allergies, alternatives and sources. Keep
                it somewhere safe.
              </p>
            </section>

            <section className="card p-4">
              <h2 className="text-[13px] font-semibold text-slate-800">Import a backup</h2>
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                The preview shows what the file holds before anything changes. You can merge, skip
                duplicates or add them as new entries.
              </p>
              <label className="btn-secondary mt-3 inline-flex h-8 cursor-pointer px-3 text-[11.5px]">
                <FileUp className="h-3.5 w-3.5" /> Choose a backup file
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void readBackup(file);
                  }}
                />
              </label>
              {renderImportPanel()}
              <div className="mt-4 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-[11.5px] font-medium text-rose-700 hover:underline"
                >
                  Delete all notebook data in my account
                </button>
              </div>
            </section>
          </div>
        </>
      ) : null}

      <p className="mt-4 text-[11px] leading-5 text-slate-400">
        <ShieldCheck className="mr-1 inline h-3 w-3" /> Saved to your account, not to analytics. Sign-in
        is needed before any data is saved. User notes are not a safety assessment.
      </p>
    </div>
  );
}
