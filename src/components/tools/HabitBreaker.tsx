"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, Loader2, RotateCcw } from "lucide-react";
import { HABITS, groupLabel, habitById, type Habit } from "@/lib/habits/habits";
import {
  HABIT_BREAKER_KEY,
  breakerStats,
  dayDates,
  emptyDays,
  formatLongDate,
  formatShortDate,
  loadBreakerState,
  parseBreakerState,
  todayIso,
  type BreakerState,
} from "@/lib/habits/breaker";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { DownloadLink, ErrorNote, Hint, Input, Select, Stat, ToolPanel } from "./ui";

const DEFAULT_HABIT = "late-night-snacking";
const FILE_NAME = "21-day-habit-breaker.pdf";
const EMPTY_BREAKER: BreakerState = { habitId: "", startDate: "", days: emptyDays() };

function readLegacyBreaker(): BreakerState {
  try {
    return loadBreakerState(localStorage.getItem(HABIT_BREAKER_KEY)) ?? EMPTY_BREAKER;
  } catch {
    return EMPTY_BREAKER;
  }
}

function clearLegacyBreaker() {
  try {
    localStorage.removeItem(HABIT_BREAKER_KEY);
  } catch {
    // Nothing else to do.
  }
}

/** Draws a one-page A4 calendar with a box for each of the 21 days. */
async function buildCalendarPdf(habit: Habit, startDate: string, days: boolean[]): Promise<Blob> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const doc = new JsPdf({ unit: "pt", format: "a4", compress: true });
  doc.setProperties({ title: `21-Day Habit Breaker — ${habit.title}`, creator: "TryTools" });

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const M = 48;
  const W = PAGE_W - M * 2;
  const dates = dayDates(startDate);

  /* Header band */
  let y = M;
  doc.setFillColor(5, 150, 105);
  doc.roundedRect(M, y, W, 58, 10, 10, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.text("21-Day Habit Breaker", M + 16, y + 25);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("One habit. Twenty-one days. One small step at a time.", M + 16, y + 42);
  y += 82;

  /* The habit */
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(habit.title, W) as string[];
  doc.text(titleLines, M, y);
  y += titleLines.length * 20 + 2;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${groupLabel(habit.group)}  ·  Start date: ${formatLongDate(startDate) || "not set"}`,
    M,
    y
  );
  y += 24;

  const block = (label: string, lines: string[]) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(5, 150, 105);
    doc.text(label.toUpperCase(), M, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    for (const line of lines) {
      doc.text(line, M, y);
      y += 14;
    }
    y += 10;
  };

  block("Why it matters", doc.splitTextToSize(habit.why, W) as string[]);
  block("The fix", doc.splitTextToSize(habit.fix, W) as string[]);
  block(
    "Three quick swaps",
    habit.swaps.map((swap) => `•  ${swap}`)
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Tick each day you kept to the plan", M, y + 2);
  y += 18;

  /* 3 x 7 grid of days */
  const gap = 8;
  const cellW = (W - gap * 2) / 3;
  const cellH = 44;
  for (let index = 0; index < 21; index += 1) {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const x = M + col * (cellW + gap);
    const top = y + row * (cellH + gap);
    const done = Boolean(days[index]);

    doc.setDrawColor(done ? 5 : 203, done ? 150 : 213, done ? 105 : 225);
    doc.setFillColor(done ? 236 : 255, done ? 253 : 255, done ? 245 : 255);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, top, cellW, cellH, 6, 6, done ? "FD" : "D");

    const bx = x + 10;
    const by = top + 15;
    if (done) {
      doc.setFillColor(5, 150, 105);
      doc.roundedRect(bx, by, 13, 13, 3, 3, "F");
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(1.7);
      doc.line(bx + 3, by + 7, bx + 5.5, by + 9.6);
      doc.line(bx + 5.5, by + 9.6, bx + 10.2, by + 3.8);
    } else {
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.9);
      doc.roundedRect(bx, by, 13, 13, 3, 3, "D");
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Day ${index + 1}`, x + 31, top + 19);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(dates[index] ? formatShortDate(dates[index]) : "—", x + 31, top + 32);
  }

  /* Footer */
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("General information only. Not medical advice.", PAGE_W / 2, PAGE_H - 34, {
    align: "center",
  });

  return doc.output("blob");
}

export function HabitBreaker() {
  const {
    store,
    setStore,
    loading,
    loadFailed,
    reload,
    status,
    error: saveError,
  } = useAccountSave<BreakerState>({
    slug: "habit-breaker",
    empty: EMPTY_BREAKER,
    parse: parseBreakerState,
    hasData: (value) => Boolean(value.habitId),
    legacyLoad: readLegacyBreaker,
    clearLegacy: clearLegacyBreaker,
  });
  const [result, setResult] = useState<{ url: string; filename: string } | null>(null);
  const resultRef = useRef("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const habitId = habitById(store.habitId) ? store.habitId : DEFAULT_HABIT;
  const startDate = store.startDate || (loading ? "" : todayIso());
  const days = store.days.length === 21 ? store.days : emptyDays();

  function update(patch: Partial<BreakerState>) {
    setStore({ habitId, startDate, days, ...patch });
  }

  /* Any change makes the old PDF out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [habitId, startDate, days]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  const habit = habitById(habitId) ?? HABITS[0];
  const stats = breakerStats(days);
  const dates = startDate ? dayDates(startDate) : [];

  function changeHabit(nextId: string) {
    update({ habitId: nextId, days: emptyDays() });
    setError("");
  }

  function toggleDay(index: number) {
    update({ days: days.map((value, item) => (item === index ? !value : value)) });
  }

  function resetPlan() {
    update({ days: emptyDays() });
    setError("");
  }

  if (loading) {
    return (
      <div>
        <AccountSaveBar
          slug="habit-breaker"
          toolName="21-Day Habit Breaker"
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
    return <AccountLoadError toolName="21-Day Habit Breaker" error={saveError} onRetry={reload} />;
  }

  async function createCalendar() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const blob = await buildCalendarPdf(habit, startDate, days);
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
        slug="habit-breaker"
        toolName="21-Day Habit Breaker"
        status={status}
        error={saveError}
      />
      <ToolPanel>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* ---------------- Plan and grid ---------------- */}
        <div className="grid content-start gap-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900">21-Day Habit Breaker</h2>
              <p className="text-[12px] leading-5 text-slate-500">
                Pick one habit. Tick each day you keep to your plan.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px]">
            <Select
              label="Habit to break"
              aria-label="Habit to break"
              value={habitId}
              onChange={(event) => changeHabit(event.target.value)}
              options={HABITS.map((item) => ({
                value: item.id,
                label: `${groupLabel(item.group)} — ${item.title}`,
              }))}
            />
            <Input
              label="Start date"
              aria-label="Start date"
              type="date"
              value={startDate}
              onChange={(event) => {
                update({ startDate: event.target.value });
                setError("");
              }}
            />
          </div>

          <section className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Why it happens
              </p>
              <p className="mt-1 text-[13px] leading-5 text-slate-700">{habit.why}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
                The fix
              </p>
              <p className="mt-1 text-[13px] leading-5 text-slate-800">{habit.fix}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Three quick swaps
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {habit.swaps.map((swap) => (
                  <span
                    key={swap}
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-medium text-emerald-800"
                  >
                    {swap}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Your 21 days
              </h3>
              <span className="text-[11px] text-slate-400">
                Tick a day when you keep away from the habit.
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
              {days.map((done, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={`Day ${index + 1}`}
                  aria-pressed={done}
                  onClick={() => toggleDay(index)}
                  className={`grid gap-0.5 rounded-xl border px-2 py-2 text-left transition ${
                    done
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1 text-[11.5px] font-semibold">
                    Day {index + 1}
                    {done && <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />}
                  </span>
                  <span className="text-[10.5px] text-slate-400">
                    {dates[index] ? formatShortDate(dates[index]) : "—"}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* ---------------- Progress and actions ---------------- */}
        <div className="grid content-start gap-4 lg:sticky lg:top-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Days done" value={`${stats.done} / ${stats.total}`} />
            <Stat
              label="Streak"
              value={`${stats.streak} ${stats.streak === 1 ? "day" : "days"}`}
            />
          </div>

          <div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Plan progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={stats.percent}
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11.5px] text-slate-500">
              {stats.percent}% done ·{" "}
              {stats.done === stats.total ? "Plan complete!" : `Next: Day ${stats.nextDay}`}
            </p>
          </div>

          {error && <ErrorNote message={error} />}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void createCalendar()}
              disabled={busy}
              className="btn-primary"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              )}
              {busy ? "Making the PDF…" : "Create calendar"}
            </button>
            {result && (
              <DownloadLink href={result.url} filename={result.filename} label="Download calendar PDF" />
            )}
          </div>

          <button type="button" onClick={resetPlan} className="btn-secondary w-fit">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset plan
          </button>

          <Hint>Sign in to save the plan to your account. Nothing is uploaded.</Hint>
        </div>
      </div>
      </ToolPanel>
    </div>
  );
}

export default HabitBreaker;
