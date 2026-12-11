"use client";

import { useState } from "react";
import { ChevronLeft, Download, Plus, Printer, Trash2, X } from "lucide-react";
import {
  categoryName,
  checklistProgress,
  conditionLabel,
  quantityText,
  type Checklist,
  type Inventory,
} from "@/lib/inventory/model";

export function ChecklistEditor({
  inventory,
  checklist,
  onPatch,
  onBack,
  onDelete,
  onPrint,
  onPdf,
}: {
  inventory: Inventory;
  checklist: Checklist;
  onPatch: (patch: Partial<Checklist>) => void;
  onBack: () => void;
  onDelete: () => void;
  onPrint: () => void;
  onPdf: () => void;
}) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const progress = checklistProgress(checklist);
  const selected = new Set(checklist.entries.map((entry) => entry.itemId));

  const candidates = inventory.items
    .filter((item) => !item.archived && !selected.has(item.id))
    .filter((item) => (categoryId === "all" ? true : item.categoryId === categoryId))
    .filter((item) => {
      const search = query.trim().toLowerCase();
      if (!search) return true;
      return [item.name, item.storageLocation, item.tags.join(" ")].join(" ").toLowerCase().includes(search);
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 40);

  function addItem(id: string) {
    if (selected.has(id)) return;
    onPatch({ entries: [...checklist.entries, { itemId: id, setAside: false, checked: false, note: "" }] });
  }

  function patchEntry(id: string, patch: Partial<Checklist["entries"][number]>) {
    onPatch({
      entries: checklist.entries.map((entry) => (entry.itemId === id ? { ...entry, ...patch } : entry)),
    });
  }

  function removeEntry(id: string) {
    onPatch({ entries: checklist.entries.filter((entry) => entry.itemId !== id) });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="btn-ghost h-8 px-2 text-xs">
          <ChevronLeft className="h-3.5 w-3.5" /> Checklists
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onPrint} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button type="button" onClick={onPdf} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Download className="h-3.5 w-3.5" /> Save PDF
          </button>
          <button type="button" onClick={onDelete} className="btn-ghost h-8 px-2 text-[11.5px] text-rose-700">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      <section className="card mt-3 p-4">
        <label className="block">
          <span className="sr-only">Checklist title</span>
          <input
            value={checklist.title}
            onChange={(event) => onPatch({ title: event.target.value.slice(0, 200) })}
            placeholder="For example: Winter observance"
            className="w-full border-0 bg-transparent p-0 text-lg font-semibold tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none"
          />
        </label>
        <p className="mt-1 text-[11.5px] text-slate-500">
          {progress.done} of {progress.total} marked done. This list is separate from the inventory. Completing
          it does not change any quantity.
        </p>
        {checklist.entries.length > 0 ? (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-500"
              style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%` }}
            />
          </div>
        ) : null}
      </section>

      <section className="card mt-3 p-4">
        <h2 className="text-[12.5px] font-semibold text-slate-800">Items on this list</h2>
        {checklist.entries.length === 0 ? (
          <p className="mt-1 text-[11.5px] text-slate-400">
            No items yet. Add what you already have from the list below. No item is required.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {checklist.entries.map((entry) => {
              const item = inventory.items.find((candidate) => candidate.id === entry.itemId);
              if (!item) {
                return (
                  <li key={entry.itemId} className="rounded-lg border border-slate-200 p-3 text-[11.5px]">
                    This item is no longer in the inventory.
                    <button
                      type="button"
                      onClick={() => removeEntry(entry.itemId)}
                      className="ml-2 text-rose-700 hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                );
              }
              return (
                <li key={entry.itemId} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[11.5px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={entry.checked}
                        onChange={(event) => patchEntry(entry.itemId, { checked: event.target.checked })}
                        className="h-3.5 w-3.5 accent-brand-600"
                      />
                      Done
                    </label>
                    <span className="text-[12.5px] font-medium text-slate-900">{item.name || "Untitled item"}</span>
                    <span className="text-[11px] text-slate-500">
                      {quantityText(item)} · {item.storageLocation.trim() || "No location"}
                    </span>
                    <button
                      type="button"
                      aria-pressed={entry.setAside}
                      onClick={() => patchEntry(entry.itemId, { setAside: !entry.setAside })}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                        entry.setAside
                          ? "border-brand-300 bg-brand-50 text-brand-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      Set aside
                    </button>
                    <button
                      type="button"
                      onClick={() => removeEntry(entry.itemId)}
                      aria-label={`Remove ${item.name || "item"} from this checklist`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {categoryName(inventory.categories, item.categoryId)} · {conditionLabel(item)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card mt-3 p-4">
        <h2 className="text-[12.5px] font-semibold text-slate-800">Add from the inventory</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="sr-only">Search the inventory</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search items or locations"
              className="field h-9 w-full text-[12px]"
            />
          </label>
          <label className="block">
            <span className="sr-only">Category</span>
            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="field h-9 w-full text-[12px]"
            >
              <option value="all">Any category</option>
              {inventory.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {candidates.length === 0 ? (
          <p className="mt-2 text-[11.5px] text-slate-400">
            {inventory.items.length === 0
              ? "Your inventory is empty. Add items first, then build a checklist from them."
              : "No matching items. Every match may already be on this list."}
          </p>
        ) : (
          <ul className="mt-2 max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {candidates.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
                <div>
                  <p className="text-[12px] font-medium text-slate-800">{item.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {quantityText(item)} · {item.storageLocation.trim() || "No location"} ·{" "}
                    {categoryName(inventory.categories, item.categoryId)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addItem(item.id)}
                  className="btn-secondary h-7 px-2 text-[11px]"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card mt-3 p-4">
        <label className="block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            No item needed
          </span>
          <textarea
            value={checklist.noItemNote}
            onChange={(event) => onPatch({ noItemNote: event.target.value.slice(0, 20_000) })}
            rows={2}
            placeholder="Optional: note that this plan needs no items, or name something ordinary you already have."
            className="field mt-1 w-full"
          />
        </label>
        <label className="mt-3 block">
          <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
            Notes for this list
          </span>
          <textarea
            value={checklist.note}
            onChange={(event) => onPatch({ note: event.target.value.slice(0, 20_000) })}
            rows={2}
            placeholder="Optional. Stored in this browser."
            className="field mt-1 w-full"
          />
        </label>
        <p className="mt-2 text-[11px] leading-4 text-slate-400">
          This checklist is a selection from what you own. The app does not prescribe supplies and does not
          subtract quantities when you mark something done.
        </p>
      </section>
    </div>
  );
}
