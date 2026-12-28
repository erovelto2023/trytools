"use client";

import { useRef, useState } from "react";
import {
  Archive,
  BookMarked,
  BookOpen,
  ChevronDown,
  Download,
  EyeOff,
  FileDown,
  FileUp,
  Library,
  Plus,
  Quote,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  EMPTY_LIBRARY,
  ENTRY_TYPES,
  PROVENANCE,
  SOURCE_TYPES,
  applyImport,
  buildBackup,
  duplicateEntry,
  filterEntries,
  formatDay,
  newEntry,
  newReference,
  parseBackup,
  provenanceLabel,
  referenceSummary,
  toMarkdownArchive,
  allTags,
  type Entry,
  type EntryType,
  type Filters,
  type ImportMode,
  type Library as GrimoireLibrary,
  type ParsedBackup,
  type Reference,
} from "@/lib/grimoire/model";
import {
  clearLibrary,
  downloadText,
  loadLibrary,
  markBackup,
  readLibrary,
  storageBytes,
} from "@/lib/grimoire/storage";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { EntryEditor } from "./grimoire/EntryEditor";

type View = "welcome" | "library" | "editor" | "references" | "data";

const EMPTY_FILTERS: Filters = {
  query: "",
  type: "all",
  provenance: "",
  tag: "",
  archived: false,
  sort: "edited",
};

type ImportPreview = { backup: ParsedBackup; name: string; bytes: number };

export default function Grimoire() {
  const {
    store: library,
    setStore: setLibrary,
    signedIn,
    loading,
    loadFailed,
    reload,
    status,
    error,
    saveNow: saveToAccount,
    clearRemote,
  } = useAccountSave<GrimoireLibrary>({
    slug: "grimoire",
    empty: EMPTY_LIBRARY,
    parse: readLibrary,
    hasData: (value) => value.entries.length > 0 || value.references.length > 0,
    legacyLoad: loadLibrary,
    clearLegacy: clearLibrary,
  });
  const [view, setView] = useState<View>("welcome");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [refDraft, setRefDraft] = useState<Reference | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");
  const [importMessage, setImportMessage] = useState("");
  const [importError, setImportError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const editing = editingId ? library.entries.find((entry) => entry.id === editingId) ?? null : null;
  const tags = allTags(library.entries);
  const visible = filterEntries(library.entries, library.references, filters);
  const archivedCount = library.entries.filter((entry) => entry.archived).length;
  const bytes = storageBytes(library);
  const sizeWarning =
    bytes > 3.5 * 1024 * 1024
      ? "Your saved data is large. Export a backup and remove entries or shorten long notes."
      : "";

  function openEntry(id: string) {
    setEditingId(id);
    setView("editor");
  }

  function startEntry(type: EntryType) {
    const entry = newEntry(type);
    setLibrary((previous) => ({ ...previous, entries: [entry, ...previous.entries] }));
    setEditingId(entry.id);
    setView("editor");
  }

  function changeEntry(next: Entry) {
    setLibrary((previous) => ({
      ...previous,
      entries: previous.entries.map((entry) =>
        entry.id === next.id ? { ...next, updatedAt: new Date().toISOString() } : entry
      ),
    }));
  }

  async function saveEntry() {
    if (!signedIn) {
      window.alert("Sign in to save. Nothing has been saved to an account yet.");
      return;
    }
    await saveToAccount();
  }

  function deleteEntry(entry: Entry) {
    if (
      !window.confirm(
        `Delete “${entry.title || "Untitled entry"}”? Its text, tags and links are removed. This cannot be undone.`
      )
    )
      return;
    setLibrary((previous) => ({
      ...previous,
      entries: previous.entries.filter((item) => item.id !== entry.id),
    }));
    setEditingId(null);
    setView("library");
  }

  function archiveEntry(entry: Entry) {
    changeEntry({ ...entry, archived: !entry.archived });
  }

  function createReference(reference: Reference) {
    setLibrary((previous) => ({ ...previous, references: [...previous.references, reference] }));
  }

  function addCustomProvenance(label: string) {
    setLibrary((previous) =>
      previous.customProvenance.includes(label)
        ? previous
        : { ...previous, customProvenance: [...previous.customProvenance, label] }
    );
  }

  function exportJson() {
    downloadText(
      "grimoire-backup.json",
      buildBackup(library),
      "application/json;charset=utf-8"
    );
    const stamp = markBackup();
    setLibrary((previous) => ({ ...previous, lastBackupAt: stamp }));
  }

  function exportMarkdown() {
    downloadText(
      "grimoire-archive.md",
      toMarkdownArchive(library.entries, library.references, library.customProvenance),
      "text/markdown;charset=utf-8"
    );
    const stamp = markBackup();
    setLibrary((previous) => ({ ...previous, lastBackupAt: stamp }));
  }

  async function readImport(file: File) {
    setImportError("");
    setImportMessage("");
    if (file.size > 8 * 1024 * 1024) {
      setImportError("The file is too large. The limit is 8 MB.");
      return;
    }
    try {
      const text = await file.text();
      const result = parseBackup(text);
      if (result.error || !result.backup) {
        setImportError(result.error ?? "This file could not be read.");
        setPreview(null);
        return;
      }
      setPreview({ backup: result.backup, name: file.name, bytes: file.size });
    } catch {
      setImportError("The file could not be read.");
      setPreview(null);
    }
  }

  function commitImport() {
    if (!preview) return;
    const result = applyImport(library, preview.backup, importMode);
    setLibrary(result.library);
    setImportMessage(
      `Import done. Added ${result.added} entries and updated ${result.updated}. Skipped ${result.skipped}.`
    );
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function clearAll() {
    if (
      !window.confirm(
        "Delete every entry, section, reference and tag in your account? This cannot be undone. Export a backup first if you need one."
      )
    )
      return;
    clearLibrary();
    void clearRemote();
    setLibrary(EMPTY_LIBRARY);
    setEditingId(null);
    setFilters(EMPTY_FILTERS);
    setView("welcome");
  }

  const duplicateCount = preview
    ? preview.backup.entries.filter((entry) => library.entries.some((item) => item.id === entry.id)).length
    : 0;

  if (loading) {
    return (
      <div className="pb-8">
        <AccountSaveBar slug="grimoire" toolName="Grimoire" status={status} error={error} />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Grimoire" error={error} onRetry={reload} />;
  }

  return (
    <div className="pb-8">
      <AccountSaveBar slug="grimoire" toolName="Grimoire" status={status} error={error} />
      <header className="card p-5 sm:p-7 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              <BookMarked className="h-3.5 w-3.5" aria-hidden="true" /> Private notebook · saved to your account
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Keep your practice and your sources together.
            </h1>
            <p className="mt-2 text-[13px] leading-6 text-slate-600">
              Save notes, rituals and references in a private notebook. Mark what comes from personal
              experience, a tradition, or a cited source.
            </p>
            <p className="mt-2 text-[11.5px] leading-5 text-slate-500">
              Your entries are saved to your account after you sign in. Nothing is stored before that.
              Provenance labels record your attribution. They do not verify a claim or a source.
            </p>
          </div>
          {view !== "welcome" && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setView("library")}
                className="btn-secondary h-9 px-3 text-xs"
              >
                <Library className="h-3.5 w-3.5" /> Library
              </button>
              <button
                type="button"
                onClick={() => setView("data")}
                className="btn-secondary h-9 px-3 text-xs"
              >
                <FileDown className="h-3.5 w-3.5" /> Backup
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="mt-4 space-y-4">
        {view === "welcome" && (
          <section className="card p-5 sm:p-7 print:hidden">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Your private Grimoire</h2>
            <p className="mt-2 max-w-xl text-[13px] leading-6 text-slate-600">
              Keep notes, rituals and references organized. Mark what comes from your experience, a
              tradition, or a source. Saved to your account, not sent to analytics.
            </p>

            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {PROVENANCE.slice(0, 3).map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <p className="text-[12px] font-semibold text-slate-800">{item.label}</p>
                  <p className="mt-1 text-[11px] leading-5 text-slate-500">{item.description}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              A label is your own attribution. It is not a check that the claim is true.
            </p>

            {library.entries.length > 0 && (
              <p className="mt-4 rounded-xl bg-brand-50 px-3 py-2 text-[12px] text-brand-800">
                You have {library.entries.length} entr{library.entries.length === 1 ? "y" : "ies"} and{" "}
                {library.references.length} reference{library.references.length === 1 ? "" : "s"} in your
                account.
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setView("library")} className="btn-primary">
                <BookOpen className="h-4 w-4" /> Open my Grimoire
              </button>
              <button
                type="button"
                onClick={() => setView("data")}
                className="btn-secondary"
              >
                <FileUp className="h-4 w-4" /> Import a backup
              </button>
            </div>
            <p className="mt-3 text-[11.5px] text-slate-400">
              Your entries are saved to your account. Sign in before anything is stored.
            </p>
          </section>
        )}

        {view === "library" && (
          <section className="print:hidden">
            <div className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[13px] font-semibold text-slate-800">
                  Library <span className="font-normal text-slate-400">({library.entries.length})</span>
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setView("references")}
                    className="btn-secondary h-8 px-2.5 text-[11.5px]"
                  >
                    <Quote className="h-3.5 w-3.5" /> References ({library.references.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("data")}
                    className="btn-secondary h-8 px-2.5 text-[11.5px]"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Backup
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {ENTRY_TYPES.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => startEntry(type.id)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <Plus className="mr-1 inline h-3 w-3" /> {type.label}
                  </button>
                ))}
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <label className="relative block lg:col-span-2">
                  <span className="sr-only">Search entries</span>
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={filters.query}
                    onChange={(event) => setFilters({ ...filters, query: event.target.value })}
                    placeholder="Search titles, text, tags and references"
                    className="field h-9 w-full pl-8 text-[12px]"
                  />
                </label>
                <label className="block">
                  <span className="sr-only">Entry type</span>
                  <select
                    value={filters.type}
                    onChange={(event) =>
                      setFilters({ ...filters, type: event.target.value as Filters["type"] })
                    }
                    className="field h-9 w-full text-[12px]"
                  >
                    <option value="all">All types</option>
                    {ENTRY_TYPES.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="sr-only">Provenance</span>
                  <select
                    value={filters.provenance}
                    onChange={(event) => setFilters({ ...filters, provenance: event.target.value })}
                    className="field h-9 w-full text-[12px]"
                  >
                    <option value="">Any provenance</option>
                    {PROVENANCE.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                    {library.customProvenance.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="sr-only">Tag</span>
                  <select
                    value={filters.tag}
                    onChange={(event) => setFilters({ ...filters, tag: event.target.value })}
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
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={filters.archived}
                    onChange={(event) => setFilters({ ...filters, archived: event.target.checked })}
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  Archived only ({archivedCount})
                </label>
                <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  Sort
                  <select
                    value={filters.sort}
                    onChange={(event) =>
                      setFilters({ ...filters, sort: event.target.value as Filters["sort"] })
                    }
                    className="field h-8 text-[11.5px]"
                  >
                    <option value="edited">Recently edited</option>
                    <option value="created">Newest</option>
                    <option value="title">Title</option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="text-[11.5px] text-slate-500 hover:underline"
                >
                  Reset filters
                </button>
                <label className="ml-auto flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={library.hideTitles}
                    onChange={(event) =>
                      setLibrary((previous) => ({ ...previous, hideTitles: event.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  <EyeOff className="h-3.5 w-3.5" /> Hide titles in this list
                </label>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="card mt-3 p-8 text-center">
                <p className="text-[13px] text-slate-500">
                  {library.entries.length === 0
                    ? "Your Grimoire is empty. Start with a note, a ritual, or a reference."
                    : "No entry matches these filters."}
                </p>
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {visible.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => openEntry(entry.id)}
                      className="card w-full p-4 text-left transition hover:border-brand-200 hover:bg-brand-50/20"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 uppercase">
                          {ENTRY_TYPES.find((type) => type.id === entry.type)?.label}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-slate-900">
                          {library.hideTitles ? "Private entry" : entry.title || "Untitled entry"}
                        </span>
                        {entry.referenceIds.length > 0 && (
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] text-slate-500 ring-1 ring-slate-200 ring-inset">
                            {entry.referenceIds.length} ref{entry.referenceIds.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {(entry.provenance.length ? entry.provenance : ["unclassified"]).map((id) => (
                          <span
                            key={id}
                            className="rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-medium text-brand-700"
                          >
                            {provenanceLabel(id, library.customProvenance)}
                          </span>
                        ))}
                        {entry.tags.map((tag) => (
                          <span key={tag} className="text-[10.5px] text-slate-500">
                            #{tag}
                          </span>
                        ))}
                        <span className="ml-auto text-[10.5px] text-slate-400">
                          edited {formatDay(entry.updatedAt)}
                        </span>
                      </div>
                      {!library.hideTitles && entry.body.trim() && (
                        <p className="mt-1 line-clamp-2 text-[11.5px] leading-5 text-slate-500">
                          {entry.body.trim().slice(0, 180)}
                        </p>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {view === "editor" && editing && (
          <EntryEditor
            entry={editing}
            entries={library.entries}
            references={library.references}
            customProvenance={library.customProvenance}
            onChange={changeEntry}
            onBack={() => setView("library")}
            onSave={() => void saveEntry()}
            onDuplicate={() => {
              const copy = duplicateEntry(editing);
              setLibrary((previous) => ({ ...previous, entries: [copy, ...previous.entries] }));
              setEditingId(copy.id);
            }}
            onArchive={() => archiveEntry(editing)}
            onDelete={() => deleteEntry(editing)}
            onCreateReference={createReference}
            onAddCustomProvenance={addCustomProvenance}
            savedLabel={
              status === "saving"
                ? "Saving to your account…"
                : status === "saved"
                  ? "Saved to your account"
                  : status === "guest"
                    ? "Not saved. Sign in to save."
                    : ""
            }
          />
        )}

        {view === "references" && (
          <section className="print:hidden">
            <button
              type="button"
              onClick={() => setView("library")}
              className="btn-ghost h-8 px-2 text-xs"
            >
              ← Library
            </button>

            <div className="card mt-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[14px] font-semibold text-slate-900">References</h2>
                  <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                    Store source details once, then link them to entries. Labels do not verify a source.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRefDraft(newReference())}
                  className="btn-primary h-8 px-3 text-[11.5px]"
                >
                  <Plus className="h-3.5 w-3.5" /> New reference
                </button>
              </div>

              {library.references.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center text-[12px] text-slate-500">
                  No references yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {library.references.map((reference) => {
                    const used = library.entries.filter((entry) =>
                      entry.referenceIds.includes(reference.id)
                    ).length;
                    return (
                      <li key={reference.id} className="flex flex-wrap items-center gap-2 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-semibold text-slate-900">
                            {reference.title || "Untitled reference"}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {referenceSummary(reference)}
                            {reference.url ? ` · ${reference.url}` : ""}
                          </p>
                        </div>
                        <span className="text-[10.5px] text-slate-400">
                          {used} entr{used === 1 ? "y" : "ies"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRefDraft({ ...reference })}
                          className="btn-ghost h-8 px-2 text-[11px]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm(`Delete the reference “${reference.title || "Untitled"}”? Entries that link it keep their text.`))
                              return;
                            setLibrary((previous) => ({
                              ...previous,
                              references: previous.references.filter((item) => item.id !== reference.id),
                              entries: previous.entries.map((entry) => ({
                                ...entry,
                                referenceIds: entry.referenceIds.filter((id) => id !== reference.id),
                              })),
                            }));
                          }}
                          aria-label={`Delete ${reference.title || "reference"}`}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {refDraft && (
              <div className="card mt-3 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-slate-900">
                    {refDraft.title ? "Edit reference" : "New reference"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRefDraft(null)}
                    aria-label="Close reference form"
                    className="rounded p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      ["title", "Title", "text"],
                      ["author", "Author, creator or organization", "text"],
                      ["publisher", "Publisher or site name", "text"],
                      ["url", "URL or identifier", "text"],
                      ["publicationDate", "Publication date", "text"],
                      ["accessDate", "Access date", "date"],
                      ["locator", "Page, chapter, timestamp or section", "text"],
                    ] as const
                  ).map(([key, label, type]) => (
                    <label key={key} className="block">
                      <span className="text-[10.5px] uppercase text-slate-500">{label}</span>
                      <input
                        type={type}
                        value={refDraft[key]}
                        onChange={(event) =>
                          setRefDraft({ ...refDraft, [key]: event.target.value.slice(0, 2000) })
                        }
                        className="field mt-1 h-9 w-full text-[12px]"
                      />
                    </label>
                  ))}
                  <label className="block">
                    <span className="text-[10.5px] uppercase text-slate-500">Source type</span>
                    <select
                      value={refDraft.sourceType}
                      onChange={(event) => setRefDraft({ ...refDraft, sourceType: event.target.value })}
                      className="field mt-1 h-9 w-full text-[12px]"
                    >
                      {SOURCE_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="mt-2 block">
                  <span className="text-[10.5px] uppercase text-slate-500">
                    Note: what this source supports
                  </span>
                  <textarea
                    value={refDraft.notes}
                    onChange={(event) => setRefDraft({ ...refDraft, notes: event.target.value.slice(0, 4000) })}
                    rows={2}
                    className="field mt-1 w-full"
                  />
                </label>
                <p className="mt-2 text-[11px] leading-5 text-slate-400">
                  Use short quotations only, with attribution. Do not paste whole copyrighted texts.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...refDraft, updatedAt: new Date().toISOString() };
                      setLibrary((previous) => {
                        const exists = previous.references.some((item) => item.id === next.id);
                        return {
                          ...previous,
                          references: exists
                            ? previous.references.map((item) => (item.id === next.id ? next : item))
                            : [...previous.references, next],
                        };
                      });
                      setRefDraft(null);
                    }}
                    className="btn-primary h-8 px-3 text-[11.5px]"
                  >
                    Save reference
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefDraft(null)}
                    className="btn-ghost h-8 px-3 text-[11.5px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {view === "data" && (
          <section className="print:hidden">
            <button
              type="button"
              onClick={() => setView(library.entries.length ? "library" : "welcome")}
              className="btn-ghost h-8 px-2 text-xs"
            >
              ← Back
            </button>

            <div className="card mt-3 p-5">
              <h2 className="text-[14px] font-semibold text-slate-900">Backup and privacy</h2>
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                Everything is saved to your account after you sign in. The server keeps it so it loads
                on another device. Nothing is saved before you sign in. Export a copy you can keep.
              </p>

              <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["Entries", String(library.entries.length)],
                  ["References", String(library.references.length)],
                  ["Saved data size", `${Math.max(1, Math.round(bytes / 1024))} KB`],
                  ["Last backup", library.lastBackupAt ? formatDay(library.lastBackupAt) : "Never"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <dt className="text-[10.5px] tracking-wide text-slate-500 uppercase">{label}</dt>
                    <dd className="mt-0.5 text-[13px] font-semibold text-slate-800">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={exportJson} className="btn-primary h-9 px-3 text-xs">
                  <Download className="h-3.5 w-3.5" /> Export JSON backup
                </button>
                <button type="button" onClick={exportMarkdown} className="btn-secondary h-9 px-3 text-xs">
                  <FileDown className="h-3.5 w-3.5" /> Export Markdown archive
                </button>
                <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={library.hideTitles}
                    onChange={(event) =>
                      setLibrary((previous) => ({ ...previous, hideTitles: event.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  <EyeOff className="h-3.5 w-3.5" /> Hide titles in the library list
                </label>
              </div>

              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  What the export includes
                </p>
                <p className="mt-1 text-[11.5px] leading-5 text-slate-600">
                  Every entry, all sections and provenance labels, ritual fields, tags, collections,
                  links, and {library.references.length} reference record
                  {library.references.length === 1 ? "" : "s"}. File names are generic. Your entry
                  titles are not put in the file name.
                </p>
              </div>

              {sizeWarning && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] text-amber-800">
                  {sizeWarning}
                </p>
              )}

              <div className="mt-4 border-t border-slate-100 pt-4">
                <h3 className="text-[12.5px] font-semibold text-slate-800">Import a backup</h3>
                <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                  Choose a TryTools Grimoire JSON backup. You will see a preview before anything changes.
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void readImport(file);
                  }}
                  className="mt-2 block w-full max-w-sm text-[11.5px] text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-[11.5px] file:text-slate-700"
                />
                {importError && (
                  <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-[11.5px] text-rose-700">
                    {importError}
                  </p>
                )}

                {preview && (
                  <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50/40 p-3">
                    <p className="text-[12px] font-semibold text-slate-800">
                      Preview: {preview.name}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-slate-600">
                      {preview.backup.entries.length} entries, {preview.backup.references.length}{" "}
                      references, {Math.round(preview.bytes / 1024)} KB.
                      {preview.backup.exportedAt
                        ? ` Exported ${formatDay(preview.backup.exportedAt)}.`
                        : ""}{" "}
                      {duplicateCount > 0
                        ? `${duplicateCount} entr${duplicateCount === 1 ? "y" : "ies"} already exist with the same identifier.`
                        : "No matching identifiers in this library."}
                    </p>
                    <label className="mt-2 block text-[11.5px] text-slate-700">
                      When an entry already exists:
                      <select
                        value={importMode}
                        onChange={(event) => setImportMode(event.target.value as ImportMode)}
                        className="field mt-1 h-8 w-full max-w-64 text-[11.5px]"
                      >
                        <option value="merge">Merge with my copy</option>
                        <option value="skip">Skip it</option>
                        <option value="duplicate">Add as a new entry</option>
                      </select>
                    </label>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={commitImport}
                        className="btn-primary h-8 px-3 text-[11.5px]"
                      >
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
                )}

                {importMessage && (
                  <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11.5px] text-emerald-800">
                    {importMessage}
                  </p>
                )}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-[11.5px] font-medium text-rose-700 hover:underline"
                >
                  Delete all saved Grimoire data
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      <p className="mt-4 text-[11px] leading-5 text-slate-400 print:hidden">
        <ShieldCheck className="mr-1 inline h-3 w-3" /> Saved to your account, not to analytics.
        Sign-in is needed before any data is saved. Labels record your attribution and do not verify a
        claim.
      </p>

      <style>{`@media print { header, footer { display: none !important; } }`}</style>
    </div>
  );
}
