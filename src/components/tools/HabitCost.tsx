"use client";

import { useState } from "react";
import { CircleDollarSign, Info, RotateCcw } from "lucide-react";
import { CopyButton, ErrorNote, Hint, Input, Select, Stat, ToolPanel } from "./ui";

export type CostCurrency = "USD" | "EUR" | "GBP" | "INR" | "AUD" | "CAD";

export const COST_CURRENCIES: { code: CostCurrency; label: string; locale: string }[] = [
  { code: "USD", label: "US dollar ($)", locale: "en-US" },
  { code: "EUR", label: "Euro (€)", locale: "de-DE" },
  { code: "GBP", label: "British pound (£)", locale: "en-GB" },
  { code: "INR", label: "Indian rupee (₹)", locale: "en-IN" },
  { code: "AUD", label: "Australian dollar ($)", locale: "en-AU" },
  { code: "CAD", label: "Canadian dollar ($)", locale: "en-CA" },
];

export type CostPreset = {
  id: string;
  label: string;
  /** A typical price each time, in dollars. */
  price: number;
  /** A typical number of times a week. */
  times: number;
  /** Lower-case words for "That is about N ... a year." */
  unit: string;
};

export const COST_PRESETS: CostPreset[] = [
  { id: "sugary-drinks", label: "Sugary drinks", price: 2.5, times: 3, unit: "sugary drinks" },
  { id: "coffee", label: "Coffee on the go", price: 4, times: 5, unit: "cups of coffee" },
  { id: "takeout", label: "Takeout", price: 15, times: 2, unit: "takeout meals" },
  { id: "fast-food", label: "Fast food", price: 12, times: 2, unit: "fast food meals" },
  { id: "alcohol", label: "Alcohol", price: 10, times: 2, unit: "drinks" },
  { id: "sweets", label: "Sweets and chocolate", price: 2, times: 4, unit: "sweet treats" },
  { id: "energy-drinks", label: "Energy drinks", price: 3.5, times: 3, unit: "energy drinks" },
  { id: "vending", label: "Vending machine snacks", price: 2, times: 3, unit: "snacks" },
  { id: "custom", label: "Custom", price: 0, times: 0, unit: "treats" },
];

export type HabitCost = {
  week: number;
  month: number;
  year: number;
  fiveYears: number;
  tenYears: number;
};

/** Costs for one habit. Month uses 52 weeks ÷ 12; a year uses 52 weeks. */
export function habitCosts(price: number, timesPerWeek: number): HabitCost {
  const week = price * timesPerWeek;
  const year = week * 52;
  return { week, month: year / 12, year, fiveYears: year * 5, tenYears: year * 10 };
}

/** Format a value in the chosen currency. Large values drop the cents. */
export function formatCost(value: number, currency: CostCurrency): string {
  const info = COST_CURRENCIES.find((item) => item.code === currency) ?? COST_CURRENCIES[0];
  const round = value >= 1000;
  return new Intl.NumberFormat(info.locale, {
    style: "currency",
    currency: info.code,
    minimumFractionDigits: round ? 0 : 2,
    maximumFractionDigits: round ? 0 : 2,
  }).format(value);
}

type Form = {
  presetId: string;
  customName: string;
  price: string;
  times: string;
  currency: CostCurrency;
};

const DEFAULTS: Form = {
  presetId: "sugary-drinks",
  customName: "",
  price: "2.50",
  times: "3",
  currency: "USD",
};

/** See what a small daily eating habit costs over a week, a year or ten years. */
export function HabitCostCalculator() {
  const [form, setForm] = useState<Form>(DEFAULTS);
  const preset = COST_PRESETS.find((item) => item.id === form.presetId) ?? COST_PRESETS[0];
  const isCustom = preset.id === "custom";

  const price = Number(form.price);
  const times = Number(form.times);
  const priceOk = form.price.trim() !== "" && Number.isFinite(price) && price > 0;
  const timesOk = form.times.trim() !== "" && Number.isFinite(times) && times >= 0;
  const error = !priceOk
    ? "Enter a price above zero."
    : !timesOk
      ? "Enter how many times a week, zero or more."
      : "";
  const costs = priceOk && timesOk ? habitCosts(price, times) : null;

  const habitLabel = isCustom ? form.customName.trim() || "My habit" : preset.label;
  const itemName = isCustom ? form.customName.trim().toLowerCase() || "treats" : preset.unit;
  const money = (value: number) => formatCost(value, form.currency);

  const summary = costs
    ? `${habitLabel} at ${money(price)}, ${times} ${times === 1 ? "time" : "times"} a week: ${money(costs.year)} a year. After 5 years: ${money(costs.fiveYears)}. After 10 years: ${money(costs.tenYears)}.`
    : "";

  function choosePreset(id: string) {
    const next = COST_PRESETS.find((item) => item.id === id) ?? COST_PRESETS[0];
    setForm((current) => ({
      ...current,
      presetId: next.id,
      price: next.id === "custom" ? "" : next.price.toFixed(2),
      times: next.id === "custom" ? "" : String(next.times),
    }));
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
          <CircleDollarSign className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Habit Cost Calculator</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Pick a habit, add the price and see what it costs over time.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Select
          label="Habit"
          aria-label="Habit"
          value={preset.id}
          onChange={(event) => choosePreset(event.target.value)}
          options={COST_PRESETS.map((item) => ({ value: item.id, label: item.label }))}
        />
        {isCustom ? (
          <Input
            label="Habit name"
            aria-label="Habit name"
            placeholder="e.g. Iced coffee"
            value={form.customName}
            onChange={(event) => setForm((current) => ({ ...current, customName: event.target.value }))}
          />
        ) : (
          <Select
            label="Currency"
            aria-label="Currency"
            value={form.currency}
            onChange={(event) =>
              setForm((current) => ({ ...current, currency: event.target.value as CostCurrency }))
            }
            options={COST_CURRENCIES.map((item) => ({ value: item.code, label: item.label }))}
          />
        )}
        <Input
          label="Price each time"
          aria-label="Price each time"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={form.price}
          onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
        />
        <Input
          label="Times per week"
          aria-label="Times per week"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          placeholder="0"
          value={form.times}
          onChange={(event) => setForm((current) => ({ ...current, times: event.target.value }))}
        />
        {isCustom && (
          <Select
            label="Currency"
            aria-label="Currency"
            value={form.currency}
            onChange={(event) =>
              setForm((current) => ({ ...current, currency: event.target.value as CostCurrency }))
            }
            options={COST_CURRENCIES.map((item) => ({ value: item.code, label: item.label }))}
          />
        )}
      </div>

      <div className="mt-5 space-y-4" aria-live="polite">
        {error && <ErrorNote message={error} />}

        {costs && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Stat label="Per week" value={money(costs.week)} />
              <Stat label="Per month" value={money(costs.month)} />
              <Stat label="Per year" value={money(costs.year)} />
              <Stat label="After 5 years" value={money(costs.fiveYears)} />
              <Stat label="After 10 years" value={money(costs.tenYears)} />
              <Stat label={`${habitLabel} a year`} value={`about ${Math.round(times * 52)}`} />
            </div>
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[13px] leading-6 text-slate-700">
              That is about <span className="font-semibold">{Math.round(times * 52)}</span> {itemName} a year.
              After 10 years, that comes to <span className="font-semibold">{money(costs.tenYears)}</span>.
            </p>
          </>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <CopyButton value={summary} label="Copy summary" />
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setForm(DEFAULTS)}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Clear
        </button>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          A month counts as 52 weeks ÷ 12. A year counts as 52 weeks. Price rises and interest are not counted.
        </span>
      </div>
      <div className="mt-2">
        <Hint>Prices stay on your device and are never sent anywhere.</Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitCostCalculator;
