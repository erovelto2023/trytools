"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, Plus, RefreshCw, X } from "lucide-react";
import {
  GOAL_STATUSES,
  MATRIX_QUADRANTS,
  PRODUCTIVITY_KEYS,
  addGoal,
  addGoalStep,
  addMatrixTask,
  buildDashboard,
  dashboardToText,
  formatDateShort,
  formatDuration,
  goalDeadline,
  goalProgress,
  goalSummary,
  goalsToText,
  matrixCounts,
  matrixQuadrantTasks,
  matrixQuadrantTitle,
  matrixToText,
  parseGoals,
  parseMatrixTasks,
  parseStoredDailyPlan,
  parseStoredHabits,
  parseStoredTodos,
  parseTimeBlocks,
  parseTimeEntries,
  quadrantForTask,
  removeGoal,
  removeGoalStep,
  removeMatrixTask,
  sampleGoals,
  sampleMatrixTasks,
  setGoalStatus,
  sortGoals,
  toggleGoalStep,
  toggleMatrixDone,
  updateMatrixTask,
  type DashboardView,
  type DeadlineTone,
  type Goal,
  type GoalStatus,
  type MatrixQuadrant,
  type StoredTodo,
} from "@/lib/productivity-suite";
import { CopyButton, Hint, Input, Segmented, Select, Stat, TextArea, ToolPanel } from "./ui";
import { EmptyNote, RemoveIconButton, useSuiteList, useSuiteToday } from "./productivity-shared";

const DEADLINE_TEXT: Record<DeadlineTone, string> = {
  done: "text-emerald-600",
  overdue: "text-rose-600",
  soon: "text-amber-600",
  later: "text-slate-500",
  none: "text-slate-500",
};

const QUADRANT_BADGE: Record<MatrixQuadrant, string> = {
  do: "bg-rose-100 text-rose-700",
  schedule: "bg-indigo-100 text-indigo-700",
  delegate: "bg-amber-100 text-amber-700",
  drop: "bg-slate-200 text-slate-600",
};

const QUADRANT_BOX: Record<MatrixQuadrant, string> = {
  do: "border-rose-200 bg-rose-50/40",
  schedule: "border-indigo-200 bg-indigo-50/40",
  delegate: "border-amber-200 bg-amber-50/40",
  drop: "border-slate-200 bg-slate-50/60",
};

const PRIORITY_BADGE: Record<StoredTodo["priority"], string> = {
  high: "bg-rose-50 text-rose-700",
  medium: "bg-amber-50 text-amber-700",
  low: "bg-slate-100 text-slate-600",
};

/* ------------------------------------------------------------------ */
/* Productivity Dashboard                                              */
/* ------------------------------------------------------------------ */

const DASHBOARD_LINKS = [
  { slug: "goal-tracker", name: "Goal Tracker" },
  { slug: "priority-matrix", name: "Priority Matrix" },
  { slug: "time-blocking-planner", name: "Time-Blocking Planner" },
  { slug: "time-tracker", name: "Time Tracker" },
  { slug: "todo-list-creator", name: "To-Do List" },
  { slug: "daily-planner", name: "Daily Planner" },
  { slug: "daily-habit-tracker", name: "Habit Tracker" },
  { slug: "pomodoro-timer", name: "Pomodoro Timer" },
];

function loadDashboard(today: string): DashboardView {
  const read = (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  return buildDashboard({
    today,
    todos: parseStoredTodos(read(PRODUCTIVITY_KEYS.todos)),
    dailyPlan: parseStoredDailyPlan(read(PRODUCTIVITY_KEYS.dailyPlan), today),
    habits: parseStoredHabits(read(PRODUCTIVITY_KEYS.habits)),
    goals: parseGoals(read(PRODUCTIVITY_KEYS.goals)),
    matrix: parseMatrixTasks(read(PRODUCTIVITY_KEYS.matrix)),
    timeEntries: parseTimeEntries(read(PRODUCTIVITY_KEYS.timeEntries)),
    timeBlocks: parseTimeBlocks(read(PRODUCTIVITY_KEYS.timeBlocks)),
  });
}

function DashCard({
  ariaLabel,
  title,
  href,
  linkLabel,
  children,
}: {
  ariaLabel: string;
  title: string;
  href: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={ariaLabel} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-rose-600 hover:underline"
        >
          {linkLabel} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="mt-3 flex-1 text-sm text-slate-600">{children}</div>
    </section>
  );
}

export function ProductivityDashboard() {
  const today = useSuiteToday();
  const [view, setView] = useState<DashboardView | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!today) return;
    setView(loadDashboard(today));
  }, [today, refreshCount]);

  if (!view) {
    return (
      <ToolPanel>
        <p className="py-8 text-center text-sm text-slate-500">Loading your dashboard…</p>
      </ToolPanel>
    );
  }

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-rose-600 uppercase">Productivity Dashboard</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{view.dateLabel}</h2>
          <p className="mt-1 text-[13px] text-slate-500">Your saved work from this browser, in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton value={dashboardToText(view)} label="Copy summary" />
          <button type="button" className="btn-secondary" onClick={() => setRefreshCount((count) => count + 1)}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open tasks" value={view.stats.openTasks} />
        <Stat label="Active goals" value={view.stats.activeGoals} />
        <Stat label="Tracked this week" value={formatDuration(view.stats.trackedMinutes)} />
        <Stat label="Planned each week" value={formatDuration(view.stats.plannedMinutes)} />
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <DashCard ariaLabel="Dashboard: do first" title="Do first" href="/tools/priority-matrix" linkLabel="Priority Matrix">
          {view.focusTasks.length === 0 ? (
            <EmptyNote>No tasks yet. Add a task and mark it urgent and important.</EmptyNote>
          ) : (
            <ul className="space-y-2">
              {view.focusTasks.map((task) => {
                const quadrant = quadrantForTask(task);
                return (
                  <li key={task.id} className="flex items-start gap-2">
                    <span
                      className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${QUADRANT_BADGE[quadrant]}`}
                    >
                      {matrixQuadrantTitle(quadrant)}
                    </span>
                    <span className="min-w-0 flex-1 break-words font-medium text-slate-800">{task.title}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </DashCard>

        <DashCard
          ariaLabel="Dashboard: today"
          title={`Today · ${view.weekday}`}
          href="/tools/time-blocking-planner"
          linkLabel="Time blocks"
        >
          {view.todayBlocks.length === 0 ? (
            <EmptyNote>No time blocks for {view.weekday} yet.</EmptyNote>
          ) : (
            <ul className="space-y-2">
              {view.todayBlocks.map((block) => (
                <li key={block.id} className="flex items-start gap-2">
                  <span className="w-24 shrink-0 text-[12px] font-semibold text-slate-500 tabular-nums">
                    {block.start}–{block.end}
                  </span>
                  <span
                    className={`min-w-0 flex-1 break-words ${
                      block.done ? "text-slate-400 line-through" : "font-medium text-slate-800"
                    }`}
                  >
                    {block.title}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 border-t border-slate-100 pt-3 text-[12px] leading-5 text-slate-600">
            <span className="font-medium text-slate-700">Daily planner:</span>{" "}
            {view.dailyPlan.total === 0
              ? "no activities saved."
              : `${view.dailyPlan.done} of ${view.dailyPlan.total} done.`}
            {view.dailyPlan.openTitles.length > 0 && (
              <span className="block text-slate-500">Next: {view.dailyPlan.openTitles.join(" · ")}</span>
            )}
          </div>
        </DashCard>

        <DashCard ariaLabel="Dashboard: goals" title="Goals" href="/tools/goal-tracker" linkLabel="Goal Tracker">
          {view.goals.length === 0 ? (
            <EmptyNote>No active goals yet.</EmptyNote>
          ) : (
            <ul className="space-y-3">
              {view.goals.map((goal) => (
                <li key={goal.id}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 flex-1 break-words font-medium text-slate-800">{goal.title}</span>
                    <span className="shrink-0 text-[12px] font-semibold text-slate-600 tabular-nums">
                      {goal.percent}%
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-label={`${goal.title} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={goal.percent}
                  >
                    <div className="h-full rounded-full bg-rose-500" style={{ width: `${goal.percent}%` }} />
                  </div>
                  <p className={`mt-1 text-[12px] ${DEADLINE_TEXT[goal.tone]}`}>{goal.deadlineLabel}</p>
                </li>
              ))}
            </ul>
          )}
          {view.stats.goalsDueSoon + view.stats.goalsOverdue > 0 && (
            <p className="mt-3 text-[12px] text-slate-500">
              {view.stats.goalsOverdue} overdue · {view.stats.goalsDueSoon} due within 7 days
            </p>
          )}
        </DashCard>

        <DashCard
          ariaLabel="Dashboard: time this week"
          title="Time this week"
          href="/tools/time-tracker"
          linkLabel="Time Tracker"
        >
          {view.weekAudit.totalMinutes === 0 ? (
            <EmptyNote>No time tracked this week yet.</EmptyNote>
          ) : (
            <>
              <p className="text-2xl font-semibold tracking-tight text-slate-900">
                {formatDuration(view.weekAudit.totalMinutes)}
              </p>
              <p className="mt-0.5 text-[12px] text-slate-500">
                Logged on {view.weekAudit.trackedDays} of 7 days
              </p>
              <ul className="mt-3 space-y-2">
                {view.weekAudit.byCategory.slice(0, 4).map((item) => (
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
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${item.share}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DashCard>

        <DashCard ariaLabel="Dashboard: open tasks" title="Open tasks" href="/tools/todo-list-creator" linkLabel="To-Do List">
          {view.topTodos.length === 0 ? (
            <EmptyNote>No open tasks.</EmptyNote>
          ) : (
            <ul className="space-y-2">
              {view.topTodos.map((todo) => (
                <li key={todo.id} className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_BADGE[todo.priority]}`}
                  >
                    {todo.priority}
                  </span>
                  <span className="min-w-0 flex-1 break-words font-medium text-slate-800">{todo.title}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[12px] text-slate-500">
            {view.stats.openTasks} open · {view.stats.doneTasks} done
          </p>
        </DashCard>

        <DashCard
          ariaLabel="Dashboard: habits today"
          title="Habits today"
          href="/tools/daily-habit-tracker"
          linkLabel="Habit Tracker"
        >
          {view.habitsToday.length === 0 ? (
            <EmptyNote>No habits yet.</EmptyNote>
          ) : (
            <ul className="space-y-2">
              {view.habitsToday.map((habit) => (
                <li key={habit.id} className="flex items-center gap-2">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      habit.done
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={`min-w-0 flex-1 break-words ${
                      habit.done ? "text-slate-500" : "font-medium text-slate-800"
                    }`}
                  >
                    {habit.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[12px] text-slate-500">
            {view.stats.habitsDone} of {view.stats.habitsTotal} done today
          </p>
        </DashCard>
      </div>

      <section aria-label="Open a productivity tool" className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
        <h3 className="text-sm font-semibold text-slate-900">Open a tool</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {DASHBOARD_LINKS.map((tool) => (
            <Link
              key={tool.slug}
              href={`/tools/${tool.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 transition hover:border-rose-200 hover:text-rose-700"
            >
              {tool.name} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ))}
        </div>
      </section>

      <Hint>
        This dashboard reads the work saved in this browser by your other tools. Nothing is uploaded, and your
        data stays on this device. Press Refresh after you edit data in another tab.
      </Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Goal Tracker                                                        */
/* ------------------------------------------------------------------ */

function GoalCard({
  goal,
  today,
  onStatusChange,
  onToggleStep,
  onAddStep,
  onRemoveStep,
  onRemove,
}: {
  goal: Goal;
  today: string;
  onStatusChange: (status: GoalStatus) => void;
  onToggleStep: (stepId: string) => void;
  onAddStep: (title: string) => void;
  onRemoveStep: (stepId: string) => void;
  onRemove: () => void;
}) {
  const [stepTitle, setStepTitle] = useState("");
  const progress = goalProgress(goal);
  const deadline = goalDeadline(goal, today);

  function handleStep(event: FormEvent) {
    event.preventDefault();
    if (!stepTitle.trim()) return;
    onAddStep(stepTitle);
    setStepTitle("");
  }

  return (
    <article aria-label={`Goal: ${goal.title}`} className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3
            className={`break-words text-[15px] font-semibold ${
              goal.status === "done" ? "text-slate-500 line-through" : "text-slate-900"
            }`}
          >
            {goal.title}
          </h3>
          {goal.why && <p className="mt-1 break-words text-[13px] leading-6 text-slate-600">{goal.why}</p>}
          <p className="mt-1 text-[12px] text-slate-500">
            {goal.targetDate ? `Target: ${formatDateShort(goal.targetDate)} · ` : ""}
            <span className={`font-medium ${DEADLINE_TEXT[deadline.tone]}`}>{deadline.label}</span>
          </p>
        </div>
        <RemoveIconButton label={`Delete goal "${goal.title}"`} onClick={onRemove} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="min-w-[160px] flex-1">
          <div className="flex items-baseline justify-between text-[12px] text-slate-600">
            <span>{progress.total > 0 ? `${progress.done} of ${progress.total} steps` : "No steps yet"}</span>
            <span className="font-semibold text-slate-800 tabular-nums">{progress.percent}%</span>
          </div>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label={`${goal.title} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
          >
            <div
              className={`h-full rounded-full transition-all ${
                goal.status === "done" ? "bg-emerald-500" : "bg-rose-500"
              }`}
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
        <div className="w-40">
          <Select
            label="Status"
            value={goal.status}
            onChange={(event) => onStatusChange(event.target.value as GoalStatus)}
            options={GOAL_STATUSES.map((status) => ({ value: status.value, label: status.label }))}
          />
        </div>
      </div>

      {goal.steps.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {goal.steps.map((step) => (
            <li key={step.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleStep(step.id)}
                aria-pressed={step.done}
                aria-label={step.done ? `Mark step "${step.title}" as not done` : `Mark step "${step.title}" as done`}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                  step.done
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-300 bg-white text-transparent hover:border-rose-300"
                }`}
              >
                <Check className="h-4 w-4" />
              </button>
              <span
                className={`min-w-0 flex-1 break-words text-[13px] ${
                  step.done ? "text-slate-400 line-through" : "text-slate-700"
                }`}
              >
                {step.title}
              </span>
              <button
                type="button"
                onClick={() => onRemoveStep(step.id)}
                aria-label={`Remove step "${step.title}"`}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:text-rose-600"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleStep} className="mt-3 flex flex-wrap items-end gap-2">
        <div className="min-w-[160px] flex-1">
          <Input
            label="Add a step"
            value={stepTitle}
            maxLength={120}
            placeholder="What is the next step?"
            onChange={(event) => setStepTitle(event.target.value)}
          />
        </div>
        <button type="submit" className="btn-secondary" disabled={!stepTitle.trim()}>
          <Plus className="h-4 w-4" /> Add step
        </button>
      </form>
    </article>
  );
}

export function GoalTracker() {
  const today = useSuiteToday();
  const [goals, setGoals] = useSuiteList(PRODUCTIVITY_KEYS.goals, parseGoals, sampleGoals);
  const [filter, setFilter] = useState<"all" | GoalStatus>("all");
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [steps, setSteps] = useState("");

  const summary = useMemo(() => goalSummary(goals, today), [goals, today]);
  const visible = useMemo(
    () => sortGoals(goals).filter((goal) => filter === "all" || goal.status === filter),
    [goals, filter]
  );
  const listText = useMemo(() => goalsToText(goals, today), [goals, today]);

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setGoals((current) =>
      addGoal(current, {
        title,
        why,
        targetDate,
        steps: steps
          .split("\n")
          .map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
          .filter(Boolean),
      })
    );
    setTitle("");
    setWhy("");
    setTargetDate("");
    setSteps("");
  }

  return (
    <ToolPanel>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active goals" value={summary.active} />
        <Stat label="Done" value={summary.done} />
        <Stat label="Overdue" value={summary.overdue} />
        <Stat label="Average progress" value={`${summary.averageProgress}%`} />
      </div>

      <form onSubmit={handleAdd} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
        <p className="text-sm font-semibold text-slate-900">Add a goal</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            label="Goal title"
            value={title}
            maxLength={120}
            placeholder="e.g. Run a 10k"
            onChange={(event) => setTitle(event.target.value)}
          />
          <Input
            label="Target date (optional)"
            type="date"
            value={targetDate}
            onChange={(event) => setTargetDate(event.target.value)}
          />
          <div className="sm:col-span-2">
            <Input
              label="Why it matters (optional)"
              value={why}
              maxLength={200}
              placeholder="e.g. Raise money for a local charity"
              onChange={(event) => setWhy(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <TextArea
              label="Steps (one per line, optional)"
              rows={2}
              value={steps}
              placeholder={"Pick a training plan\nRun three times a week\nFinish a test 5k"}
              onChange={(event) => setSteps(event.target.value)}
            />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button type="submit" className="btn-primary" disabled={!title.trim()}>
            <Plus className="h-4 w-4" /> Add goal
          </button>
        </div>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Show goals"
          value={filter}
          onChange={(value) =>
            setFilter(value === "active" || value === "done" || value === "paused" ? value : "all")
          }
          options={[
            { value: "all", label: `All (${summary.total})` },
            { value: "active", label: `Active (${summary.active})` },
            { value: "paused", label: `Paused (${summary.paused})` },
            { value: "done", label: `Done (${summary.done})` },
          ]}
        />
        <CopyButton value={listText} label="Copy goals" />
      </div>

      <div className="mt-4 space-y-3">
        {visible.length === 0 && (
          <EmptyNote>
            {summary.total === 0
              ? "No goals yet. Add your first goal above."
              : "No goals match this view."}
          </EmptyNote>
        )}
        {visible.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            today={today}
            onStatusChange={(status) => setGoals((current) => setGoalStatus(current, goal.id, status))}
            onToggleStep={(stepId) => setGoals((current) => toggleGoalStep(current, goal.id, stepId))}
            onAddStep={(stepTitle) => setGoals((current) => addGoalStep(current, goal.id, stepTitle))}
            onRemoveStep={(stepId) => setGoals((current) => removeGoalStep(current, goal.id, stepId))}
            onRemove={() => setGoals((current) => removeGoal(current, goal.id))}
          />
        ))}
      </div>

      <Hint>Your goals are saved in this browser only. Progress comes from the steps you tick.</Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Priority Matrix                                                     */
/* ------------------------------------------------------------------ */

export function PriorityMatrix() {
  const [tasks, setTasks] = useSuiteList(PRODUCTIVITY_KEYS.matrix, parseMatrixTasks, sampleMatrixTasks);
  const [title, setTitle] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [important, setImportant] = useState(true);

  const counts = useMemo(() => matrixCounts(tasks), [tasks]);
  const listText = useMemo(() => matrixToText(tasks), [tasks]);
  const previewQuadrant = quadrantForTask({ urgent, important });

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setTasks((current) => addMatrixTask(current, title, urgent, important));
    setTitle("");
  }

  return (
    <ToolPanel>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {MATRIX_QUADRANTS.map((quadrant) => (
          <Stat key={quadrant.id} label={quadrant.title} value={counts[quadrant.id]} />
        ))}
      </div>
      <p className="mt-2 text-[12px] text-slate-500">
        {counts.open} open · {counts.done} done
      </p>

      <form onSubmit={handleAdd} className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Input
            label="Task"
            value={title}
            maxLength={140}
            placeholder="What needs to be done?"
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-4 pb-1">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={urgent}
                onChange={(event) => setUrgent(event.target.checked)}
                className="h-4 w-4 accent-rose-600"
              />
              Urgent
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={important}
                onChange={(event) => setImportant(event.target.checked)}
                className="h-4 w-4 accent-rose-600"
              />
              Important
            </label>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-slate-600">
            This task will go to{" "}
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${QUADRANT_BADGE[previewQuadrant]}`}
            >
              {matrixQuadrantTitle(previewQuadrant)}
            </span>
          </p>
          <button type="submit" className="btn-primary" disabled={!title.trim()}>
            <Plus className="h-4 w-4" /> Add task
          </button>
        </div>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800">Your four boxes</p>
        <CopyButton value={listText} label="Copy matrix" />
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {MATRIX_QUADRANTS.map((quadrant) => {
          const items = matrixQuadrantTasks(tasks, quadrant.id);
          return (
            <section
              key={quadrant.id}
              aria-label={`Matrix box: ${quadrant.title}`}
              className={`rounded-2xl border p-3.5 ${QUADRANT_BOX[quadrant.id]}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">{quadrant.title}</h3>
                  <p className="text-[12px] text-slate-600">
                    {quadrant.rule}. {quadrant.hint}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${QUADRANT_BADGE[quadrant.id]}`}
                >
                  {counts[quadrant.id]} open
                </span>
              </div>

              {items.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-slate-300/80 bg-white/60 px-3 py-4 text-center text-[12px] text-slate-500">
                  No tasks in this box.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {items.map((task) => (
                    <li key={task.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs">
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => setTasks((current) => toggleMatrixDone(current, task.id))}
                          aria-pressed={task.done}
                          aria-label={task.done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
                            task.done
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-300 bg-white text-transparent hover:border-rose-300"
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <span
                          className={`min-w-0 flex-1 break-words text-sm ${
                            task.done ? "text-slate-400 line-through" : "font-medium text-slate-800"
                          }`}
                        >
                          {task.title}
                        </span>
                        <RemoveIconButton
                          label={`Delete task "${task.title}"`}
                          onClick={() => setTasks((current) => removeMatrixTask(current, task.id))}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5 pl-8">
                        <button
                          type="button"
                          aria-pressed={task.urgent}
                          aria-label={`Urgent: ${task.title}`}
                          onClick={() =>
                            setTasks((current) => updateMatrixTask(current, task.id, { urgent: !task.urgent }))
                          }
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                            task.urgent
                              ? "border-rose-200 bg-rose-100 text-rose-700"
                              : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          Urgent
                        </button>
                        <button
                          type="button"
                          aria-pressed={task.important}
                          aria-label={`Important: ${task.title}`}
                          onClick={() =>
                            setTasks((current) =>
                              updateMatrixTask(current, task.id, { important: !task.important })
                            )
                          }
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                            task.important
                              ? "border-indigo-200 bg-indigo-100 text-indigo-700"
                              : "border-slate-200 bg-white text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          Important
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <Hint>
        Urgent means it needs action soon. Important means it moves you toward a goal. Your tasks are saved in
        this browser only. Use the Urgent and Important buttons on a task to move it to another box.
      </Hint>
    </ToolPanel>
  );
}
