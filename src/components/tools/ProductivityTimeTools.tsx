"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Pause, Play, Plus, RotateCcw, Save, X } from "lucide-react";
import {
  PRODUCTIVITY_KEYS,
  TIME_CATEGORIES,
  WEEKDAY_NAMES,
  addDaysIso,
  addTimeBlock,
  addTimeEntry,
  blocksForDay,
  entriesInWeek,
  findBlockConflicts,
  formatDateShort,
  formatDayMonth,
  formatDuration,
  formatStopwatch,
  formatWeekRange,
  isIsoDate,
  parseTimeBlocks,
  parseTimeCategory,
  parseTimeEntries,
  removeTimeBlock,
  removeTimeEntry,
  sampleTimeBlocks,
  sampleTimeEntries,
  timeBlockStats,
  timeBlocksToText,
  timeCategoryColor,
  timeCategoryLabel,
  toggleTimeBlockDone,
  validateTimeBlock,
  weekAudit,
  weekAuditTips,
  weekAuditToText,
  weekdayIndex,
  type TimeCategoryId,
} from "@/lib/productivity-suite";
import { CopyButton, ErrorNote, Hint, Input, Select, Stat, ToolPanel } from "./ui";
import { RemoveIconButton, useSuiteList, useSuiteToday } from "./productivity-shared";

const CATEGORY_OPTIONS = TIME_CATEGORIES.map((category) => ({ value: category.id, label: category.label }));

/* ------------------------------------------------------------------ */
/* Time Tracker and Weekly Time Audit                                  */
/* ------------------------------------------------------------------ */

export function TimeTracker() {
  const today = useSuiteToday();
  const [entries, setEntries] = useSuiteList(PRODUCTIVITY_KEYS.timeEntries, parseTimeEntries, sampleTimeEntries);

  const [label, setLabel] = useState("");
  const [category, setCategory] = useState<TimeCategoryId>("deep");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedRef = useRef<number | null>(null);
  const accumulatedRef = useRef(0);
  const [savedNote, setSavedNote] = useState("");

  const [manualLabel, setManualLabel] = useState("");
  const [manualCategory, setManualCategory] = useState<TimeCategoryId>("admin");
  const [manualDate, setManualDate] = useState("");
  const [manualMinutes, setManualMinutes] = useState("");
  const [weekAnchor, setWeekAnchor] = useState("");

  useEffect(() => {
    if (!today) return;
    setManualDate((current) => current || today);
    setWeekAnchor((current) => current || today);
  }, [today]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const started = startedRef.current;
      if (started === null) return;
      setElapsed(accumulatedRef.current + Math.floor((Date.now() - started) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);

  function startTimer() {
    if (running) return;
    startedRef.current = Date.now();
    setRunning(true);
    setSavedNote("");
  }

  function pauseTimer() {
    if (!running) return;
    const started = startedRef.current;
    if (started !== null) accumulatedRef.current += (Date.now() - started) / 1000;
    startedRef.current = null;
    setRunning(false);
    setElapsed(Math.floor(accumulatedRef.current));
  }

  function resetTimer() {
    startedRef.current = null;
    accumulatedRef.current = 0;
    setRunning(false);
    setElapsed(0);
  }

  function stopAndSave() {
    if (!isIsoDate(today)) return;
    const started = startedRef.current;
    const totalSeconds = accumulatedRef.current + (started !== null ? (Date.now() - started) / 1000 : 0);
    if (totalSeconds < 1) return;
    const minutes = Math.max(1, Math.round(totalSeconds / 60));
    setEntries((current) =>
      addTimeEntry(current, {
        date: today,
        label: label.trim() || "Untitled",
        category,
        minutes,
      })
    );
    resetTimer();
    setSavedNote(`Saved ${minutes} min to ${formatDateShort(today)}.`);
    setLabel("");
    setWeekAnchor(today);
  }

  const anchor = weekAnchor || today;
  const audit = useMemo(() => weekAudit(entries, anchor), [entries, anchor]);
  const tips = useMemo(() => weekAuditTips(audit), [audit]);
  const weekEntries = useMemo(() => entriesInWeek(entries, anchor), [entries, anchor]);
  const auditText = useMemo(() => weekAuditToText(audit), [audit]);
  const anchorLabel = anchor ? formatWeekRange(anchor) : "Pick a date to choose a week";
  const minutesValue = Number(manualMinutes);
  const canAddManual =
    isIsoDate(manualDate) && manualMinutes.trim() !== "" && Number.isFinite(minutesValue) && minutesValue > 0;

  function handleManualAdd(event: FormEvent) {
    event.preventDefault();
    if (!canAddManual) return;
    setEntries((current) =>
      addTimeEntry(current, {
        date: manualDate,
        label: manualLabel,
        category: manualCategory,
        minutes: minutesValue,
      })
    );
    setManualLabel("");
    setManualMinutes("");
    setWeekAnchor(manualDate);
  }

  function shiftWeek(days: number) {
    if (!anchor) return;
    setWeekAnchor(addDaysIso(anchor, days));
  }

  return (
    <ToolPanel>
      <section aria-label="Time tracker timer" className="rounded-2xl border border-rose-100 bg-rose-50/60 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
          <Input
            label="What are you working on?"
            value={label}
            maxLength={80}
            placeholder="e.g. Write the project plan"
            onChange={(event) => setLabel(event.target.value)}
          />
          <Select
            label="Area"
            value={category}
            onChange={(event) => setCategory(parseTimeCategory(event.target.value))}
            options={CATEGORY_OPTIONS}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-rose-600 uppercase">Time on this task</p>
            <p aria-label="Running timer" className="mt-1 font-mono text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {formatStopwatch(elapsed)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <button type="button" className="btn-primary" onClick={pauseTimer}>
                <Pause className="h-4 w-4" /> Pause
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={startTimer} disabled={!today}>
                <Play className="h-4 w-4" /> {elapsed > 0 ? "Resume" : "Start"}
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              onClick={stopAndSave}
              disabled={!today || (!running && elapsed < 1)}
            >
              <Save className="h-4 w-4" /> Stop and save
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={resetTimer}
              disabled={!running && elapsed === 0}
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </div>
        </div>
        {savedNote && (
          <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-700">
            {savedNote}
          </p>
        )}
        <p className="mt-3 text-[11px] leading-5 text-slate-500">
          The timer runs while this page stays open. Stop and save adds the time to today&apos;s log in this browser.
        </p>
      </section>

      <form onSubmit={handleManualAdd} className="mt-4 rounded-2xl border border-slate-200 p-3.5">
        <p className="text-sm font-semibold text-slate-900">Add time by hand</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Entry label"
            value={manualLabel}
            maxLength={80}
            placeholder="e.g. Client call"
            onChange={(event) => setManualLabel(event.target.value)}
          />
          <Select
            label="Entry area"
            value={manualCategory}
            onChange={(event) => setManualCategory(parseTimeCategory(event.target.value))}
            options={CATEGORY_OPTIONS}
          />
          <Input
            label="Entry date"
            type="date"
            value={manualDate}
            onChange={(event) => setManualDate(event.target.value)}
          />
          <Input
            label="Minutes"
            type="number"
            min={1}
            max={1440}
            step={1}
            value={manualMinutes}
            placeholder="30"
            onChange={(event) => setManualMinutes(event.target.value)}
          />
        </div>
        <div className="mt-3 flex justify-end">
          <button type="submit" className="btn-primary" disabled={!canAddManual}>
            <Plus className="h-4 w-4" /> Add entry
          </button>
        </div>
      </form>

      <section aria-label="Weekly time audit" className="mt-6 border-t border-slate-100 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">Weekly time audit</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">{anchorLabel} · Monday to Sunday</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-44">
              <Input
                label="Week of (any day)"
                type="date"
                value={weekAnchor}
                onChange={(event) => setWeekAnchor(event.target.value)}
              />
            </div>
            <button type="button" className="btn-secondary" onClick={() => shiftWeek(-7)} disabled={!anchor}>
              Previous week
            </button>
            <button type="button" className="btn-secondary" onClick={() => shiftWeek(7)} disabled={!anchor}>
              Next week
            </button>
            <CopyButton value={auditText} label="Copy audit" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total time" value={formatDuration(audit.totalMinutes)} />
          <Stat label="Tracked days" value={`${audit.trackedDays} of 7`} />
          <Stat label="Daily average" value={formatDuration(audit.dailyAverage)} />
          <Stat label="Top area" value={audit.topCategory ? audit.topCategory.label : "—"} />
        </div>

        {audit.totalMinutes === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            No entries in this week. Start the timer above, or add an entry by hand.
          </p>
        ) : (
          <>
            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <div>
                <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Time by area</h3>
                <ul className="mt-3 space-y-2.5">
                  {audit.byCategory.map((item) => (
                    <li key={item.id}>
                      <div className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-700">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="shrink-0 text-slate-500 tabular-nums">
                          {formatDuration(item.minutes)} · {item.share}%
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${Math.max(2, item.share)}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Time by day</h3>
                <div role="group" aria-label="Time by day chart" className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-3">
                  <div className="flex h-28 items-end gap-1.5">
                    {audit.byDay.map((day) => {
                      const maxMinutes = Math.max(...audit.byDay.map((item) => item.minutes), 1);
                      const height = day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxMinutes) * 100)) : 0;
                      const dayLabel = `${day.weekday} ${formatDateShort(day.date)}: ${formatDuration(day.minutes)}`;
                      return (
                        <div
                          key={day.date}
                          role="img"
                          aria-label={dayLabel}
                          title={dayLabel}
                          className="flex h-full min-w-0 flex-1 items-end"
                        >
                          <div className="w-full rounded-t-md bg-rose-400" style={{ height: `${height}%` }} />
                        </div>
                      );
                    })}
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-1.5 grid grid-cols-7 gap-1.5 text-center text-[11px] text-slate-500"
                  >
                    {audit.byDay.map((day) => (
                      <span key={day.date}>{day.weekday}</span>
                    ))}
                  </div>
                </div>
                {audit.busiestDay && (
                  <p className="mt-2 text-[12px] text-slate-500">
                    Busiest day: {audit.busiestDay.weekday} {formatDateShort(audit.busiestDay.date)} ·{" "}
                    {formatDuration(audit.busiestDay.minutes)}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-amber-100 bg-amber-50/50 p-4">
              <h3 className="text-sm font-semibold text-slate-900">What the week shows</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-6 text-slate-700">
                {tips.map((tip, index) => (
                  <li key={index}>{tip}</li>
                ))}
              </ul>
            </div>
          </>
        )}

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-slate-900">Entries this week ({weekEntries.length})</h3>
          {weekEntries.length === 0 ? (
            <p className="mt-2 text-[13px] text-slate-500">No entries in this week.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {weekEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <span className="w-16 shrink-0 text-[12px] font-semibold text-slate-500">
                    {formatDayMonth(entry.date)}
                  </span>
                  <span className="min-w-0 flex-1 break-words font-medium text-slate-800">{entry.label}</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: timeCategoryColor(entry.category) }}
                    />
                    {timeCategoryLabel(entry.category)}
                  </span>
                  <span className="w-20 shrink-0 text-right text-[12px] font-semibold text-slate-700 tabular-nums">
                    {formatDuration(entry.minutes)}
                  </span>
                  <RemoveIconButton
                    label={`Delete entry "${entry.label}"`}
                    onClick={() => setEntries((current) => removeTimeEntry(current, entry.id))}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <Hint>
          Time entries are saved in this browser only. The weekly audit adds up Monday to Sunday for the week
          you pick.
        </Hint>
      </section>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Time-Blocking Planner                                               */
/* ------------------------------------------------------------------ */

export function TimeBlockingPlanner() {
  const today = useSuiteToday();
  const [blocks, setBlocks] = useSuiteList(PRODUCTIVITY_KEYS.timeBlocks, parseTimeBlocks, sampleTimeBlocks);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(0);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [category, setCategory] = useState<TimeCategoryId>("deep");
  const [error, setError] = useState("");
  const dayTouched = useRef(false);

  useEffect(() => {
    if (today && !dayTouched.current) setDay(weekdayIndex(today));
  }, [today]);

  const stats = useMemo(() => timeBlockStats(blocks), [blocks]);
  const conflicts = useMemo(() => findBlockConflicts(blocks), [blocks]);
  const conflictDays = useMemo(
    () => Array.from(new Set(conflicts.map((conflict) => WEEKDAY_NAMES[conflict.day]))),
    [conflicts]
  );
  const listText = useMemo(() => timeBlocksToText(blocks), [blocks]);

  function handleDayChange(value: string) {
    dayTouched.current = true;
    setDay(Number(value));
  }

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    const problem = validateTimeBlock({ day, start, end, title });
    if (problem) {
      setError(problem);
      return;
    }
    setBlocks((current) => addTimeBlock(current, { day, start, end, title, category }));
    setTitle("");
    setError("");
  }

  return (
    <ToolPanel>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Blocks" value={stats.total} />
        <Stat label="Planned each week" value={formatDuration(stats.minutes)} />
        <Stat label="Done" value={stats.done} />
        <Stat label="Overlaps" value={conflicts.length} />
      </div>

      <form onSubmit={handleAdd} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
        <p className="text-sm font-semibold text-slate-900">Add a time block</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <Input
              label="Block title"
              value={title}
              maxLength={120}
              placeholder="e.g. Deep work: write report"
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <Select
            label="Day"
            value={String(day)}
            onChange={(event) => handleDayChange(event.target.value)}
            options={WEEKDAY_NAMES.map((name, index) => ({ value: String(index), label: name }))}
          />
          <Input label="Start time" type="time" value={start} onChange={(event) => setStart(event.target.value)} />
          <Input label="End time" type="time" value={end} onChange={(event) => setEnd(event.target.value)} />
          <Select
            label="Block area"
            value={category}
            onChange={(event) => setCategory(parseTimeCategory(event.target.value))}
            options={CATEGORY_OPTIONS}
          />
        </div>
        {error && (
          <div className="mt-3">
            <ErrorNote message={error} />
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-slate-500">Each block repeats every week and stays in this browser.</p>
          <button type="submit" className="btn-primary" disabled={!title.trim()}>
            <Plus className="h-4 w-4" /> Add block
          </button>
        </div>
      </form>

      {conflicts.length > 0 && (
        <div className="mt-4">
          <ErrorNote
            message={`${conflicts.length} ${conflicts.length === 1 ? "pair of blocks overlaps" : "pairs of blocks overlap"} on ${conflictDays.join(
              ", "
            )}. Check the times.`}
          />
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">Your week</p>
        <CopyButton value={listText} label="Copy plan" />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {WEEKDAY_NAMES.map((name, index) => {
          const dayBlocks = blocksForDay(blocks, index);
          const isToday = Boolean(today) && weekdayIndex(today) === index;
          return (
            <section
              key={name}
              aria-label={`${name} time blocks`}
              className={`rounded-2xl border p-3 ${
                isToday ? "border-rose-300 bg-rose-50/40" : "border-slate-200 bg-slate-50/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{name}</h3>
                <span className="flex items-center gap-1.5">
                  {isToday && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-rose-700 uppercase">
                      Today
                    </span>
                  )}
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                    {formatDuration(stats.byDay[index])}
                  </span>
                </span>
              </div>

              {dayBlocks.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-white/60 px-2 py-4 text-center text-[12px] text-slate-400">
                  No blocks yet
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {dayBlocks.map((block) => (
                    <li
                      key={block.id}
                      className={`rounded-xl border border-slate-200 bg-white p-2.5 ${block.done ? "opacity-70" : ""}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setBlocks((current) => toggleTimeBlockDone(current, block.id))}
                          aria-pressed={block.done}
                          aria-label={block.done ? `Mark "${block.title}" as not done` : `Mark "${block.title}" as done`}
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                            block.done
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-300 bg-white text-transparent hover:border-rose-300"
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <span className="min-w-0 flex-1 text-[12px] font-semibold text-slate-500 tabular-nums">
                          {block.start}–{block.end}
                        </span>
                        <button
                          type="button"
                          onClick={() => setBlocks((current) => removeTimeBlock(current, block.id))}
                          aria-label={`Remove "${block.title}"`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:text-rose-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <p
                        className={`mt-1.5 break-words text-[13px] font-medium ${
                          block.done ? "text-slate-400 line-through" : "text-slate-800"
                        }`}
                      >
                        {block.title}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: timeCategoryColor(block.category) }}
                        />
                        {timeCategoryLabel(block.category)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <Hint>
        Each block repeats every week. Your plan is saved in this browser only. Blocks that overlap on the same
        day are marked above.
      </Hint>
    </ToolPanel>
  );
}
