"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Download,
  Eye,
  EyeOff,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  CopyButton,
  ErrorNote,
  Hint,
  Input,
  Segmented,
  Select,
  Stat,
  TextArea,
  Toggle,
  ToolPanel,
} from "./ui";
import {
  CHECKLIST_TEMPLATES,
  DEFAULT_POMODORO,
  DEFAULT_RENAME_RULE,
  POMODORO_MODES,
  WEEK_DAYS,
  addChecklistItem,
  addHabit,
  addPlanBlock,
  addTodo,
  agendaToText,
  buildAgenda,
  buildRenamePlan,
  buildTimeline,
  checklistFromTemplate,
  checklistProgress,
  checklistToText,
  clampPomodoroSettings,
  clearDoneChecklistItems,
  createHabit,
  encryptVaultWithKey,
  filterTodos,
  filterVaultEntries,
  formatClock,
  formatLongDateIso,
  formatMinutesAsTime,
  formatShortDateIso,
  generateStrongPassword,
  habitProgress,
  habitSummary,
  habitsToText,
  makeVaultEntry,
  nextPomodoroMode,
  normalizeTodoTitle,
  openVault,
  parseChoices,
  parseTimeToMinutes,
  parseTodoPriority,
  phaseSeconds,
  pickChoice,
  planBlocksToText,
  planStats,
  removeChoice,
  removeHabit,
  removePlanBlock,
  removeTodo,
  renameSummary,
  resetChecklist,
  sortPlanBlocks,
  sortTodos,
  sortVaultEntries,
  timelineToCsv,
  todoStats,
  todosToText,
  toggleChecklistItem,
  toggleHabitDay,
  togglePlanBlock,
  toggleTodo,
  createVaultKey,
  type AgendaItemInput,
  type Habit,
  type PlanBlock,
  type PomodoroMode,
  type PomodoroSettings,
  type RenameCase,
  type RenameRule,
  type TodoItem,
  type TodoPriority,
  type VaultBlob,
  type VaultEntry,
  type VaultKey,
} from "@/lib/productivity-tools";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/** Today's date, filled in after mount so server and browser render the same text. */
function useToday(): string {
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(todayIso());
  }, []);
  return today;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RemoveButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

function ReadStored(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function WriteStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Saving is a convenience only; the tool still works without it.
  }
}

/* ------------------------------------------------------------------ */
/* 61. To-Do List Creator                                              */
/* ------------------------------------------------------------------ */

const TODO_KEY = "trytools-todo-list";
const DEFAULT_TODOS: TodoItem[] = [
  { id: "t1", title: "Plan the week", priority: "high", done: false },
  { id: "t2", title: "Reply to emails", priority: "medium", done: false },
  { id: "t3", title: "Tidy the desk", priority: "low", done: true },
];

const PRIORITY_STYLE: Record<TodoPriority, string> = {
  high: "bg-rose-50 text-rose-700",
  medium: "bg-amber-50 text-amber-700",
  low: "bg-slate-100 text-slate-600",
};

function parseStoredTodos(value: unknown): TodoItem[] | null {
  if (!Array.isArray(value)) return null;
  const items: TodoItem[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const title = normalizeTodoTitle(String(row.title ?? ""));
    if (!title) continue;
    items.push({
      id: typeof row.id === "string" && row.id ? row.id : `todo-${items.length + 1}`,
      title,
      priority: parseTodoPriority(String(row.priority ?? "")),
      done: row.done === true,
    });
  }
  return items;
}

export function TodoListCreator() {
  const [items, setItems] = useState<TodoItem[]>(DEFAULT_TODOS);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState("");
  const [priority, setPriority] = useState<TodoPriority>("medium");
  const [filter, setFilter] = useState<"all" | "active" | "done">("all");

  useEffect(() => {
    const stored = parseStoredTodos(ReadStored(TODO_KEY));
    if (stored) setItems(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) WriteStored(TODO_KEY, items);
  }, [items, loaded]);

  const stats = todoStats(items);
  const visible = filterTodos(sortTodos(items), filter);
  const listText = todosToText(items);

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!normalizeTodoTitle(draft)) return;
    setItems((current) => addTodo(current, draft, priority));
    setDraft("");
  }

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Open tasks" value={stats.active} />
        <Stat label="Done" value={stats.done} />
        <Stat label="High priority open" value={stats.highActive} />
      </div>

      <form onSubmit={handleAdd} className="mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1">
          <Input
            label="New task"
            value={draft}
            maxLength={120}
            placeholder="What needs to be done?"
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <div className="w-32">
          <Select
            label="Priority"
            value={priority}
            onChange={(event) => setPriority(parseTodoPriority(event.target.value))}
            options={[
              { value: "high", label: "High" },
              { value: "medium", label: "Medium" },
              { value: "low", label: "Low" },
            ]}
          />
        </div>
        <button type="submit" className="btn-primary" disabled={!normalizeTodoTitle(draft)}>
          <Plus className="h-4 w-4" /> Add task
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Show tasks"
          value={filter}
          onChange={(value) => setFilter(value === "active" || value === "done" ? value : "all")}
          options={[
            { value: "all", label: `All (${stats.total})` },
            { value: "active", label: `Active (${stats.active})` },
            { value: "done", label: `Done (${stats.done})` },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <CopyButton value={listText} label="Copy list" />
          <button
            type="button"
            className="btn-secondary"
            disabled={stats.done === 0}
            onClick={() => setItems((current) => current.filter((item) => !item.done))}
          >
            Clear done
          </button>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {visible.length === 0 && (
          <li className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            {stats.total === 0
              ? "No tasks yet. Add one above."
              : filter === "done"
                ? "No tasks are done yet."
                : "No open tasks. Good work."}
          </li>
        )}
        {visible.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2"
          >
            <button
              type="button"
              onClick={() => setItems((current) => toggleTodo(current, item.id))}
              aria-label={item.done ? `Mark "${item.title}" as not done` : `Mark "${item.title}" as done`}
              aria-pressed={item.done}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                item.done
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-300 bg-white text-transparent hover:border-brand-400"
              }`}
            >
              <Check className="h-4 w-4" />
            </button>
            <span
              className={`min-w-0 flex-1 break-words text-sm ${
                item.done ? "text-slate-400 line-through" : "text-slate-800"
              }`}
            >
              {item.title}
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLE[item.priority]}`}
            >
              {item.priority}
            </span>
            <RemoveButton
              label={`Delete "${item.title}"`}
              onClick={() => setItems((current) => removeTodo(current, item.id))}
            />
          </li>
        ))}
      </ul>

      <Hint>
        Your list is saved in this browser only. Open tasks show first, with high priority at the top.
      </Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 62. Project Timeline Generator                                      */
/* ------------------------------------------------------------------ */

type TimelineRow = { id: string; name: string; days: string };

const DEFAULT_TIMELINE_TASKS: TimelineRow[] = [
  { id: "tl1", name: "Plan the project", days: "3" },
  { id: "tl2", name: "Design", days: "5" },
  { id: "tl3", name: "Build", days: "10" },
  { id: "tl4", name: "Test and launch", days: "4" },
];

export function ProjectTimelineGenerator() {
  const today = useToday();
  const [startDate, setStartDate] = useState("");
  const [skipWeekends, setSkipWeekends] = useState(true);
  const [rows, setRows] = useState<TimelineRow[]>(DEFAULT_TIMELINE_TASKS);
  const [nextRow, setNextRow] = useState(5);

  useEffect(() => {
    if (today) setStartDate((current) => current || today);
  }, [today]);

  const result = useMemo(
    () =>
      buildTimeline({
        startDate,
        skipWeekends,
        tasks: rows.map((row) => ({ name: row.name, days: Number(row.days) || 0 })),
      }),
    [startDate, skipWeekends, rows]
  );

  const scheduleText = useMemo(() => {
    if (result.entries.length === 0) return "";
    const lines = [
      "Project timeline",
      `Start: ${formatLongDateIso(result.start)}`,
      `End: ${formatLongDateIso(result.end)}`,
      "",
    ];
    for (const entry of result.entries) {
      lines.push(
        `${entry.name}: ${formatLongDateIso(entry.start)} to ${formatLongDateIso(entry.end)} (${
          entry.days
        } ${entry.days === 1 ? "day" : "days"})`
      );
    }
    return lines.join("\n");
  }, [result]);

  function updateRow(id: string, patch: Partial<TimelineRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function addRow() {
    const id = `tl-${nextRow}`;
    setNextRow((value) => value + 1);
    setRows((current) => [...current, { id, name: "", days: "1" }]);
  }

  function handleCsv() {
    if (result.entries.length === 0) return;
    downloadBlob(new Blob([timelineToCsv(result)], { type: "text/csv;charset=utf-8" }), "project-timeline.csv");
  }

  return (
    <ToolPanel>
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <Input
            label="Project start date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <Toggle label="Skip weekends" checked={skipWeekends} onChange={setSkipWeekends} />
          <Hint>Tasks run one after another in the order below. Weekends are left out when Skip weekends is on.</Hint>
        </div>

        <div className="space-y-3">
          <span className="label !mb-0">Tasks</span>
          {rows.map((row, index) => (
            <div key={row.id} className="flex items-end gap-2">
              <span className="mb-3 w-5 shrink-0 text-right text-[12px] text-slate-400">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Task ${index + 1} name`}
                  placeholder="Task name"
                  value={row.name}
                  maxLength={80}
                  onChange={(event) => updateRow(row.id, { name: event.target.value })}
                />
              </div>
              <div className="w-24 shrink-0">
                <Input
                  aria-label={`Task ${index + 1} days`}
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  value={row.days}
                  onChange={(event) => updateRow(row.id, { days: event.target.value })}
                />
              </div>
              <RemoveButton
                label={`Remove task ${index + 1}`}
                disabled={rows.length <= 1}
                onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
              />
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={addRow} disabled={rows.length >= 40}>
            <Plus className="h-4 w-4" /> Add task
          </button>
        </div>
      </div>

      <div className="mt-6">
        {result.error ? (
          <ErrorNote message={startDate ? result.error : "Choose a start date to build the schedule."} />
        ) : result.entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            Add a task with a name and at least one day to see the schedule.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <Stat label="End date" value={formatShortDateIso(result.end)} />
              <Stat label="Calendar days" value={result.calendarDays} />
              <Stat label="Working days" value={result.workDays} />
              <Stat label="Weeks" value={result.weeks} />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-800">
                {formatLongDateIso(result.start)} → {formatLongDateIso(result.end)}
              </p>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={scheduleText} label="Copy schedule" />
                <button type="button" className="btn-secondary" onClick={handleCsv}>
                  <Download className="h-4 w-4" /> Download CSV
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {result.entries.map((entry, index) => {
                const leftPct = result.workDays > 0 ? (entry.offsetDays / result.workDays) * 100 : 0;
                const widthPct = Math.max(
                  6,
                  Math.min(100 - leftPct, result.workDays > 0 ? (entry.days / result.workDays) * 100 : 0)
                );
                return (
                  <div key={`${entry.name}-${index}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-800">{entry.name}</span>
                      <span className="text-[12px] text-slate-500 tabular-nums">
                        {formatShortDateIso(entry.start)} → {formatShortDateIso(entry.end)} · {entry.days}{" "}
                        {entry.days === 1 ? "day" : "days"}
                      </span>
                    </div>
                    <div className="relative mt-1 h-4 rounded-full bg-slate-100">
                      <div
                        className="absolute inset-y-0 rounded-full bg-brand-500"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 63. Meeting Agenda Generator                                        */
/* ------------------------------------------------------------------ */

type AgendaRow = { id: string; title: string; minutes: string };

const DEFAULT_AGENDA: AgendaRow[] = [
  { id: "ag1", title: "Welcome and updates", minutes: "5" },
  { id: "ag2", title: "Progress review", minutes: "15" },
  { id: "ag3", title: "Blockers and decisions", minutes: "10" },
  { id: "ag4", title: "Action items", minutes: "5" },
];

export function MeetingAgendaGenerator() {
  const today = useToday();
  const [title, setTitle] = useState("Weekly team meeting");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [duration, setDuration] = useState("45");
  const [location, setLocation] = useState("");
  const [attendees, setAttendees] = useState("");
  const [rows, setRows] = useState<AgendaRow[]>(DEFAULT_AGENDA);
  const [nextRow, setNextRow] = useState(5);

  useEffect(() => {
    if (today) setDate((current) => current || today);
  }, [today]);

  const items: AgendaItemInput[] = useMemo(
    () => rows.map((row) => ({ title: row.title, minutes: Number(row.minutes) || 0 })),
    [rows]
  );
  const result = useMemo(
    () => buildAgenda({ startTime, meetingMinutes: Number(duration), items }),
    [startTime, duration, items]
  );
  const agendaText = useMemo(
    () => agendaToText({ title, date, startTime, meetingMinutes: Number(duration), location, attendees, items }),
    [title, date, startTime, duration, location, attendees, items]
  );

  function updateRow(id: string, patch: Partial<AgendaRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function addRow() {
    const id = `ag-${nextRow}`;
    setNextRow((value) => value + 1);
    setRows((current) => [...current, { id, title: "", minutes: "5" }]);
  }

  return (
    <ToolPanel>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <Input
              label="Meeting title"
              value={title}
              maxLength={140}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <Input label="Date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          <Input
            label="Start time"
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
          <Select
            label="Meeting length"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            options={[
              { value: "15", label: "15 minutes" },
              { value: "30", label: "30 minutes" },
              { value: "45", label: "45 minutes" },
              { value: "60", label: "60 minutes" },
              { value: "90", label: "90 minutes" },
            ]}
          />
          <Input
            label="Location (optional)"
            value={location}
            maxLength={120}
            placeholder="Room A, video call…"
            onChange={(event) => setLocation(event.target.value)}
          />
          <div className="sm:col-span-2">
            <Input
              label="Attendees (optional)"
              value={attendees}
              maxLength={240}
              placeholder="Ana, Ben, Chloë"
              onChange={(event) => setAttendees(event.target.value)}
            />
          </div>
        </div>

        <div className="space-y-3">
          <span className="label !mb-0">Agenda topics</span>
          {rows.map((row, index) => (
            <div key={row.id} className="flex items-end gap-2">
              <span className="mb-3 w-5 shrink-0 text-right text-[12px] text-slate-400">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Topic ${index + 1}`}
                  placeholder="Topic"
                  value={row.title}
                  maxLength={100}
                  onChange={(event) => updateRow(row.id, { title: event.target.value })}
                />
              </div>
              <div className="w-24 shrink-0">
                <Input
                  aria-label={`Topic ${index + 1} minutes`}
                  type="number"
                  min={0}
                  max={600}
                  step={1}
                  value={row.minutes}
                  onChange={(event) => updateRow(row.id, { minutes: event.target.value })}
                />
              </div>
              <RemoveButton
                label={`Remove topic ${index + 1}`}
                disabled={rows.length <= 1}
                onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
              />
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={addRow} disabled={rows.length >= 40}>
            <Plus className="h-4 w-4" /> Add topic
          </button>
        </div>
      </div>

      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-800">Timed agenda</p>
          <CopyButton value={agendaText} label="Copy agenda" />
        </div>

        <div
          className={`mt-3 rounded-xl border px-4 py-3 text-sm ${
            result.overrun
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          {result.entries.length === 0 ? (
            "Add a topic to build the agenda."
          ) : result.overrun ? (
            <>
              The agenda needs <strong>{result.totalMinutes} min</strong>, which is{" "}
              <strong>{-result.remainingMinutes} min over</strong> the {result.meetingMinutes}-minute meeting.
            </>
          ) : (
            <>
              The agenda uses <strong>{result.totalMinutes} min</strong> of the {result.meetingMinutes}-minute
              meeting, with <strong>{result.remainingMinutes} min</strong> to spare.
            </>
          )}
        </div>

        {result.entries.length > 0 && (
          <ol className="mt-4 space-y-2">
            {result.entries.map((entry, index) => (
              <li
                key={`${entry.title}-${index}`}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-700">
                  {index + 1}
                </span>
                <span className="w-36 shrink-0 text-[12px] font-medium text-slate-500 tabular-nums">
                  {entry.start} – {entry.end}
                </span>
                <span className="min-w-0 flex-1 break-words font-medium text-slate-800">{entry.title}</span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {entry.minutes} min
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 64. Daily Planner                                                   */
/* ------------------------------------------------------------------ */

const PLAN_KEY = "trytools-daily-planner";
const DEFAULT_BLOCKS: PlanBlock[] = [
  { id: "p1", time: "07:30", title: "Morning routine", done: false },
  { id: "p2", time: "09:00", title: "Deep work", done: false },
  { id: "p3", time: "12:30", title: "Lunch and a walk", done: false },
  { id: "p4", time: "14:00", title: "Meetings and replies", done: false },
  { id: "p5", time: "18:00", title: "Exercise", done: false },
];

function parseStoredBlocks(value: unknown): PlanBlock[] | null {
  if (!Array.isArray(value)) return null;
  const blocks: PlanBlock[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const seconds = parseTimeToMinutes(String(row.time ?? ""));
    const title = String(row.title ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
    if (seconds === null || !title) continue;
    blocks.push({
      id: typeof row.id === "string" && row.id ? row.id : `block-${blocks.length + 1}`,
      time: `${pad2(Math.floor(seconds / 60))}:${pad2(seconds % 60)}`,
      title,
      done: row.done === true,
    });
  }
  return blocks;
}

export function DailyPlanner() {
  const today = useToday();
  const [date, setDate] = useState("");
  const [blocks, setBlocks] = useState<PlanBlock[]>(DEFAULT_BLOCKS);
  const [loaded, setLoaded] = useState(false);
  const [time, setTime] = useState("09:00");
  const [title, setTitle] = useState("");

  useEffect(() => {
    const stored = parseStoredBlocks(ReadStored(PLAN_KEY));
    if (stored) setBlocks(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) WriteStored(PLAN_KEY, blocks);
  }, [blocks, loaded]);

  useEffect(() => {
    if (today) setDate((current) => current || today);
  }, [today]);

  const sorted = sortPlanBlocks(blocks);
  const stats = planStats(blocks);
  const planText = useMemo(() => {
    if (blocks.length === 0) return "";
    const heading = date ? `Plan for ${formatLongDateIso(date) || date}` : "Daily plan";
    return `${heading}\n\n${planBlocksToText(blocks)}`;
  }, [blocks, date]);

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (parseTimeToMinutes(time) === null || !title.trim()) return;
    setBlocks((current) => addPlanBlock(current, time, title));
    setTitle("");
  }

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Activities" value={stats.total} />
        <Stat label="Done" value={stats.done} />
        <Stat label="Left" value={stats.left} />
        <div className="sm:col-span-1">
          <Input label="Day" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
      </div>

      <form onSubmit={handleAdd} className="mt-4 flex flex-wrap items-end gap-3">
        <div className="w-36">
          <Input label="Start time" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </div>
        <div className="min-w-[200px] flex-1">
          <Input
            label="Activity"
            value={title}
            maxLength={100}
            placeholder="What will you do?"
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary" disabled={!title.trim()}>
          <Plus className="h-4 w-4" /> Add to day
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">
          {date ? formatLongDateIso(date) || "Your day" : "Your day"}
        </p>
        <CopyButton value={planText} label="Copy plan" />
      </div>

      <ul className="mt-3 space-y-2">
        {sorted.length === 0 && (
          <li className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            No activities yet. Add one with a start time above.
          </li>
        )}
        {sorted.map((block) => {
          const minutes = parseTimeToMinutes(block.time);
          const label = minutes === null ? block.time : formatMinutesAsTime(minutes);
          return (
            <li
              key={block.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2"
            >
              <button
                type="button"
                onClick={() => setBlocks((current) => togglePlanBlock(current, block.id))}
                aria-label={block.done ? `Mark "${block.title}" as not done` : `Mark "${block.title}" as done`}
                aria-pressed={block.done}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                  block.done
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-slate-300 bg-white text-transparent hover:border-brand-400"
                }`}
              >
                <Check className="h-4 w-4" />
              </button>
              <span className="w-16 shrink-0 text-[12px] font-semibold text-slate-500 tabular-nums">{label}</span>
              <span
                className={`min-w-0 flex-1 break-words text-sm ${
                  block.done ? "text-slate-400 line-through" : "text-slate-800"
                }`}
              >
                {block.title}
              </span>
              <RemoveButton
                label={`Remove "${block.title}"`}
                onClick={() => setBlocks((current) => removePlanBlock(current, block.id))}
              />
            </li>
          );
        })}
      </ul>

      <Hint>Your plan is saved in this browser only. Activities are sorted by start time.</Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 65. Habit Tracker                                                   */
/* ------------------------------------------------------------------ */

const HABITS_KEY = "trytools-daily-habits";
const DEFAULT_HABITS: Habit[] = [
  createHabit("Drink 8 glasses of water", 7, "h1")!,
  createHabit("Walk 30 minutes", 5, "h2")!,
  createHabit("Read 10 pages", 5, "h3")!,
  createHabit("Sleep by 11 pm", 5, "h4")!,
];

function parseStoredHabits(value: unknown): Habit[] | null {
  if (!Array.isArray(value)) return null;
  const habits: Habit[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const name = String(row.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!name) continue;
    const days = Array.isArray(row.days) ? row.days.slice(0, 7).map((day) => day === true) : [];
    while (days.length < 7) days.push(false);
    habits.push({
      id: typeof row.id === "string" && row.id ? row.id : `habit-${habits.length + 1}`,
      name,
      target: Math.min(7, Math.max(1, Math.round(Number(row.target) || 7))),
      days,
    });
  }
  return habits;
}

export function HabitTracker() {
  const [habits, setHabits] = useState<Habit[]>(DEFAULT_HABITS);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("5");

  useEffect(() => {
    const stored = parseStoredHabits(ReadStored(HABITS_KEY));
    if (stored) setHabits(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) WriteStored(HABITS_KEY, habits);
  }, [habits, loaded]);

  const summary = habitSummary(habits);
  const trackerText = habits.length
    ? `Weekly habit tracker\n\n${habitsToText(habits)}`
    : "";

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setHabits((current) => addHabit(current, name, Number(target)));
    setName("");
  }

  function clearWeek() {
    setHabits((current) => current.map((habit) => ({ ...habit, days: habit.days.map(() => false) })));
  }

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Habits" value={summary.habits} />
        <Stat label="Ticks this week" value={`${summary.done} / ${summary.target}`} />
        <Stat label="Weekly goal met" value={`${summary.percent}%`} />
      </div>

      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${summary.percent}%` }}
        />
      </div>

      <form onSubmit={handleAdd} className="mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1">
          <Input
            label="New habit"
            value={name}
            maxLength={60}
            placeholder="e.g. Stretch for 5 minutes"
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="w-36">
          <Select
            label="Weekly goal"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            options={[1, 2, 3, 4, 5, 6, 7].map((value) => ({
              value: String(value),
              label: `${value} ${value === 1 ? "day" : "days"}`,
            }))}
          />
        </div>
        <button type="submit" className="btn-primary" disabled={!name.trim()}>
          <Plus className="h-4 w-4" /> Add habit
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">This week</p>
        <div className="flex flex-wrap gap-2">
          <CopyButton value={trackerText} label="Copy tracker" />
          <button type="button" className="btn-secondary" onClick={clearWeek} disabled={summary.done === 0}>
            Clear ticks
          </button>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[620px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 text-[11px] tracking-wide text-slate-500 uppercase">
              <th className="px-3 py-2.5 text-left font-semibold">Habit</th>
              {WEEK_DAYS.map((day) => (
                <th key={day} className="px-2 py-2.5 text-center font-semibold">
                  {day}
                </th>
              ))}
              <th className="px-3 py-2.5 text-right font-semibold">Goal</th>
              <th className="w-12 px-2 py-2.5" aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {habits.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-6 text-center text-sm text-slate-500">
                  No habits yet. Add one above.
                </td>
              </tr>
            )}
            {habits.map((habit) => {
              const progress = habitProgress(habit);
              return (
                <tr key={habit.id} className="border-t border-slate-100">
                  <td className="max-w-[220px] px-3 py-2">
                    <span className="block break-words font-medium text-slate-800">{habit.name}</span>
                  </td>
                  {WEEK_DAYS.map((day, index) => {
                    const done = habit.days[index] === true;
                    return (
                      <td key={day} className="px-1.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => setHabits((current) => toggleHabitDay(current, habit.id, index))}
                          aria-label={`${habit.name}: ${day} ${done ? "done" : "not done"}`}
                          aria-pressed={done}
                          className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                            done
                              ? "border-brand-600 bg-brand-600 text-white"
                              : "border-slate-200 bg-white text-transparent hover:border-brand-300 hover:bg-brand-50"
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        progress.met ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {progress.done}/{progress.target}
                    </span>
                  </td>
                  <td className="px-2 py-2">
                    <RemoveButton
                      label={`Remove habit "${habit.name}"`}
                      onClick={() => setHabits((current) => removeHabit(current, habit.id))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          {habits.length > 0 && (
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 text-[12px] text-slate-600">
                <td className="px-3 py-2 font-semibold">Done each day</td>
                {summary.days.map((total, index) => (
                  <td key={WEEK_DAYS[index]} className="px-2 py-2 text-center font-semibold tabular-nums">
                    {total}
                  </td>
                ))}
                <td className="px-3 py-2 text-right font-semibold tabular-nums">
                  {summary.done}/{summary.target}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <Hint>Your habits and ticks are saved in this browser only. A new week starts with Clear ticks.</Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 66. Pomodoro Timer                                                  */
/* ------------------------------------------------------------------ */

const DOCKER_SETTING_KEYS: (keyof PomodoroSettings)[] = ["focus", "short", "long", "rounds"];

export function PomodoroTimer() {
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_POMODORO);
  const [draft, setDraft] = useState({
    focus: String(DEFAULT_POMODORO.focus),
    short: String(DEFAULT_POMODORO.short),
    long: String(DEFAULT_POMODORO.long),
    rounds: String(DEFAULT_POMODORO.rounds),
  });
  const [mode, setMode] = useState<PomodoroMode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_POMODORO.focus * 60);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [autoStart, setAutoStart] = useState(false);
  const [beepOn, setBeepOn] = useState(true);
  const endRef = useRef<number | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const beepRef = useRef(beepOn);

  useEffect(() => {
    beepRef.current = beepOn;
  }, [beepOn]);

  const playBeep = useCallback(() => {
    if (!beepRef.current) return;
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      if (!audioRef.current) audioRef.current = new Ctor();
      const context = audioRef.current;
      if (context.state === "suspended") void context.resume();
      const now = context.currentTime;
      [0, 0.24].forEach((offset) => {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = "sine";
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
        osc.connect(gain).connect(context.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
      });
    } catch {
      // The beep is optional.
    }
  }, []);

  const advance = useCallback(
    (sound: boolean) => {
      if (sound) playBeep();
      const next = nextPomodoroMode(mode, completed, settings.rounds);
      if (mode === "focus") setCompleted(completed + 1);
      setMode(next);
      const nextSeconds = phaseSeconds(next, settings);
      setSecondsLeft(nextSeconds);
      if (autoStart) {
        endRef.current = Date.now() + nextSeconds * 1000;
        setRunning(true);
      } else {
        endRef.current = null;
        setRunning(false);
      }
    },
    [autoStart, completed, mode, playBeep, settings]
  );

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const end = endRef.current;
      if (end === null) return;
      const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(id);
        endRef.current = null;
        advance(true);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [running, advance]);

  function start() {
    const seconds = secondsLeft > 0 ? secondsLeft : phaseSeconds(mode, settings);
    endRef.current = Date.now() + seconds * 1000;
    setSecondsLeft(seconds);
    setRunning(true);
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor && !audioRef.current) audioRef.current = new Ctor();
    } catch {
      // The beep is optional.
    }
  }

  function pause() {
    const end = endRef.current;
    if (end !== null) setSecondsLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    endRef.current = null;
    setRunning(false);
  }

  function reset() {
    endRef.current = null;
    setRunning(false);
    setSecondsLeft(phaseSeconds(mode, settings));
  }

  function switchMode(next: PomodoroMode) {
    endRef.current = null;
    setRunning(false);
    setMode(next);
    setSecondsLeft(phaseSeconds(next, settings));
  }

  function skip() {
    endRef.current = null;
    advance(false);
  }

  function applyDraft(next: PomodoroSettings) {
    setSettings(next);
    setDraft({
      focus: String(next.focus),
      short: String(next.short),
      long: String(next.long),
      rounds: String(next.rounds),
    });
  }

  function changeSetting(key: keyof PomodoroSettings, raw: string) {
    setDraft((current) => ({ ...current, [key]: raw }));
    const value = Number(raw);
    if (!raw.trim() || !Number.isFinite(value) || value <= 0) return;
    const next = clampPomodoroSettings({ ...settings, [key]: value });
    applyDraft(next);
    endRef.current = null;
    setRunning(false);
    setSecondsLeft(phaseSeconds(mode, next));
  }

  function normalizeDraft(key: keyof PomodoroSettings) {
    setDraft((current) => ({ ...current, [key]: String(settings[key]) }));
  }

  const total = phaseSeconds(mode, settings);
  const progress = total > 0 ? Math.min(100, Math.max(0, Math.round(((total - secondsLeft) / total) * 100))) : 0;
  const cycle = completed % settings.rounds;
  const roundNumber = mode === "focus" ? cycle + 1 : cycle === 0 ? settings.rounds : cycle;
  const filledDots = mode === "focus" ? cycle : cycle === 0 ? settings.rounds : cycle;

  return (
    <ToolPanel>
      <div className="mx-auto max-w-xl">
        <div className="flex justify-center">
          <Segmented
            label="Timer mode"
            value={mode}
            onChange={(value) => switchMode(value as PomodoroMode)}
            options={POMODORO_MODES}
          />
        </div>

        <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-6 text-center">
          <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
            {POMODORO_MODES.find((item) => item.value === mode)?.label}
          </p>
          <p className="mt-2 font-mono text-6xl font-semibold tracking-tight text-brand-900 tabular-nums sm:text-7xl">
            {formatClock(secondsLeft)}
          </p>
          <div className="mx-auto mt-4 h-2 max-w-sm overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-3 text-[12px] text-brand-700">
            Round {roundNumber} of {settings.rounds} · Focus blocks done: {completed}
          </p>
          <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
            {Array.from({ length: settings.rounds }, (_, index) => (
              <span
                key={index}
                className={`h-2 w-2 rounded-full ${index < filledDots ? "bg-brand-600" : "bg-white border border-brand-200"}`}
              />
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {running ? (
            <button type="button" className="btn-primary" onClick={pause}>
              <Pause className="h-4 w-4" /> Pause
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={start}>
              <Play className="h-4 w-4" /> Start
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={reset}>
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
          <button type="button" className="btn-secondary" onClick={skip}>
            <SkipForward className="h-4 w-4" /> Skip
          </button>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {DOCKER_SETTING_KEYS.map((key) => (
            <Input
              key={key}
              label={
                key === "focus"
                  ? "Focus (min)"
                  : key === "short"
                    ? "Short break (min)"
                    : key === "long"
                      ? "Long break (min)"
                      : "Rounds"
              }
              type="number"
              min={1}
              max={key === "rounds" ? 12 : key === "focus" ? 120 : 90}
              step={1}
              value={draft[key]}
              onChange={(event) => changeSetting(key, event.target.value)}
              onBlur={() => normalizeDraft(key)}
            />
          ))}
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Toggle label="Auto-start next block" checked={autoStart} onChange={setAutoStart} />
          <Toggle label="Beep when a block ends" checked={beepOn} onChange={setBeepOn} />
        </div>

        <div className="mt-4">
          <Hint>
            The timer runs while this page stays open. Changing a length or mode stops the timer and resets
            the clock. Skip moves to the next block without a beep.
          </Hint>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 67. Random Decision Maker                                           */
/* ------------------------------------------------------------------ */

export function RandomDecisionMaker() {
  const [text, setText] = useState("Pizza\nSushi\nTacos\nSalad\nPasta");
  const [result, setResult] = useState("");
  const [history, setHistory] = useState<string[]>([]);

  const choices = useMemo(() => parseChoices(text), [text]);

  function pick() {
    const choice = pickChoice(choices);
    if (choice === null) return;
    setResult(choice);
    setHistory((current) => [choice, ...current].slice(0, 5));
  }

  function removeResult() {
    if (!result) return;
    setText(removeChoice(choices, result).join("\n"));
    setResult("");
  }

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <TextArea
            label="Choices (one per line)"
            rows={9}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={"Pizza\nSushi\nTacos"}
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[12px] text-slate-500">
              {choices.length} {choices.length === 1 ? "choice" : "choices"}
            </span>
            {choices.length === 0 && <span className="text-[12px] text-rose-600">Add at least one option.</span>}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-6 text-center">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">The pick</p>
            <p className="mt-2 min-h-[2.5rem] text-3xl font-semibold tracking-tight break-words text-brand-900">
              {result || "—"}
            </p>
            {!result && (
              <p className="mt-2 text-[12px] text-brand-700">
                {choices.length > 0 ? "Press Pick a choice to get one at random." : "Add choices first."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={pick} disabled={choices.length === 0}>
              <RefreshCw className="h-4 w-4" /> {result ? "Pick again" : "Pick a choice"}
            </button>
            <button type="button" className="btn-secondary" onClick={removeResult} disabled={!result}>
              Remove pick from list
            </button>
          </div>

          <div>
            <p className="label !mb-1.5">Recent picks</p>
            {history.length === 0 ? (
              <p className="text-[12px] text-slate-400">Your last five picks show here.</p>
            ) : (
              <ol className="flex flex-wrap gap-2">
                {history.map((item, index) => (
                  <li
                    key={`${item}-${index}`}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium ${
                      index === 0 ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

      <Hint>Each pick is random and every option has the same chance. Duplicate lines are removed.</Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 68. Checklist Generator                                             */
/* ------------------------------------------------------------------ */

export function ChecklistGenerator() {
  const [title, setTitle] = useState("Travel packing checklist");
  const [template, setTemplate] = useState("travel");
  const [items, setItems] = useState(() => checklistFromTemplate("travel"));
  const [draft, setDraft] = useState("");

  const progress = checklistProgress(items);
  const text = checklistToText(title, items);

  function applyTemplate(value: string) {
    setTemplate(value);
    if (!value) {
      setItems([]);
      return;
    }
    const found = CHECKLIST_TEMPLATES.find((item) => item.id === value);
    setItems(checklistFromTemplate(value));
    if (found) setTitle(`${found.name} checklist`);
  }

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    setItems((current) => addChecklistItem(current, draft));
    setDraft("");
  }

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-[1fr_240px]">
        <Input
          label="Checklist title"
          value={title}
          maxLength={120}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Select
          label="Start from a template"
          value={template}
          onChange={(event) => applyTemplate(event.target.value)}
          options={[
            { value: "", label: "Blank list" },
            ...CHECKLIST_TEMPLATES.map((item) => ({ value: item.id, label: item.name })),
          ]}
        />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Stat label="Items" value={progress.total} />
        <Stat label="Ticked" value={progress.done} />
        <Stat label="Progress" value={`${progress.percent}%`} />
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${progress.percent}%` }}
        />
      </div>

      <form onSubmit={handleAdd} className="mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1">
          <Input
            label="Add an item"
            value={draft}
            maxLength={120}
            placeholder="e.g. Pack the charger"
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary" disabled={!draft.trim()}>
          <Plus className="h-4 w-4" /> Add item
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">
          {progress.total === 0 ? "No items yet" : `${progress.done} of ${progress.total} done`}
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyButton value={text} label="Copy checklist" />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setItems((current) => resetChecklist(current))}
            disabled={progress.done === 0}
          >
            Reset ticks
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setItems((current) => clearDoneChecklistItems(current))}
            disabled={progress.done === 0}
          >
            Remove ticked
          </button>
        </div>
      </div>

      <ul className="mt-3 space-y-2">
        {items.length === 0 && (
          <li className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            Pick a template or add your own items above.
          </li>
        )}
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2"
          >
            <button
              type="button"
              onClick={() => setItems((current) => toggleChecklistItem(current, item.id))}
              aria-label={item.done ? `Mark "${item.text}" as not done` : `Mark "${item.text}" as done`}
              aria-pressed={item.done}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                item.done
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-300 bg-white text-transparent hover:border-brand-400"
              }`}
            >
              <Check className="h-4 w-4" />
            </button>
            <span
              className={`min-w-0 flex-1 break-words text-sm ${
                item.done ? "text-slate-400 line-through" : "text-slate-800"
              }`}
            >
              {item.text}
            </span>
            <RemoveButton
              label={`Remove "${item.text}"`}
              onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
            />
          </li>
        ))}
      </ul>

      <Hint>Changing the template replaces the list. Duplicate items are skipped.</Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 69. Password Manager                                                */
/* ------------------------------------------------------------------ */

const VAULT_KEY = "trytools-password-vault";

export function PasswordManager() {
  const [ready, setReady] = useState(false);
  const [blob, setBlob] = useState<VaultBlob | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const vaultKeyRef = useRef<VaultKey | null>(null);

  const [master, setMaster] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmErase, setConfirmErase] = useState(false);
  const [query, setQuery] = useState("");
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const [site, setSite] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [notes, setNotes] = useState("");
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && (parsed as { v?: unknown }).v === 1) {
          setBlob(parsed as VaultBlob);
        } else {
          setErrorMsg("The saved vault is damaged.");
        }
      }
    } catch {
      setErrorMsg("The saved vault could not be read.");
    }
    setReady(true);
  }, []);

  async function persist(next: VaultEntry[], key: VaultKey) {
    try {
      const nextBlob = await encryptVaultWithKey(key, next);
      localStorage.setItem(VAULT_KEY, JSON.stringify(nextBlob));
      setBlob(nextBlob);
    } catch {
      setErrorMsg("Could not save the vault in this browser.");
    }
  }

  function commit(next: VaultEntry[]) {
    setEntries(next);
    const key = vaultKeyRef.current;
    if (key) void persist(next, key);
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setErrorMsg("");
    if (master.length < 8) {
      setErrorMsg("Use at least 8 characters for the master password.");
      return;
    }
    if (master !== confirm) {
      setErrorMsg("The two master passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const key = await createVaultKey(master);
      const nextBlob = await encryptVaultWithKey(key, []);
      localStorage.setItem(VAULT_KEY, JSON.stringify(nextBlob));
      vaultKeyRef.current = key;
      setBlob(nextBlob);
      setEntries([]);
      setUnlocked(true);
      setMaster("");
      setConfirm("");
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not create the vault.");
    }
    setBusy(false);
  }

  async function handleUnlock(event: FormEvent) {
    event.preventDefault();
    if (!blob) return;
    setErrorMsg("");
    setBusy(true);
    try {
      const opened = await openVault(blob, master);
      vaultKeyRef.current = opened.vaultKey;
      setEntries(opened.entries);
      setUnlocked(true);
      setMaster("");
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not open the vault.");
    }
    setBusy(false);
  }

  function lock() {
    vaultKeyRef.current = null;
    setEntries([]);
    setUnlocked(false);
    setRevealed({});
    setQuery("");
    setErrorMsg("");
  }

  function eraseVault() {
    try {
      localStorage.removeItem(VAULT_KEY);
    } catch {
      // Nothing else to clear.
    }
    vaultKeyRef.current = null;
    setBlob(null);
    setEntries([]);
    setUnlocked(false);
    setConfirmErase(false);
    setMaster("");
    setConfirm("");
    setRevealed({});
    setQuery("");
    setErrorMsg("");
  }

  function handleAddEntry(event: FormEvent) {
    event.preventDefault();
    const entry = makeVaultEntry({ site, username, password, notes });
    if (!entry) {
      setErrorMsg("Add a site or app name.");
      return;
    }
    setErrorMsg("");
    const next = sortVaultEntries([...entries, entry]);
    commit(next);
    setSite("");
    setUsername("");
    setPassword("");
    setNotes("");
    setShowNew(false);
  }

  function deleteEntry(id: string) {
    const next = entries.filter((entry) => entry.id !== id);
    setRevealed((current) => {
      const copy = { ...current };
      delete copy[id];
      return copy;
    });
    commit(next);
  }

  function generatePassword() {
    setPassword(generateStrongPassword(16));
    setShowNew(true);
  }

  if (!ready) {
    return (
      <ToolPanel>
        <p className="text-sm text-slate-500">Loading vault…</p>
      </ToolPanel>
    );
  }

  /* ------------------------- No vault yet ------------------------- */
  if (!blob && !unlocked) {
    return (
      <ToolPanel>
        <div className="mx-auto max-w-md">
          <h2 className="text-lg font-semibold text-slate-900">Create your vault</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Pick a master password. It encrypts your logins with AES-GCM and never leaves this browser.
          </p>
          <form onSubmit={handleCreate} className="mt-4 space-y-3">
            <Input
              label="Master password"
              type="password"
              autoComplete="new-password"
              value={master}
              onChange={(event) => setMaster(event.target.value)}
              hint="At least 8 characters. Use a phrase you will remember."
            />
            <Input
              label="Repeat master password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
            {errorMsg && <ErrorNote message={errorMsg} />}
            <button type="submit" className="btn-primary w-full justify-center" disabled={busy}>
              <Lock className="h-4 w-4" /> {busy ? "Creating vault…" : "Create vault"}
            </button>
          </form>
          <div className="mt-4">
            <Hint>
              There is no password reset. If you forget the master password, the vault cannot be opened.
              The vault is stored in this browser only and does not sync to other devices.
            </Hint>
          </div>
        </div>
      </ToolPanel>
    );
  }

  /* --------------------------- Locked ----------------------------- */
  if (!unlocked) {
    return (
      <ToolPanel>
        <div className="mx-auto max-w-md">
          <h2 className="text-lg font-semibold text-slate-900">Unlock your vault</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Enter your master password to decrypt the logins saved in this browser.
          </p>
          <form onSubmit={handleUnlock} className="mt-4 space-y-3">
            <Input
              label="Master password"
              type="password"
              autoComplete="current-password"
              value={master}
              onChange={(event) => setMaster(event.target.value)}
            />
            {errorMsg && <ErrorNote message={errorMsg} />}
            <button type="submit" className="btn-primary w-full justify-center" disabled={busy || !master}>
              <Lock className="h-4 w-4" /> {busy ? "Unlocking…" : "Unlock"}
            </button>
          </form>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            {confirmErase ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
                <span>Erase the vault on this device? This cannot be undone.</span>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary" onClick={() => setConfirmErase(false)}>
                    Cancel
                  </button>
                  <button type="button" className="btn-primary !bg-rose-600 hover:!bg-rose-700" onClick={eraseVault}>
                    <Trash2 className="h-4 w-4" /> Erase vault
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="inline-flex items-center gap-2 text-[12px] font-medium text-slate-500 underline-offset-2 hover:text-rose-600 hover:underline"
                onClick={() => setConfirmErase(true)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Forgot the password? Erase this vault
              </button>
            )}
          </div>
        </div>
      </ToolPanel>
    );
  }

  /* -------------------------- Unlocked ---------------------------- */
  const visible = sortVaultEntries(filterVaultEntries(entries, query));

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <Stat label="Saved logins" value={entries.length} />
          <Stat label="Shown" value={visible.length} />
          <Stat label="Vault" value="Encrypted" />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={lock}>
            <Lock className="h-4 w-4" /> Lock vault
          </button>
          {confirmErase ? (
            <>
              <button type="button" className="btn-secondary" onClick={() => setConfirmErase(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary !bg-rose-600 hover:!bg-rose-700" onClick={eraseVault}>
                <Trash2 className="h-4 w-4" /> Yes, erase the vault
              </button>
            </>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => setConfirmErase(true)}>
              <Trash2 className="h-4 w-4" /> Erase vault
            </button>
          )}
        </div>
        <div className="w-full sm:w-64">
          <Input
            aria-label="Search logins"
            placeholder="Search site, user or note"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3">
          <ErrorNote message={errorMsg} />
        </div>
      )}

      <form onSubmit={handleAddEntry} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold text-slate-800">Add a login</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            label="Site or app"
            value={site}
            maxLength={100}
            placeholder="e.g. Example Bank"
            onChange={(event) => setSite(event.target.value)}
          />
          <Input
            label="Username or email"
            value={username}
            maxLength={100}
            autoComplete="off"
            onChange={(event) => setUsername(event.target.value)}
          />
          <div>
            <label htmlFor="vault-new-password" className="label">
              Password
            </label>
            <div className="flex gap-2">
              <input
                id="vault-new-password"
                type={showNew ? "text" : "password"}
                autoComplete="off"
                maxLength={200}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="field font-mono"
              />
              <button
                type="button"
                className="btn-secondary shrink-0 !px-3"
                aria-label={showNew ? "Hide new password" : "Show new password"}
                onClick={() => setShowNew((value) => !value)}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <button type="button" className="btn-secondary shrink-0 !px-3" onClick={generatePassword}>
                <RefreshCw className="h-4 w-4" /> Generate
              </button>
            </div>
          </div>
          <Input
            label="Notes (optional)"
            value={notes}
            maxLength={500}
            placeholder="Recovery codes, account number…"
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="submit" className="btn-primary" disabled={!site.trim()}>
            <Plus className="h-4 w-4" /> Save login
          </button>
          <Hint>Saved logins are encrypted before they go into this browser.</Hint>
        </div>
      </form>

      <div className="mt-5 space-y-2">
        {visible.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            {entries.length === 0
              ? "No logins saved yet. Add your first one above."
              : "No logins match your search."}
          </p>
        )}
        {visible.map((entry) => {
          const show = revealed[entry.id] === true;
          return (
            <div key={entry.id} className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-slate-900">{entry.site}</p>
                  {entry.username && (
                    <p className="break-all text-[12px] text-slate-600">{entry.username}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {entry.username && <CopyButton value={entry.username} label="Copy user" />}
                  <CopyButton value={entry.password} label="Copy password" />
                  <button
                    type="button"
                    className="btn-secondary !px-2.5"
                    aria-label={show ? `Hide password for ${entry.site}` : `Show password for ${entry.site}`}
                    aria-pressed={show}
                    onClick={() =>
                      setRevealed((current) => ({ ...current, [entry.id]: !current[entry.id] }))
                    }
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <RemoveButton label={`Delete login for ${entry.site}`} onClick={() => deleteEntry(entry.id)} />
                </div>
              </div>
              <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[13px] break-all text-slate-800">
                {show ? entry.password || "(no password saved)" : "•".repeat(Math.min(12, Math.max(8, entry.password.length)))}
              </p>
              {entry.notes && <p className="mt-2 text-[12px] break-words text-slate-500">{entry.notes}</p>}
            </div>
          );
        })}
      </div>

      <div className="mt-4">
        <Hint>
          The vault stays encrypted in this browser. Lock it when you step away. Clearing browser data
          removes it for good.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 70. File Renaming Tool                                              */
/* ------------------------------------------------------------------ */

const CASE_OPTIONS: { value: RenameCase; label: string }[] = [
  { value: "keep", label: "Keep case" },
  { value: "lower", label: "lowercase" },
  { value: "upper", label: "UPPERCASE" },
  { value: "title", label: "Title Case" },
];

export function FileRenamingTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [rule, setRule] = useState<RenameRule>(DEFAULT_RENAME_RULE);
  const [startText, setStartText] = useState("1");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  const effectiveRule = useMemo<RenameRule>(() => {
    const trimmed = startText.trim();
    const parsed = trimmed === "" ? 1 : Math.min(999999, Math.max(0, Math.floor(Number(trimmed) || 0)));
    return { ...rule, startNumber: parsed };
  }, [rule, startText]);

  const rows = useMemo(
    () => buildRenamePlan(files.map((file) => file.name), effectiveRule),
    [files, effectiveRule]
  );
  const summary = renameSummary(rows);

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    setFiles(selected);
    setErrorMsg("");
  }

  function clearFiles() {
    setFiles([]);
    setErrorMsg("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function downloadZip() {
    if (files.length === 0 || busy) return;
    setBusy(true);
    setErrorMsg("");
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      rows.forEach((row, index) => {
        const file = files[index];
        if (file && row.renamed) zip.file(row.renamed, file);
      });
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, "renamed-files.zip");
    } catch {
      setErrorMsg("Could not build the ZIP file. Try fewer or smaller files.");
    }
    setBusy(false);
  }

  return (
    <ToolPanel>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div>
          <label htmlFor="rename-files" className="label">
            Files to rename
          </label>
          <input
            id="rename-files"
            ref={inputRef}
            type="file"
            multiple
            onChange={handleFiles}
            className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand-700"
          />
          <Hint>Pick any files. They stay on your device and are never uploaded.</Hint>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">Selected files</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{files.length}</p>
          </div>
          <Input
            label="Prefix"
            value={rule.prefix}
            placeholder="e.g. Trip-"
            onChange={(event) => setRule((current) => ({ ...current, prefix: event.target.value }))}
          />
          <Input
            label="Suffix"
            value={rule.suffix}
            placeholder="e.g. -final"
            onChange={(event) => setRule((current) => ({ ...current, suffix: event.target.value }))}
          />
          <Input
            label="Find"
            value={rule.find}
            placeholder="Text to replace"
            onChange={(event) => setRule((current) => ({ ...current, find: event.target.value }))}
          />
          <Input
            label="Replace with"
            value={rule.replace}
            placeholder="New text"
            onChange={(event) => setRule((current) => ({ ...current, replace: event.target.value }))}
          />
          <div className="col-span-2">
            <Select
              label="Letter case"
              value={rule.caseMode}
              onChange={(event) =>
                setRule((current) => ({ ...current, caseMode: event.target.value as RenameCase }))
              }
              options={CASE_OPTIONS}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <Toggle
          label="Add a number to each name"
          checked={rule.addNumber}
          onChange={(value) => setRule((current) => ({ ...current, addNumber: value }))}
        />
        {rule.addNumber && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Start number"
              type="number"
              min={0}
              step={1}
              value={startText}
              onChange={(event) => setStartText(event.target.value)}
              onBlur={() => setStartText(String(effectiveRule.startNumber))}
            />
            <Select
              label="Digits"
              value={String(rule.padding)}
              onChange={(event) => setRule((current) => ({ ...current, padding: Number(event.target.value) }))}
              options={[1, 2, 3, 4, 5].map((value) => ({
                value: String(value),
                label: `${value} ${value === 1 ? "digit" : "digits"}`,
              }))}
            />
            <Select
              label="Number position"
              value={rule.numberPosition}
              onChange={(event) =>
                setRule((current) => ({
                  ...current,
                  numberPosition: event.target.value as RenameRule["numberPosition"],
                }))
              }
              options={[
                { value: "before", label: "Before name" },
                { value: "after", label: "After name" },
                { value: "replace", label: "Replace name" },
              ]}
            />
          </div>
        )}
        <Hint>
          Find and replace is literal and matches exact case. It runs on the name before the file
          extension, so the extension stays the same. Characters that Windows does not allow are
          replaced with a dash.
        </Hint>
      </div>

      <div className="mt-6">
        {files.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            Choose files to see the new names.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Files" value={summary.total} />
              <Stat label="Renamed" value={summary.changed} />
              <Stat label="Same-name clashes" value={summary.conflicts} />
            </div>

            {summary.conflicts > 0 && (
              <div className="mt-3">
                <ErrorNote
                  message={`${summary.conflicts} files would get the same new name. Change the rules so every name is different before you download.`}
                />
              </div>
            )}

            <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 bg-slate-50 text-[11px] tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold">Old name</th>
                    <th className="w-8 px-1 py-2.5" aria-label="becomes" />
                    <th className="px-3 py-2.5 text-left font-semibold">New name</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={`${row.original}-${index}`}
                      className={`border-t border-slate-100 ${row.conflict ? "bg-rose-50" : ""}`}
                    >
                      <td className="px-3 py-2 align-top break-all text-slate-500">{row.original}</td>
                      <td className="px-1 py-2 align-top text-slate-300">
                        <ArrowRight className="mx-auto h-3.5 w-3.5" />
                      </td>
                      <td className="px-3 py-2 align-top break-all">
                        <span
                          className={`font-medium ${
                            row.conflict
                              ? "text-rose-700"
                              : row.changed
                                ? "text-brand-700"
                                : "text-slate-500"
                          }`}
                        >
                          {row.renamed}
                        </span>
                        {row.conflict && (
                          <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                            Same name
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {errorMsg && (
              <div className="mt-3">
                <ErrorNote message={errorMsg} />
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className="btn-primary" onClick={downloadZip} disabled={busy}>
                <Download className="h-4 w-4" /> {busy ? "Building ZIP…" : "Download ZIP with new names"}
              </button>
              <button type="button" className="btn-secondary" onClick={clearFiles} disabled={busy}>
                <Upload className="h-4 w-4" /> Clear files
              </button>
            </div>
            <div className="mt-2">
              <Hint>
                The ZIP keeps every file as it is and changes only the names. Very large batches can be
                slow in the browser.
              </Hint>
            </div>
          </>
        )}
      </div>
    </ToolPanel>
  );
}
