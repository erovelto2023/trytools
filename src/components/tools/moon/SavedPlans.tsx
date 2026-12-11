"use client";

import { Copy, Download, FolderOpen, Plus, Trash2 } from "lucide-react";
import { PHASE_META, totalMinutes, type RitualPlan } from "@/lib/moon/ritual";

export function SavedPlans({
  plans,
  onOpen,
  onDuplicate,
  onDelete,
  onExport,
  onClear,
  onNew,
}: {
  plans: RitualPlan[];
  onOpen: (plan: RitualPlan) => void;
  onDuplicate: (plan: RitualPlan) => void;
  onDelete: (plan: RitualPlan) => void;
  onExport: (plan: RitualPlan) => void;
  onClear: () => void;
  onNew: () => void;
}) {
  return (
    <section className="card p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Saved plans</h2>
          <p className="mt-1 max-w-lg text-[12.5px] leading-6 text-slate-500">
            Saved in this browser only. Your browser can remove this data when you clear site data,
            or when you use another device.
          </p>
        </div>
        <button type="button" onClick={onNew} className="btn-secondary h-9 px-3 text-xs">
          <Plus className="h-3.5 w-3.5" /> New plan
        </button>
      </div>

      {plans.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center text-[13px] text-slate-500">
          No saved plans yet. Create a plan and press “Save plan”.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-slate-100">
            {plans.map((plan) => (
              <li key={plan.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-slate-900">{plan.title}</p>
                  <p className="mt-0.5 text-[11.5px] text-slate-500">
                    {new Date(plan.createdAt).toLocaleDateString()} · {PHASE_META[plan.phase].label} ·{" "}
                    {totalMinutes(plan)} min
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => onOpen(plan)}
                    className="btn-secondary h-8 px-2.5 text-[11px]"
                  >
                    <FolderOpen className="h-3.5 w-3.5" /> Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicate(plan)}
                    aria-label={`Duplicate ${plan.title}`}
                    className="btn-ghost h-8 px-2 text-[11px]"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => onExport(plan)}
                    aria-label={`Export ${plan.title}`}
                    className="btn-ghost h-8 px-2 text-[11px]"
                  >
                    <Download className="h-3.5 w-3.5" /> Text
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(plan)}
                    aria-label={`Delete ${plan.title}`}
                    className="btn-ghost h-8 px-2 text-[11px] text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={onClear}
            className="mt-4 text-[11.5px] font-medium text-rose-700 hover:underline"
          >
            Clear all saved data
          </button>
        </>
      )}
    </section>
  );
}
