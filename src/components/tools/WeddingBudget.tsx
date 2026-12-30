"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Info, RotateCcw, Wallet } from "lucide-react";
import { CopyButton, ErrorNote, Hint, Input, Select, Stat, ToolPanel } from "./ui";
import {
  WEDDING_CATEGORIES,
  WEDDING_STYLES,
  calculateWeddingBudget,
  formatUsd,
  suggestedAmount,
  weddingBudgetSummary,
} from "@/lib/wedding-budget";

const DEFAULTS = {
  guests: "100",
  style: "classic",
  buffer: "10",
};

export function WeddingBudgetCalculator() {
  const [guestsText, setGuestsText] = useState(DEFAULTS.guests);
  const [style, setStyle] = useState(DEFAULTS.style);
  const [bufferText, setBufferText] = useState(DEFAULTS.buffer);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [edited, setEdited] = useState<Record<string, boolean>>({});

  const guests = guestsText.trim() === "" ? NaN : Number(guestsText);
  const buffer = bufferText.trim() === "" ? NaN : Number(bufferText);

  const overrides = useMemo(() => {
    const result: Record<string, number> = {};
    for (const category of WEDDING_CATEGORIES) {
      if (!edited[category.key]) continue;
      const raw = amounts[category.key] ?? "";
      result[category.key] = raw.trim() === "" ? 0 : Number(raw);
    }
    return result;
  }, [amounts, edited]);

  const result = useMemo(
    () =>
      calculateWeddingBudget({
        guests,
        style,
        amounts: Object.keys(overrides).length ? overrides : undefined,
        bufferPercent: buffer,
      }),
    [guests, style, overrides, buffer]
  );

  const editedCount = Object.values(edited).filter(Boolean).length;
  const summary = result.error ? "" : weddingBudgetSummary(result);

  function setAmount(key: string, value: string) {
    setAmounts((current) => ({ ...current, [key]: value }));
    setEdited((current) => ({ ...current, [key]: true }));
  }

  function resetRow(key: string) {
    setEdited((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setAmounts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function resetAll() {
    setEdited({});
    setAmounts({});
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
          <Wallet className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Wedding Budget Calculator</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Add your guest count and see a realistic breakdown and total. Edit any category to match a real quote.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Input
          label="Guests"
          type="number"
          inputMode="numeric"
          min="1"
          max="2000"
          step="1"
          value={guestsText}
          onChange={(event) => setGuestsText(event.target.value)}
        />
        <Select
          label="Style and size"
          value={style}
          options={WEDDING_STYLES.map((item) => ({ value: item.id, label: item.label }))}
          onChange={(event) => setStyle(event.target.value)}
        />
        <Input
          label="Buffer for hidden fees (%)"
          type="number"
          inputMode="decimal"
          min="0"
          max="50"
          step="1"
          value={bufferText}
          onChange={(event) => setBufferText(event.target.value)}
        />
      </div>

      <div className="mt-5 space-y-4" aria-live="polite">
        {result.error ? (
          <ErrorNote message={result.error} />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Estimated total" value={formatUsd(result.total)} />
              <Stat label="Cost per guest" value={formatUsd(result.perGuest)} />
              <Stat label="Categories" value={formatUsd(result.subtotal)} />
              <Stat label={`Buffer (${result.bufferPercent}%)`} value={formatUsd(result.buffer)} />
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="grid grid-cols-[minmax(0,1fr)_112px_54px] items-center gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:grid-cols-[minmax(0,1fr)_140px_72px]">
                <span>Category</span>
                <span className="text-right">Amount</span>
                <span className="text-right">Share</span>
              </div>
              <ul>
                {result.rows.map((row) => (
                  <li
                    key={row.key}
                    className="grid grid-cols-[minmax(0,1fr)_112px_54px] items-center gap-2 border-b border-slate-100 px-3.5 py-2.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_140px_72px]"
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-[13px] text-slate-700">{row.label}</span>
                      <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-slate-100">
                        <span
                          className="block h-full rounded-full bg-brand-500"
                          style={{ width: `${Math.max(2, Math.round(row.share * 100))}%` }}
                        />
                      </span>
                      {row.edited ? (
                        <button
                          type="button"
                          onClick={() => resetRow(row.key)}
                          className="mt-0.5 text-[10px] font-medium text-slate-400 underline-offset-2 hover:text-slate-700 hover:underline"
                        >
                          Your figure · use suggested {formatUsd(row.suggested)}
                        </button>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[12px] text-slate-400" aria-hidden="true">
                        $
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="10"
                        aria-label={`${row.label} amount`}
                        value={row.edited ? (amounts[row.key] ?? "") : String(row.suggested)}
                        onChange={(event) => setAmount(row.key, event.target.value)}
                        className="field !px-2 !py-1.5 text-right text-[12px]"
                      />
                    </div>
                    <span className="text-right text-[12px] tabular-nums text-slate-500">
                      {Math.round(row.share * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[13px] leading-6 text-slate-700">
              For <span className="font-semibold">{result.guests}</span>{" "}
              {result.guests === 1 ? "guest" : "guests"} at the{" "}
              <span className="font-semibold">{result.style.label.toLowerCase()}</span> level, expect about{" "}
              <span className="font-semibold">{formatUsd(result.total)}</span> in total, or{" "}
              <span className="font-semibold">{formatUsd(result.perGuest)}</span> for each guest. That includes a{" "}
              {result.bufferPercent}% buffer of {formatUsd(result.buffer)} for hidden fees.
            </p>
          </>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <CopyButton value={summary} label="Copy summary" />
        <button type="button" className="btn-secondary" onClick={resetAll} disabled={editedCount === 0}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Use suggested amounts
        </button>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Figures are rough US averages in US dollars, for a ballpark only. Vendors, cities and dates change the real
          cost, so get quotes before you commit. Values stay on your device and are never sent anywhere.
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3.5">
        <div>
          <p className="text-[13px] font-semibold text-slate-900">Track real quotes and payments</p>
          <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
            Open the budget tracker in the AURA Wedding Planner. It is free and needs a TryTools sign-in.
          </p>
        </div>
        <Link href="/planner/budget" className="btn-secondary !py-2 text-[12px]">
          Open AURA budget tracker
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-3">
        <Hint>The planner also has guest lists, vendors, seating and a full timeline.</Hint>
      </div>
    </ToolPanel>
  );
}

export default WeddingBudgetCalculator;
