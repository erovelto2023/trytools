"use client";

import { useState } from "react";
import { Archive, ChevronLeft, Download, Link2, Plus, Printer, Trash2, Unlink } from "lucide-react";
import { downloadEntryPdf, printEntry } from "@/lib/herbs/print";
import {
  CATEGORIES,
  CAUTION_TYPES,
  SCOPES,
  SUBSTITUTION_KINDS,
  categoryLabel,
  cautionCount,
  newCaution,
  newSubstitution,
  type Caution,
  type CautionType,
  type Category,
  type MaterialEntry,
  type SafetyScope,
  type Source,
  type Substitution,
  type SubstitutionKind,
} from "@/lib/herbs/model";

function splitList(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 20);
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] leading-4 text-slate-400">{hint}</span> : null}
    </label>
  );
}

function Textarea({
  value,
  onChange,
  rows = 4,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <textarea
      value={value}
      onChange={(event) => onChange(event.target.value.slice(0, 200_000))}
      rows={rows}
      placeholder={placeholder}
      className="field mt-1 w-full"
    />
  );
}

export function MaterialEditor({
  entry,
  sources,
  savedLabel,
  onPatch,
  onBack,
  onSave,
  onArchive,
  onDelete,
  onOpenSources,
  onLinkSource,
  onUnlinkSource,
}: {
  entry: MaterialEntry;
  sources: Source[];
  savedLabel: string;
  onPatch: (patch: Partial<MaterialEntry>) => void;
  onBack: () => void;
  onSave: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onOpenSources: () => void;
  onLinkSource: (id: string) => void;
  onUnlinkSource: (id: string) => void;
}) {
  const [sourceToLink, setSourceToLink] = useState("");
  const linked = entry.sourceIds
    .map((id) => sources.find((source) => source.id === id))
    .filter((source): source is Source => Boolean(source));
  const linkable = sources.filter((source) => !entry.sourceIds.includes(source.id));

  function patchCaution(id: string, patch: Partial<Caution>) {
    onPatch({
      cautions: entry.cautions.map((caution) => (caution.id === id ? { ...caution, ...patch } : caution)),
    });
  }

  function patchSubstitution(id: string, patch: Partial<Substitution>) {
    onPatch({
      substitutions: entry.substitutions.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="btn-ghost h-8 px-2 text-xs">
          <ChevronLeft className="h-3.5 w-3.5" /> Notebook
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span aria-live="polite" className="text-[11.5px] text-slate-400">
            {savedLabel}
          </span>
          <button type="button" onClick={onSave} className="btn-primary h-8 px-3 text-[11.5px]">
            Save entry
          </button>
          <button type="button" onClick={onArchive} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Archive className="h-3.5 w-3.5" /> {entry.archived ? "Unarchive" : "Archive"}
          </button>
          <button
            type="button"
            onClick={() => printEntry(entry, sources)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => void downloadEntryPdf(entry, sources)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Download className="h-3.5 w-3.5" /> Save PDF
          </button>
          <button type="button" onClick={onDelete} className="btn-ghost h-8 px-2 text-[11.5px] text-rose-700">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      <section className="card mt-3 p-5">
        <label className="block">
          <span className="sr-only">Common name</span>
          <input
            value={entry.commonName}
            onChange={(event) => onPatch({ commonName: event.target.value.slice(0, 200) })}
            placeholder="Common name, for example Rosemary"
            className="w-full border-0 bg-transparent p-0 text-xl font-semibold tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none"
          />
        </label>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Category">
            <select
              value={entry.category}
              onChange={(event) => onPatch({ category: event.target.value as Category })}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              {CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Botanical name (optional)" hint="Your own entry. This tool does not identify plants.">
            <input
              value={entry.botanicalName}
              onChange={(event) => onPatch({ botanicalName: event.target.value.slice(0, 200) })}
              placeholder="Optional"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </Field>
          <Field label="Form or plant part">
            <input
              value={entry.materialForm}
              onChange={(event) => onPatch({ materialForm: event.target.value.slice(0, 200) })}
              placeholder="Optional, for example dried leaf"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </Field>
          <Field label="Last reviewed">
            <input
              type="date"
              value={entry.lastReviewedAt}
              onChange={(event) => onPatch({ lastReviewedAt: event.target.value })}
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </Field>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Regional or other names">
            <input
              value={entry.regionalNames.join(", ")}
              onChange={(event) => onPatch({ regionalNames: splitList(event.target.value) })}
              placeholder="Optional, comma separated"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </Field>
          <Field label="Tags">
            <input
              value={entry.tags.join(", ")}
              onChange={(event) => onPatch({ tags: splitList(event.target.value) })}
              placeholder="Comma separated"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </Field>
        </div>
      </section>

      <details open className="card mt-3 p-5">
        <summary className="cursor-pointer text-[13px] font-semibold text-slate-800">
          Spiritual associations
        </summary>
        <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
          Symbolic or practice meaning, written by you. This is not health information, and it does not
          prove a medical effect.
        </p>
        <div className="mt-2">
          <Textarea
            value={entry.spiritualNotes}
            onChange={(spiritualNotes) => onPatch({ spiritualNotes })}
            rows={3}
            placeholder="What this material means in your practice."
          />
        </div>
      </details>

      <details className="card mt-3 p-5">
        <summary className="cursor-pointer text-[13px] font-semibold text-slate-800">
          Cultural or historical notes
        </summary>
        <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
          Add a source where you can. Avoid claims that a practice is the same for every person or
          community.
        </p>
        <div className="mt-2">
          <Textarea
            value={entry.culturalNotes}
            onChange={(culturalNotes) => onPatch({ culturalNotes })}
            rows={4}
            placeholder="Context you want to remember, in your own words."
          />
        </div>
      </details>

      <details className="card mt-3 p-5">
        <summary className="cursor-pointer text-[13px] font-semibold text-slate-800">
          Personal experience
        </summary>
        <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
          What you observed or used. Do not infer a medical effect from one experience.
        </p>
        <div className="mt-2">
          <Textarea
            value={entry.personalExperience}
            onChange={(personalExperience) => onPatch({ personalExperience })}
            rows={4}
            placeholder="What you did, when, and what you noticed."
          />
        </div>
      </details>

      <section className="card mt-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-800">Health and safety notes</h2>
            <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-[11px] leading-4 text-amber-900">
              Your notes only. Not assessed by TryTools. This tool gives no medical advice and does not
              decide whether a material is safe.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPatch({ cautions: [...entry.cautions, newCaution()] })}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Plus className="h-3.5 w-3.5" /> Add caution
          </button>
        </div>

        {entry.cautions.length === 0 ? (
          <p className="mt-3 text-[11.5px] text-slate-400">
            No caution notes yet. A missing note is not proof that a material is safe.
          </p>
        ) : null}

        {entry.cautions.map((caution) => (
          <div key={caution.id} className="mt-3 rounded-xl border border-slate-200 p-3">
            <div className="flex items-start gap-2">
              <textarea
                value={caution.description}
                onChange={(event) => patchCaution(caution.id, { description: event.target.value })}
                rows={2}
                aria-label="Caution note"
                placeholder="What is the note?"
                className="field min-w-0 flex-1 text-[12px]"
              />
              <button
                type="button"
                onClick={() =>
                  onPatch({ cautions: entry.cautions.filter((item) => item.id !== caution.id) })
                }
                aria-label="Remove caution"
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">Type</span>
                <select
                  value={caution.type}
                  onChange={(event) => patchCaution(caution.id, { type: event.target.value as CautionType })}
                  className="field mt-1 h-8 w-full text-[11.5px]"
                >
                  {CAUTION_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                  Scope
                </span>
                <select
                  value={caution.scope}
                  onChange={(event) =>
                    patchCaution(caution.id, { scope: event.target.value as SafetyScope })
                  }
                  className="field mt-1 h-8 w-full text-[11.5px]"
                >
                  {SCOPES.map((scope) => (
                    <option key={scope.id} value={scope.id}>
                      {scope.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                  Source
                </span>
                <select
                  value={caution.sourceId}
                  onChange={(event) => patchCaution(caution.id, { sourceId: event.target.value })}
                  className="field mt-1 h-8 w-full text-[11.5px]"
                >
                  <option value="">No source</option>
                  {linked.map((source) => (
                    <option key={source.id} value={source.id}>
                      {source.title || "Untitled source"}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                    Recorded
                  </span>
                  <input
                    type="date"
                    value={caution.recordedAt}
                    onChange={(event) => patchCaution(caution.id, { recordedAt: event.target.value })}
                    className="field mt-1 h-8 w-full text-[11.5px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                    Reviewed
                  </span>
                  <input
                    type="date"
                    value={caution.reviewedAt}
                    onChange={(event) => patchCaution(caution.id, { reviewedAt: event.target.value })}
                    className="field mt-1 h-8 w-full text-[11.5px]"
                  />
                </label>
              </div>
            </div>
            <input
              value={caution.nextStep}
              onChange={(event) => patchCaution(caution.id, { nextStep: event.target.value.slice(0, 2000) })}
              placeholder="Your alternative or next step (optional)"
              aria-label="Next step"
              className="field mt-2 h-8 w-full text-[11.5px]"
            />
          </div>
        ))}
      </section>

      <details className="card mt-3 p-5">
        <summary className="cursor-pointer text-[13px] font-semibold text-slate-800">
          Allergies and sensitivities
        </summary>
        <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
          A private note for you. It saves to your account. Record only what you choose to write.
        </p>
        <div className="mt-2">
          <Textarea
            value={entry.allergySensitivityNotes}
            onChange={(allergySensitivityNotes) => onPatch({ allergySensitivityNotes })}
            rows={3}
            placeholder="Personal avoidances or sensitivities (optional)."
          />
        </div>
      </details>

      <section className="card mt-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-800">Substitutions and alternatives</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              A substitution is your choice. It is not a claim that it is medically safer.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPatch({ substitutions: [...entry.substitutions, newSubstitution()] })}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Plus className="h-3.5 w-3.5" /> Add alternative
          </button>
        </div>
        {entry.substitutions.map((item) => (
          <div key={item.id} className="mt-2 flex flex-wrap items-center gap-2">
            <select
              value={item.kind}
              onChange={(event) =>
                patchSubstitution(item.id, { kind: event.target.value as SubstitutionKind })
              }
              aria-label="Alternative type"
              className="field h-8 text-[11.5px]"
            >
              {SUBSTITUTION_KINDS.map((kind) => (
                <option key={kind.id} value={kind.id}>
                  {kind.label}
                </option>
              ))}
            </select>
            <input
              value={item.note}
              onChange={(event) => patchSubstitution(item.id, { note: event.target.value.slice(0, 4000) })}
              placeholder="Why you chose it (optional)"
              aria-label="Alternative note"
              className="field h-8 min-w-0 flex-1 text-[11.5px]"
            />
            <button
              type="button"
              onClick={() =>
                onPatch({ substitutions: entry.substitutions.filter((entryItem) => entryItem.id !== item.id) })
              }
              aria-label="Remove alternative"
              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </section>

      <section className="card mt-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-800">Sources</h2>
            <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
              {entry.sourceIds.length} linked. A source category is descriptive, not a quality score.
            </p>
          </div>
          <button type="button" onClick={onOpenSources} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            Manage sources
          </button>
        </div>

        {linked.length ? (
          <ul className="mt-2 space-y-2">
            {linked.map((source) => (
              <li key={source.id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-2">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-slate-800">{source.title || "Untitled source"}</p>
                  <p className="text-[11px] text-slate-500">
                    {[source.authorOrOrganization, source.publisher, source.publicationDate]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUnlinkSource(source.id)}
                  className="btn-ghost h-7 px-2 text-[11px]"
                >
                  <Unlink className="h-3 w-3" /> Unlink
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[11.5px] text-slate-400">No sources linked yet.</p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={sourceToLink}
            onChange={(event) => setSourceToLink(event.target.value)}
            aria-label="Source to link"
            className="field h-8 min-w-0 flex-1 text-[11.5px]"
          >
            <option value="">Choose a source</option>
            {linkable.map((source) => (
              <option key={source.id} value={source.id}>
                {source.title || "Untitled source"}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!sourceToLink}
            onClick={() => {
              if (!sourceToLink) return;
              onLinkSource(sourceToLink);
              setSourceToLink("");
            }}
            className="btn-secondary h-8 px-2.5 text-[11.5px] disabled:opacity-50"
          >
            <Link2 className="h-3.5 w-3.5" /> Link
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-4 text-slate-400">
          {categoryLabel(entry.category)} · {cautionCount(entry)} caution
          {cautionCount(entry) === 1 ? "" : "s"} · {entry.substitutions.length} alternative
          {entry.substitutions.length === 1 ? "" : "s"}
        </p>
      </section>
    </div>
  );
}
