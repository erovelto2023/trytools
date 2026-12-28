"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, NotebookPen, RotateCcw } from "lucide-react";
import { habitById } from "@/lib/habits/habits";
import {
  DEFAULT_TRACKED,
  HABIT_TRACKER_KEY,
  TRACKER_DAYS,
  TRACKER_HABIT_IDS,
  ensureRow,
  formatDayDate,
  formatFullDate,
  loadTrackerState,
  mondayOf,
  parseTrackerState,
  todayWeekStart,
  trackerTotals,
  weekDates,
  type TrackerState,
} from "@/lib/habits/tracker";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { DownloadLink, ErrorNote, Hint, Input, Stat, ToolPanel } from "./ui";

const FILE_NAME = "weekly-eating-habits-tracker.pdf";
const EMPTY_TRACKER: TrackerState = { weekStart: "", tracked: [...DEFAULT_TRACKED], checks: {} };

function readLegacyTracker(): TrackerState {
  try {
    return loadTrackerState(localStorage.getItem(HABIT_TRACKER_KEY)) ?? EMPTY_TRACKER;
  } catch {
    return EMPTY_TRACKER;
  }
}

function clearLegacyTracker() {
  try {
    localStorage.removeItem(HABIT_TRACKER_KEY);
  } catch {
    // Nothing else to do.
  }
}

function clipText(doc: { getTextWidth: (text: string) => number }, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

/** Draws an A4 table: one row per habit, one column per day of the week. */
async function buildTrackerPdf(state: TrackerState): Promise<Blob> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const doc = new JsPdf({ unit: "pt", format: "a4", compress: true });
  doc.setProperties({ title: "Weekly Eating Habits Tracker", creator: "TryTools" });

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const M = 40;
  const W = PAGE_W - M * 2;
  const dates = weekDates(state.weekStart);
  const totals = trackerTotals(state);

  /* Header band */
  let y = M;
  doc.setFillColor(217, 119, 6);
  doc.roundedRect(M, y, W, 54, 10, 10, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Weekly Eating Habits Tracker", M + 16, y + 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Week of ${formatFullDate(state.weekStart) || "not set"}`, M + 16, y + 40);
  y += 74;

  /* Table: 1 habit column and 7 day columns */
  const habitW = 175;
  const dayW = (W - habitW) / 7;
  const headerH = 34;
  const rowH = 26;
  const tableTop = y;

  doc.setFillColor(15, 23, 42);
  doc.rect(M, y, W, headerH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Habit", M + 10, y + 21);
  TRACKER_DAYS.forEach((day, index) => {
    const cx = M + habitW + dayW * index + dayW / 2;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text(day.short, cx, y + 14, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(203, 213, 225);
    doc.text(dates[index] ? formatDayDate(dates[index]) : "", cx, y + 26, { align: "center" });
  });
  y += headerH;

  const rows = totals.perHabit;
  rows.forEach((row, rowIndex) => {
    if (rowIndex % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(M, y, W, rowH, "F");
    }
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(M, y + rowH, M + W, y + rowH);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(clipText(doc, row.title, habitW - 16), M + 10, y + 17);

    const checks = ensureRow(state.checks[row.id]);
    checks.forEach((done, day) => {
      if (!done) return;
      const cx = M + habitW + dayW * day + dayW / 2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(217, 119, 6);
      doc.text("X", cx, y + 18, { align: "center" });
    });
    y += rowH;
  });

  /* Totals row */
  doc.setFillColor(241, 245, 249);
  doc.rect(M, y, W, rowH, "F");
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(M, y + rowH, M + W, y + rowH);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text("Total per day", M + 10, y + 17);
  totals.perDay.forEach((count, day) => {
    const cx = M + habitW + dayW * day + dayW / 2;
    doc.text(String(count), cx, y + 17, { align: "center" });
  });
  y += rowH;

  /* Grid lines and outer border */
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  for (let k = 0; k <= 7; k += 1) {
    const x = M + habitW + dayW * k;
    doc.line(x, tableTop, x, y);
  }
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.8);
  doc.rect(M, tableTop, W, y - tableTop);

  /* Footer notes */
  y += 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Tick each day you kept away from the habit. Total ticks: ${totals.total} of ${rows.length * 7}.`,
    M,
    y
  );
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("General information only. Not medical advice.", PAGE_W / 2, PAGE_H - 34, {
    align: "center",
  });

  return doc.output("blob");
}

export function HabitTracker() {
  const {
    store,
    setStore,
    loading,
    loadFailed,
    reload,
    status,
    error: saveError,
  } = useAccountSave<TrackerState>({
    slug: "habit-tracker",
    empty: EMPTY_TRACKER,
    parse: parseTrackerState,
    hasData: (value) =>
      value.tracked.length > 0 ||
      Object.values(value.checks).some((row) => row.some(Boolean)),
    legacyLoad: readLegacyTracker,
    clearLegacy: clearLegacyTracker,
  });
  const [result, setResult] = useState<{ url: string; filename: string } | null>(null);
  const resultRef = useRef("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const weekStart = store.weekStart || (loading ? "" : todayWeekStart());
  const tracked = store.tracked;
  const checks = store.checks;

  function update(patch: Partial<TrackerState>) {
    setStore({ weekStart, tracked, checks, ...patch });
  }

  /* Any change makes the old PDF out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [weekStart, tracked, checks]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  const dates = weekStart ? weekDates(weekStart) : [];
  const totals = trackerTotals({ weekStart, tracked, checks });
  const active = tracked.map((id) => ({ id, title: habitById(id)?.title ?? id }));

  function changeWeek(value: string) {
    if (!value) {
      update({ weekStart: "" });
      return;
    }
    update({ weekStart: mondayOf(value) || value });
    setError("");
  }

  function toggleTracked(id: string) {
    update({
      tracked: tracked.includes(id)
        ? tracked.filter((item) => item !== id)
        : TRACKER_HABIT_IDS.filter((item) => item === id || tracked.includes(item)),
    });
    setError("");
  }

  function toggleCell(id: string, day: number) {
    const row = ensureRow(checks[id]).map((value, index) => (index === day ? !value : value));
    update({ checks: { ...checks, [id]: row } });
  }

  function clearWeek() {
    update({ checks: {} });
    setError("");
  }

  if (loading) {
    return (
      <div>
        <AccountSaveBar
          slug="habit-tracker"
          toolName="Weekly Eating Habits Tracker"
          status={status}
          error={saveError}
        />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Weekly Eating Habits Tracker" error={saveError} onRetry={reload} />;
  }

  async function createTracker() {
    if (busy) return;
    setError("");
    if (!active.length) {
      setError("Pick at least one habit to track.");
      return;
    }
    setBusy(true);
    try {
      const blob = await buildTrackerPdf({ weekStart, tracked, checks });
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResult({ url, filename: FILE_NAME });
    } catch (caught) {
      setError(
        (caught as Error).message
          ? `Could not make the PDF. ${(caught as Error).message}`
          : "Could not make the PDF. Try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <AccountSaveBar
        slug="habit-tracker"
        toolName="Weekly Eating Habits Tracker"
        status={status}
        error={saveError}
      />
      <ToolPanel>
        <div className="grid gap-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <NotebookPen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Weekly Eating Habits Tracker</h2>
            <p className="text-[12px] leading-5 text-slate-500">
              Tick each day you kept away from the habit.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)]">
          <Input
            label="Week start (Monday)"
            aria-label="Week start"
            type="date"
            value={weekStart}
            onChange={(event) => changeWeek(event.target.value)}
          />
          <div>
            <p className="label">Habits to track</p>
            <div className="flex flex-wrap gap-1.5">
              {TRACKER_HABIT_IDS.map((id) => {
                const title = habitById(id)?.title ?? id;
                const on = tracked.includes(id);
                return (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] transition ${
                      on
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggleTracked(id)}
                      aria-label={`Track ${title}`}
                      className="h-3.5 w-3.5 accent-amber-600"
                    />
                    {title}
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[640px] border-collapse text-[12px]">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th
                  scope="col"
                  className="px-3 py-2.5 text-left text-[11px] font-semibold tracking-wider uppercase"
                >
                  Habit
                </th>
                {TRACKER_DAYS.map((day, index) => (
                  <th key={day.long} scope="col" className="px-1 py-2 text-center font-semibold">
                    <span className="block text-[11px]">{day.short}</span>
                    <span className="block text-[9.5px] font-normal text-slate-400">
                      {dates[index] ? formatDayDate(dates[index]) : "—"}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {active.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-5 text-center text-[12px] text-slate-400">
                    Pick at least one habit above to start the week.
                  </td>
                </tr>
              ) : (
                active.map((habit, index) => {
                  const row = ensureRow(checks[habit.id]);
                  return (
                    <tr key={habit.id} className={index % 2 ? "bg-slate-50/60" : "bg-white"}>
                      <th
                        scope="row"
                        className="border-t border-slate-100 px-3 py-1.5 text-left text-[12px] font-medium text-slate-700"
                      >
                        {habit.title}
                      </th>
                      {TRACKER_DAYS.map((day, dayIndex) => {
                        const done = Boolean(row[dayIndex]);
                        return (
                          <td key={day.long} className="border-t border-slate-100 px-1 py-1.5 text-center">
                            <button
                              type="button"
                              aria-label={`${habit.title} ${day.long}`}
                              aria-pressed={done}
                              onClick={() => toggleCell(habit.id, dayIndex)}
                              className={`mx-auto grid h-8 w-8 place-items-center rounded-lg border transition ${
                                done
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-white text-transparent hover:border-slate-300"
                              }`}
                            >
                              <Check className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Total ticks" value={`${totals.total} / ${active.length * 7}`} />
          <Stat label="Best habit" value={totals.bestHabit} />
          <Stat label="Best day" value={totals.bestDay} />
        </div>

        {error && <ErrorNote message={error} />}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void createTracker()}
            disabled={busy}
            className="btn-primary"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <NotebookPen className="h-4 w-4" aria-hidden="true" />
            )}
            {busy ? "Making the PDF…" : "Create tracker"}
          </button>
          {result && (
            <DownloadLink href={result.url} filename={result.filename} label="Download tracker PDF" />
          )}
          <button type="button" onClick={clearWeek} className="btn-secondary">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear week
          </button>
        </div>

        <Hint>Sign in to save the week to your account. Nothing is uploaded.</Hint>
        </div>
      </ToolPanel>
    </div>
  );
}

export default HabitTracker;
