// Pure helpers for the planning and productivity tools (61–70).
// Everything runs in the browser (or in Node during tests) with no server calls.

export function newId(): string {
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function cleanLine(value: string, max = 120): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

/* ------------------------------------------------------------------ */
/* 61. To-Do List Creator                                              */
/* ------------------------------------------------------------------ */

export type TodoPriority = "high" | "medium" | "low";
export type TodoItem = { id: string; title: string; priority: TodoPriority; done: boolean };
export type TodoFilter = "all" | "active" | "done";

export const TODO_PRIORITIES: { value: TodoPriority; label: string }[] = [
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

const PRIORITY_RANK: Record<TodoPriority, number> = { high: 0, medium: 1, low: 2 };

export function parseTodoPriority(value: string): TodoPriority {
  return value === "high" || value === "low" || value === "medium" ? value : "medium";
}

export function normalizeTodoTitle(title: string): string {
  return cleanLine(title, 120);
}

export function addTodo(
  items: readonly TodoItem[],
  title: string,
  priority: TodoPriority = "medium",
  id: string = newId()
): TodoItem[] {
  const clean = normalizeTodoTitle(title);
  if (!clean) return [...items];
  return [...items, { id, title: clean, priority: parseTodoPriority(priority), done: false }];
}

export function toggleTodo(items: readonly TodoItem[], id: string): TodoItem[] {
  return items.map((item) => (item.id === id ? { ...item, done: !item.done } : item));
}

export function removeTodo(items: readonly TodoItem[], id: string): TodoItem[] {
  return items.filter((item) => item.id !== id);
}

/** Open tasks first, then by priority; the order inside a group stays the same. */
export function sortTodos(items: readonly TodoItem[]): TodoItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        Number(a.item.done) - Number(b.item.done) ||
        PRIORITY_RANK[a.item.priority] - PRIORITY_RANK[b.item.priority] ||
        a.index - b.index
    )
    .map((entry) => entry.item);
}

export function filterTodos(items: readonly TodoItem[], filter: TodoFilter): TodoItem[] {
  if (filter === "active") return items.filter((item) => !item.done);
  if (filter === "done") return items.filter((item) => item.done);
  return [...items];
}

export function todoStats(items: readonly TodoItem[]): {
  total: number;
  active: number;
  done: number;
  highActive: number;
} {
  const total = items.length;
  const done = items.filter((item) => item.done).length;
  const highActive = items.filter((item) => !item.done && item.priority === "high").length;
  return { total, active: total - done, done, highActive };
}

export function todosToText(items: readonly TodoItem[]): string {
  return sortTodos(items)
    .map((item) => `- [${item.done ? "x" : " "}] ${item.title} (${item.priority})`)
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* 62. Project Timeline Generator                                      */
/* ------------------------------------------------------------------ */

export type TimelineTaskInput = { name: string; days: number };

export type TimelineEntry = {
  name: string;
  days: number;
  start: string;
  end: string;
  /** Days of work in the tasks before this one (used for the chart). */
  offsetDays: number;
};

export type TimelineResult = {
  entries: TimelineEntry[];
  start: string;
  end: string;
  calendarDays: number;
  workDays: number;
  weeks: number;
  error: string;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function utcDate(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

export function isWeekendIso(value: string): boolean {
  const day = utcDate(value).getUTCDay();
  return day === 0 || day === 6;
}

export function addIsoDays(value: string, days: number): string {
  const date = utcDate(value);
  date.setUTCDate(date.getUTCDate() + Math.round(days));
  return date.toISOString().slice(0, 10);
}

/** The given date, or the first weekday after it when it falls on a weekend. */
export function nextWorkday(value: string): string {
  let current = value;
  while (isWeekendIso(current)) current = addIsoDays(current, 1);
  return current;
}

/** Move forward `count` working days (Monday to Friday) from a working day. */
export function addWorkdays(start: string, count: number): string {
  let current = nextWorkday(start);
  let left = Math.max(0, Math.round(count));
  while (left > 0) {
    current = addIsoDays(current, 1);
    if (!isWeekendIso(current)) left -= 1;
  }
  return current;
}

export function daysBetweenIso(from: string, to: string): number {
  return Math.round((utcDate(to).getTime() - utcDate(from).getTime()) / 86_400_000);
}

export function formatLongDateIso(value: string): string {
  if (!isValidIsoDate(value)) return "";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate(value));
}

export function formatShortDateIso(value: string): string {
  if (!isValidIsoDate(value)) return "";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(utcDate(value));
}

export function buildTimeline(input: {
  startDate: string;
  tasks: readonly TimelineTaskInput[];
  skipWeekends?: boolean;
}): TimelineResult {
  const empty: TimelineResult = {
    entries: [],
    start: "",
    end: "",
    calendarDays: 0,
    workDays: 0,
    weeks: 0,
    error: "",
  };

  if (!isValidIsoDate(input.startDate)) {
    return { ...empty, error: "Choose a valid start date." };
  }

  const skipWeekends = input.skipWeekends !== false;
  const startDate = input.startDate;
  const tasks = input.tasks
    .map((task) => ({
      name: cleanLine(String(task.name ?? ""), 80),
      days: clampInt(task.days, 0, 365, 0),
    }))
    .filter((task) => task.name !== "" && task.days > 0)
    .slice(0, 40);

  if (tasks.length === 0) {
    return { ...empty, start: startDate, end: startDate };
  }

  const entries: TimelineEntry[] = [];
  let cursor = startDate;
  let offset = 0;
  let workDays = 0;

  for (const task of tasks) {
    const start = skipWeekends ? nextWorkday(cursor) : cursor;
    const end = skipWeekends ? addWorkdays(start, task.days - 1) : addIsoDays(start, task.days - 1);
    entries.push({ name: task.name, days: task.days, start, end, offsetDays: offset });
    offset += task.days;
    workDays += task.days;
    cursor = addIsoDays(end, 1);
  }

  const end = entries[entries.length - 1]!.end;
  const calendarDays = daysBetweenIso(startDate, end) + 1;
  return {
    entries,
    start: startDate,
    end,
    calendarDays,
    workDays,
    weeks: Math.round((calendarDays / 7) * 10) / 10,
    error: "",
  };
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function timelineToCsv(result: TimelineResult): string {
  const lines = ["Task,Days,Start,End"];
  for (const entry of result.entries) {
    lines.push(
      [csvCell(entry.name), csvCell(entry.days), csvCell(entry.start), csvCell(entry.end)].join(",")
    );
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* 63. Meeting Agenda Generator                                        */
/* ------------------------------------------------------------------ */

export type AgendaItemInput = { title: string; minutes: number };

export type AgendaEntry = {
  title: string;
  minutes: number;
  startMin: number;
  endMin: number;
  start: string;
  end: string;
};

export type AgendaResult = {
  entries: AgendaEntry[];
  totalMinutes: number;
  meetingMinutes: number;
  remainingMinutes: number;
  overrun: boolean;
};

/** Turn "HH:MM" (24-hour, one or two digit hour) into minutes after midnight. */
export function parseTimeToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value).trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatMinutesAsTime(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  const suffix = hours < 12 ? "AM" : "PM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function buildAgenda(input: {
  startTime: string;
  meetingMinutes: number;
  items: readonly AgendaItemInput[];
}): AgendaResult {
  const start = parseTimeToMinutes(input.startTime) ?? 9 * 60;
  const meetingMinutes = clampInt(input.meetingMinutes, 0, 1440, 0);
  const entries: AgendaEntry[] = [];
  let cursor = start;

  for (const raw of input.items.slice(0, 40)) {
    const title = cleanLine(String(raw.title ?? ""), 100);
    if (!title) continue;
    const minutes = clampInt(raw.minutes, 0, 600, 0);
    entries.push({
      title,
      minutes,
      startMin: cursor,
      endMin: cursor + minutes,
      start: formatMinutesAsTime(cursor),
      end: formatMinutesAsTime(cursor + minutes),
    });
    cursor += minutes;
  }

  const totalMinutes = cursor - start;
  const remainingMinutes = meetingMinutes - totalMinutes;
  return {
    entries,
    totalMinutes,
    meetingMinutes,
    remainingMinutes,
    overrun: remainingMinutes < 0,
  };
}

export function agendaToText(input: {
  title: string;
  date: string;
  startTime: string;
  meetingMinutes: number;
  location: string;
  attendees: string;
  items: readonly AgendaItemInput[];
}): string {
  const result = buildAgenda({
    startTime: input.startTime,
    meetingMinutes: input.meetingMinutes,
    items: input.items,
  });
  const lines: string[] = [];
  lines.push(cleanLine(input.title, 140) || "Meeting agenda");

  const longDate = formatLongDateIso(input.date);
  const start = parseTimeToMinutes(input.startTime);
  const startLabel = start === null ? "" : formatMinutesAsTime(start);
  const when = [longDate, startLabel].filter(Boolean).join(" at ");
  if (when) lines.push(when);
  const location = cleanLine(input.location, 120);
  if (location) lines.push(`Location: ${location}`);
  const attendees = cleanLine(input.attendees, 240);
  if (attendees) lines.push(`Attendees: ${attendees}`);

  lines.push("");
  const lengthNote =
    result.meetingMinutes > 0
      ? `total ${result.totalMinutes} min, meeting ${result.meetingMinutes} min`
      : `total ${result.totalMinutes} min`;
  lines.push(`Agenda (${lengthNote})`);
  result.entries.forEach((entry, index) => {
    lines.push(`${index + 1}. ${entry.start} - ${entry.end}  ${entry.title} (${entry.minutes} min)`);
  });
  if (result.overrun) {
    lines.push(`Note: runs ${-result.remainingMinutes} min past the meeting length.`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* 64. Daily Planner                                                   */
/* ------------------------------------------------------------------ */

export type PlanBlock = { id: string; time: string; title: string; done: boolean };

export function addPlanBlock(
  blocks: readonly PlanBlock[],
  time: string,
  title: string,
  id: string = newId()
): PlanBlock[] {
  const minutes = parseTimeToMinutes(time);
  const clean = cleanLine(title, 100);
  if (minutes === null || !clean) return [...blocks];
  const normalized = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
    minutes % 60
  ).padStart(2, "0")}`;
  return [...blocks, { id, time: normalized, title: clean, done: false }];
}

export function sortPlanBlocks(blocks: readonly PlanBlock[]): PlanBlock[] {
  return blocks
    .map((block, index) => ({
      block,
      index,
      minutes: parseTimeToMinutes(block.time) ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => a.minutes - b.minutes || a.index - b.index)
    .map((entry) => entry.block);
}

export function togglePlanBlock(blocks: readonly PlanBlock[], id: string): PlanBlock[] {
  return blocks.map((block) => (block.id === id ? { ...block, done: !block.done } : block));
}

export function removePlanBlock(blocks: readonly PlanBlock[], id: string): PlanBlock[] {
  return blocks.filter((block) => block.id !== id);
}

export function planStats(blocks: readonly PlanBlock[]): { total: number; done: number; left: number } {
  const done = blocks.filter((block) => block.done).length;
  return { total: blocks.length, done, left: blocks.length - done };
}

export function planBlocksToText(blocks: readonly PlanBlock[]): string {
  return sortPlanBlocks(blocks)
    .map((block) => {
      const minutes = parseTimeToMinutes(block.time);
      const label = minutes === null ? block.time : formatMinutesAsTime(minutes);
      return `[${block.done ? "x" : " "}] ${label}  ${block.title}`;
    })
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* 65. Habit Tracker                                                   */
/* ------------------------------------------------------------------ */

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export type Habit = { id: string; name: string; target: number; days: boolean[] };

export function createHabit(name: string, target = 7, id: string = newId()): Habit | null {
  const clean = cleanLine(name, 60);
  if (!clean) return null;
  return {
    id,
    name: clean,
    target: clampInt(target, 1, 7, 7),
    days: [false, false, false, false, false, false, false],
  };
}

export function addHabit(
  habits: readonly Habit[],
  name: string,
  target = 7,
  id: string = newId()
): Habit[] {
  const habit = createHabit(name, target, id);
  if (!habit) return [...habits];
  const lower = habit.name.toLowerCase();
  if (habits.some((item) => item.name.toLowerCase() === lower)) return [...habits];
  return [...habits, habit];
}

export function removeHabit(habits: readonly Habit[], id: string): Habit[] {
  return habits.filter((habit) => habit.id !== id);
}

export function toggleHabitDay(habits: readonly Habit[], id: string, dayIndex: number): Habit[] {
  if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6) return [...habits];
  return habits.map((habit) =>
    habit.id === id
      ? { ...habit, days: habit.days.map((value, index) => (index === dayIndex ? !value : value)) }
      : habit
  );
}

export function habitProgress(habit: Habit): {
  done: number;
  target: number;
  percent: number;
  met: boolean;
} {
  const done = habit.days.filter(Boolean).length;
  const target = clampInt(habit.target, 1, 7, 7);
  return {
    done,
    target,
    percent: Math.min(100, Math.round((done / target) * 100)),
    met: done >= target,
  };
}

export function habitSummary(habits: readonly Habit[]): {
  habits: number;
  done: number;
  target: number;
  percent: number;
  days: number[];
} {
  const days = [0, 0, 0, 0, 0, 0, 0];
  let done = 0;
  let target = 0;
  for (const habit of habits) {
    done += habit.days.filter(Boolean).length;
    target += clampInt(habit.target, 1, 7, 7);
    habit.days.forEach((value, index) => {
      if (value && index >= 0 && index < 7) days[index] = (days[index] ?? 0) + 1;
    });
  }
  return {
    habits: habits.length,
    done,
    target,
    percent: target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0,
    days,
  };
}

export function habitsToText(habits: readonly Habit[]): string {
  if (habits.length === 0) return "";
  return habits
    .map((habit) => {
      const doneDays = WEEK_DAYS.filter((_, index) => habit.days[index]);
      const progress = habitProgress(habit);
      return `${habit.name} (${progress.done}/${progress.target}): ${
        doneDays.length ? doneDays.join(", ") : "none yet"
      }`;
    })
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* 66. Pomodoro Timer                                                  */
/* ------------------------------------------------------------------ */

export type PomodoroMode = "focus" | "short" | "long";
export type PomodoroSettings = { focus: number; short: number; long: number; rounds: number };

export const DEFAULT_POMODORO: PomodoroSettings = { focus: 25, short: 5, long: 15, rounds: 4 };

export const POMODORO_MODES: { value: PomodoroMode; label: string }[] = [
  { value: "focus", label: "Focus" },
  { value: "short", label: "Short break" },
  { value: "long", label: "Long break" },
];

export function clampPomodoroSettings(input: Partial<PomodoroSettings>): PomodoroSettings {
  return {
    focus: clampInt(input.focus, 1, 120, DEFAULT_POMODORO.focus),
    short: clampInt(input.short, 1, 60, DEFAULT_POMODORO.short),
    long: clampInt(input.long, 1, 90, DEFAULT_POMODORO.long),
    rounds: clampInt(input.rounds, 2, 12, DEFAULT_POMODORO.rounds),
  };
}

export function phaseSeconds(mode: PomodoroMode, settings: PomodoroSettings): number {
  const safe = clampPomodoroSettings(settings);
  if (mode === "short") return safe.short * 60;
  if (mode === "long") return safe.long * 60;
  return safe.focus * 60;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * The next mode after the current one ends. `completedRounds` counts focus
 * blocks already finished before this one.
 */
export function nextPomodoroMode(
  mode: PomodoroMode,
  completedRounds: number,
  rounds: number
): PomodoroMode {
  if (mode !== "focus") return "focus";
  const total = clampInt(rounds, 2, 12, DEFAULT_POMODORO.rounds);
  const finished = Math.max(0, Math.floor(Number(completedRounds) || 0)) + 1;
  return finished % total === 0 ? "long" : "short";
}

/* ------------------------------------------------------------------ */
/* 67. Random Decision Maker                                           */
/* ------------------------------------------------------------------ */

export function parseChoices(text: string): string[] {
  const seen = new Set<string>();
  const choices: string[] = [];
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const choice = cleanLine(raw, 80);
    if (!choice) continue;
    const key = choice.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    choices.push(choice);
    if (choices.length >= 200) break;
  }
  return choices;
}

export function pickChoice<T>(items: readonly T[], rng: () => number = Math.random): T | null {
  if (items.length === 0) return null;
  const roll = Number(rng());
  const safe = Number.isFinite(roll) ? Math.min(Math.max(roll, 0), 0.999999999) : 0;
  return items[Math.floor(safe * items.length)] ?? null;
}

export function removeChoice(items: readonly string[], value: string): string[] {
  const index = items.indexOf(value);
  if (index === -1) return [...items];
  return [...items.slice(0, index), ...items.slice(index + 1)];
}

/* ------------------------------------------------------------------ */
/* 68. Checklist Generator                                             */
/* ------------------------------------------------------------------ */

export type ChecklistItem = { id: string; text: string; done: boolean };
export type ChecklistTemplate = { id: string; name: string; items: string[] };

export const CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    id: "travel",
    name: "Travel packing",
    items: [
      "Passport or ID",
      "Phone charger",
      "Toothbrush and toiletries",
      "Clothes for each day",
      "Tickets and booking details",
      "Snacks and water bottle",
    ],
  },
  {
    id: "grocery",
    name: "Grocery run",
    items: [
      "Fruit and vegetables",
      "Bread and grains",
      "Milk or plant milk",
      "Eggs or protein",
      "Pasta or rice",
      "Cleaning supplies",
    ],
  },
  {
    id: "moving",
    name: "Moving house",
    items: [
      "Book movers or a van",
      "Pack boxes and label each room",
      "Update your address",
      "Move utilities and internet",
      "Cancel old services",
      "Clean old and new home",
    ],
  },
  {
    id: "event",
    name: "Event planning",
    items: [
      "Pick date and venue",
      "Send invitations",
      "Plan food and drinks",
      "Arrange equipment",
      "Make a run sheet",
      "Confirm guests",
    ],
  },
  {
    id: "interview",
    name: "Job interview",
    items: [
      "Research the company",
      "Read the job description",
      "Prepare three examples",
      "Plan your outfit",
      "Print your resume",
      "Plan your route",
      "Prepare questions to ask",
    ],
  },
  {
    id: "weekly",
    name: "Weekly reset",
    items: ["Review calendar", "Clear inbox", "Plan top three tasks", "Tidy desk", "Water plants", "Plan meals"],
  },
];

export function checklistFromTemplate(templateId: string): ChecklistItem[] {
  const template = CHECKLIST_TEMPLATES.find((item) => item.id === templateId);
  if (!template) return [];
  return template.items.map((text, index) => ({
    id: `${template.id}-${index + 1}`,
    text,
    done: false,
  }));
}

export function addChecklistItem(
  items: readonly ChecklistItem[],
  text: string,
  id: string = newId()
): ChecklistItem[] {
  const clean = cleanLine(text, 120);
  if (!clean) return [...items];
  const lower = clean.toLowerCase();
  if (items.some((item) => item.text.toLowerCase() === lower)) return [...items];
  return [...items, { id, text: clean, done: false }];
}

export function toggleChecklistItem(items: readonly ChecklistItem[], id: string): ChecklistItem[] {
  return items.map((item) => (item.id === id ? { ...item, done: !item.done } : item));
}

export function removeChecklistItem(items: readonly ChecklistItem[], id: string): ChecklistItem[] {
  return items.filter((item) => item.id !== id);
}

export function resetChecklist(items: readonly ChecklistItem[]): ChecklistItem[] {
  return items.map((item) => ({ ...item, done: false }));
}

export function clearDoneChecklistItems(items: readonly ChecklistItem[]): ChecklistItem[] {
  return items.filter((item) => !item.done);
}

export function checklistProgress(items: readonly ChecklistItem[]): {
  total: number;
  done: number;
  percent: number;
} {
  const total = items.length;
  const done = items.filter((item) => item.done).length;
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
}

export function checklistToText(title: string, items: readonly ChecklistItem[]): string {
  const heading = cleanLine(title, 120);
  const body = items.map((item) => `- [${item.done ? "x" : " "}] ${item.text}`).join("\n");
  if (!heading) return body;
  return body ? `${heading}\n\n${body}` : heading;
}

/* ------------------------------------------------------------------ */
/* 69. Password Manager (encrypted vault in the browser)               */
/* ------------------------------------------------------------------ */

export type VaultEntry = { id: string; site: string; username: string; password: string; notes: string };

export type VaultBlob = {
  v: 1;
  salt: string;
  iv: string;
  iterations: number;
  data: string;
};

export const VAULT_ITERATIONS = 210_000;
export const VAULT_MIN_ITERATIONS = 1_000;
export const VAULT_MAX_ITERATIONS = 2_000_000;

function getSubtle(): SubtleCrypto {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Encryption is not available in this browser.");
  }
  return crypto.subtle;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(length));
  crypto.getRandomValues(bytes);
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function deriveVaultKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number = VAULT_ITERATIONS
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const material = await subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export type VaultKey = {
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
  iterations: number;
};

export async function createVaultKey(
  password: string,
  iterations: number = VAULT_ITERATIONS
): Promise<VaultKey> {
  const salt = randomBytes(16);
  const safeIterations = clampInt(iterations, VAULT_MIN_ITERATIONS, VAULT_MAX_ITERATIONS, VAULT_ITERATIONS);
  const key = await deriveVaultKey(password, salt, safeIterations);
  return { key, salt, iterations: safeIterations };
}

export async function encryptVaultWithKey(
  vaultKey: VaultKey,
  entries: readonly VaultEntry[]
): Promise<VaultBlob> {
  const iv = randomBytes(12);
  const plain = new TextEncoder().encode(JSON.stringify({ entries }));
  const cipher = await getSubtle().encrypt({ name: "AES-GCM", iv }, vaultKey.key, plain);
  return {
    v: 1,
    salt: bytesToBase64(vaultKey.salt),
    iv: bytesToBase64(iv),
    iterations: vaultKey.iterations,
    data: bytesToBase64(new Uint8Array(cipher)),
  };
}

export async function sealVault(
  entries: readonly VaultEntry[],
  password: string,
  iterations: number = VAULT_ITERATIONS
): Promise<VaultBlob> {
  const vaultKey = await createVaultKey(password, iterations);
  return encryptVaultWithKey(vaultKey, entries);
}

function validBlob(value: unknown): VaultBlob | null {
  if (!value || typeof value !== "object") return null;
  const blob = value as Partial<VaultBlob>;
  if (blob.v !== 1) return null;
  if (typeof blob.salt !== "string" || typeof blob.iv !== "string" || typeof blob.data !== "string") {
    return null;
  }
  if (typeof blob.iterations !== "number" || !Number.isFinite(blob.iterations)) return null;
  return blob as VaultBlob;
}

export function normalizeVaultEntries(value: unknown): VaultEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: VaultEntry[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<VaultEntry>;
    if (typeof item.site !== "string") continue;
    const site = cleanLine(item.site, 100);
    if (!site) continue;
    entries.push({
      id: typeof item.id === "string" && item.id ? item.id : newId(),
      site,
      username: typeof item.username === "string" ? item.username.trim().slice(0, 100) : "",
      password: typeof item.password === "string" ? item.password.slice(0, 200) : "",
      notes: typeof item.notes === "string" ? item.notes.trim().slice(0, 500) : "",
    });
  }
  return entries;
}

/** Open and decrypt a vault blob. Throws a readable error on failure. */
export async function openVault(
  rawBlob: unknown,
  password: string
): Promise<{ entries: VaultEntry[]; vaultKey: VaultKey }> {
  const blob = validBlob(rawBlob);
  if (!blob) throw new Error("The saved vault is damaged.");
  const iterations = clampInt(blob.iterations, VAULT_MIN_ITERATIONS, VAULT_MAX_ITERATIONS, VAULT_ITERATIONS);
  let salt: Uint8Array<ArrayBuffer>;
  let iv: Uint8Array<ArrayBuffer>;
  let data: Uint8Array<ArrayBuffer>;
  try {
    salt = base64ToBytes(blob.salt);
    iv = base64ToBytes(blob.iv);
    data = base64ToBytes(blob.data);
  } catch {
    throw new Error("The saved vault is damaged.");
  }
  const key = await deriveVaultKey(password, salt, iterations);
  let plain: ArrayBuffer;
  try {
    plain = await getSubtle().decrypt({ name: "AES-GCM", iv }, key, data);
  } catch {
    throw new Error("Wrong master password, or the saved vault is damaged.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new Error("The saved vault is damaged.");
  }
  const entries = normalizeVaultEntries(
    parsed && typeof parsed === "object" ? (parsed as { entries?: unknown }).entries : null
  );
  return { entries, vaultKey: { key, salt, iterations } };
}

export function makeVaultEntry(
  input: { site: string; username?: string; password?: string; notes?: string },
  id: string = newId()
): VaultEntry | null {
  const site = cleanLine(String(input.site ?? ""), 100);
  if (!site) return null;
  return {
    id,
    site,
    username: String(input.username ?? "").trim().slice(0, 100),
    password: String(input.password ?? "").slice(0, 200),
    notes: String(input.notes ?? "").trim().slice(0, 500),
  };
}

export function sortVaultEntries(entries: readonly VaultEntry[]): VaultEntry[] {
  return [...entries].sort(
    (a, b) => a.site.localeCompare(b.site, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id)
  );
}

export function filterVaultEntries(entries: readonly VaultEntry[], query: string): VaultEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...entries];
  return entries.filter((entry) =>
    [entry.site, entry.username, entry.notes].some((field) => field.toLowerCase().includes(needle))
  );
}

const PASSWORD_SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*-_=+?",
};

/** Unbiased random integer in [0, max) from the browser's secure random source. */
function secureRandomInt(max: number): number {
  if (max <= 1) return 0;
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    const value = buffer[0]!;
    if (value < limit) return value % max;
  }
}

function pickFromSet(chars: string): string {
  return chars[secureRandomInt(chars.length)]!;
}

/** Make a strong random password with at least one letter of each case, a digit and a symbol. */
export function generateStrongPassword(length = 16): string {
  const size = clampInt(length, 8, 64, 16);
  const all = PASSWORD_SETS.lower + PASSWORD_SETS.upper + PASSWORD_SETS.digits + PASSWORD_SETS.symbols;
  const chars: string[] = [
    pickFromSet(PASSWORD_SETS.lower),
    pickFromSet(PASSWORD_SETS.upper),
    pickFromSet(PASSWORD_SETS.digits),
    pickFromSet(PASSWORD_SETS.symbols),
  ];
  while (chars.length < size) chars.push(pickFromSet(all));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

/* ------------------------------------------------------------------ */
/* 70. File Renaming Tool                                              */
/* ------------------------------------------------------------------ */

export type RenameCase = "keep" | "lower" | "upper" | "title";
export type NumberPosition = "before" | "after" | "replace";

export type RenameRule = {
  prefix: string;
  suffix: string;
  find: string;
  replace: string;
  caseMode: RenameCase;
  addNumber: boolean;
  startNumber: number;
  padding: number;
  numberPosition: NumberPosition;
};

export type RenameRow = { original: string; renamed: string; changed: boolean; conflict: boolean };

export const DEFAULT_RENAME_RULE: RenameRule = {
  prefix: "",
  suffix: "",
  find: "",
  replace: "",
  caseMode: "keep",
  addNumber: false,
  startNumber: 1,
  padding: 3,
  numberPosition: "before",
};

export function splitFileName(name: string): { base: string; ext: string } {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return { base: name, ext: "" };
  return { base: name.slice(0, dot), ext: name.slice(dot) };
}

/** Remove characters that Windows does not allow in file names. */
export function sanitizeFileName(value: string): string {
  const cleaned = value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/[. ]+$/g, "");
  if (!cleaned) return "";
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(cleaned)) return `_${cleaned}`;
  return cleaned;
}

function cleanPart(value: string): string {
  return String(value ?? "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-");
}

export function applyRenameCase(value: string, mode: RenameCase): string {
  if (mode === "lower") return value.toLowerCase();
  if (mode === "upper") return value.toUpperCase();
  if (mode === "title") {
    return value.replace(/\S+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
  }
  return value;
}

export function buildRenamePlan(fileNames: readonly string[], rule: RenameRule): RenameRow[] {
  const start = clampInt(rule.startNumber, 0, 999_999, 1);
  const padding = clampInt(rule.padding, 1, 8, 3);
  const find = String(rule.find ?? "");
  const replace = cleanPart(String(rule.replace ?? ""));
  const prefix = cleanPart(String(rule.prefix ?? ""));
  const suffix = cleanPart(String(rule.suffix ?? ""));

  const rows = fileNames.map((original, index) => {
    const { base, ext } = splitFileName(original);
    let core = base;
    if (find) core = core.split(find).join(replace);
    core = applyRenameCase(core, rule.caseMode);
    if (rule.addNumber) {
      const number = String(start + index).padStart(padding, "0");
      if (rule.numberPosition === "replace") core = number;
      else if (rule.numberPosition === "after") core = core ? `${core}-${number}` : number;
      else core = core ? `${number}-${core}` : number;
    }
    const cleanBase = sanitizeFileName(`${prefix}${cleanPart(core)}${suffix}`);
    const cleanExt = sanitizeFileName(ext.replace(/^\./, ""));
    const renamed = cleanBase ? `${cleanBase}${cleanExt ? `.${cleanExt}` : ""}` : original;
    return { original, renamed };
  });

  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = row.renamed.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return rows.map((row) => ({
    original: row.original,
    renamed: row.renamed,
    changed: row.renamed !== row.original,
    conflict: (counts.get(row.renamed.toLowerCase()) ?? 0) > 1,
  }));
}

export function renameSummary(rows: readonly RenameRow[]): {
  total: number;
  changed: number;
  conflicts: number;
} {
  return {
    total: rows.length,
    changed: rows.filter((row) => row.changed).length,
    conflicts: rows.filter((row) => row.conflict).length,
  };
}
