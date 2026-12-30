"use client";

import { useMemo, useState } from "react";
import { BedDouble, Info, MoonStar, Plus, Trash2 } from "lucide-react";
import { ErrorNote, Hint, Input, Select, Segmented, Stat, TextArea, ToolPanel } from "./ui";
import { dateLabel, newId, todayKey, useLocalValue } from "./wellness-shared";

type SleepEntry = {
  id: string;
  date: string;
  bed: string;
  wake: string;
  quality: number;
  notes: string;
};

const DIARY_KEY = "trytools-sleep-diary";
const CYCLE_MIN = 90;
const FALL_ASLEEP_MIN = 15;
const QUALITY: { value: number; label: string }[] = [
  { value: 5, label: "5 — Great" },
  { value: 4, label: "4 — Good" },
  { value: 3, label: "3 — Okay" },
  { value: 2, label: "2 — Poor" },
  { value: 1, label: "1 — Very poor" },
];
const CYCLES = [
  { count: 6, note: "Long night" },
  { count: 5, note: "Sweet spot" },
  { count: 4, note: "Short night" },
];

function parseTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function formatClock(totalMinutes: number): string {
  const mins = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

/** Sleep length in minutes from bedtime to wake time, across midnight. */
function sleepMinutes(bed: number, wake: number): number {
  let diff = wake - bed;
  if (diff <= 0) diff += 1440;
  return diff;
}

function parseEntries(raw: string | null): SleepEntry[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is SleepEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as SleepEntry).id === "string" &&
        typeof (item as SleepEntry).date === "string" &&
        typeof (item as SleepEntry).bed === "string" &&
        typeof (item as SleepEntry).wake === "string" &&
        typeof (item as SleepEntry).quality === "number"
    );
  } catch {
    return [];
  }
}

export default function SleepCalculator() {
  const [tab, setTab] = useState<"calc" | "diary">("calc");

  // Calculator
  const [calcMode, setCalcMode] = useState<"wake" | "bed">("wake");
  const [wakeTime, setWakeTime] = useState("07:00");
  const [bedTime, setBedTime] = useState("23:00");

  // Diary
  const [entries, setEntries] = useLocalValue<SleepEntry[]>(DIARY_KEY, [], parseEntries);
  const [date, setDate] = useState(() => todayKey());
  const [bed, setBed] = useState("23:00");
  const [wake, setWake] = useState("07:00");
  const [quality, setQuality] = useState("4");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");

  const calc = useMemo(() => {
    if (calcMode === "wake") {
      const wakeMins = parseTime(wakeTime);
      if (wakeMins === null) return null;
      return CYCLES.map(({ count, note }) => ({
        count,
        note,
        time: formatClock(wakeMins - (count * CYCLE_MIN + FALL_ASLEEP_MIN)),
        label: `To wake at ${formatClock(wakeMins)}`,
        sleep: formatDuration(count * CYCLE_MIN),
      }));
    }
    const bedMins = parseTime(bedTime);
    if (bedMins === null) return null;
    return CYCLES.map(({ count, note }) => ({
      count,
      note,
      time: formatClock(bedMins + FALL_ASLEEP_MIN + count * CYCLE_MIN),
      label: `If you go to bed at ${formatClock(bedMins)}`,
      sleep: formatDuration(count * CYCLE_MIN),
    }));
  }, [calcMode, wakeTime, bedTime]);

  const sorted = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date)),
    [entries]
  );

  const stats = useMemo(() => {
    const durations: number[] = [];
    for (const entry of entries) {
      const b = parseTime(entry.bed);
      const w = parseTime(entry.wake);
      if (b !== null && w !== null) durations.push(sleepMinutes(b, w));
    }
    const avgDuration = durations.length
      ? durations.reduce((sum, value) => sum + value, 0) / durations.length
      : null;
    const avgQuality = entries.length
      ? entries.reduce((sum, entry) => sum + entry.quality, 0) / entries.length
      : null;
    return { avgDuration, avgQuality };
  }, [entries]);

  function addEntry() {
    const b = parseTime(bed);
    const w = parseTime(wake);
    if (b === null || w === null) {
      setFormError("Enter a bedtime and a wake time.");
      return;
    }
    if (!date) {
      setFormError("Pick a date.");
      return;
    }
    const length = sleepMinutes(b, w);
    if (length > 16 * 60) {
      setFormError("That is more than 16 hours. Check the bedtime and wake time.");
      return;
    }
    const entry: SleepEntry = {
      id: newId(),
      date,
      bed,
      wake,
      quality: Number(quality),
      notes: notes.trim(),
    };
    setEntries((current) => [...current, entry]);
    setNotes("");
    setFormError("");
  }

  function removeEntry(id: string) {
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }

  async function downloadDiary() {
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    const blocks: Parameters<typeof downloadTextPdf>[0] = [
      { kind: "title", text: "Sleep diary" },
      {
        kind: "meta",
        text: `${entries.length} ${entries.length === 1 ? "night" : "nights"} recorded${
          stats.avgDuration !== null ? ` · Average ${formatDuration(stats.avgDuration)}` : ""
        }${stats.avgQuality !== null ? ` · Average quality ${stats.avgQuality.toFixed(1)} / 5` : ""}`,
      },
    ];
    if (sorted.length === 0) {
      blocks.push({ kind: "paragraph", text: "No nights recorded yet.", muted: true });
    } else {
      blocks.push({
        kind: "list",
        items: sorted.map((entry) => {
          const b = parseTime(entry.bed);
          const w = parseTime(entry.wake);
          const length = b !== null && w !== null ? formatDuration(sleepMinutes(b, w)) : "";
          return `${dateLabel(entry.date)} — ${entry.bed} to ${entry.wake}${length ? ` · ${length}` : ""} · quality ${entry.quality} / 5${entry.notes ? ` — ${entry.notes}` : ""}`;
        }),
      });
    }
    blocks.push({
      kind: "footer",
      text: "For personal tracking only. Sleep needs vary. Talk to a doctor if you often feel tired or cannot sleep.",
    });
    await downloadTextPdf(blocks, "sleep-diary.pdf", "Sleep diary");
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
          <BedDouble className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Sleep Calculator &amp; Sleep Diary
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Find a bedtime or wake time from 90-minute sleep cycles, then keep a simple diary of your
            nights.
          </p>
        </div>
      </div>

      <div className="mt-5">
        <Segmented
          label="View"
          value={tab}
          onChange={(value) => setTab(value as "calc" | "diary")}
          options={[
            { value: "calc", label: "Calculator" },
            { value: "diary", label: "Sleep diary" },
          ]}
        />
      </div>

      {tab === "calc" && (
        <div className="mt-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="I want to…"
              value={calcMode}
              onChange={(event) => setCalcMode(event.target.value as "wake" | "bed")}
              options={[
                { value: "wake", label: "Wake up at a set time" },
                { value: "bed", label: "Go to bed at a set time" },
              ]}
            />
            {calcMode === "wake" ? (
              <Input label="Wake up time" type="time" value={wakeTime} onChange={(event) => setWakeTime(event.target.value)} />
            ) : (
              <Input label="Bedtime" type="time" value={bedTime} onChange={(event) => setBedTime(event.target.value)} />
            )}
          </div>

          <div className="mt-5" aria-live="polite">
            {calc === null ? (
              <ErrorNote message="Pick a time to see suggestions." />
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {calc.map((item) => (
                  <div
                    key={item.count}
                    className={`rounded-2xl border p-4 ${
                      item.count === 5
                        ? "border-slate-200 bg-indigo-50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                        {item.count} cycles
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          item.count === 5
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {item.note}
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{item.time}</p>
                    <p className="mt-1 text-[12px] text-slate-500">
                      {item.sleep} of sleep · {item.label}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Based on 90-minute sleep cycles and 15 minutes to fall asleep. Sleep needs vary from
              person to person. This is a general guide, not medical advice.
            </span>
          </div>
        </div>
      )}

      {tab === "diary" && (
        <div className="mt-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            <Input label="Bedtime" type="time" value={bed} onChange={(event) => setBed(event.target.value)} />
            <Input label="Wake time" type="time" value={wake} onChange={(event) => setWake(event.target.value)} />
            <Select
              label="How did you sleep?"
              value={quality}
              onChange={(event) => setQuality(event.target.value)}
              options={QUALITY.map((item) => ({ value: String(item.value), label: item.label }))}
            />
          </div>
          <div className="mt-3">
            <TextArea
              label="Notes (optional)"
              rows={2}
              placeholder="Woke twice, vivid dream, late coffee…"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary" onClick={addEntry}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add night
            </button>
            <button type="button" className="btn-secondary" onClick={() => void downloadDiary()}>
              Download diary PDF
            </button>
          </div>
          {formError && (
            <div className="mt-3">
              <ErrorNote message={formError} />
            </div>
          )}

          {entries.length > 0 && (
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Stat label="Nights logged" value={entries.length} />
              <Stat label="Average sleep" value={stats.avgDuration !== null ? formatDuration(stats.avgDuration) : "—"} />
              <Stat label="Average quality" value={stats.avgQuality !== null ? `${stats.avgQuality.toFixed(1)} / 5` : "—"} />
            </div>
          )}

          <div className="mt-5">
            <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Your nights</h3>
            {sorted.length === 0 ? (
              <p className="mt-2 text-[13px] text-slate-500">No nights logged yet. Add last night to start.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {sorted.map((entry) => {
                  const b = parseTime(entry.bed);
                  const w = parseTime(entry.wake);
                  const length = b !== null && w !== null ? formatDuration(sleepMinutes(b, w)) : "";
                  return (
                    <li key={entry.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-slate-900">
                          {dateLabel(entry.date)} · {entry.bed} → {entry.wake}
                          {length && <span className="font-normal text-slate-500"> · {length}</span>}
                        </p>
                        <p className="mt-0.5 text-[12px] text-slate-500">
                          Quality {entry.quality} / 5
                          {entry.notes && ` · ${entry.notes}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeEntry(entry.id)}
                        aria-label={`Delete night of ${dateLabel(entry.date)}`}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
            <MoonStar className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              A diary can help you and your doctor spot patterns. Talk to a doctor if you often feel
              tired, snore heavily or cannot sleep.
            </span>
          </div>
          <div className="mt-2">
            <Hint>Your diary is stored on this device only and is never sent to a server.</Hint>
          </div>
        </div>
      )}
    </ToolPanel>
  );
}
