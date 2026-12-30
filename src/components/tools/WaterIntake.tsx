"use client";

import { useMemo, useState } from "react";
import { Droplets, Info, Plus, RotateCcw } from "lucide-react";
import { CopyButton, ErrorNote, Hint, Input, Select, Stat, ToolPanel } from "./ui";
import { addDays, dateLabel, todayKey, useLocalValue } from "./wellness-shared";

type WaterStore = {
  goalMl: number;
  days: Record<string, number>;
};

const STORAGE_KEY = "trytools-water-intake";
const DEFAULT_STORE: WaterStore = { goalMl: 2000, days: {} };
const CLIMATE = [
  { value: "cool", label: "Cool weather", factor: 0.95 },
  { value: "temperate", label: "Mild weather", factor: 1 },
  { value: "warm", label: "Warm weather", factor: 1.1 },
  { value: "hot", label: "Hot weather or high sweat", factor: 1.2 },
];

function parseStore(raw: string | null): WaterStore | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<WaterStore> | null;
    if (!value || typeof value.goalMl !== "number" || !value.days || typeof value.days !== "object") {
      return null;
    }
    const days: Record<string, number> = {};
    for (const [key, amount] of Object.entries(value.days)) {
      if (typeof amount === "number" && Number.isFinite(amount) && amount >= 0) days[key] = amount;
    }
    return { goalMl: Math.min(6000, Math.max(500, value.goalMl)), days };
  } catch {
    return null;
  }
}

export default function WaterIntake() {
  // Calculator
  const [weight, setWeight] = useState("70");
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [activity, setActivity] = useState("30");
  const [climate, setClimate] = useState("temperate");

  // Tracker
  const [store, setStore] = useLocalValue<WaterStore>(STORAGE_KEY, DEFAULT_STORE, parseStore);
  const [custom, setCustom] = useState("");
  const [customError, setCustomError] = useState("");

  const today = useMemo(() => todayKey(), []);

  const weightNumber = Number(weight);
  const activityNumber = Number(activity);
  const kg = unit === "kg" ? weightNumber : weightNumber * 0.45359237;
  const weightOk = weight.trim() !== "" && Number.isFinite(weightNumber) && kg >= 20 && kg <= 400;
  const activityOk =
    activity.trim() !== "" && Number.isFinite(activityNumber) && activityNumber >= 0 && activityNumber <= 480;
  const factor = CLIMATE.find((item) => item.value === climate)?.factor ?? 1;
  const goalMl =
    weightOk && activityOk
      ? Math.min(6000, Math.max(1000, Math.round(((kg * 33 + (activityNumber / 30) * 350) * factor) / 50) * 50))
      : null;
  const error = !weightOk
    ? unit === "kg"
      ? "Enter a weight between 20 and 400 kg."
      : "Enter a weight between 44 and 880 lb."
    : !activityOk
      ? "Enter activity from 0 to 480 minutes a day."
      : "";
  const goalSummary =
    goalMl !== null
      ? `Daily water goal: ${(goalMl / 1000).toFixed(1)} L, about ${Math.round(goalMl / 250)} cups of 250 ml, or ${Math.round(goalMl / 29.5735)} US fl oz.`
      : "";

  const todayTotal = store.days[today] ?? 0;
  const percent = Math.min(100, Math.round((todayTotal / store.goalMl) * 100));

  function addWater(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setStore((current) => ({
      ...current,
      days: { ...current.days, [today]: Math.min(15000, (current.days[today] ?? 0) + amount) },
    }));
  }

  function addCustom() {
    const amount = Number(custom);
    if (custom.trim() === "" || !Number.isFinite(amount) || amount <= 0) {
      setCustomError("Enter an amount above zero.");
      return;
    }
    if (amount > 3000) {
      setCustomError("Enter 3000 ml or less.");
      return;
    }
    setCustomError("");
    addWater(Math.round(amount));
    setCustom("");
  }

  function resetToday() {
    if (!window.confirm("Reset today's water total?")) return;
    setStore((current) => {
      const days = { ...current.days };
      delete days[today];
      return { ...current, days };
    });
  }

  function clearHistory() {
    if (!window.confirm("Delete all saved water history on this device? This cannot be undone.")) return;
    setStore((current) => ({ goalMl: current.goalMl, days: {} }));
  }

  const week = useMemo(() => {
    const rows: { key: string; label: string }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const key = todayKey(addDays(new Date(), -i));
      rows.push({ key, label: i === 0 ? "Today" : dateLabel(key) });
    }
    return rows;
  }, []);

  async function downloadSheet() {
    const cups = Math.max(1, Math.round(store.goalMl / 250));
    const boxes = Array.from({ length: cups }, () => "[  ]").join(" ");
    const rows: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const key = todayKey(addDays(new Date(), i));
      rows.push(`${dateLabel(key)} — ${cups} cups (250 ml each): ${boxes}`);
    }
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    await downloadTextPdf(
      [
        { kind: "title", text: "Water tracker sheet" },
        { kind: "meta", text: `Daily goal: ${(store.goalMl / 1000).toFixed(1)} L (${cups} cups of 250 ml)` },
        { kind: "heading", text: "Next 7 days" },
        { kind: "list", items: rows },
        {
          kind: "footer",
          text: "General guide only, not medical advice. Tick one box for each cup of water you drink.",
        },
      ],
      "water-tracker-sheet.pdf",
      "Water tracker sheet"
    );
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
          <Droplets className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Water Intake Calculator &amp; Tracker
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Get a daily water goal from your weight, activity and weather, then track what you drink.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Input
            label="Weight"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.1"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
          />
        </div>
        <Select
          label="Units"
          value={unit}
          onChange={(event) => setUnit(event.target.value as "kg" | "lb")}
          options={[
            { value: "kg", label: "Kilograms (kg)" },
            { value: "lb", label: "Pounds (lb)" },
          ]}
        />
        <Input
          label="Activity (minutes a day)"
          type="number"
          inputMode="numeric"
          min="0"
          step="5"
          value={activity}
          onChange={(event) => setActivity(event.target.value)}
        />
        <Select
          label="Weather"
          value={climate}
          onChange={(event) => setClimate(event.target.value)}
          options={CLIMATE.map((item) => ({ value: item.value, label: item.label }))}
        />
      </div>

      <div className="mt-5 space-y-4" aria-live="polite">
        {error && <ErrorNote message={error} />}
        {goalMl !== null && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Daily goal" value={`${(goalMl / 1000).toFixed(1)} L`} />
              <Stat label="Cups (250 ml)" value={Math.round(goalMl / 250)} />
              <Stat label="Bottles (500 ml)" value={(goalMl / 500).toFixed(1)} />
              <Stat label="US fl oz" value={Math.round(goalMl / 29.5735)} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() => setStore((current) => ({ ...current, goalMl }))}
                disabled={store.goalMl === goalMl}
              >
                {store.goalMl === goalMl ? "This is your tracker goal" : "Use this goal in the tracker"}
              </button>
              <CopyButton value={goalSummary} label="Copy goal" />
            </div>
          </>
        )}
      </div>

      <div className="mt-6 rounded-2xl border border-sky-100 bg-sky-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Today&apos;s water</h3>
          <p className="text-[13px] font-semibold text-sky-700 tabular-nums">
            {todayTotal} ml of {store.goalMl} ml
            <span className="ml-1.5 font-normal text-slate-500">({percent}%)</span>
          </p>
        </div>
        <div
          className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label="Today's water progress"
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-sky-400 to-cyan-500 transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2 text-[12px] text-slate-600">
          {percent >= 100
            ? "Goal reached. Nice work."
            : `${store.goalMl - todayTotal} ml to go. That is about ${Math.ceil((store.goalMl - todayTotal) / 250)} more cups.`}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {[250, 500, 750].map((amount) => (
            <button key={amount} type="button" className="btn-secondary !py-2 text-[12px]" onClick={() => addWater(amount)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {amount} ml
            </button>
          ))}
          <div className="flex items-end gap-2">
            <div className="w-28">
              <Input
                aria-label="Custom amount in ml"
                placeholder="Custom ml"
                type="number"
                inputMode="numeric"
                min="1"
                step="50"
                value={custom}
                onChange={(event) => setCustom(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") addCustom();
                }}
              />
            </div>
            <button type="button" className="btn-secondary !py-2 text-[12px]" onClick={addCustom}>
              Add
            </button>
          </div>
          <button type="button" className="btn-ghost !py-2 text-[12px]" onClick={resetToday}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset today
          </button>
        </div>
        {customError && (
          <div className="mt-3">
            <ErrorNote message={customError} />
          </div>
        )}

        <div className="mt-5">
          <h4 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Last 7 days</h4>
          <ul className="mt-2 space-y-1.5">
            {week.map((row) => {
              const amount = store.days[row.key] ?? 0;
              const rowPct = Math.min(100, Math.round((amount / store.goalMl) * 100));
              return (
                <li key={row.key} className="flex items-center gap-3 text-[12px]">
                  <span className="w-20 shrink-0 text-slate-500">{row.label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <span
                      className="block h-full rounded-full bg-sky-400"
                      style={{ width: `${rowPct}%` }}
                    />
                  </span>
                  <span className="w-20 shrink-0 text-right text-slate-600 tabular-nums">{amount} ml</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary !py-2 text-[12px]" onClick={() => void downloadSheet()}>
            Download weekly PDF
          </button>
          <button type="button" className="btn-ghost !py-2 text-[12px]" onClick={clearHistory}>
            Clear history
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          A general guide, not medical advice. Food, health and weather change what you need. Ask a
          doctor if you have kidney or heart problems, or if you are pregnant or breastfeeding. The
          guide uses 33 ml per kg, plus 350 ml per 30 minutes of activity, adjusted for weather.
        </span>
      </div>
      <div className="mt-2">
        <Hint>Your tracker is stored on this device only and is never sent to a server.</Hint>
      </div>
    </ToolPanel>
  );
}
