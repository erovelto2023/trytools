/**
 * Pure helpers for the five productivity tools: Productivity Dashboard,
 * Goal Tracker, Priority Matrix, Time Tracker & Weekly Time Audit, and
 * Time-Blocking Planner. Nothing here touches the DOM or React, so the same
 * code runs in the browser and in Node tests.
 */

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

/** Browser storage keys used by the productivity tools and the dashboard. */
export const PRODUCTIVITY_KEYS = {
  todos: "trytools-todo-list",
  dailyPlan: "trytools-daily-planner",
  habits: "trytools-daily-habits",
  goals: "trytools-goals",
  matrix: "trytools-priority-matrix",
  timeEntries: "trytools-time-entries",
  timeBlocks: "trytools-time-blocks",
} as const;

function nextId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cleanLine(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/* ------------------------------------------------------------------ */
/* Dates and clocks                                                    */
/* ------------------------------------------------------------------ */

export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type IsoParts = { year: number; month: number; day: number };

function parseIsoDate(value: unknown): IsoParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function isIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

function isoToMs(value: string): number | null {
  const parsed = parseIsoDate(value);
  return parsed ? Date.UTC(parsed.year, parsed.month - 1, parsed.day) : null;
}

function msToIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Local calendar date as YYYY-MM-DD, such as "2026-12-24". */
export function localDateIso(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function addDaysIso(value: string, days: number): string {
  const ms = isoToMs(value);
  if (ms === null || !Number.isFinite(days)) return "";
  return msToIso(ms + Math.round(days) * 86400000);
}

export function daysBetweenIso(from: string, to: string): number {
  const start = isoToMs(from);
  const end = isoToMs(to);
  if (start === null || end === null) return 0;
  return Math.round((end - start) / 86400000);
}

/** Monday is 0 and Sunday is 6. Invalid dates return 0. */
export function weekdayIndex(value: string): number {
  const ms = isoToMs(value);
  if (ms === null) return 0;
  return (new Date(ms).getUTCDay() + 6) % 7;
}

/** The Monday of the week that holds this date. */
export function weekStartIso(value: string): string {
  if (!isIsoDate(value)) return "";
  return addDaysIso(value, -weekdayIndex(value));
}

/** Seven dates from Monday to Sunday for the week that holds this date. */
export function weekDatesIso(value: string): string[] {
  const start = weekStartIso(value);
  if (!start) return [];
  return Array.from({ length: 7 }, (_, index) => addDaysIso(start, index));
}

/** "Wednesday 24 December 2026". */
export function formatDateLong(value: string): string {
  const parsed = parseIsoDate(value);
  if (!parsed) return "";
  return `${WEEKDAY_NAMES[weekdayIndex(value)]} ${parsed.day} ${MONTH_NAMES[parsed.month - 1]} ${parsed.year}`;
}

/** "24 Dec". */
export function formatDateShort(value: string): string {
  const parsed = parseIsoDate(value);
  if (!parsed) return "";
  return `${parsed.day} ${MONTH_SHORT[parsed.month - 1]}`;
}

/** "Mon 21 Dec". */
export function formatDayMonth(value: string): string {
  const parsed = parseIsoDate(value);
  if (!parsed) return "";
  return `${WEEKDAY_SHORT[weekdayIndex(value)]} ${parsed.day} ${MONTH_SHORT[parsed.month - 1]}`;
}

/** "Mon 21 Dec – Sun 27 Dec" for any day in the week. */
export function formatWeekRange(value: string): string {
  const start = weekStartIso(value);
  if (!start) return "";
  return `${formatDayMonth(start)} – ${formatDayMonth(addDaysIso(start, 6))}`;
}

/** "HH:MM" (24-hour) as minutes after midnight, or null when invalid. */
export function parseClock(value: unknown): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Minutes after midnight as a zero-padded "HH:MM" clock time. */
export function formatClockMinutes(totalMinutes: number): string {
  const safe = Math.min(1439, Math.max(0, Math.round(totalMinutes)));
  return `${pad2(Math.floor(safe / 60))}:${pad2(safe % 60)}`;
}

/** Seconds as a stopwatch: 65 -> "1:05", 3665 -> "1:01:05". */
export function formatStopwatch(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(seconds)}` : `${minutes}:${pad2(seconds)}`;
}

/* ------------------------------------------------------------------ */
/* 1. Goal Tracker                                                     */
/* ------------------------------------------------------------------ */

export type GoalStatus = "active" | "paused" | "done";

export const GOAL_STATUSES: { value: GoalStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "done", label: "Done" },
];

export const MAX_GOALS = 50;
export const MAX_GOAL_STEPS = 20;

export type GoalStep = { id: string; title: string; done: boolean };

export type Goal = {
  id: string;
  title: string;
  why: string;
  targetDate: string;
  status: GoalStatus;
  steps: GoalStep[];
  createdAt: string;
};

function parseGoalStatus(value: unknown): GoalStatus {
  return value === "done" || value === "paused" ? value : "active";
}

function cleanSteps(raw: unknown): GoalStep[] {
  if (!Array.isArray(raw)) return [];
  const steps: GoalStep[] = [];
  for (const item of raw.slice(0, MAX_GOAL_STEPS)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const title = cleanLine(row.title, 120);
    if (!title) continue;
    steps.push({
      id: cleanLine(row.id, 60) || `step-${steps.length + 1}`,
      title,
      done: row.done === true,
    });
  }
  return steps;
}

export function sanitizeGoal(raw: unknown): Goal {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const targetDate = String(row.targetDate ?? "");
  const createdAt = String(row.createdAt ?? "");
  return {
    id: cleanLine(row.id, 60),
    title: cleanLine(row.title, 120),
    why: cleanText(row.why, 800),
    targetDate: isIsoDate(targetDate) ? targetDate : "",
    status: parseGoalStatus(row.status),
    steps: cleanSteps(row.steps),
    createdAt: isIsoDate(createdAt) ? createdAt : "",
  };
}

/** Reads the saved goals. Bad JSON, blank titles and extra fields are dropped. */
export function parseGoals(raw: string | null): Goal[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const goals: Goal[] = [];
    for (const item of data) {
      const goal = sanitizeGoal(item);
      if (!goal.title) continue;
      if (!goal.id) goal.id = `goal-${goals.length + 1}`;
      goals.push(goal);
      if (goals.length >= MAX_GOALS) break;
    }
    return goals;
  } catch {
    return [];
  }
}

export function addGoal(
  goals: readonly Goal[],
  draft: { title: string; why?: string; targetDate?: string; steps?: string[] },
  id: string = nextId("goal"),
  createdAt: string = localDateIso(new Date())
): Goal[] {
  if (goals.length >= MAX_GOALS) return [...goals];
  const title = cleanLine(draft?.title, 120);
  if (!title) return [...goals];
  const goalId = cleanLine(id, 60) || nextId("goal");
  const lines = (Array.isArray(draft?.steps) ? draft.steps : [])
    .map((line) => cleanLine(line, 120))
    .filter(Boolean)
    .slice(0, MAX_GOAL_STEPS);
  const targetDate = String(draft?.targetDate ?? "");
  const goal: Goal = {
    id: goalId,
    title,
    why: cleanText(draft?.why, 800),
    targetDate: isIsoDate(targetDate) ? targetDate : "",
    status: "active",
    steps: lines.map((line, index) => ({ id: `${goalId}-s${index + 1}`, title: line, done: false })),
    createdAt: isIsoDate(createdAt) ? createdAt : localDateIso(new Date()),
  };
  return [...goals, goal];
}

export function updateGoal(
  goals: readonly Goal[],
  goalId: string,
  patch: { title?: string; why?: string; targetDate?: string; status?: GoalStatus }
): Goal[] {
  return goals.map((goal) => {
    if (goal.id !== goalId) return goal;
    const next = { ...goal };
    if (patch.title !== undefined) {
      const title = cleanLine(patch.title, 120);
      if (title) next.title = title;
    }
    if (patch.why !== undefined) next.why = cleanText(patch.why, 800);
    if (patch.targetDate !== undefined) {
      const targetDate = String(patch.targetDate);
      next.targetDate = isIsoDate(targetDate) ? targetDate : "";
    }
    if (patch.status !== undefined) next.status = parseGoalStatus(patch.status);
    return next;
  });
}

export function setGoalStatus(goals: readonly Goal[], goalId: string, status: GoalStatus): Goal[] {
  return updateGoal(goals, goalId, { status });
}

export function removeGoal(goals: readonly Goal[], goalId: string): Goal[] {
  return goals.filter((goal) => goal.id !== goalId);
}

export function addGoalStep(
  goals: readonly Goal[],
  goalId: string,
  title: string,
  id: string = nextId("step")
): Goal[] {
  const text = cleanLine(title, 120);
  if (!text) return [...goals];
  return goals.map((goal) => {
    if (goal.id !== goalId || goal.steps.length >= MAX_GOAL_STEPS) return goal;
    return {
      ...goal,
      steps: [...goal.steps, { id: cleanLine(id, 60) || nextId("step"), title: text, done: false }],
    };
  });
}

export function toggleGoalStep(goals: readonly Goal[], goalId: string, stepId: string): Goal[] {
  return goals.map((goal) =>
    goal.id === goalId
      ? { ...goal, steps: goal.steps.map((step) => (step.id === stepId ? { ...step, done: !step.done } : step)) }
      : goal
  );
}

export function removeGoalStep(goals: readonly Goal[], goalId: string, stepId: string): Goal[] {
  return goals.map((goal) =>
    goal.id === goalId ? { ...goal, steps: goal.steps.filter((step) => step.id !== stepId) } : goal
  );
}

/** Progress from finished steps. A done goal with no steps counts as 100%. */
export function goalProgress(goal: Goal): { total: number; done: number; percent: number } {
  const total = goal.steps.length;
  const done = goal.steps.filter((step) => step.done).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : goal.status === "done" ? 100 : 0;
  return { total, done, percent };
}

export type DeadlineTone = "done" | "overdue" | "soon" | "later" | "none";
export type GoalDeadline = { daysLeft: number | null; label: string; tone: DeadlineTone };

export function goalDeadline(goal: Goal, today: string): GoalDeadline {
  if (goal.status === "done") return { daysLeft: null, label: "Done", tone: "done" };
  if (!isIsoDate(goal.targetDate) || !isIsoDate(today)) {
    return { daysLeft: null, label: goal.status === "paused" ? "Paused" : "No target date", tone: "none" };
  }
  const daysLeft = daysBetweenIso(today, goal.targetDate);
  const dateText = formatDateShort(goal.targetDate);
  if (goal.status === "paused") return { daysLeft, label: `Paused · ${dateText}`, tone: "none" };
  if (daysLeft < 0) {
    const late = Math.abs(daysLeft);
    return { daysLeft, label: `Overdue by ${late} ${late === 1 ? "day" : "days"}`, tone: "overdue" };
  }
  if (daysLeft === 0) return { daysLeft, label: "Due today", tone: "soon" };
  return {
    daysLeft,
    label: `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`,
    tone: daysLeft <= 7 ? "soon" : "later",
  };
}

const GOAL_STATUS_ORDER: Record<GoalStatus, number> = { active: 0, paused: 1, done: 2 };
const NO_DATE = "9999-12-31";

/** Active goals first (nearest target date first), then paused, then done. */
export function sortGoals(goals: readonly Goal[]): Goal[] {
  return goals
    .map((goal, index) => ({ goal, index }))
    .sort((a, b) => {
      const statusDiff = GOAL_STATUS_ORDER[a.goal.status] - GOAL_STATUS_ORDER[b.goal.status];
      if (statusDiff !== 0) return statusDiff;
      const aDate = isIsoDate(a.goal.targetDate) ? a.goal.targetDate : NO_DATE;
      const bDate = isIsoDate(b.goal.targetDate) ? b.goal.targetDate : NO_DATE;
      return aDate.localeCompare(bDate) || a.index - b.index;
    })
    .map((entry) => entry.goal);
}

export type GoalSummary = {
  total: number;
  active: number;
  done: number;
  paused: number;
  overdue: number;
  dueSoon: number;
  averageProgress: number;
};

export function goalSummary(goals: readonly Goal[], today: string): GoalSummary {
  let active = 0;
  let done = 0;
  let paused = 0;
  let overdue = 0;
  let dueSoon = 0;
  let percentSum = 0;
  for (const goal of goals) {
    if (goal.status === "done") {
      done += 1;
    } else if (goal.status === "paused") {
      paused += 1;
    } else {
      active += 1;
      const deadline = goalDeadline(goal, today);
      if (deadline.tone === "overdue") overdue += 1;
      if (deadline.tone === "soon") dueSoon += 1;
      percentSum += goalProgress(goal).percent;
    }
  }
  return {
    total: goals.length,
    active,
    done,
    paused,
    overdue,
    dueSoon,
    averageProgress: active > 0 ? Math.round(percentSum / active) : 0,
  };
}

export function goalsToText(goals: readonly Goal[], today: string): string {
  if (goals.length === 0) return "";
  const lines = ["Goals"];
  for (const goal of sortGoals(goals)) {
    const progress = goalProgress(goal);
    const deadline = goalDeadline(goal, today);
    const meta = [
      isIsoDate(goal.targetDate) ? formatDateShort(goal.targetDate) : "",
      deadline.label,
      `${progress.percent}%`,
    ].filter(Boolean);
    lines.push("", `[${goal.status === "done" ? "x" : " "}] ${goal.title} (${meta.join(" · ")})`);
    if (goal.why) lines.push(`   Why: ${goal.why.split("\n")[0]}`);
    for (const step of goal.steps) lines.push(`   [${step.done ? "x" : " "}] ${step.title}`);
  }
  return lines.join("\n");
}

/** Three starter goals, dated from today, for a first visit. */
export function sampleGoals(today: string): Goal[] {
  const base = isIsoDate(today) ? today : localDateIso(new Date());
  return [
    {
      id: "g1",
      title: "Finish the quarterly report",
      why: "Share the numbers with the team before the review.",
      targetDate: addDaysIso(base, 5),
      status: "active",
      steps: [
        { id: "g1-s1", title: "Collect the numbers", done: true },
        { id: "g1-s2", title: "Write the summary", done: false },
        { id: "g1-s3", title: "Ask a colleague for feedback", done: false },
      ],
      createdAt: base,
    },
    {
      id: "g2",
      title: "Walk 30 minutes, four times a week",
      why: "More energy and a clear head.",
      targetDate: addDaysIso(base, 21),
      status: "active",
      steps: [
        { id: "g2-s1", title: "Plan the four walks this week", done: false },
        { id: "g2-s2", title: "Finish the first two walks", done: false },
        { id: "g2-s3", title: "Finish all four walks", done: false },
      ],
      createdAt: base,
    },
    {
      id: "g3",
      title: "Read one book",
      why: "Learn a new topic, a little each day.",
      targetDate: addDaysIso(base, 45),
      status: "active",
      steps: [
        { id: "g3-s1", title: "Pick a book", done: false },
        { id: "g3-s2", title: "Read 20 pages a day", done: false },
      ],
      createdAt: base,
    },
  ];
}

/* ------------------------------------------------------------------ */
/* 2. Priority Matrix                                                  */
/* ------------------------------------------------------------------ */

export type MatrixQuadrant = "do" | "schedule" | "delegate" | "drop";

export const MATRIX_QUADRANTS: { id: MatrixQuadrant; title: string; rule: string; hint: string }[] = [
  { id: "do", title: "Do now", rule: "Urgent and important", hint: "Do these first, today." },
  { id: "schedule", title: "Schedule", rule: "Important, not urgent", hint: "Book a time for these this week." },
  { id: "delegate", title: "Delegate", rule: "Urgent, not important", hint: "Hand off or shorten these." },
  { id: "drop", title: "Drop or delay", rule: "Not urgent, not important", hint: "Cut these, or do them only if time allows." },
];

export const MATRIX_QUADRANT_ORDER: MatrixQuadrant[] = ["do", "schedule", "delegate", "drop"];
export const MAX_MATRIX_TASKS = 100;

export type MatrixTask = {
  id: string;
  title: string;
  urgent: boolean;
  important: boolean;
  done: boolean;
};

export function parseMatrixQuadrant(value: unknown): MatrixQuadrant {
  return value === "schedule" || value === "delegate" || value === "drop" ? value : "do";
}

export function matrixQuadrantTitle(id: MatrixQuadrant): string {
  return MATRIX_QUADRANTS.find((quadrant) => quadrant.id === id)?.title ?? "Do now";
}

export function quadrantForTask(task: Pick<MatrixTask, "urgent" | "important">): MatrixQuadrant {
  if (task.urgent && task.important) return "do";
  if (task.important) return "schedule";
  if (task.urgent) return "delegate";
  return "drop";
}

export function sanitizeMatrixTask(raw: unknown): MatrixTask {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    id: cleanLine(row.id, 60),
    title: cleanLine(row.title, 140),
    urgent: row.urgent === true,
    important: row.important === true,
    done: row.done === true,
  };
}

export function parseMatrixTasks(raw: string | null): MatrixTask[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const tasks: MatrixTask[] = [];
    for (const item of data) {
      const task = sanitizeMatrixTask(item);
      if (!task.title) continue;
      if (!task.id) task.id = `task-${tasks.length + 1}`;
      tasks.push(task);
      if (tasks.length >= MAX_MATRIX_TASKS) break;
    }
    return tasks;
  } catch {
    return [];
  }
}

export function addMatrixTask(
  tasks: readonly MatrixTask[],
  title: string,
  urgent: boolean = false,
  important: boolean = true,
  id: string = nextId("mx")
): MatrixTask[] {
  if (tasks.length >= MAX_MATRIX_TASKS) return [...tasks];
  const clean = cleanLine(title, 140);
  if (!clean) return [...tasks];
  return [
    ...tasks,
    { id: cleanLine(id, 60) || nextId("mx"), title: clean, urgent: Boolean(urgent), important: Boolean(important), done: false },
  ];
}

export function updateMatrixTask(
  tasks: readonly MatrixTask[],
  id: string,
  patch: Partial<Pick<MatrixTask, "title" | "urgent" | "important" | "done">>
): MatrixTask[] {
  return tasks.map((task) => {
    if (task.id !== id) return task;
    const next = { ...task };
    if (patch.title !== undefined) {
      const title = cleanLine(patch.title, 140);
      if (title) next.title = title;
    }
    if (patch.urgent !== undefined) next.urgent = Boolean(patch.urgent);
    if (patch.important !== undefined) next.important = Boolean(patch.important);
    if (patch.done !== undefined) next.done = Boolean(patch.done);
    return next;
  });
}

export function toggleMatrixDone(tasks: readonly MatrixTask[], id: string): MatrixTask[] {
  return tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

export function removeMatrixTask(tasks: readonly MatrixTask[], id: string): MatrixTask[] {
  return tasks.filter((task) => task.id !== id);
}

export type MatrixCounts = { do: number; schedule: number; delegate: number; drop: number; open: number; done: number };

/** Open tasks in each box, plus open and done totals. Done tasks are not counted in the boxes. */
export function matrixCounts(tasks: readonly MatrixTask[]): MatrixCounts {
  const open: Record<MatrixQuadrant, number> = { do: 0, schedule: 0, delegate: 0, drop: 0 };
  let done = 0;
  for (const task of tasks) {
    if (task.done) done += 1;
    else open[quadrantForTask(task)] += 1;
  }
  return {
    do: open.do,
    schedule: open.schedule,
    delegate: open.delegate,
    drop: open.drop,
    open: tasks.length - done,
    done,
  };
}

/** Tasks in one box, open first, with the original order kept inside each group. */
export function matrixQuadrantTasks(tasks: readonly MatrixTask[], quadrant: MatrixQuadrant): MatrixTask[] {
  return tasks
    .filter((task) => quadrantForTask(task) === quadrant)
    .map((task, index) => ({ task, index }))
    .sort((a, b) => Number(a.task.done) - Number(b.task.done) || a.index - b.index)
    .map((entry) => entry.task);
}

/** Open tasks in box order: Do now, Schedule, Delegate, then Drop or delay. */
export function orderedOpenMatrixTasks(tasks: readonly MatrixTask[], limit: number = 3): MatrixTask[] {
  const open = tasks.filter((task) => !task.done);
  const ordered = MATRIX_QUADRANT_ORDER.flatMap((quadrant) =>
    open.filter((task) => quadrantForTask(task) === quadrant)
  );
  return ordered.slice(0, Math.max(0, limit));
}

export function matrixToText(tasks: readonly MatrixTask[]): string {
  const lines = ["Priority matrix"];
  for (const quadrant of MATRIX_QUADRANTS) {
    lines.push("", `${quadrant.title} (${quadrant.rule})`);
    const list = matrixQuadrantTasks(tasks, quadrant.id);
    if (list.length === 0) lines.push("- (none)");
    else for (const task of list) lines.push(`- [${task.done ? "x" : " "}] ${task.title}`);
  }
  return lines.join("\n");
}

/** Four starter tasks, one in each box, for a first visit. */
export function sampleMatrixTasks(): MatrixTask[] {
  return [
    { id: "mx1", title: "Send the client report", urgent: true, important: true, done: false },
    { id: "mx2", title: "Plan next week's priorities", urgent: false, important: true, done: false },
    { id: "mx3", title: "Book the team lunch", urgent: true, important: false, done: false },
    { id: "mx4", title: "Sort old browser bookmarks", urgent: false, important: false, done: false },
  ];
}

/* ------------------------------------------------------------------ */
/* 3. Time Tracker and Weekly Time Audit                               */
/* ------------------------------------------------------------------ */

export type TimeCategoryId = "deep" | "meetings" | "admin" | "planning" | "learning" | "break" | "other";

export const TIME_CATEGORIES: { id: TimeCategoryId; label: string; color: string }[] = [
  { id: "deep", label: "Deep work", color: "#4f46e5" },
  { id: "meetings", label: "Meetings", color: "#0ea5e9" },
  { id: "admin", label: "Admin and email", color: "#f59e0b" },
  { id: "planning", label: "Planning", color: "#8b5cf6" },
  { id: "learning", label: "Learning", color: "#10b981" },
  { id: "break", label: "Breaks", color: "#f43f5e" },
  { id: "other", label: "Other", color: "#64748b" },
];

const TIME_CATEGORY_IDS = TIME_CATEGORIES.map((category) => category.id);

export const MAX_TIME_ENTRIES = 1500;
export const MAX_ENTRY_MINUTES = 1440;

export type TimeEntry = {
  id: string;
  date: string;
  label: string;
  category: TimeCategoryId;
  minutes: number;
};

export function parseTimeCategory(value: unknown): TimeCategoryId {
  return TIME_CATEGORY_IDS.includes(value as TimeCategoryId) ? (value as TimeCategoryId) : "other";
}

export function timeCategoryLabel(id: TimeCategoryId): string {
  return TIME_CATEGORIES.find((category) => category.id === id)?.label ?? "Other";
}

export function timeCategoryColor(id: TimeCategoryId): string {
  return TIME_CATEGORIES.find((category) => category.id === id)?.color ?? "#64748b";
}

export function sanitizeTimeEntry(raw: unknown): TimeEntry | null {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const date = String(row.date ?? "");
  if (!isIsoDate(date)) return null;
  const rawMinutes = Number(row.minutes);
  if (!Number.isFinite(rawMinutes) || rawMinutes <= 0) return null;
  const minutes = clampInt(rawMinutes, 1, MAX_ENTRY_MINUTES, 0);
  return {
    id: cleanLine(row.id, 60),
    date,
    label: cleanLine(row.label, 80) || "Untitled",
    category: parseTimeCategory(row.category),
    minutes,
  };
}

export function parseTimeEntries(raw: string | null): TimeEntry[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const entries: TimeEntry[] = [];
    for (const item of data) {
      const entry = sanitizeTimeEntry(item);
      if (!entry) continue;
      if (!entry.id) entry.id = `time-${entries.length + 1}`;
      entries.push(entry);
      if (entries.length >= MAX_TIME_ENTRIES) break;
    }
    return entries;
  } catch {
    return [];
  }
}

export function addTimeEntry(
  entries: readonly TimeEntry[],
  input: { date: string; label?: string; category?: string; minutes: number },
  id: string = nextId("time")
): TimeEntry[] {
  if (entries.length >= MAX_TIME_ENTRIES) return [...entries];
  const entry = sanitizeTimeEntry({ id, ...input });
  return entry ? [...entries, entry] : [...entries];
}

export function removeTimeEntry(entries: readonly TimeEntry[], id: string): TimeEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

/** 0 -> "0 min", 45 -> "45 min", 60 -> "1 h", 125 -> "2 h 5 min". */
export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export type WeekAuditCategory = {
  id: TimeCategoryId;
  label: string;
  color: string;
  minutes: number;
  share: number;
};

export type WeekAuditDay = { date: string; weekday: string; minutes: number };

export type WeekAudit = {
  weekStart: string;
  weekEnd: string;
  totalMinutes: number;
  trackedDays: number;
  /** Average minutes on each day that has at least one entry. */
  dailyAverage: number;
  byCategory: WeekAuditCategory[];
  byDay: WeekAuditDay[];
  topCategory: WeekAuditCategory | null;
  busiestDay: WeekAuditDay | null;
};

/** Adds up one Monday-to-Sunday week that holds anchorDate. */
export function weekAudit(entries: readonly TimeEntry[], anchorDate: string): WeekAudit {
  const dates = weekDatesIso(anchorDate);
  if (dates.length === 0) {
    return {
      weekStart: "",
      weekEnd: "",
      totalMinutes: 0,
      trackedDays: 0,
      dailyAverage: 0,
      byCategory: [],
      byDay: [],
      topCategory: null,
      busiestDay: null,
    };
  }
  const totals = new Map<TimeCategoryId, number>();
  const dayTotals = dates.map(() => 0);
  for (const entry of entries) {
    const index = dates.indexOf(entry.date);
    if (index < 0) continue;
    totals.set(entry.category, (totals.get(entry.category) ?? 0) + entry.minutes);
    dayTotals[index] += entry.minutes;
  }
  const totalMinutes = dayTotals.reduce((sum, value) => sum + value, 0);
  const byCategory: WeekAuditCategory[] = TIME_CATEGORIES.filter((category) => (totals.get(category.id) ?? 0) > 0)
    .map((category) => {
      const minutes = totals.get(category.id) ?? 0;
      return {
        id: category.id,
        label: category.label,
        color: category.color,
        minutes,
        share: totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 100) : 0,
      };
    })
    .sort(
      (a, b) =>
        b.minutes - a.minutes || TIME_CATEGORY_IDS.indexOf(a.id) - TIME_CATEGORY_IDS.indexOf(b.id)
    );
  const byDay: WeekAuditDay[] = dates.map((date, index) => ({
    date,
    weekday: WEEKDAY_SHORT[index],
    minutes: dayTotals[index],
  }));
  const trackedDays = byDay.filter((day) => day.minutes > 0).length;
  const busiestDay = byDay.reduce<WeekAuditDay | null>(
    (best, day) => (day.minutes > 0 && (!best || day.minutes > best.minutes) ? day : best),
    null
  );
  return {
    weekStart: dates[0],
    weekEnd: dates[6],
    totalMinutes,
    trackedDays,
    dailyAverage: trackedDays > 0 ? Math.round(totalMinutes / trackedDays) : 0,
    byCategory,
    byDay,
    topCategory: byCategory[0] ?? null,
    busiestDay,
  };
}

/** Entries that fall in the Monday-to-Sunday week holding anchorDate, in date order. */
export function entriesInWeek(entries: readonly TimeEntry[], anchorDate: string): TimeEntry[] {
  const dates = weekDatesIso(anchorDate);
  if (dates.length === 0) return [];
  return entries
    .filter((entry) => dates.includes(entry.date))
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.date.localeCompare(b.entry.date) || a.index - b.index)
    .map((item) => item.entry);
}

/** Fixed rules that point out what stands out in the week. No AI service. */
export function weekAuditTips(audit: WeekAudit): string[] {
  if (audit.totalMinutes === 0) {
    return ["No time logged this week yet. Start the timer for one task, or add an entry by hand."];
  }
  const tips: string[] = [];
  const top = audit.topCategory;
  if (top && top.share >= 50 && audit.totalMinutes >= 120) {
    tips.push(`${top.label} takes ${top.share}% of your tracked time this week. Check that this matches your main goal.`);
  }
  const meetings = audit.byCategory.find((category) => category.id === "meetings");
  if (meetings && meetings.share >= 35 && meetings.id !== top?.id) {
    tips.push(`Meetings take ${meetings.share}% of your tracked week. Look for one meeting to shorten or skip.`);
  }
  const deep = audit.byCategory.find((category) => category.id === "deep");
  if (audit.totalMinutes >= 240 && (!deep || deep.share < 25)) {
    tips.push(
      deep
        ? `Deep work is ${deep.share}% of your tracked week. Block one longer quiet session next week.`
        : "You did not track any deep work this week. Block one quiet session next week."
    );
  }
  if (audit.trackedDays < 5 && tips.length < 3) {
    tips.push(`You logged time on ${audit.trackedDays} of 7 days. A small entry each day gives a clearer audit.`);
  }
  if (tips.length === 0) {
    tips.push("Your week is spread across several areas. Pick one category to protect next week.");
  }
  return tips.slice(0, 3);
}

export function weekAuditToText(audit: WeekAudit): string {
  const lines = [`Weekly time audit (${formatWeekRange(audit.weekStart)})`];
  lines.push(
    `Total: ${formatDuration(audit.totalMinutes)} · Logged on ${audit.trackedDays} of 7 days · Average on tracked days: ${formatDuration(
      audit.dailyAverage
    )}`
  );
  lines.push("", "By area:");
  if (audit.byCategory.length === 0) lines.push("- No entries");
  else for (const category of audit.byCategory) lines.push(`- ${category.label}: ${formatDuration(category.minutes)} (${category.share}%)`);
  lines.push("", "By day:");
  for (const day of audit.byDay) lines.push(`- ${day.weekday} ${formatDateShort(day.date)}: ${formatDuration(day.minutes)}`);
  lines.push("", "What the week shows:");
  for (const tip of weekAuditTips(audit)) lines.push(`- ${tip}`);
  return lines.join("\n");
}

/** Starter entries in the week that holds today, for a first visit. */
export function sampleTimeEntries(today: string): TimeEntry[] {
  const start = weekStartIso(isIsoDate(today) ? today : localDateIso(new Date()));
  if (!start) return [];
  return [
    { id: "te1", date: addDaysIso(start, 0), label: "Write the project plan", category: "deep", minutes: 90 },
    { id: "te2", date: addDaysIso(start, 0), label: "Plan the week", category: "planning", minutes: 30 },
    { id: "te3", date: addDaysIso(start, 1), label: "Team stand-up and client call", category: "meetings", minutes: 60 },
    { id: "te4", date: addDaysIso(start, 1), label: "Reply to emails", category: "admin", minutes: 45 },
    { id: "te5", date: addDaysIso(start, 2), label: "Write the project plan", category: "deep", minutes: 75 },
    { id: "te6", date: addDaysIso(start, 3), label: "Read a guide on clear reports", category: "learning", minutes: 40 },
    { id: "te7", date: addDaysIso(start, 4), label: "Team review", category: "meetings", minutes: 45 },
  ];
}

/* ------------------------------------------------------------------ */
/* 4. Time-Blocking Planner                                            */
/* ------------------------------------------------------------------ */

export const MAX_TIME_BLOCKS = 200;

export type TimeBlock = {
  id: string;
  /** 0 is Monday and 6 is Sunday. */
  day: number;
  start: string;
  end: string;
  title: string;
  category: TimeCategoryId;
  done: boolean;
};

/** Empty text when the block is valid, or one short message that says what to fix. */
export function validateTimeBlock(input: { day: number; start: string; end: string; title: string }): string {
  const title = cleanLine(input?.title, 120);
  if (!title) return "Add a title for the block.";
  const day = Number(input?.day);
  if (!Number.isInteger(day) || day < 0 || day > 6) return "Pick a day from Monday to Sunday.";
  const start = parseClock(input?.start);
  const end = parseClock(input?.end);
  if (start === null || end === null) return "Add a start time and an end time.";
  if (end <= start) return "The end time must be after the start time.";
  return "";
}

export function sanitizeTimeBlock(raw: unknown): TimeBlock | null {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const title = cleanLine(row.title, 120);
  const day = Number(row.day);
  if (!title || !Number.isInteger(day) || day < 0 || day > 6) return null;
  const start = parseClock(row.start);
  const end = parseClock(row.end);
  if (start === null || end === null || end <= start) return null;
  return {
    id: cleanLine(row.id, 60),
    day,
    start: formatClockMinutes(start),
    end: formatClockMinutes(end),
    title,
    category: parseTimeCategory(row.category),
    done: row.done === true,
  };
}

export function parseTimeBlocks(raw: string | null): TimeBlock[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const blocks: TimeBlock[] = [];
    for (const item of data) {
      const block = sanitizeTimeBlock(item);
      if (!block) continue;
      if (!block.id) block.id = `block-${blocks.length + 1}`;
      blocks.push(block);
      if (blocks.length >= MAX_TIME_BLOCKS) break;
    }
    return blocks;
  } catch {
    return [];
  }
}

export function addTimeBlock(
  blocks: readonly TimeBlock[],
  input: { day: number; start: string; end: string; title: string; category?: string },
  id: string = nextId("block")
): TimeBlock[] {
  if (blocks.length >= MAX_TIME_BLOCKS) return [...blocks];
  const block = sanitizeTimeBlock({ id, ...input });
  if (!block) return [...blocks];
  if (!block.id) block.id = nextId("block");
  return [...blocks, block];
}

export function removeTimeBlock(blocks: readonly TimeBlock[], id: string): TimeBlock[] {
  return blocks.filter((block) => block.id !== id);
}

export function toggleTimeBlockDone(blocks: readonly TimeBlock[], id: string): TimeBlock[] {
  return blocks.map((block) => (block.id === id ? { ...block, done: !block.done } : block));
}

export function blockDuration(block: TimeBlock): number {
  const start = parseClock(block.start);
  const end = parseClock(block.end);
  return start !== null && end !== null && end > start ? end - start : 0;
}

/** Monday first, then by start time and end time; the order inside a group stays the same. */
export function sortTimeBlocks(blocks: readonly TimeBlock[]): TimeBlock[] {
  return blocks
    .map((block, index) => ({
      block,
      index,
      start: parseClock(block.start) ?? 0,
      end: parseClock(block.end) ?? 0,
    }))
    .sort(
      (a, b) =>
        a.block.day - b.block.day || a.start - b.start || a.end - b.end || a.index - b.index
    )
    .map((entry) => entry.block);
}

export function blocksForDay(blocks: readonly TimeBlock[], day: number): TimeBlock[] {
  return sortTimeBlocks(blocks.filter((block) => block.day === day));
}

export type TimeBlockConflict = { day: number; firstId: string; secondId: string };

/** Pairs of blocks on the same day whose times overlap. Touching ends do not count. */
export function findBlockConflicts(blocks: readonly TimeBlock[]): TimeBlockConflict[] {
  const sorted = sortTimeBlocks(blocks);
  const conflicts: TimeBlockConflict[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const first = sorted[i];
    const firstEnd = parseClock(first.end);
    if (firstEnd === null) continue;
    for (let j = i + 1; j < sorted.length; j += 1) {
      const second = sorted[j];
      if (second.day !== first.day) break;
      const secondStart = parseClock(second.start);
      if (secondStart === null) continue;
      if (secondStart >= firstEnd) break;
      conflicts.push({ day: first.day, firstId: first.id, secondId: second.id });
    }
  }
  return conflicts;
}

export type TimeBlockStats = {
  total: number;
  done: number;
  minutes: number;
  byDay: number[];
  byCategory: { id: TimeCategoryId; label: string; color: string; minutes: number }[];
};

export function timeBlockStats(blocks: readonly TimeBlock[]): TimeBlockStats {
  const byDay = [0, 0, 0, 0, 0, 0, 0];
  const totals = new Map<TimeCategoryId, number>();
  let done = 0;
  let minutes = 0;
  for (const block of blocks) {
    const duration = blockDuration(block);
    if (block.day >= 0 && block.day <= 6) byDay[block.day] += duration;
    totals.set(block.category, (totals.get(block.category) ?? 0) + duration);
    minutes += duration;
    if (block.done) done += 1;
  }
  const byCategory = TIME_CATEGORIES.filter((category) => (totals.get(category.id) ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      label: category.label,
      color: category.color,
      minutes: totals.get(category.id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.minutes - a.minutes || TIME_CATEGORY_IDS.indexOf(a.id) - TIME_CATEGORY_IDS.indexOf(b.id)
    );
  return { total: blocks.length, done, minutes, byDay, byCategory };
}

export function timeBlocksToText(blocks: readonly TimeBlock[]): string {
  if (blocks.length === 0) return "";
  const lines = ["Weekly time-block plan"];
  for (let day = 0; day < 7; day += 1) {
    const dayBlocks = blocksForDay(blocks, day);
    if (dayBlocks.length === 0) continue;
    const total = dayBlocks.reduce((sum, block) => sum + blockDuration(block), 0);
    lines.push("", `${WEEKDAY_NAMES[day]} (${formatDuration(total)})`);
    for (const block of dayBlocks) {
      lines.push(
        `[${block.done ? "x" : " "}] ${block.start}–${block.end}  ${block.title} (${timeCategoryLabel(block.category)})`
      );
    }
  }
  return lines.join("\n");
}

/** A starter week with blocks from Monday to Friday and no overlaps. */
export function sampleTimeBlocks(): TimeBlock[] {
  return [
    { id: "tb1", day: 0, start: "09:00", end: "10:30", title: "Deep work: main project", category: "deep", done: false },
    { id: "tb2", day: 0, start: "11:00", end: "11:30", title: "Plan the day", category: "planning", done: false },
    { id: "tb3", day: 1, start: "10:00", end: "10:30", title: "Team meeting", category: "meetings", done: false },
    { id: "tb4", day: 1, start: "14:00", end: "15:00", title: "Deep work: report", category: "deep", done: false },
    { id: "tb5", day: 2, start: "09:30", end: "10:30", title: "Deep work: report", category: "deep", done: false },
    { id: "tb6", day: 3, start: "14:00", end: "15:00", title: "Read and learn", category: "learning", done: false },
    { id: "tb7", day: 4, start: "15:00", end: "16:00", title: "Weekly review", category: "planning", done: false },
  ];
}

/* ------------------------------------------------------------------ */
/* 5. Productivity Dashboard                                           */
/* ------------------------------------------------------------------ */

export const MAX_STORED_ITEMS = 500;
export const MAX_STORED_PLAN_DAYS = 400;

/* Shapes saved by the existing To-Do List, Daily Planner and Habit Tracker. */

export type StoredTodo = { id: string; title: string; priority: "high" | "medium" | "low"; done: boolean };
export type StoredDailyBlock = { id: string; time: string; title: string; done: boolean };
export type StoredHabit = { id: string; name: string; target: number; days: boolean[] };

function parseStoredPriority(value: unknown): StoredTodo["priority"] {
  return value === "high" || value === "low" ? value : "medium";
}

export function parseStoredTodos(raw: string | null): StoredTodo[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const items: StoredTodo[] = [];
    for (const item of data.slice(0, MAX_STORED_ITEMS)) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const title = cleanLine(row.title, 120);
      if (!title) continue;
      items.push({
        id: cleanLine(row.id, 60) || `todo-${items.length + 1}`,
        title,
        priority: parseStoredPriority(row.priority),
        done: row.done === true,
      });
    }
    return items;
  } catch {
    return [];
  }
}

function cleanDailyBlocks(data: unknown): StoredDailyBlock[] {
  if (!Array.isArray(data)) return [];
  const blocks: StoredDailyBlock[] = [];
  for (const item of data.slice(0, MAX_STORED_ITEMS)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const minutes = parseClock(row.time);
    const title = cleanLine(row.title, 100);
    if (minutes === null || !title) continue;
    blocks.push({
      id: cleanLine(row.id, 60) || `block-${blocks.length + 1}`,
      time: formatClockMinutes(minutes),
      title,
      done: row.done === true,
    });
  }
  return blocks;
}

/**
 * All saved daily plans, keyed by date (YYYY-MM-DD). Before one list per day
 * the planner kept a single list; that older list is used for today.
 */
export function parseStoredDailyPlans(raw: string | null, today: string): Record<string, StoredDailyBlock[]> {
  const plans: Record<string, StoredDailyBlock[]> = {};
  if (!raw) return plans;
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data)) {
      if (isIsoDate(today)) plans[today] = cleanDailyBlocks(data);
      return plans;
    }
    if (!data || typeof data !== "object") return plans;
    for (const [date, value] of Object.entries(data as Record<string, unknown>)) {
      if (Object.keys(plans).length >= MAX_STORED_PLAN_DAYS) break;
      if (!isIsoDate(date) || !Array.isArray(value)) continue;
      plans[date] = cleanDailyBlocks(value);
    }
    return plans;
  } catch {
    return plans;
  }
}

/** The saved list for one date. Without a date, only the older single-list shape is read. */
export function parseStoredDailyPlan(raw: string | null, date?: string): StoredDailyBlock[] {
  if (!date) {
    if (!raw) return [];
    try {
      const data: unknown = JSON.parse(raw);
      return Array.isArray(data) ? cleanDailyBlocks(data) : [];
    } catch {
      return [];
    }
  }
  return parseStoredDailyPlans(raw, date)[date] ?? [];
}

export function parseStoredHabits(raw: string | null): StoredHabit[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const habits: StoredHabit[] = [];
    for (const item of data.slice(0, MAX_STORED_ITEMS)) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const name = cleanLine(row.name, 60);
      if (!name) continue;
      const days = Array.isArray(row.days) ? row.days.slice(0, 7).map((day) => day === true) : [];
      while (days.length < 7) days.push(false);
      habits.push({
        id: cleanLine(row.id, 60) || `habit-${habits.length + 1}`,
        name,
        target: clampInt(row.target, 1, 7, 7),
        days,
      });
    }
    return habits;
  } catch {
    return [];
  }
}

export type DashboardGoal = {
  id: string;
  title: string;
  percent: number;
  daysLeft: number | null;
  deadlineLabel: string;
  tone: DeadlineTone;
};

export type DashboardHabit = { id: string; name: string; done: boolean };

export type DashboardInput = {
  today: string;
  todos?: readonly StoredTodo[];
  dailyPlan?: readonly StoredDailyBlock[];
  habits?: readonly StoredHabit[];
  goals?: readonly Goal[];
  matrix?: readonly MatrixTask[];
  timeEntries?: readonly TimeEntry[];
  timeBlocks?: readonly TimeBlock[];
};

export type DashboardView = {
  today: string;
  dateLabel: string;
  weekday: string;
  dayIndex: number;
  stats: {
    openTasks: number;
    doneTasks: number;
    activeGoals: number;
    goalsDueSoon: number;
    goalsOverdue: number;
    trackedMinutes: number;
    plannedMinutes: number;
    habitsDone: number;
    habitsTotal: number;
  };
  focusTasks: MatrixTask[];
  todayBlocks: TimeBlock[];
  dailyPlan: { total: number; done: number; openTitles: string[] };
  goals: DashboardGoal[];
  habitsToday: DashboardHabit[];
  weekAudit: WeekAudit;
  topTodos: StoredTodo[];
};

const TODO_PRIORITY_RANK: Record<StoredTodo["priority"], number> = { high: 0, medium: 1, low: 2 };

/** Puts the saved data from all the productivity tools into one daily view. */
export function buildDashboard(input: DashboardInput): DashboardView {
  const today = isIsoDate(input.today) ? input.today : localDateIso(new Date());
  const dayIndex = weekdayIndex(today);
  const todos = input.todos ?? [];
  const habits = input.habits ?? [];
  const goals = input.goals ?? [];
  const matrix = input.matrix ?? [];
  const timeEntries = input.timeEntries ?? [];
  const timeBlocks = input.timeBlocks ?? [];
  const dailyBlocks = [...(input.dailyPlan ?? [])].sort(
    (a, b) => (parseClock(a.time) ?? 9999) - (parseClock(b.time) ?? 9999)
  );

  const openTodos = todos.filter((todo) => !todo.done);
  const topTodos = openTodos
    .map((todo, index) => ({ todo, index }))
    .sort(
      (a, b) =>
        TODO_PRIORITY_RANK[a.todo.priority] - TODO_PRIORITY_RANK[b.todo.priority] || a.index - b.index
    )
    .map((entry) => entry.todo)
    .slice(0, 3);

  const summary = goalSummary(goals, today);
  const audit = weekAudit(timeEntries, today);
  const plannedMinutes = timeBlockStats(timeBlocks).minutes;
  const activeGoals = sortGoals(goals.filter((goal) => goal.status === "active"))
    .slice(0, 3)
    .map((goal) => {
      const progress = goalProgress(goal);
      const deadline = goalDeadline(goal, today);
      return {
        id: goal.id,
        title: goal.title,
        percent: progress.percent,
        daysLeft: deadline.daysLeft,
        deadlineLabel: deadline.label,
        tone: deadline.tone,
      };
    });
  const habitsToday = habits.map((habit) => ({
    id: habit.id,
    name: habit.name,
    done: habit.days[dayIndex] === true,
  }));

  return {
    today,
    dateLabel: formatDateLong(today),
    weekday: WEEKDAY_NAMES[dayIndex],
    dayIndex,
    stats: {
      openTasks: openTodos.length,
      doneTasks: todos.length - openTodos.length,
      activeGoals: summary.active,
      goalsDueSoon: summary.dueSoon,
      goalsOverdue: summary.overdue,
      trackedMinutes: audit.totalMinutes,
      plannedMinutes,
      habitsDone: habitsToday.filter((habit) => habit.done).length,
      habitsTotal: habits.length,
    },
    focusTasks: orderedOpenMatrixTasks(matrix, 3),
    todayBlocks: blocksForDay(timeBlocks, dayIndex),
    dailyPlan: {
      total: dailyBlocks.length,
      done: dailyBlocks.filter((block) => block.done).length,
      openTitles: dailyBlocks
        .filter((block) => !block.done)
        .slice(0, 3)
        .map((block) => `${block.time} ${block.title}`),
    },
    goals: activeGoals,
    habitsToday,
    weekAudit: audit,
    topTodos,
  };
}

export function dashboardToText(view: DashboardView): string {
  const lines: string[] = [];
  lines.push(`Productivity dashboard — ${view.dateLabel}`);
  lines.push(
    `Open tasks: ${view.stats.openTasks} · Active goals: ${view.stats.activeGoals} · Tracked this week: ${formatDuration(
      view.stats.trackedMinutes
    )} · Planned each week: ${formatDuration(view.stats.plannedMinutes)}`
  );
  lines.push("", "Do first:");
  if (view.focusTasks.length === 0) lines.push("- No tasks in the priority matrix yet.");
  else {
    for (const task of view.focusTasks) {
      lines.push(`- ${task.title} (${matrixQuadrantTitle(quadrantForTask(task))})`);
    }
  }
  lines.push("", `Today's time blocks (${view.weekday}):`);
  if (view.todayBlocks.length === 0) lines.push("- No blocks planned for today.");
  else for (const block of view.todayBlocks) lines.push(`- ${block.start}–${block.end} ${block.title}`);
  lines.push("", "Goals:");
  if (view.goals.length === 0) lines.push("- No active goals yet.");
  else for (const goal of view.goals) lines.push(`- ${goal.title}: ${goal.percent}% · ${goal.deadlineLabel}`);
  lines.push("", "Time this week:");
  lines.push(
    view.weekAudit.totalMinutes > 0
      ? `- Total: ${formatDuration(view.weekAudit.totalMinutes)}${
          view.weekAudit.topCategory
            ? ` · Top area: ${view.weekAudit.topCategory.label} (${view.weekAudit.topCategory.share}%)`
            : ""
        }`
      : "- No time tracked yet."
  );
  lines.push("", "Open tasks:");
  if (view.topTodos.length === 0) lines.push("- No open tasks.");
  else for (const todo of view.topTodos) lines.push(`- ${todo.title} (${todo.priority})`);
  lines.push("", "Habits today:");
  if (view.habitsToday.length === 0) lines.push("- No habits yet.");
  else for (const habit of view.habitsToday) lines.push(`- [${habit.done ? "x" : " "}] ${habit.name}`);
  return lines.join("\n");
}
