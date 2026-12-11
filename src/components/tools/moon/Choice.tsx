"use client";

import type { ReactNode } from "react";

/** One option in a radio group. The whole card is the control. */
export function Choice({
  checked,
  onSelect,
  title,
  detail,
  badge,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  detail?: ReactNode;
  badge?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={`rounded-xl border p-3 text-left transition focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:outline-none ${
        checked
          ? "border-brand-400 bg-brand-50/70 ring-1 ring-brand-300"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      <span className="flex items-center gap-2">
        <span className="text-[13px] font-semibold text-slate-900">{title}</span>
        {badge && (
          <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 ring-inset">
            {badge}
          </span>
        )}
      </span>
      {detail && <span className="mt-1 block text-[11.5px] leading-5 text-slate-500">{detail}</span>}
    </button>
  );
}

/** A titled group of choices, exposed to screen readers as a radio group. */
export function ChoiceGroup({
  legend,
  hint,
  children,
}: {
  legend: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{legend}</legend>
      {hint && <p className="mt-1 text-[11.5px] leading-5 text-slate-400">{hint}</p>}
      <div className="mt-2 grid gap-2 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
