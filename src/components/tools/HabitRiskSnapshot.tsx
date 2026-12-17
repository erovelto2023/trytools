"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { HABITS, HABIT_GROUPS, habitsByGroup } from "@/lib/habits/habits";
import {
  buildSnapshot,
  snapshotSummary,
  type RiskLevel,
  type RiskSnapshot,
} from "@/lib/habits/risk";
import { CopyButton, ErrorNote, Hint, Stat, ToolPanel } from "./ui";

function levelTone(level: RiskLevel): string {
  if (level === "low") return "bg-emerald-100 text-emerald-700";
  if (level === "medium") return "bg-amber-100 text-amber-800";
  if (level === "high") return "bg-rose-100 text-rose-700";
  return "bg-slate-100 text-slate-500";
}

export function HabitRiskSnapshot() {
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<RiskSnapshot | null>(null);
  const [error, setError] = useState("");

  function toggle(id: string) {
    setSelected((previous) =>
      previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]
    );
    setResult(null);
    setError("");
  }

  function clearAll() {
    setSelected([]);
    setResult(null);
    setError("");
  }

  function showSnapshot() {
    if (!selected.length) {
      setError("Tick at least one habit to see your snapshot.");
      setResult(null);
      return;
    }
    setResult(buildSnapshot(selected));
    setError("");
  }

  const activeGroups = result ? result.groups.filter((row) => row.count > 0) : [];

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">
            Tick the eating habits you recognise
          </h2>
          <p className="mt-1 text-[12.5px] text-slate-500">
            Go through the groups and tick every habit that sounds like your normal week.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          {selected.length} of {HABITS.length} ticked
        </span>
      </div>

      <div className="mt-4 grid gap-4">
        {HABIT_GROUPS.map((group) => (
          <fieldset key={group.id}>
            <legend className="text-[12px] font-semibold text-slate-700">{group.label}</legend>
            <p className="text-[11px] text-slate-400">{group.blurb}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {habitsByGroup(group.id).map((habit) => {
                const on = selected.includes(habit.id);
                return (
                  <label
                    key={habit.id}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[12px] transition ${
                      on
                        ? "border-brand-400 bg-brand-50 font-medium text-brand-800"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-brand-600"
                      aria-label={habit.title}
                      checked={on}
                      onChange={() => toggle(habit.id)}
                    />
                    <span>{habit.title}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-slate-600">
            {selected.length === 0
              ? "No habits ticked yet."
              : `${selected.length} ${selected.length === 1 ? "habit" : "habits"} ticked.`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {selected.length > 0 && (
              <button type="button" className="btn-secondary" onClick={clearAll}>
                Clear choices
              </button>
            )}
            <button type="button" className="btn-primary" onClick={showSnapshot}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Show my snapshot
            </button>
          </div>
        </div>
        {error && (
          <div className="mt-3">
            <ErrorNote message={error} />
          </div>
        )}
      </div>

      {result && (
        <div
          className="mt-5 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 sm:p-5"
          aria-live="polite"
        >
          <p className="text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
            Your snapshot
          </p>

          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Stat label="Habits ticked" value={`${result.total} of ${HABITS.length}`} />
            <Stat label="Overall level" value={result.levelLabel} />
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Areas with ticked habits
              </h3>
              <ul className="mt-2.5 grid gap-2">
                {activeGroups.map((row) => (
                  <li key={row.group} className="flex items-center justify-between gap-3 text-[12px]">
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-slate-500">
                        {row.count} {row.count === 1 ? "habit" : "habits"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${levelTone(row.level)}`}
                      >
                        {row.level === "none" ? "None" : row.level === "low" ? "Low" : row.level === "medium" ? "Medium" : "High"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              {result.topAreas.length > 0 && (
                <p className="mt-3 border-t border-slate-100 pt-2.5 text-[12px] leading-5 text-slate-600">
                  <span className="font-semibold text-slate-700">Top areas: </span>
                  {result.topAreas.map((row) => row.label).join(", ")}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                First steps
              </h3>
              <ol className="mt-2.5 grid gap-3">
                {result.steps.map((row, index) => (
                  <li key={row.habit.id} className="border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0">
                    <p className="text-[13px] font-semibold text-slate-900">
                      {index + 1}. {row.habit.title}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-5 text-slate-600">{row.step}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <div className="mt-4">
            <CopyButton value={snapshotSummary(result)} label="Copy my snapshot" />
          </div>
        </div>
      )}

      <div className="mt-4">
        <Hint>
          This snapshot is a prompt for reflection. It is not a diagnosis or medical advice. Talk to
          a doctor or dietitian about your own health.
        </Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitRiskSnapshot;
