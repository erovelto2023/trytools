"use client";

import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, Copy, Trash2 } from "lucide-react";
import {
  CONDITIONS,
  QUANTITY_STATUSES,
  conditionLabel,
  formatDateTime,
  type Category,
  type Condition,
  type Item,
  type QuantityStatus,
} from "@/lib/inventory/model";

export function ItemEditor({
  item,
  categories,
  savedLabel,
  onPatch,
  onBack,
  onSave,
  onDuplicate,
  onArchive,
  onDelete,
}: {
  item: Item;
  categories: Category[];
  savedLabel: string;
  onPatch: (patch: Partial<Item>) => void;
  onBack: () => void;
  onSave: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const [tagText, setTagText] = useState(item.tags.join(", "));

  useEffect(() => {
    setTagText(item.tags.join(", "));
  }, [item.id]);

  function parseTags(value: string): string[] {
    return [...new Set(value.split(",").map((tag) => tag.trim().slice(0, 40)).filter(Boolean))].slice(0, 30);
  }

  function commitTags() {
    const tags = parseTags(tagText);
    onPatch({ tags });
    setTagText(tags.join(", "));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="btn-ghost h-8 px-2 text-xs">
          Back to inventory
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span aria-live="polite" className="text-[11.5px] text-slate-400">
            {savedLabel}
          </span>
          <button type="button" onClick={onSave} className="btn-primary h-8 px-3 text-[11.5px]">
            Save changes
          </button>
          <button type="button" onClick={onDuplicate} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <button type="button" onClick={onArchive} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            {item.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            {item.archived ? "Restore" : "Archive"}
          </button>
          <button type="button" onClick={onDelete} className="btn-ghost h-8 px-2 text-[11.5px] text-rose-700">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      <section className="card mt-3 p-5">
        <label className="block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Item name</span>
          <input
            value={item.name}
            onChange={(event) => onPatch({ name: event.target.value.slice(0, 200) })}
            placeholder="For example: small brass dish"
            className="field mt-1 h-11 w-full text-[15px] font-medium"
          />
          {!item.name.trim() ? (
            <span className="mt-1 block text-[11px] text-amber-800">Add a name to keep this item in the list.</span>
          ) : null}
        </label>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Category</span>
            <select
              value={item.categoryId}
              onChange={(event) => onPatch({ categoryId: event.target.value })}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              <option value="">Uncategorized</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Storage location (optional)
            </span>
            <input
              value={item.storageLocation}
              onChange={(event) => onPatch({ storageLocation: event.target.value.slice(0, 200) })}
              placeholder="Box, shelf, drawer or room"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
        </div>

        <label className="mt-3 block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Variant or short description (optional)
          </span>
          <input
            value={item.description}
            onChange={(event) => onPatch({ description: event.target.value.slice(0, 500) })}
            placeholder="Size, colour, maker or other detail"
            className="field mt-1 h-9 w-full text-[12px]"
          />
        </label>
      </section>

      <section className="card mt-3 p-4">
        <h2 className="text-[12.5px] font-semibold text-slate-800">Quantity</h2>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">
          Use a count, a status, or leave it untracked. A status is your own record. It is not a safety
          verdict.
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Count</span>
            <input
              value={item.quantityValue}
              onChange={(event) => onPatch({ quantityValue: event.target.value.slice(0, 100) })}
              placeholder="For example 3"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Unit</span>
            <input
              value={item.quantityUnit}
              onChange={(event) => onPatch({ quantityUnit: event.target.value.slice(0, 40) })}
              placeholder="sticks, jars, pieces"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Status</span>
            <select
              value={item.quantityStatus}
              onChange={(event) => onPatch({ quantityStatus: event.target.value as QuantityStatus })}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              {QUANTITY_STATUSES.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="card mt-3 p-4">
        <h2 className="text-[12.5px] font-semibold text-slate-800">Condition</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Label</span>
            <select
              value={item.condition}
              onChange={(event) => onPatch({ condition: event.target.value as Condition })}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              {CONDITIONS.map((condition) => (
                <option key={condition.id} value={condition.id}>
                  {condition.label}
                </option>
              ))}
            </select>
          </label>
          {item.condition === "custom" ? (
            <label className="block">
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                Your label
              </span>
              <input
                value={item.customCondition}
                onChange={(event) => onPatch({ customCondition: event.target.value.slice(0, 80) })}
                placeholder="For example: lent to a friend"
                className="field mt-1 h-9 w-full text-[12px]"
              />
            </label>
          ) : (
            <div className="text-[11px] leading-4 text-slate-400">
              Current label: {conditionLabel(item)}
            </div>
          )}
        </div>

        <label className="mt-3 block max-w-xs">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Review or replenish by (optional)
          </span>
          <div className="mt-1 flex gap-2">
            <input
              type="date"
              value={item.reviewDate}
              onChange={(event) => onPatch({ reviewDate: event.target.value })}
              className="field h-9 w-full text-[12px]"
            />
            {item.reviewDate ? (
              <button
                type="button"
                onClick={() => onPatch({ reviewDate: "" })}
                className="btn-ghost h-9 px-2 text-[11px]"
              >
                Clear
              </button>
            ) : null}
          </div>
        </label>
        <p className="mt-1 text-[11px] text-slate-400">
          A date is only a reminder. This tool does not send notifications in the first release.
        </p>

        <label className="mt-3 block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Replacement or substitute note (optional)
          </span>
          <input
            value={item.replacementNote}
            onChange={(event) => onPatch({ replacementNote: event.target.value.slice(0, 20_000) })}
            placeholder="Your own note, for example a substitute you chose"
            className="field mt-1 h-9 w-full text-[12px]"
          />
          <span className="mt-1 block text-[11px] text-slate-400">
            The app does not suggest replacements. This field is only for your own words.
          </span>
        </label>
      </section>

      <section className="card mt-3 p-4">
        <h2 className="text-[12.5px] font-semibold text-slate-800">Tags and notes</h2>
        <label className="mt-2 block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Tags, separated by commas
          </span>
          <input
            value={tagText}
            onChange={(event) => {
              const next = event.target.value.slice(0, 1000);
              setTagText(next);
              onPatch({ tags: parseTags(next) });
            }}
            onBlur={commitTags}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitTags();
              }
            }}
            placeholder="winter, travel kit, inherited"
            className="field mt-1 h-9 w-full text-[12px]"
          />
        </label>
        <label className="mt-3 block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Intended use or your own association (optional)
          </span>
          <textarea
            value={item.intendedUse}
            onChange={(event) => onPatch({ intendedUse: event.target.value.slice(0, 20_000) })}
            rows={3}
            placeholder="Your words only. The app does not supply meanings."
            className="field mt-1 w-full"
          />
        </label>
        <label className="mt-3 block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Notes (optional)
          </span>
          <textarea
            value={item.notes}
            onChange={(event) => onPatch({ notes: event.target.value.slice(0, 20_000) })}
            rows={3}
            placeholder="Your own notes. Private and stored in this browser."
            className="field mt-1 w-full"
          />
          <span className="mt-1 block text-[11px] text-slate-400">
            If you add an allergy or caution note, it stays your note. The app does not interpret it or
            declare an item safe.
          </span>
        </label>
      </section>

      <p className="mt-3 text-[11px] text-slate-400">
        Created {formatDateTime(item.createdAt)} · Updated {formatDateTime(item.updatedAt)}
        {item.archived ? " · Archived" : ""}
      </p>
    </div>
  );
}
