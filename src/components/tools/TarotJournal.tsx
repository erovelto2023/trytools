"use client";

import { useRef, useState } from "react";
import {
  CalendarDays,
  Download,
  FileDown,
  FileUp,
  MoonStar,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  BUILTIN_SPREADS,
  EMPTY_JOURNAL,
  allDecks,
  allSpreads,
  allTags,
  applyImport,
  buildBackup,
  cardCounts,
  duplicateReading,
  filterReadings,
  formatDateTime,
  formatDay,
  hasCards,
  newReading,
  parseBackup,
  reflectionDue,
  toMarkdownArchive,
  type Filters,
  type ImportMode,
  type Journal,
  type ParsedBackup,
  type Reading,
  type Spread,
} from "@/lib/tarot/model";
import {
  clearJournal,
  downloadText,
  loadJournal,
  markBackup,
  readJournal,
  storageBytes,
} from "@/lib/tarot/storage";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { ReadingEditor } from "./tarot/ReadingEditor";

type View = "welcome" | "library" | "editor" | "spreads" | "data";

const EMPTY_FILTERS: Filters = {
  query: "",
  from: "",
  to: "",
  deck: "",
  spread: "",
  tag: "",
  awaiting: false,
  archived: false,
  sort: "date",
  showCounts: false,
};

type ImportPreview = { backup: ParsedBackup; name: string; bytes: number };

export default function TarotJournal() {
  const {
    store: journal,
    setStore: setJournal,
    signedIn,
    loading,
    loadFailed,
    reload,
    status,
    error,
    saveNow,
    clearRemote,
  } = useAccountSave<Journal>({
    slug: "tarot-journal",
    empty: EMPTY_JOURNAL,
    parse: readJournal,
    hasData: (value) => value.readings.length > 0,
    legacyLoad: loadJournal,
    clearLegacy: clearJournal,
  });
  const [view, setView] = useState<View>("welcome");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");
  const [importMessage, setImportMessage] = useState("");
  const [importError, setImportError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const editing = editingId ? journal.readings.find((reading) => reading.id === editingId) ?? null : null;
  const visible = filterReadings(journal.readings, filters);
  const archivedCount = journal.readings.filter((reading) => reading.archived).length;
  const counts = filters.showCounts ? cardCounts(visible) : [];
  const bytes = storageBytes(journal);
  const sizeWarning =
    bytes > 3.5 * 1024 * 1024
      ? "Your saved data is large. Export a backup and remove readings or shorten long notes."
      : "";
  const savedLabel =
    status === "saving" ? "Saving to your account…" : status === "saved" ? "Saved to your account" : "";

  function openReading(id: string) {
    setEditingId(id);
    setView("editor");
  }

  function startReading() {
    const reading = newReading(BUILTIN_SPREADS[0]);
    setJournal((previous) => ({ ...previous, readings: [reading, ...previous.readings] }));
    setEditingId(reading.id);
    setView("editor");
  }

  function patchEditing(patch: Partial<Reading>) {
    if (!editingId) return;
    setJournal((previous) => ({
      ...previous,
      readings: previous.readings.map((reading) =>
        reading.id === editingId ? { ...reading, ...patch, updatedAt: new Date().toISOString() } : reading
      ),
    }));
  }

  function duplicateEditing() {
    if (!editing) return;
    const copy = duplicateReading(editing);
    setJournal((previous) => ({ ...previous, readings: [copy, ...previous.readings] }));
    setEditingId(copy.id);
  }

  function deleteEditing() {
    if (!editing) return;
    const label = editing.questionOrTheme || "this reading";
    if (!window.confirm(`Delete “${label}”? Its cards, interpretations and reflections are removed from your account.`)) {
      return;
    }
    setJournal((previous) => ({
      ...previous,
      readings: previous.readings.filter((reading) => reading.id !== editing.id),
    }));
    setEditingId(null);
    setView("library");
  }

  function toggleArchive() {
    if (!editing) return;
    patchEditing({ archived: !editing.archived });
  }

  function saveSpread(name: string) {
    if (!editing) return;
    const spread: Spread = {
      id: crypto.randomUUID(),
      name,
      description: "",
      positions: editing.positions.map((position) => ({
        name: position.positionName,
        prompt: position.positionPrompt,
      })),
      builtIn: false,
    };
    setJournal((previous) => ({ ...previous, spreads: [spread, ...previous.spreads] }));
  }

  function deleteSpread(spread: Spread) {
    if (
      !window.confirm(
        `Delete the spread “${spread.name}”? Readings that used it keep their own positions and cards.`
      )
    ) {
      return;
    }
    setJournal((previous) => ({
      ...previous,
      spreads: previous.spreads.filter((item) => item.id !== spread.id),
    }));
  }

  function exportBackup() {
    downloadText("tarot-journal-backup.json", buildBackup(journal), "application/json");
    setJournal((previous) => ({ ...previous, lastBackupAt: markBackup() }));
  }

  function exportMarkdown() {
    downloadText(
      "tarot-journal-archive.md",
      toMarkdownArchive(journal.readings, journal.spreads),
      "text/markdown;charset=utf-8"
    );
    setJournal((previous) => ({ ...previous, lastBackupAt: markBackup() }));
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
    const result = applyImport(journal, preview.backup, importMode);
    setJournal(result.journal);
    setImportMessage(
      `Import done. Added ${result.added} readings and updated ${result.updated}. Skipped ${result.skipped}.`
    );
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function clearAll() {
    if (
      !window.confirm(
        "Delete all journal data in your account? Every reading, reflection and custom spread is removed. This cannot be undone without a backup."
      )
    ) {
      return;
    }
    clearJournal();
    void clearRemote();
    setJournal(EMPTY_JOURNAL);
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
              {preview.backup.readings.length} readings and {preview.backup.spreads.length} custom spreads,
              with questions, cards, interpretations and reflections. Nothing has changed yet.
            </p>
            {preview.backup.readings.some((reading) =>
              journal.readings.some((current) => current.id === reading.id)
            ) ? (
              <label className="mt-2 block">
                <span className="text-[11.5px] text-slate-600">
                  Some readings already exist with the same identifier. Choose what to do:
                </span>
                <select
                  value={importMode}
                  onChange={(event) => setImportMode(event.target.value as ImportMode)}
                  className="field mt-1 h-8 w-full text-[11.5px]"
                >
                  <option value="merge">Merge with my copy</option>
                  <option value="skip">Skip it</option>
                  <option value="duplicate">Add as a new reading</option>
                </select>
              </label>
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

  if (loading) {
    return (
      <div>
        <AccountSaveBar slug="tarot-journal" toolName="Tarot Reflection Journal" status={status} error={error} />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Tarot Reflection Journal" error={error} onRetry={reload} />;
  }

  if (view === "welcome") {
    return (
      <div>
        <AccountSaveBar slug="tarot-journal" toolName="Tarot Reflection Journal" status={status} error={error} />
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="chip">Planner</span>
          <span className="chip">New</span>
          <span className="chip">Free tool</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Tarot Reflection Journal</h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-slate-600">
          Log a spread, question, cards, and your interpretation. Return later to reflect on what you
          notice. Your words lead. Reference meanings stay in their own field.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Your meaning comes first</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Write what a card means to you in this spread. A guidebook note is optional and kept
              separate, with a source field.
            </p>
          </div>
          <div className="card p-4">
            <h2 className="text-[12.5px] font-semibold text-slate-800">Saved to your account</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Questions and reflections are saved to your account, so they load on another device. Nothing
              is saved before you sign in, and your text is not sent to analytics.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11.5px] leading-5 text-slate-600">
          Interpretations are personal and open-ended. This journal does not predict or guarantee
          outcomes, and it does not give medical, legal or financial advice.
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={startReading} className="btn-primary h-10 px-4 text-xs">
            <MoonStar className="h-4 w-4" /> Start a reading
          </button>
          <button type="button" onClick={() => setView("library")} className="btn-secondary h-10 px-4 text-xs">
            <CalendarDays className="h-4 w-4" /> Browse past readings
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
          <ShieldCheck className="mr-1 inline h-3 w-3" /> An account is needed before anything is saved.
          Export a backup when your journal matters.
        </p>
      </div>
    );
  }

  if (view === "editor" && editing) {
    return (
      <div>
        <AccountSaveBar slug="tarot-journal" toolName="Tarot Reflection Journal" status={status} error={error} />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] text-slate-500">
            Your readings are saved to your account. The journal does not predict outcomes.
          </p>
          <div className="flex gap-2">
            {navButton("library", "Journal", <CalendarDays className="h-3.5 w-3.5" />)}
            {navButton("spreads", `Spreads (${journal.spreads.length})`, <Sparkles className="h-3.5 w-3.5" />)}
            {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
          </div>
        </div>
        <ReadingEditor
          reading={editing}
          spreads={journal.spreads}
          savedLabel={savedLabel}
          onPatch={patchEditing}
          onBack={() => setView("library")}
          onSave={() => {
            if (!signedIn) {
              window.alert("Sign in to save. Nothing has been saved yet.");
              return;
            }
            void saveNow().then((saved) => {
              if (!saved) window.alert("Could not save to your account. Check your connection.");
            });
          }}
          onDuplicate={duplicateEditing}
          onArchive={toggleArchive}
          onDelete={deleteEditing}
          onSaveSpread={saveSpread}
        />
      </div>
    );
  }

  return (
    <div>
      <AccountSaveBar slug="tarot-journal" toolName="Tarot Reflection Journal" status={status} error={error} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Tarot Reflection Journal</h1>
          <p className="mt-1 text-[12px] text-slate-500">
            Private readings and reflections. Interpretations are yours.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {view !== "library" ? navButton("library", "Journal", <CalendarDays className="h-3.5 w-3.5" />) : null}
          <button type="button" onClick={startReading} className="btn-primary h-8 px-3 text-[11.5px]">
            <Plus className="h-3.5 w-3.5" /> New reading
          </button>
          {navButton("spreads", `Spreads (${journal.spreads.length})`, <Sparkles className="h-3.5 w-3.5" />)}
          {navButton("data", "Backup", <Download className="h-3.5 w-3.5" />)}
        </div>
      </div>

      {view === "library" ? (
        <>
          <section className="card mt-3 p-4">
            <label className="relative block">
              <span className="sr-only">Search readings</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={filters.query}
                onChange={(event) => setFilters({ ...filters, query: event.target.value })}
                placeholder="Search questions, notes, cards, decks, tags and reflections"
                className="field h-9 w-full pl-9 text-[12px]"
              />
            </label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="sr-only">Deck</span>
                <select
                  value={filters.deck}
                  onChange={(event) => setFilters({ ...filters, deck: event.target.value })}
                  className="field h-9 w-full text-[12px]"
                >
                  <option value="">Any deck</option>
                  {allDecks(journal.readings).map((deck) => (
                    <option key={deck} value={deck}>
                      {deck}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="sr-only">Spread</span>
                <select
                  value={filters.spread}
                  onChange={(event) => setFilters({ ...filters, spread: event.target.value })}
                  className="field h-9 w-full text-[12px]"
                >
                  <option value="">Any spread</option>
                  {allSpreads(journal.readings).map((spread) => (
                    <option key={spread} value={spread}>
                      {spread}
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
                  {allTags(journal.readings).map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="sr-only">Sort</span>
                <select
                  value={filters.sort}
                  onChange={(event) => setFilters({ ...filters, sort: event.target.value as Filters["sort"] })}
                  className="field h-9 w-full text-[12px]"
                >
                  <option value="date">Reading date</option>
                  <option value="edited">Recently edited</option>
                </select>
              </label>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">From</span>
                <input
                  type="date"
                  value={filters.from}
                  onChange={(event) => setFilters({ ...filters, from: event.target.value })}
                  className="field mt-1 h-8 w-full text-[11.5px]"
                />
              </label>
              <label className="block">
                <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">To</span>
                <input
                  type="date"
                  value={filters.to}
                  onChange={(event) => setFilters({ ...filters, to: event.target.value })}
                  className="field mt-1 h-8 w-full text-[11.5px]"
                />
              </label>
              <div className="flex flex-wrap items-center gap-3 pt-4">
                <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={filters.awaiting}
                    onChange={(event) => setFilters({ ...filters, awaiting: event.target.checked })}
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  No reflection yet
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
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-4">
                <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={filters.showCounts}
                    onChange={(event) => setFilters({ ...filters, showCounts: event.target.checked })}
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  Show card counts
                </label>
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="text-[11.5px] text-slate-500 hover:underline"
                >
                  Reset filters
                </button>
              </div>
            </div>
          </section>

          {filters.showCounts ? (
            <section className="card mt-2 p-4">
              <h2 className="text-[12.5px] font-semibold text-slate-800">Card counts</h2>
              <p className="mt-1 text-[11px] leading-4 text-slate-500">
                Counts of cards in the readings shown. They describe your saved entries. They do not show
                what will happen.
              </p>
              {counts.length === 0 ? (
                <p className="mt-2 text-[11.5px] text-slate-400">No cards recorded in these readings.</p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {counts.map((entry) => (
                    <li
                      key={entry.card}
                      className="rounded-full border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {entry.card} · {entry.count}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          <p className="mt-3 text-[11.5px] text-slate-500" aria-live="polite">
            {visible.length} {visible.length === 1 ? "reading" : "readings"}
          </p>

          {visible.length === 0 ? (
            <div className="card mt-2 p-6 text-center">
              <p className="text-[13px] text-slate-600">
                {journal.readings.length === 0
                  ? "No readings yet. Start with one card or your own spread."
                  : "No readings match these filters."}
              </p>
              <button type="button" onClick={startReading} className="btn-primary mt-3 h-8 px-3 text-[11.5px]">
                <Plus className="h-3.5 w-3.5" /> New reading
              </button>
            </div>
          ) : (
            <ul className="mt-2 space-y-2">
              {visible.map((reading) => (
                <li key={reading.id}>
                  <button
                    type="button"
                    onClick={() => openReading(reading.id)}
                    className="card w-full p-4 text-left transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                        {formatDateTime(reading.dateTime)}
                      </span>
                      <span className="text-[14px] font-semibold text-slate-900">
                        {reading.questionOrTheme || "Open reflection"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-slate-500">
                      {[reading.deckName, reading.spreadName].filter(Boolean).join(" · ")}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                      <span>
                        {hasCards(reading)} card{hasCards(reading) === 1 ? "" : "s"}
                      </span>
                      {reading.reflections.length > 0 ? (
                        <span className="rounded-full border border-slate-300 px-2 py-0.5">
                          Reflection added
                        </span>
                      ) : null}
                      {reflectionDue(reading) ? (
                        <span className="rounded-full border border-slate-300 px-2 py-0.5">Reflection due</span>
                      ) : null}
                      {reading.followUpDate ? <span>Follow-up: {formatDay(reading.followUpDate)}</span> : null}
                      {reading.archived ? <span>Archived</span> : null}
                    </div>
                    {reading.tags.length ? (
                      <p className="mt-1 text-[11px] text-slate-400">
                        {reading.tags.map((tag) => `#${tag}`).join("  ")}
                      </p>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      {view === "spreads" ? (
        <section className="card mt-3 p-4">
          <h2 className="text-[13px] font-semibold text-slate-800">Spreads</h2>
          <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
            Built-in spreads are optional templates with neutral positions. To make your own, open a
            reading, set the positions, then use “Save as spread”.
          </p>
          <ul className="mt-2 space-y-2">
            {BUILTIN_SPREADS.map((spread) => (
              <li key={spread.id} className="rounded-lg border border-slate-200 p-2">
                <p className="text-[12px] font-medium text-slate-800">{spread.name}</p>
                <p className="text-[11px] text-slate-500">
                  {spread.positions.length} position{spread.positions.length === 1 ? "" : "s"} ·{" "}
                  {spread.positions.map((position) => position.name).join(", ")}
                </p>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 text-[12px] font-semibold text-slate-700">My spreads</h3>
          {journal.spreads.length === 0 ? (
            <p className="mt-1 text-[11.5px] text-slate-400">No saved spreads yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {journal.spreads.map((spread) => (
                <li key={spread.id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-2">
                  <div>
                    <p className="text-[12px] font-medium text-slate-800">{spread.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {spread.positions.length} position{spread.positions.length === 1 ? "" : "s"} ·{" "}
                      {spread.positions.map((position) => position.name || "Untitled").join(", ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteSpread(spread)}
                    className="btn-ghost h-7 px-2 text-[11px] text-rose-700"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {view === "data" ? (
        <>
          <section className="mt-3 grid gap-3 lg:grid-cols-2">
            <div className="card p-4">
              <h2 className="text-[13px] font-semibold text-slate-800">Backup and privacy</h2>
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                Readings, questions and reflections are stored in your account. The server keeps them so
                they load on any device. They are not sent to analytics or AI services. Sign-in is needed
                before anything is saved.
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[11.5px] text-slate-600">
                <div>
                  <dt className="text-slate-400">Readings</dt>
                  <dd>{journal.readings.length}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Spreads</dt>
                  <dd>{journal.spreads.length}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Saved data size</dt>
                  <dd>{Math.round(bytes / 1024)} KB</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Last backup</dt>
                  <dd>{journal.lastBackupAt ? formatDay(journal.lastBackupAt) : "Never"}</dd>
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
                The backup includes every field: questions, cards, interpretations, reference meanings and
                reflections. Keep it somewhere safe.
              </p>
            </div>

            <div className="card p-4">
              <h2 className="text-[13px] font-semibold text-slate-800">Import a backup</h2>
              <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
                The preview shows what the file holds before anything changes. You can merge, skip
                duplicates or add them as new readings.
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
                  Delete all journal data
                </button>
              </div>
            </div>
          </section>
        </>
      ) : null}

      <p className="mt-4 text-[11px] leading-5 text-slate-400">
        <ShieldCheck className="mr-1 inline h-3 w-3" /> Saved to your account, not to analytics. Card
        interpretations vary and are not a certainty. Sign-in is needed before any data is saved.
      </p>
    </div>
  );
}
