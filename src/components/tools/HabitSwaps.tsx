"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Download, Loader2, Repeat, Search } from "lucide-react";
import {
  HABITS,
  HABIT_GROUPS,
  groupLabel,
  habitById,
  type Habit,
} from "@/lib/habits/habits";
import { CopyButton, ErrorNote, Hint, Input, Select, ToolPanel } from "./ui";

function lowerFirst(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function swapPlanLine(habit: Habit, swap: string): string {
  return `Instead of letting ${lowerFirst(habit.title)} win, I will choose ${lowerFirst(swap)}.`;
}

function swapPlanText(habit: Habit, swap: string, name: string): string {
  const lines = [
    `My habit swap plan${name.trim() ? ` for ${name.trim()}` : ""}`,
    "",
    swapPlanLine(habit, swap),
    "",
    `Habit: ${habit.title}`,
    `Why: ${habit.why}`,
    `Fix: ${habit.fix}`,
    `Other swaps: ${habit.swaps.filter((item) => item !== swap).join("; ")}`,
    "",
    "General information only. Not medical advice.",
  ];
  return lines.join("\n");
}

async function downloadSwapPlan(habit: Habit, swap: string, name: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const width = pageWidth - margin * 2;
  let y = margin;

  doc.setFillColor(254, 243, 199);
  doc.rect(0, 0, pageWidth, 96, "F");
  doc.setTextColor(120, 53, 15);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("My Habit Swap Plan", margin, 58);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  if (name.trim()) {
    doc.text(`Made by ${name.trim()}`, margin, 78);
  }
  y = 132;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  for (const line of doc.splitTextToSize(swapPlanLine(habit, swap), width) as string[]) {
    doc.text(line, margin, y);
    y += 22;
  }

  y += 14;
  const sections: [string, string][] = [
    ["Habit", habit.title],
    ["Why it is a problem", habit.why],
    ["The fix", habit.fix],
    ["Other swaps", habit.swaps.filter((item) => item !== swap).join(" · ")],
  ];
  for (const [heading, body] of sections) {
    if (y > doc.internal.pageSize.getHeight() - 90) {
      doc.addPage();
      y = margin;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(100, 116, 139);
    doc.text(heading.toUpperCase(), margin, y);
    y += 16;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    for (const line of doc.splitTextToSize(body, width) as string[]) {
      doc.text(line, margin, y);
      y += 17;
    }
    y += 16;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("General information only. Not medical advice.", margin, doc.internal.pageSize.getHeight() - 36);
  doc.save("habit-swap-plan.pdf");
}

export function HabitSwaps() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [planHabitId, setPlanHabitId] = useState("sugary-drinks");
  const [planSwap, setPlanSwap] = useState(0);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return HABITS.filter((habit) => {
      if (group !== "all" && habit.group !== group) return false;
      if (!needle) return true;
      const haystack = [habit.title, habit.why, habit.fix, ...habit.swaps].join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [query, group]);

  const planHabit = habitById(planHabitId) ?? HABITS[0];
  const swapIndex = Math.min(planSwap, planHabit.swaps.length - 1);
  const swap = planHabit.swaps[swapIndex];
  const planLine = swapPlanLine(planHabit, swap);
  const planText = swapPlanText(planHabit, swap, name);

  function chooseHabit(id: string) {
    setPlanHabitId(id);
    setPlanSwap(0);
  }

  async function handleDownload() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await downloadSwapPlan(planHabit, swap, name);
    } catch {
      setError("Could not make the PDF. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <ToolPanel>
        <div className="mb-4 flex items-center gap-2">
          <Repeat className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Find a swap</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <Input
            aria-label="Search habits"
            placeholder="Search a habit, fix or swap…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select
            aria-label="Filter by group"
            value={group}
            onChange={(event) => setGroup(event.target.value)}
            options={[
              { value: "all", label: "All groups" },
              ...HABIT_GROUPS.map((item) => ({ value: item.id, label: item.label })),
            ]}
          />
        </div>
        <p className="mt-3 text-[12px] text-slate-500">
          {filtered.length} {filtered.length === 1 ? "habit" : "habits"} found
        </p>

        {filtered.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
            <Search className="mx-auto mb-2 h-5 w-5 text-slate-400" aria-hidden="true" />
            No habits match your search. Try another word or group.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {filtered.map((habit) => (
              <article key={habit.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[13.5px] font-semibold text-slate-900">{habit.title}</h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-600">
                    {groupLabel(habit.group)}
                  </span>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-5 text-slate-600">{habit.why}</p>
                <p className="mt-2 text-[12.5px] leading-5 text-slate-800">
                  <span className="font-medium text-emerald-700">Fix:</span> {habit.fix}
                </p>
                <p className="mt-3 text-[10.5px] font-medium tracking-wide text-slate-400 uppercase">
                  Swap it for
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {habit.swaps.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] text-emerald-800"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </ToolPanel>

      <ToolPanel>
        <div className="mb-4 flex items-center gap-2">
          <ArrowRight className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Make my swap plan</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Habit to swap"
            aria-label="Habit to swap"
            value={planHabit.id}
            onChange={(event) => chooseHabit(event.target.value)}
            options={HABITS.map((habit) => ({
              value: habit.id,
              label: `${groupLabel(habit.group)} — ${habit.title}`,
            }))}
          />
          <Input
            label="Your name (optional)"
            aria-label="Your name"
            placeholder="Add your name to the plan"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <p className="label mt-4">Pick your swap</p>
        <div className="flex flex-wrap gap-2">
          {planHabit.swaps.map((item, index) => (
            <button
              key={item}
              type="button"
              aria-pressed={index === swapIndex}
              onClick={() => setPlanSwap(index)}
              className={`rounded-xl border px-3 py-2 text-[12.5px] font-medium transition ${
                index === swapIndex
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 shadow-xs"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-[10.5px] font-semibold tracking-wide text-amber-700 uppercase">
            Your swap plan
          </p>
          <p className="mt-1.5 text-[15px] leading-6 font-semibold text-amber-950">{planLine}</p>
          <div className="mt-3 space-y-1 text-[12.5px] leading-5 text-amber-900">
            <p>
              <span className="font-medium">Why:</span> {planHabit.why}
            </p>
            <p>
              <span className="font-medium">Fix:</span> {planHabit.fix}
            </p>
          </div>
        </div>

        <ErrorNote message={error} />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <CopyButton value={planText} label="Copy my plan" />
          <button type="button" className="btn-secondary" onClick={handleDownload} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {busy ? "Making PDF…" : "Download swap plan PDF"}
          </button>
        </div>
        <div className="mt-3">
          <Hint>General information only. Not medical advice.</Hint>
        </div>
      </ToolPanel>
    </div>
  );
}

export default HabitSwaps;
