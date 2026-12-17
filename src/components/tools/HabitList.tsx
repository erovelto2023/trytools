"use client";

import { useMemo, useState } from "react";
import { Download, LayoutGrid, ListOrdered, Loader2, Search, Table } from "lucide-react";
import {
  HABITS,
  HABIT_GROUPS,
  groupLabel,
  type Habit,
  type HabitGroupId,
} from "@/lib/habits/habits";
import { CopyButton, ErrorNote, Hint, Input, Segmented, Select, ToolPanel } from "./ui";

type View = "cards" | "table";

function groupHabits(habits: Habit[]): { id: HabitGroupId; label: string; blurb: string; items: Habit[] }[] {
  return HABIT_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    blurb: group.blurb,
    items: habits.filter((habit) => habit.group === group.id),
  })).filter((group) => group.items.length > 0);
}

function plainList(habits: Habit[]): string {
  const lines: string[] = ["List of Bad Eating Habits", ""];
  let number = 0;
  for (const group of groupHabits(habits)) {
    lines.push(`${group.label.toUpperCase()}`, "");
    for (const habit of group.items) {
      number += 1;
      lines.push(`${number}. ${habit.title}`);
      lines.push(`   Why: ${habit.why}`);
      lines.push(`   Fix: ${habit.fix}`);
      lines.push(`   Swaps: ${habit.swaps.join("; ")}`);
      lines.push("");
    }
  }
  lines.push("General information only. Not medical advice.");
  return lines.join("\n");
}

async function downloadListPdf(habits: Habit[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const width = pageWidth - margin * 2;
  let y = margin;

  function ensureSpace(height: number) {
    if (y + height > pageHeight - 54) {
      doc.addPage();
      y = margin;
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text("List of Bad Eating Habits", margin, y);
  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`${habits.length} habits · ${new Date().toLocaleDateString()}`, margin, y);
  y += 26;

  const badCount = 0;
  let number = badCount;
  for (const group of groupHabits(habits)) {
    ensureSpace(54);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(180, 83, 9);
    doc.text(group.label.toUpperCase(), margin, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(group.blurb, margin, y);
    y += 16;

    for (const habit of group.items) {
      number += 1;
      ensureSpace(64);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11.5);
      doc.setTextColor(15, 23, 42);
      for (const line of doc.splitTextToSize(`${number}. ${habit.title}`, width) as string[]) {
        doc.text(line, margin, y);
        y += 14;
      }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      for (const line of doc.splitTextToSize(`Why: ${habit.why}`, width - 12) as string[]) {
        doc.text(line, margin + 12, y);
        y += 13;
      }
      doc.setTextColor(6, 95, 70);
      for (const line of doc.splitTextToSize(`Fix: ${habit.fix}`, width - 12) as string[]) {
        doc.text(line, margin + 12, y);
        y += 13;
      }
      doc.setTextColor(100, 116, 139);
      for (const line of doc.splitTextToSize(`Swaps: ${habit.swaps.join(" · ")}`, width - 12) as string[]) {
        doc.text(line, margin + 12, y);
        y += 13;
      }
      y += 8;
    }
    y += 8;
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "General information only. Not medical advice.",
      margin,
      pageHeight - 28
    );
    doc.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 28, { align: "right" });
  }
  doc.save("list-of-bad-eating-habits.pdf");
}

export function HabitList() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const [view, setView] = useState<View>("cards");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return HABITS.filter((habit) => {
      if (group !== "all" && habit.group !== group) return false;
      if (!needle) return true;
      return [habit.title, habit.why, habit.fix, ...habit.swaps]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [query, group]);

  const grouped = useMemo(() => groupHabits(filtered), [filtered]);
  const numberById = useMemo(() => {
    const map = new Map<string, number>();
    let number = 0;
    for (const habit of filtered) {
      number += 1;
      map.set(habit.id, number);
    }
    return map;
  }, [filtered]);

  async function handleDownload() {
    if (busy || filtered.length === 0) return;
    setBusy(true);
    setError("");
    try {
      await downloadListPdf(filtered);
    } catch {
      setError("Could not make the PDF. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolPanel>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <ListOrdered className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Bad eating habits, grouped</h2>
            <p className="text-[12px] text-slate-500">
              {filtered.length} {filtered.length === 1 ? "habit" : "habits"}
              {filtered.length !== HABITS.length ? ` of ${HABITS.length}` : ""}
            </p>
          </div>
        </div>
        <Segmented
          options={[
            { value: "cards", label: "Cards" },
            { value: "table", label: "Table" },
          ]}
          value={view}
          onChange={(value) => setView(value as View)}
        />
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

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={plainList(filtered)} label="Copy list" />
        <button
          type="button"
          className="btn-secondary"
          onClick={handleDownload}
          disabled={busy || filtered.length === 0}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? "Making PDF…" : "Download list PDF"}
        </button>
      </div>
      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          <Search className="mx-auto mb-2 h-5 w-5 text-slate-400" aria-hidden="true" />
          No habits match your search.
        </div>
      ) : view === "cards" ? (
        <div className="mt-5 space-y-6">
          {grouped.map((section) => (
            <section key={section.id}>
              <div className="mb-2 flex items-baseline gap-2">
                <h3 className="text-[13px] font-semibold tracking-wide text-amber-800 uppercase">
                  {section.label}
                </h3>
                <span className="text-[11.5px] text-slate-400">{section.blurb}</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {section.items.map((habit) => (
                  <article key={habit.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                        {numberById.get(habit.id)}
                      </span>
                      <h4 className="text-[13.5px] font-semibold text-slate-900">{habit.title}</h4>
                    </div>
                    <p className="mt-2 text-[12.5px] leading-5 text-slate-600">{habit.why}</p>
                    <p className="mt-2 text-[12.5px] leading-5 text-slate-800">
                      <span className="font-medium text-emerald-700">Fix:</span> {habit.fix}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {habit.swaps.map((item) => (
                        <span
                          key={item}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-600"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[640px] border-collapse text-left text-[12.5px]">
            <thead className="bg-slate-50 text-[11px] tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">#</th>
                <th className="px-3.5 py-2.5 font-medium">Habit</th>
                <th className="px-3.5 py-2.5 font-medium">Group</th>
                <th className="px-3.5 py-2.5 font-medium">Quick fix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((habit) => (
                <tr key={habit.id} className="align-top">
                  <td className="px-3.5 py-2.5 text-slate-400">{numberById.get(habit.id)}</td>
                  <td className="px-3.5 py-2.5 font-medium text-slate-900">{habit.title}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-500">
                    {groupLabel(habit.group)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600">{habit.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-5 flex items-start gap-2">
        {view === "cards" ? (
          <LayoutGrid className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        ) : (
          <Table className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        )}
        <Hint>General information only. Not medical advice. Talk to a doctor about your own health.</Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitList;
