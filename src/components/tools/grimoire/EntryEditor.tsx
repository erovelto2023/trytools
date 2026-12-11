"use client";

import { useState } from "react";
import {
  Archive,
  ChevronLeft,
  Copy,
  Download,
  Link2,
  Plus,
  Printer,
  Quote,
  Trash2,
  Unlink,
} from "lucide-react";
import { downloadEntryPdf, printEntry } from "@/lib/grimoire/print";
import {
  ENTRY_TYPES,
  PROVENANCE,
  SOURCE_TYPES,
  newReference,
  provenanceLabel,
  referenceSummary,
  type Entry,
  type EntryType,
  type Reference,
  type Section,
} from "@/lib/grimoire/model";

function splitList(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 20);
}

function ProvenancePicker({
  value,
  custom,
  onChange,
  onAddCustom,
}: {
  value: string[];
  custom: string[];
  onChange: (next: string[]) => void;
  onAddCustom: (label: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const labels = [
    ...PROVENANCE,
    ...custom
      .filter((label) => !PROVENANCE.some((item) => item.id === label))
      .map((label) => ({ id: label, label, description: "Your own label." })),
  ];

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {labels.map((label) => (
          <button
            key={label.id}
            type="button"
            onClick={() => toggle(label.id)}
            aria-pressed={value.includes(label.id)}
            title={label.description}
            className={`rounded-full border px-3 py-1.5 text-[11.5px] transition ${
              value.includes(label.id)
                ? "border-brand-300 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            {label.label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value.slice(0, 40))}
          placeholder="Add your own label"
          aria-label="New provenance label"
          className="field h-8 max-w-56 text-[12px]"
        />
        <button
          type="button"
          onClick={() => {
            const label = draft.trim();
            if (!label) return;
            onAddCustom(label);
            if (!value.includes(label)) onChange([...value, label]);
            setDraft("");
          }}
          className="btn-secondary h-8 px-2.5 text-[11.5px]"
        >
          <Plus className="h-3.5 w-3.5" /> Add
        </button>
      </div>
    </div>
  );
}

export function EntryEditor({
  entry,
  entries,
  references,
  customProvenance,
  onChange,
  onBack,
  onSave,
  onDuplicate,
  onArchive,
  onDelete,
  onCreateReference,
  onAddCustomProvenance,
  savedLabel,
}: {
  entry: Entry;
  entries: Entry[];
  references: Reference[];
  customProvenance: string[];
  onChange: (entry: Entry) => void;
  onBack: () => void;
  onSave: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onCreateReference: (reference: Reference) => void;
  onAddCustomProvenance: (label: string) => void;
  savedLabel: string;
}) {
  const [refDraft, setRefDraft] = useState({ title: "", author: "", url: "", sourceType: "Book" });
  const [linkPick, setLinkPick] = useState("");
  const [relatedPick, setRelatedPick] = useState("");

  const linked = entry.referenceIds
    .map((id) => references.find((reference) => reference.id === id))
    .filter((reference): reference is Reference => Boolean(reference));
  const availableRefs = references.filter((reference) => !entry.referenceIds.includes(reference.id));
  const related = entry.relatedEntryIds
    .map((id) => entries.find((item) => item.id === id))
    .filter((item): item is Entry => Boolean(item));
  const relatedOptions = entries.filter(
    (item) => item.id !== entry.id && !entry.relatedEntryIds.includes(item.id)
  );

  function patch(next: Partial<Entry>) {
    onChange({ ...entry, ...next });
  }

  function patchSection(id: string, next: Partial<Section>) {
    patch({ sections: entry.sections.map((section) => (section.id === id ? { ...section, ...next } : section)) });
  }

  function addSection() {
    patch({
      sections: [
        ...entry.sections,
        { id: crypto.randomUUID(), heading: "My reflection", body: "", provenance: [] },
      ],
    });
  }

  function addQuickReference() {
    if (!refDraft.title.trim()) return;
    const reference: Reference = {
      ...newReference(),
      title: refDraft.title.trim(),
      author: refDraft.author.trim(),
      url: refDraft.url.trim(),
      sourceType: refDraft.sourceType,
    };
    onCreateReference(reference);
    patch({ referenceIds: [...entry.referenceIds, reference.id] });
    setRefDraft({ title: "", author: "", url: "", sourceType: "Book" });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button type="button" onClick={onBack} className="btn-ghost h-8 px-2 text-xs">
          <ChevronLeft className="h-3.5 w-3.5" /> Library
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span aria-live="polite" className="text-[11.5px] text-slate-400">
            {savedLabel}
          </span>
          <button type="button" onClick={onSave} className="btn-primary h-8 px-3 text-[11.5px]">
            Save entry
          </button>
          <button type="button" onClick={onDuplicate} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <button type="button" onClick={onArchive} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Archive className="h-3.5 w-3.5" /> {entry.archived ? "Unarchive" : "Archive"}
          </button>
          <button
            type="button"
            onClick={() => printEntry(entry, references, customProvenance)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => void downloadEntryPdf(entry, references, customProvenance)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Download className="h-3.5 w-3.5" /> Save PDF
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="btn-ghost h-8 px-2 text-[11.5px] text-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      <section className="card mt-3 p-5 print:hidden">
        <label className="block">
          <span className="sr-only">Entry title</span>
          <input
            value={entry.title}
            onChange={(event) => patch({ title: event.target.value.slice(0, 200) })}
            placeholder="Untitled entry"
            className="w-full border-0 bg-transparent p-0 text-xl font-semibold tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none"
          />
        </label>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Type</span>
            <select
              value={entry.type}
              onChange={(event) => patch({ type: event.target.value as EntryType })}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              {ENTRY_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Date of the entry
            </span>
            <input
              type="date"
              value={entry.entryDate}
              onChange={(event) => patch({ entryDate: event.target.value })}
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Tradition or community
            </span>
            <input
              value={entry.traditionLabel}
              onChange={(event) => patch({ traditionLabel: event.target.value.slice(0, 200) })}
              placeholder="Optional, your words"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Location note
            </span>
            <input
              value={entry.locationNote}
              onChange={(event) => patch({ locationNote: event.target.value.slice(0, 200) })}
              placeholder="Optional, not GPS"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Tags</span>
            <input
              value={entry.tags.join(", ")}
              onChange={(event) => patch({ tags: splitList(event.target.value) })}
              placeholder="Comma separated"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Collections
            </span>
            <input
              value={entry.collections.join(", ")}
              onChange={(event) => patch({ collections: splitList(event.target.value) })}
              placeholder="Comma separated"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
        </div>

        <label className="mt-3 block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Body (plain text)
          </span>
          <textarea
            value={entry.body}
            onChange={(event) => patch({ body: event.target.value.slice(0, 200_000) })}
            rows={8}
            placeholder="Write your note, observation, or reflection."
            className="field mt-1 w-full"
          />
        </label>

        <div className="mt-4">
          <p className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Provenance
          </p>
          <p className="mt-1 text-[11px] leading-5 text-slate-400">
            These labels record what you say about the origin. They do not verify a claim.
          </p>
          <div className="mt-2">
            <ProvenancePicker
              value={entry.provenance}
              custom={customProvenance}
              onChange={(provenance) => patch({ provenance })}
              onAddCustom={onAddCustomProvenance}
            />
          </div>
        </div>
      </section>

      <section className="card mt-3 p-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-800">Sections with their own provenance</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              Use a section for source notes, a quotation summary, or your own reflection, and label each part.
            </p>
          </div>
          <button type="button" onClick={addSection} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Plus className="h-3.5 w-3.5" /> Add section
          </button>
        </div>

        {entry.sections.map((section) => (
          <div key={section.id} className="mt-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
            <div className="flex items-center gap-2">
              <input
                value={section.heading}
                onChange={(event) => patchSection(section.id, { heading: event.target.value.slice(0, 120) })}
                aria-label="Section heading"
                placeholder="Section heading"
                className="field h-8 min-w-0 flex-1 text-[12px] font-medium"
              />
              <button
                type="button"
                onClick={() => patch({ sections: entry.sections.filter((item) => item.id !== section.id) })}
                aria-label="Remove section"
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <textarea
              value={section.body}
              onChange={(event) => patchSection(section.id, { body: event.target.value.slice(0, 200_000) })}
              aria-label="Section body"
              rows={3}
              placeholder="Write this part here."
              className="field mt-2 w-full"
            />
            <div className="mt-2">
              <ProvenancePicker
                value={section.provenance}
                custom={customProvenance}
                onChange={(provenance) => patchSection(section.id, { provenance })}
                onAddCustom={onAddCustomProvenance}
              />
            </div>
          </div>
        ))}
      </section>

      {entry.type === "ritual" && (
        <section className="card mt-3 p-5 print:hidden">
          <h2 className="text-[13px] font-semibold text-slate-800">Ritual details</h2>
          <p className="mt-1 text-[11.5px] text-slate-500">All fields are optional. Use only what helps you.</p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                Purpose or intention
              </span>
              <input
                value={entry.ritual.intention}
                onChange={(event) =>
                  patch({ ritual: { ...entry.ritual, intention: event.target.value.slice(0, 2000) } })
                }
                className="field mt-1 w-full"
              />
            </label>
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                Context or observance
              </span>
              <input
                value={entry.ritual.context}
                onChange={(event) =>
                  patch({ ritual: { ...entry.ritual, context: event.target.value.slice(0, 2000) } })
                }
                className="field mt-1 w-full"
              />
            </label>
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                Materials
              </span>
              <input
                value={entry.ritual.materials}
                onChange={(event) =>
                  patch({ ritual: { ...entry.ritual, materials: event.target.value.slice(0, 2000) } })
                }
                disabled={entry.ritual.noMaterials}
                placeholder={entry.ritual.noMaterials ? "No materials needed" : "Optional"}
                className="field mt-1 w-full"
              />
            </label>
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                Estimated time
              </span>
              <input
                value={entry.ritual.minutes}
                onChange={(event) =>
                  patch({ ritual: { ...entry.ritual, minutes: event.target.value.slice(0, 20) } })
                }
                placeholder="For example: 20 minutes"
                className="field mt-1 w-full"
              />
            </label>
          </div>

          <label className="mt-2 flex items-center gap-2 text-[12px] text-slate-700">
            <input
              type="checkbox"
              checked={entry.ritual.noMaterials}
              onChange={(event) =>
                patch({ ritual: { ...entry.ritual, noMaterials: event.target.checked } })
              }
              className="h-4 w-4 accent-brand-600"
            />
            No materials needed
          </label>

          <label className="mt-3 block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Steps
            </span>
            <textarea
              value={entry.ritual.steps}
              onChange={(event) =>
                patch({ ritual: { ...entry.ritual, steps: event.target.value.slice(0, 20_000) } })
              }
              rows={5}
              className="field mt-1 w-full"
            />
          </label>
          <label className="mt-3 block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Adaptations or access notes
            </span>
            <textarea
              value={entry.ritual.adaptations}
              onChange={(event) =>
                patch({ ritual: { ...entry.ritual, adaptations: event.target.value.slice(0, 4000) } })
              }
              rows={2}
              className="field mt-1 w-full"
            />
          </label>
          <label className="mt-3 block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Reflection after practice
            </span>
            <textarea
              value={entry.ritual.reflection}
              onChange={(event) =>
                patch({ ritual: { ...entry.ritual, reflection: event.target.value.slice(0, 20_000) } })
              }
              rows={3}
              className="field mt-1 w-full"
            />
          </label>
        </section>
      )}

      <section className="card mt-3 p-5 print:hidden">
        <h2 className="text-[13px] font-semibold text-slate-800">References</h2>
        <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
          Link a source to this entry. Use short quotations only, with attribution.
        </p>

        {linked.length === 0 ? (
          <p className="mt-2 text-[12px] text-slate-400">No references linked.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {linked.map((reference) => (
              <li key={reference.id} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2">
                <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-slate-800">
                    {reference.title || "Untitled reference"}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{referenceSummary(reference)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => patch({ referenceIds: entry.referenceIds.filter((id) => id !== reference.id) })}
                  aria-label={`Unlink ${reference.title || "reference"}`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Unlink className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="min-w-56 flex-1">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Link an existing reference
            </span>
            <select
              value={linkPick}
              onChange={(event) => setLinkPick(event.target.value)}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              <option value="">Choose a reference</option>
              {availableRefs.map((reference) => (
                <option key={reference.id} value={reference.id}>
                  {reference.title || "Untitled reference"}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!linkPick}
            onClick={() => {
              if (!linkPick) return;
              patch({ referenceIds: [...entry.referenceIds, linkPick] });
              setLinkPick("");
            }}
            className="btn-secondary h-9 px-3 text-[11.5px] disabled:opacity-40"
          >
            <Link2 className="h-3.5 w-3.5" /> Link
          </button>
        </div>

        <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <summary className="cursor-pointer text-[12px] font-medium text-slate-700">
            Add a new reference
          </summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10.5px] uppercase text-slate-500">Title</span>
              <input
                value={refDraft.title}
                onChange={(event) => setRefDraft({ ...refDraft, title: event.target.value.slice(0, 300) })}
                className="field mt-1 h-9 w-full text-[12px]"
              />
            </label>
            <label className="block">
              <span className="text-[10.5px] uppercase text-slate-500">Author or creator</span>
              <input
                value={refDraft.author}
                onChange={(event) => setRefDraft({ ...refDraft, author: event.target.value.slice(0, 200) })}
                className="field mt-1 h-9 w-full text-[12px]"
              />
            </label>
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
            <label className="block">
              <span className="text-[10.5px] uppercase text-slate-500">URL or identifier</span>
              <input
                value={refDraft.url}
                onChange={(event) => setRefDraft({ ...refDraft, url: event.target.value.slice(0, 2000) })}
                className="field mt-1 h-9 w-full text-[12px]"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={addQuickReference}
            className="btn-secondary mt-2 h-8 px-3 text-[11.5px]"
          >
            <Plus className="h-3.5 w-3.5" /> Add and link
          </button>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Add the rest of the details later in References.
          </p>
        </details>
      </section>

      <section className="card mt-3 p-5 print:hidden">
        <h2 className="text-[13px] font-semibold text-slate-800">Related entries</h2>
        {related.length > 0 && (
          <ul className="mt-2 space-y-1">
            {related.map((item) => (
              <li key={item.id} className="flex items-center gap-2 text-[12px] text-slate-700">
                <Link2 className="h-3.5 w-3.5 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{item.title || "Untitled"}</span>
                <button
                  type="button"
                  onClick={() => patch({ relatedEntryIds: entry.relatedEntryIds.filter((id) => id !== item.id) })}
                  aria-label={`Unlink ${item.title || "entry"}`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Unlink className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="min-w-56 flex-1">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Link another entry
            </span>
            <select
              value={relatedPick}
              onChange={(event) => setRelatedPick(event.target.value)}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              <option value="">Choose an entry</option>
              {relatedOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title || "Untitled"}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!relatedPick}
            onClick={() => {
              if (!relatedPick) return;
              patch({ relatedEntryIds: [...entry.relatedEntryIds, relatedPick] });
              setRelatedPick("");
            }}
            className="btn-secondary h-9 px-3 text-[11.5px] disabled:opacity-40"
          >
            <Link2 className="h-3.5 w-3.5" /> Link
          </button>
        </div>
      </section>

      <section className="mt-4 rounded-xl bg-slate-50 p-3 print:hidden">
        <p className="text-[11px] leading-5 text-slate-500">
          Saved in this browser only. Browser storage is not encrypted and can be cleared by your
          browser. Export a backup to keep a copy.
        </p>
      </section>

      <section className="hidden print:block">
        <h1 className="text-xl font-semibold">{entry.title || "Untitled entry"}</h1>
        <p className="mt-1 text-xs">
          {ENTRY_TYPES.find((type) => type.id === entry.type)?.label} ·{" "}
          {entry.provenance.map((id) => provenanceLabel(id, customProvenance)).join(", ") || "No provenance"}
          {entry.entryDate ? ` · ${entry.entryDate}` : ""}
          {entry.traditionLabel ? ` · ${entry.traditionLabel}` : ""}
        </p>
        <p className="mt-3 text-sm whitespace-pre-wrap">{entry.body}</p>
        {entry.sections.map((section) => (
          <div key={section.id} className="mt-3">
            <h2 className="text-sm font-semibold">{section.heading || "Section"}</h2>
            <p className="text-xs">
              {section.provenance.map((id) => provenanceLabel(id, customProvenance)).join(", ")}
            </p>
            <p className="text-sm whitespace-pre-wrap">{section.body}</p>
          </div>
        ))}
        {entry.type === "ritual" && (
          <div className="mt-3 text-sm">
            {entry.ritual.intention && <p>Intention: {entry.ritual.intention}</p>}
            {entry.ritual.context && <p>Context: {entry.ritual.context}</p>}
            <p>Materials: {entry.ritual.noMaterials ? "No materials needed" : entry.ritual.materials || "None listed"}</p>
            {entry.ritual.minutes && <p>Time: {entry.ritual.minutes}</p>}
            {entry.ritual.steps && <p className="mt-2 whitespace-pre-wrap">Steps: {entry.ritual.steps}</p>}
            {entry.ritual.adaptations && <p className="mt-2 whitespace-pre-wrap">Adaptations: {entry.ritual.adaptations}</p>}
            {entry.ritual.reflection && <p className="mt-2 whitespace-pre-wrap">Reflection: {entry.ritual.reflection}</p>}
          </div>
        )}
        {linked.length > 0 && (
          <div className="mt-3 text-xs">
            <p className="font-semibold">References</p>
            <ul>
              {linked.map((reference) => (
                <li key={reference.id}>
                  {reference.title} — {referenceSummary(reference)}
                  {reference.url ? ` — ${reference.url}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-4 text-[10px]">
          Exported from TryTools Grimoire. Provenance labels record the author's attribution. They do
          not verify a claim.
        </p>
      </section>
    </div>
  );
}
