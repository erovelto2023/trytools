import test from "node:test";
import assert from "node:assert/strict";
import {
  GOAL_STATUSES,
  MATRIX_QUADRANTS,
  MATRIX_QUADRANT_ORDER,
  MAX_ENTRY_MINUTES,
  MAX_GOAL_STEPS,
  MAX_GOALS,
  MAX_MATRIX_TASKS,
  MAX_TIME_BLOCKS,
  MAX_TIME_ENTRIES,
  PRODUCTIVITY_KEYS,
  TIME_CATEGORIES,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
  addDaysIso,
  addGoal,
  addGoalStep,
  addMatrixTask,
  addTimeBlock,
  addTimeEntry,
  blockDuration,
  blocksForDay,
  buildDashboard,
  dashboardToText,
  daysBetweenIso,
  entriesInWeek,
  findBlockConflicts,
  formatClockMinutes,
  formatDateLong,
  formatDateShort,
  formatDayMonth,
  formatDuration,
  formatStopwatch,
  formatWeekRange,
  goalDeadline,
  goalProgress,
  goalSummary,
  goalsToText,
  isIsoDate,
  localDateIso,
  matrixCounts,
  matrixQuadrantTasks,
  matrixQuadrantTitle,
  matrixToText,
  orderedOpenMatrixTasks,
  parseClock,
  parseGoals,
  parseMatrixTasks,
  parseStoredDailyPlan,
  parseStoredDailyPlans,
  parseStoredHabits,
  parseStoredTodos,
  parseTimeBlocks,
  parseTimeCategory,
  parseTimeEntries,
  quadrantForTask,
  removeGoal,
  removeGoalStep,
  removeMatrixTask,
  removeTimeBlock,
  removeTimeEntry,
  sampleGoals,
  sampleMatrixTasks,
  sampleTimeBlocks,
  sampleTimeEntries,
  sanitizeGoal,
  sanitizeMatrixTask,
  sanitizeTimeBlock,
  sanitizeTimeEntry,
  setGoalStatus,
  sortGoals,
  sortTimeBlocks,
  timeBlockStats,
  timeBlocksToText,
  timeCategoryColor,
  timeCategoryLabel,
  toggleGoalStep,
  toggleMatrixDone,
  toggleTimeBlockDone,
  updateGoal,
  updateMatrixTask,
  validateTimeBlock,
  weekAudit,
  weekAuditTips,
  weekAuditToText,
  weekdayIndex,
  weekDatesIso,
  weekStartIso,
} from "../src/lib/productivity-suite.ts";

/* ------------------------------------------------------------------ */
/* Shared helpers, dates and clocks                                    */
/* ------------------------------------------------------------------ */

test("storage keys point at the new and existing browser keys", () => {
  assert.deepEqual(PRODUCTIVITY_KEYS, {
    todos: "trytools-todo-list",
    dailyPlan: "trytools-daily-planner",
    habits: "trytools-daily-habits",
    goals: "trytools-goals",
    matrix: "trytools-priority-matrix",
    timeEntries: "trytools-time-entries",
    timeBlocks: "trytools-time-blocks",
  });
});

test("localDateIso uses the local calendar date", () => {
  assert.equal(localDateIso(new Date(2026, 11, 24, 23, 30)), "2026-12-24");
  assert.equal(localDateIso(new Date(2027, 0, 5, 0, 5)), "2027-01-05");
});

test("isIsoDate accepts real dates and rejects bad ones", () => {
  assert.equal(isIsoDate("2026-12-24"), true);
  assert.equal(isIsoDate("2028-02-29"), true);
  assert.equal(isIsoDate("2026-02-29"), false);
  assert.equal(isIsoDate("2026-13-01"), false);
  assert.equal(isIsoDate("2026-12-32"), false);
  assert.equal(isIsoDate("24-12-2026"), false);
  assert.equal(isIsoDate(""), false);
});

test("week helpers find the Monday to Sunday week", () => {
  // 24 December 2026 is a Thursday.
  assert.equal(weekdayIndex("2026-12-24"), 3);
  assert.equal(weekdayIndex("2026-12-21"), 0);
  assert.equal(weekdayIndex("2026-12-27"), 6);
  assert.equal(weekStartIso("2026-12-24"), "2026-12-21");
  assert.equal(weekStartIso("2026-12-27"), "2026-12-21");
  assert.equal(weekStartIso("2027-01-01"), "2026-12-28");
  assert.equal(weekStartIso("not-a-date"), "");
  assert.deepEqual(weekDatesIso("2026-12-24"), [
    "2026-12-21",
    "2026-12-22",
    "2026-12-23",
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
    "2026-12-27",
  ]);
  assert.deepEqual(weekDatesIso(""), []);
});

test("date arithmetic crosses months and years", () => {
  assert.equal(addDaysIso("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysIso("2026-03-01", -1), "2026-02-28");
  assert.equal(addDaysIso("2026-12-24", 45), "2027-02-07");
  assert.equal(addDaysIso("bad", 1), "");
  assert.equal(daysBetweenIso("2026-12-24", "2026-12-31"), 7);
  assert.equal(daysBetweenIso("2026-12-24", "2026-12-22"), -2);
  assert.equal(daysBetweenIso("bad", "2026-12-22"), 0);
});

test("date labels are plain English and fixed", () => {
  assert.equal(formatDateLong("2026-12-24"), "Thursday 24 December 2026");
  assert.equal(formatDateLong("bad"), "");
  assert.equal(formatDateShort("2026-12-24"), "24 Dec");
  assert.equal(formatDayMonth("2026-12-21"), "Mon 21 Dec");
  assert.equal(formatWeekRange("2026-12-24"), "Mon 21 Dec – Sun 27 Dec");
  assert.equal(formatWeekRange("2027-01-01"), "Mon 28 Dec – Sun 3 Jan");
  assert.equal(formatWeekRange("bad"), "");
  assert.equal(WEEKDAY_NAMES.length, 7);
  assert.equal(WEEKDAY_SHORT.length, 7);
});

test("clock helpers parse, format and clamp times", () => {
  assert.equal(parseClock("09:30"), 570);
  assert.equal(parseClock("9:05"), 545);
  assert.equal(parseClock(" 23:59 "), 1439);
  assert.equal(parseClock("24:00"), null);
  assert.equal(parseClock("12:60"), null);
  assert.equal(parseClock("noon"), null);
  assert.equal(formatClockMinutes(570), "09:30");
  assert.equal(formatClockMinutes(0), "00:00");
  assert.equal(formatClockMinutes(1440), "23:59");
  assert.equal(formatStopwatch(0), "0:00");
  assert.equal(formatStopwatch(65), "1:05");
  assert.equal(formatStopwatch(3665), "1:01:05");
  assert.equal(formatStopwatch(-5), "0:00");
});

/* ------------------------------------------------------------------ */
/* Goal Tracker                                                        */
/* ------------------------------------------------------------------ */

test("sampleGoals gives three dated starter goals from today", () => {
  const goals = sampleGoals("2026-12-24");
  assert.equal(goals.length, 3);
  assert.deepEqual(
    goals.map((goal) => goal.id),
    ["g1", "g2", "g3"]
  );
  assert.equal(goals[0].targetDate, "2026-12-29");
  assert.equal(goals[1].targetDate, "2027-01-14");
  assert.equal(goals[2].targetDate, "2027-02-07");
  assert.deepEqual(goalProgress(goals[0]), { total: 3, done: 1, percent: 33 });
  assert.equal(goalProgress(goals[1]).percent, 0);
  for (const goal of goals) {
    assert.equal(goal.status, "active");
    assert.ok(goal.title.length > 5);
    assert.ok(goal.steps.length >= 2);
  }
});

test("addGoal cleans fields, builds steps and ignores a blank title", () => {
  const goals = addGoal(
    [],
    {
      title: "  Learn Spanish  ",
      why: "  Travel with ease.  ",
      targetDate: "2026-12-31",
      steps: ["  Buy a book ", "", "   ", "Practise 10 min"],
    },
    "gx",
    "2026-12-24"
  );
  assert.equal(goals.length, 1);
  assert.deepEqual(goals[0], {
    id: "gx",
    title: "Learn Spanish",
    why: "Travel with ease.",
    targetDate: "2026-12-31",
    status: "active",
    steps: [
      { id: "gx-s1", title: "Buy a book", done: false },
      { id: "gx-s2", title: "Practise 10 min", done: false },
    ],
    createdAt: "2026-12-24",
  });
  assert.deepEqual(addGoal([], { title: "   " }), []);
  const badDate = addGoal([], { title: "No date goal", targetDate: "2026-02-30" }, "g2", "bad");
  assert.equal(badDate[0].targetDate, "");
  assert.equal(isIsoDate(badDate[0].createdAt), true);
  const many = addGoal([], { title: "Many steps", steps: new Array(30).fill("step") }, "g3", "2026-12-24");
  assert.equal(many[0].steps.length, MAX_GOAL_STEPS);
});

test("addGoal stops at the goal limit", () => {
  let goals = [];
  for (let index = 0; index < MAX_GOALS; index += 1) {
    goals = addGoal(goals, { title: `Goal ${index + 1}` }, `g-${index}`, "2026-12-24");
  }
  assert.equal(goals.length, MAX_GOALS);
  assert.equal(addGoal(goals, { title: "One too many" }, "g-extra", "2026-12-24").length, MAX_GOALS);
});

test("goalProgress uses steps, and a done goal with no steps is complete", () => {
  const goal = {
    id: "g",
    title: "Test",
    why: "",
    targetDate: "",
    status: "active",
    steps: [
      { id: "s1", title: "One", done: true },
      { id: "s2", title: "Two", done: false },
      { id: "s3", title: "Three", done: true },
    ],
    createdAt: "2026-12-24",
  };
  assert.deepEqual(goalProgress(goal), { total: 3, done: 2, percent: 67 });
  assert.deepEqual(goalProgress({ ...goal, steps: [] }), { total: 0, done: 0, percent: 0 });
  assert.deepEqual(goalProgress({ ...goal, steps: [], status: "done" }), { total: 0, done: 0, percent: 100 });
});

test("goalDeadline gives clear labels for each case", () => {
  const base = {
    id: "g",
    title: "Test",
    why: "",
    targetDate: "2026-12-30",
    status: "active",
    steps: [],
    createdAt: "2026-12-24",
  };
  const today = "2026-12-24";
  assert.deepEqual(goalDeadline({ ...base, status: "done" }, today), { daysLeft: null, label: "Done", tone: "done" });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "" }, today), {
    daysLeft: null,
    label: "No target date",
    tone: "none",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "", status: "paused" }, today), {
    daysLeft: null,
    label: "Paused",
    tone: "none",
  });
  assert.deepEqual(goalDeadline({ ...base, status: "paused" }, today), {
    daysLeft: 6,
    label: "Paused · 30 Dec",
    tone: "none",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "2026-12-22" }, today), {
    daysLeft: -2,
    label: "Overdue by 2 days",
    tone: "overdue",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "2026-12-23" }, today), {
    daysLeft: -1,
    label: "Overdue by 1 day",
    tone: "overdue",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "2026-12-24" }, today), {
    daysLeft: 0,
    label: "Due today",
    tone: "soon",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "2026-12-25" }, today), {
    daysLeft: 1,
    label: "1 day left",
    tone: "soon",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "2026-12-31" }, today), {
    daysLeft: 7,
    label: "7 days left",
    tone: "soon",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "2027-01-01" }, today), {
    daysLeft: 8,
    label: "8 days left",
    tone: "later",
  });
  assert.deepEqual(goalDeadline({ ...base, targetDate: "bad" }, today), {
    daysLeft: null,
    label: "No target date",
    tone: "none",
  });
});

test("sortGoals puts active dated goals first, then paused, then done", () => {
  const goal = (id, status, targetDate) => ({
    id,
    title: id,
    why: "",
    targetDate,
    status,
    steps: [],
    createdAt: "2026-12-24",
  });
  const goals = [
    goal("done", "done", "2026-12-25"),
    goal("active-later", "active", "2027-02-01"),
    goal("paused", "paused", "2026-12-26"),
    goal("active-none", "active", ""),
    goal("active-early", "active", "2026-12-28"),
    goal("active-early-2", "active", "2026-12-28"),
  ];
  assert.deepEqual(
    sortGoals(goals).map((item) => item.id),
    ["active-early", "active-early-2", "active-later", "active-none", "paused", "done"]
  );
});

test("goalSummary counts active, overdue, due-soon, paused and done", () => {
  const goal = (id, status, targetDate, doneSteps, totalSteps) => ({
    id,
    title: id,
    why: "",
    targetDate,
    status,
    steps: Array.from({ length: totalSteps }, (_, index) => ({
      id: `s${index}`,
      title: "Step",
      done: index < doneSteps,
    })),
    createdAt: "2026-12-24",
  });
  const summary = goalSummary(
    [
      goal("overdue", "active", "2026-12-22", 1, 2),
      goal("soon", "active", "2026-12-26", 0, 4),
      goal("later", "active", "", 2, 2),
      goal("done", "done", "2026-12-20", 0, 0),
      goal("paused", "paused", "2026-12-25", 1, 3),
    ],
    "2026-12-24"
  );
  assert.deepEqual(summary, {
    total: 5,
    active: 3,
    done: 1,
    paused: 1,
    overdue: 1,
    dueSoon: 1,
    averageProgress: 50,
  });
  assert.deepEqual(goalSummary([], "2026-12-24"), {
    total: 0,
    active: 0,
    done: 0,
    paused: 0,
    overdue: 0,
    dueSoon: 0,
    averageProgress: 0,
  });
});

test("goal status, steps and removal updates work", () => {
  let goals = sampleGoals("2026-12-24");
  goals = setGoalStatus(goals, "g2", "paused");
  assert.equal(goals.find((goal) => goal.id === "g2").status, "paused");
  goals = setGoalStatus(goals, "g2", "active");
  assert.equal(goals.find((goal) => goal.id === "g2").status, "active");

  goals = updateGoal(goals, "g3", { title: "Read two books", targetDate: "2027-03-01" });
  assert.equal(goals.find((goal) => goal.id === "g3").title, "Read two books");
  assert.equal(goals.find((goal) => goal.id === "g3").targetDate, "2027-03-01");
  goals = updateGoal(goals, "g3", { title: "   " });
  assert.equal(goals.find((goal) => goal.id === "g3").title, "Read two books");

  goals = toggleGoalStep(goals, "g3", "g3-s1");
  assert.equal(goals.find((goal) => goal.id === "g3").steps[0].done, true);
  assert.equal(goalProgress(goals.find((goal) => goal.id === "g3")).percent, 50);
  goals = toggleGoalStep(goals, "g3", "g3-s1");
  assert.equal(goals.find((goal) => goal.id === "g3").steps[0].done, false);

  goals = addGoalStep(goals, "g3", "  Write three notes ", "g3-s3");
  assert.equal(goals.find((goal) => goal.id === "g3").steps.at(-1).title, "Write three notes");
  assert.equal(addGoalStep(goals, "g3", "   ").find((goal) => goal.id === "g3").steps.length, 3);
  assert.equal(addGoalStep(goals, "missing", "Step").find((goal) => goal.id === "g3").steps.length, 3);

  goals = removeGoalStep(goals, "g3", "g3-s3");
  assert.equal(goals.find((goal) => goal.id === "g3").steps.length, 2);
  goals = removeGoal(goals, "g1");
  assert.deepEqual(
    goals.map((goal) => goal.id),
    ["g2", "g3"]
  );
  assert.equal(GOAL_STATUSES.length, 3);
});

test("parseGoals drops bad data and fills missing ids", () => {
  assert.deepEqual(parseGoals(null), []);
  assert.deepEqual(parseGoals("not json"), []);
  assert.deepEqual(parseGoals('{"title":"object"}'), []);
  const parsed = parseGoals(
    JSON.stringify([
      null,
      "text",
      { title: "  ", status: "active" },
      {
        id: "",
        title: "  Run a 10k ",
        why: "  For charity ",
        targetDate: "2027-05-01",
        status: "weird",
        steps: [{ title: " Find a plan ", done: true }, { title: "" }, null],
        createdAt: "2026-12-24",
        extra: "drop me",
      },
      { title: "Done goal", status: "done", targetDate: "2027-01-01" },
      { title: "Paused goal", status: "paused", targetDate: "bad", steps: new Array(25).fill({ title: "x" }) },
    ])
  );
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].id, "goal-1");
  assert.equal(parsed[0].title, "Run a 10k");
  assert.equal(parsed[0].why, "For charity");
  assert.equal(parsed[0].status, "active");
  assert.deepEqual(parsed[0].steps, [{ id: "step-1", title: "Find a plan", done: true }]);
  assert.equal("extra" in parsed[0], false);
  assert.equal(parsed[1].id, "goal-2");
  assert.equal(parsed[1].status, "done");
  assert.equal(parsed[2].status, "paused");
  assert.equal(parsed[2].targetDate, "");
  assert.equal(parsed[2].steps.length, MAX_GOAL_STEPS);
  assert.equal(sanitizeGoal(null).title, "");
});

test("parseGoals stops at the goal limit", () => {
  const raw = JSON.stringify(Array.from({ length: MAX_GOALS + 5 }, (_, index) => ({ title: `Goal ${index}` })));
  assert.equal(parseGoals(raw).length, MAX_GOALS);
});

test("goalsToText lists goals, deadlines, progress and steps", () => {
  assert.equal(goalsToText([], "2026-12-24"), "");
  const text = goalsToText(sampleGoals("2026-12-24"), "2026-12-24");
  assert.match(text, /^Goals/);
  assert.match(text, /Finish the quarterly report \(29 Dec · 5 days left · 33%\)/);
  assert.match(text, /Why: Share the numbers with the team before the review\./);
  assert.match(text, /\[x\] Collect the numbers/);
  assert.match(text, /\[ \] Write the summary/);
});

/* ------------------------------------------------------------------ */
/* Priority Matrix                                                     */
/* ------------------------------------------------------------------ */

test("quadrantForTask maps urgency and importance to the four boxes", () => {
  assert.deepEqual(
    MATRIX_QUADRANTS.map((quadrant) => quadrant.id),
    ["do", "schedule", "delegate", "drop"]
  );
  assert.deepEqual(MATRIX_QUADRANT_ORDER, ["do", "schedule", "delegate", "drop"]);
  assert.equal(quadrantForTask({ urgent: true, important: true }), "do");
  assert.equal(quadrantForTask({ urgent: false, important: true }), "schedule");
  assert.equal(quadrantForTask({ urgent: true, important: false }), "delegate");
  assert.equal(quadrantForTask({ urgent: false, important: false }), "drop");
  assert.equal(matrixQuadrantTitle("schedule"), "Schedule");
});

test("sampleMatrixTasks has one task in each box", () => {
  const tasks = sampleMatrixTasks();
  assert.equal(tasks.length, 4);
  assert.deepEqual(matrixCounts(tasks), { do: 1, schedule: 1, delegate: 1, drop: 1, open: 4, done: 0 });
});

test("matrix tasks add, move, finish and remove", () => {
  let tasks = sampleMatrixTasks();
  tasks = addMatrixTask(tasks, "  Call the bank  ", true, true, "mx-new");
  assert.equal(tasks.at(-1).id, "mx-new");
  assert.equal(tasks.at(-1).title, "Call the bank");
  assert.equal(quadrantForTask(tasks.at(-1)), "do");
  assert.equal(matrixCounts(tasks).do, 2);
  assert.deepEqual(addMatrixTask(tasks, "   "), tasks);

  tasks = updateMatrixTask(tasks, "mx-new", { urgent: false });
  assert.equal(quadrantForTask(tasks.find((task) => task.id === "mx-new")), "schedule");
  assert.equal(matrixCounts(tasks).do, 1);
  assert.equal(matrixCounts(tasks).schedule, 2);

  tasks = updateMatrixTask(tasks, "mx-new", { title: "   " });
  assert.equal(tasks.find((task) => task.id === "mx-new").title, "Call the bank");

  tasks = toggleMatrixDone(tasks, "mx-new");
  assert.equal(tasks.find((task) => task.id === "mx-new").done, true);
  const counts = matrixCounts(tasks);
  assert.equal(counts.schedule, 1);
  assert.equal(counts.open, 4);
  assert.equal(counts.done, 1);

  tasks = removeMatrixTask(tasks, "mx-new");
  assert.equal(tasks.some((task) => task.id === "mx-new"), false);
  assert.equal(matrixCounts(tasks).done, 0);
});

test("matrix groups and ordering keep open tasks first", () => {
  const tasks = [
    { id: "a", title: "Done do task", urgent: true, important: true, done: true },
    { id: "b", title: "Do one", urgent: true, important: true, done: false },
    { id: "c", title: "Drop one", urgent: false, important: false, done: false },
    { id: "d", title: "Schedule one", urgent: false, important: true, done: false },
    { id: "e", title: "Do two", urgent: true, important: true, done: false },
    { id: "f", title: "Delegate one", urgent: true, important: false, done: false },
  ];
  assert.deepEqual(
    matrixQuadrantTasks(tasks, "do").map((task) => task.id),
    ["b", "e", "a"]
  );
  assert.deepEqual(
    orderedOpenMatrixTasks(tasks, 3).map((task) => task.id),
    ["b", "e", "d"]
  );
  assert.deepEqual(
    orderedOpenMatrixTasks(tasks, 10).map((task) => task.id),
    ["b", "e", "d", "f", "c"]
  );
  assert.deepEqual(orderedOpenMatrixTasks(tasks, 0), []);
});

test("matrixToText prints all four boxes", () => {
  const text = matrixToText(sampleMatrixTasks());
  assert.match(text, /^Priority matrix/);
  assert.match(text, /Do now \(Urgent and important\)/);
  assert.match(text, /Schedule \(Important, not urgent\)/);
  assert.match(text, /Delegate \(Urgent, not important\)/);
  assert.match(text, /Drop or delay \(Not urgent, not important\)/);
  assert.match(text, /- \[ \] Send the client report/);
  const empty = matrixToText([]);
  assert.equal((empty.match(/\(none\)/g) || []).length, 4);
});

test("parseMatrixTasks sanitizes saved tasks", () => {
  assert.deepEqual(parseMatrixTasks(null), []);
  assert.deepEqual(parseMatrixTasks("nope"), []);
  assert.deepEqual(parseMatrixTasks("[]"), []);
  const parsed = parseMatrixTasks(
    JSON.stringify([
      "text",
      { title: "   ", urgent: true },
      { title: "  Task A ", urgent: true, important: 1, done: "yes" },
      { id: "mx9", title: "Task B", urgent: false, important: true, done: true, extra: 1 },
    ])
  );
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], { id: "task-1", title: "Task A", urgent: true, important: false, done: false });
  assert.deepEqual(parsed[1], { id: "mx9", title: "Task B", urgent: false, important: true, done: true });
  assert.equal(sanitizeMatrixTask(null).title, "");
  const many = JSON.stringify(Array.from({ length: MAX_MATRIX_TASKS + 5 }, (_, index) => ({ title: `Task ${index}` })));
  assert.equal(parseMatrixTasks(many).length, MAX_MATRIX_TASKS);
});

/* ------------------------------------------------------------------ */
/* Time Tracker and Weekly Time Audit                                  */
/* ------------------------------------------------------------------ */

test("time categories have labels, colors and a safe fallback", () => {
  assert.equal(TIME_CATEGORIES.length, 7);
  assert.deepEqual(
    TIME_CATEGORIES.map((category) => category.id),
    ["deep", "meetings", "admin", "planning", "learning", "break", "other"]
  );
  for (const category of TIME_CATEGORIES) {
    assert.ok(category.label.length > 2);
    assert.match(category.color, /^#[0-9a-f]{6}$/);
  }
  assert.equal(parseTimeCategory("meetings"), "meetings");
  assert.equal(parseTimeCategory("unknown"), "other");
  assert.equal(parseTimeCategory(null), "other");
  assert.equal(timeCategoryLabel("deep"), "Deep work");
  assert.equal(timeCategoryColor("meetings"), "#0ea5e9");
});

test("formatDuration and formatStopwatch read like clocks", () => {
  assert.equal(formatDuration(0), "0 min");
  assert.equal(formatDuration(45), "45 min");
  assert.equal(formatDuration(60), "1 h");
  assert.equal(formatDuration(125), "2 h 5 min");
  assert.equal(formatDuration(600), "10 h");
  assert.equal(formatDuration("bad"), "0 min");
  assert.equal(formatStopwatch(65), "1:05");
  assert.equal(formatStopwatch(3665), "1:01:05");
});

test("addTimeEntry cleans entries and clamps minutes", () => {
  let entries = [];
  entries = addTimeEntry(entries, { date: "2026-12-24", label: "  Write report ", category: "deep", minutes: 50 }, "e1");
  assert.deepEqual(entries, [
    { id: "e1", date: "2026-12-24", label: "Write report", category: "deep", minutes: 50 },
  ]);
  entries = addTimeEntry(entries, { date: "2026-12-24", minutes: 12.6, category: "mystery" }, "e2");
  assert.deepEqual(entries[1], { id: "e2", date: "2026-12-24", label: "Untitled", category: "other", minutes: 13 });
  entries = addTimeEntry(entries, { date: "2026-12-24", label: "Long", category: "deep", minutes: 5000 }, "e3");
  assert.equal(entries[2].minutes, MAX_ENTRY_MINUTES);
  const before = entries;
  assert.deepEqual(addTimeEntry(entries, { date: "bad", minutes: 30 }, "e4"), before);
  assert.deepEqual(addTimeEntry(entries, { date: "2026-12-24", minutes: 0 }, "e5"), before);
  assert.deepEqual(addTimeEntry(entries, { date: "2026-12-24", minutes: -10 }, "e6"), before);
  assert.equal(removeTimeEntry(entries, "e1").length, 2);
  assert.equal(sanitizeTimeEntry(null), null);
});

test("sampleTimeEntries fills the week that holds today", () => {
  const entries = sampleTimeEntries("2026-12-24");
  assert.equal(entries.length, 7);
  for (const entry of entries) {
    assert.ok(entry.date >= "2026-12-21" && entry.date <= "2026-12-27");
  }
  const audit = weekAudit(entries, "2026-12-24");
  assert.equal(audit.totalMinutes, 385);
  assert.equal(audit.trackedDays, 5);
  assert.equal(audit.dailyAverage, 77);
  assert.equal(audit.topCategory.id, "deep");
  assert.equal(audit.topCategory.minutes, 165);
  assert.equal(audit.topCategory.share, 43);
  assert.equal(audit.byCategory[1].id, "meetings");
  assert.equal(audit.byCategory[1].share, 27);
  assert.equal(audit.busiestDay.date, "2026-12-21");
  assert.equal(audit.busiestDay.weekday, "Mon");
  assert.equal(audit.busiestDay.minutes, 120);
});

test("weekAudit only counts Monday to Sunday of the chosen week", () => {
  const entries = [
    { id: "a", date: "2026-12-21", label: "Deep", category: "deep", minutes: 120 },
    { id: "b", date: "2026-12-21", label: "Call", category: "meetings", minutes: 60 },
    { id: "c", date: "2026-12-22", label: "Email", category: "admin", minutes: 30 },
    { id: "d", date: "2026-12-28", label: "Next week", category: "deep", minutes: 600 },
    { id: "e", date: "2026-12-20", label: "Last week", category: "meetings", minutes: 60 },
  ];
  const audit = weekAudit(entries, "2026-12-24");
  assert.equal(audit.weekStart, "2026-12-21");
  assert.equal(audit.weekEnd, "2026-12-27");
  assert.equal(audit.totalMinutes, 210);
  assert.equal(audit.trackedDays, 2);
  assert.equal(audit.dailyAverage, 105);
  assert.deepEqual(
    audit.byCategory.map((category) => [category.id, category.minutes, category.share]),
    [
      ["deep", 120, 57],
      ["meetings", 60, 29],
      ["admin", 30, 14],
    ]
  );
  assert.equal(audit.byCategory[0].label, "Deep work");
  assert.equal(audit.byCategory[0].color, "#4f46e5");
  assert.equal(audit.topCategory.id, "deep");
  assert.equal(audit.busiestDay.date, "2026-12-21");
  assert.equal(audit.busiestDay.minutes, 180);
  assert.deepEqual(
    audit.byDay.map((day) => day.minutes),
    [180, 30, 0, 0, 0, 0, 0]
  );
  assert.equal(audit.byDay[0].weekday, "Mon");
  assert.equal(audit.byDay[6].weekday, "Sun");

  const nextWeek = weekAudit(entries, "2026-12-28");
  assert.equal(nextWeek.totalMinutes, 600);
  assert.equal(nextWeek.trackedDays, 1);
  assert.equal(nextWeek.topCategory.id, "deep");
  assert.equal(nextWeek.topCategory.share, 100);
});

test("weekAudit handles empty weeks and bad anchor dates", () => {
  const empty = weekAudit([], "2026-12-24");
  assert.equal(empty.totalMinutes, 0);
  assert.equal(empty.trackedDays, 0);
  assert.equal(empty.dailyAverage, 0);
  assert.deepEqual(empty.byCategory, []);
  assert.equal(empty.byDay.length, 7);
  assert.equal(empty.topCategory, null);
  assert.equal(empty.busiestDay, null);

  const bad = weekAudit([], "bad");
  assert.equal(bad.weekStart, "");
  assert.equal(bad.totalMinutes, 0);
  assert.deepEqual(bad.byDay, []);
  assert.equal(bad.topCategory, null);
  assert.equal(bad.busiestDay, null);
});

test("entriesInWeek filters and sorts entries for the chosen week", () => {
  const entries = [
    { id: "3", date: "2026-12-23", label: "Late", category: "admin", minutes: 30 },
    { id: "1", date: "2026-12-21", label: "Early", category: "deep", minutes: 90 },
    { id: "2", date: "2026-12-21", label: "Second", category: "meetings", minutes: 30 },
    { id: "4", date: "2026-12-28", label: "Other week", category: "deep", minutes: 60 },
  ];
  assert.deepEqual(
    entriesInWeek(entries, "2026-12-24").map((entry) => entry.id),
    ["1", "2", "3"]
  );
  assert.deepEqual(entriesInWeek(entries, "bad"), []);
});

test("weekAuditTips follows fixed rules and keeps three tips at most", () => {
  const entry = (date, category, minutes) => ({ id: `${date}-${category}`, date, label: "x", category, minutes });
  const auditOf = (entries) => weekAudit(entries, "2026-12-24");

  const emptyTips = weekAuditTips(auditOf([]));
  assert.equal(emptyTips.length, 1);
  assert.match(emptyTips[0], /^No time logged this week/);

  const topTips = weekAuditTips(
    auditOf([entry("2026-12-21", "deep", 200), entry("2026-12-22", "deep", 200)])
  );
  assert.equal(topTips.length, 2);
  assert.match(topTips[0], /Deep work takes 100% of your tracked time this week/);
  assert.match(topTips[1], /You logged time on 2 of 7 days/);

  const meetingTips = weekAuditTips(
    auditOf([
      entry("2026-12-21", "deep", 80),
      entry("2026-12-22", "meetings", 60),
      entry("2026-12-23", "deep", 80),
      entry("2026-12-24", "meetings", 60),
      entry("2026-12-25", "other", 20),
    ])
  );
  assert.equal(meetingTips.length, 2);
  assert.match(meetingTips[0], /Deep work takes 53%/);
  assert.match(meetingTips[1], /Meetings take 40% of your tracked week/);

  const noDeepTips = weekAuditTips(
    auditOf([
      entry("2026-12-21", "admin", 60),
      entry("2026-12-22", "admin", 60),
      entry("2026-12-23", "admin", 60),
      entry("2026-12-24", "admin", 60),
      entry("2026-12-25", "admin", 60),
    ])
  );
  assert.equal(noDeepTips.length, 2);
  assert.match(noDeepTips[0], /Admin and email takes 100%/);
  assert.match(noDeepTips[1], /You did not track any deep work this week/);

  const lowDeepTips = weekAuditTips(
    auditOf([
      entry("2026-12-21", "admin", 50),
      entry("2026-12-22", "admin", 50),
      entry("2026-12-23", "admin", 50),
      entry("2026-12-24", "admin", 50),
      entry("2026-12-25", "admin", 50),
      entry("2026-12-26", "deep", 50),
    ])
  );
  assert.equal(lowDeepTips.length, 2);
  assert.match(lowDeepTips[1], /Deep work is 17% of your tracked week/);

  const balancedTips = weekAuditTips(
    auditOf([
      entry("2026-12-21", "deep", 60),
      entry("2026-12-22", "meetings", 30),
      entry("2026-12-22", "admin", 30),
      entry("2026-12-23", "planning", 40),
      entry("2026-12-24", "deep", 40),
      entry("2026-12-24", "learning", 40),
      entry("2026-12-25", "admin", 20),
      entry("2026-12-25", "learning", 40),
    ])
  );
  assert.equal(balancedTips.length, 1);
  assert.match(balancedTips[0], /spread across several areas/);

  const cappedTips = weekAuditTips(auditOf([entry("2026-12-21", "admin", 600)]));
  assert.equal(cappedTips.length, 3);
  assert.match(cappedTips[2], /1 of 7 days/);
});

test("weekAuditToText turns the audit into a readable copy", () => {
  const audit = weekAudit(sampleTimeEntries("2026-12-24"), "2026-12-24");
  const text = weekAuditToText(audit);
  assert.match(text, /^Weekly time audit \(Mon 21 Dec – Sun 27 Dec\)/);
  assert.match(text, /Total: 6 h 25 min · Logged on 5 of 7 days · Average on tracked days: 1 h 17 min/);
  assert.match(text, /- Deep work: 2 h 45 min \(43%\)/);
  assert.match(text, /- Mon 21 Dec: 2 h/);
  assert.match(text, /What the week shows:\n- Your week is spread across several areas\./);
  const empty = weekAuditToText(weekAudit([], "2026-12-24"));
  assert.match(empty, /- No entries/);
  assert.match(empty, /No time logged this week yet/);
});

test("parseTimeEntries drops bad entries and fills ids", () => {
  assert.deepEqual(parseTimeEntries(null), []);
  assert.deepEqual(parseTimeEntries("nope"), []);
  assert.deepEqual(parseTimeEntries("{}"), []);
  const parsed = parseTimeEntries(
    JSON.stringify([
      "text",
      { date: "bad", label: "Bad date", minutes: 30 },
      { date: "2026-12-24", label: "Zero", minutes: 0 },
      { title: "no minutes" },
      { date: "2026-12-24", label: "Good", category: "nope", minutes: "45.4", extra: true },
      { id: "t9", date: "2026-12-25", label: "  ", category: "break", minutes: 5 },
    ])
  );
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], { id: "time-1", date: "2026-12-24", label: "Good", category: "other", minutes: 45 });
  assert.deepEqual(parsed[1], { id: "t9", date: "2026-12-25", label: "Untitled", category: "break", minutes: 5 });
});

test("time entries stop at the entry limit", () => {
  const entry = { id: "x", date: "2026-12-24", label: "x", category: "deep", minutes: 10 };
  const full = new Array(MAX_TIME_ENTRIES).fill(entry);
  assert.equal(addTimeEntry(full, { date: "2026-12-24", minutes: 20 }, "new").length, MAX_TIME_ENTRIES);
  const raw = JSON.stringify(Array.from({ length: MAX_TIME_ENTRIES + 5 }, () => entry));
  assert.equal(parseTimeEntries(raw).length, MAX_TIME_ENTRIES);
});

/* ------------------------------------------------------------------ */
/* Time-Blocking Planner                                               */
/* ------------------------------------------------------------------ */

test("validateTimeBlock names the one thing to fix", () => {
  assert.equal(validateTimeBlock({ day: 0, start: "09:00", end: "10:00", title: "Deep work" }), "");
  assert.equal(validateTimeBlock({ day: 0, start: "9:00", end: "10:00", title: "Deep work" }), "");
  assert.equal(validateTimeBlock({ day: 0, start: "09:00", end: "10:00", title: "  " }), "Add a title for the block.");
  assert.equal(validateTimeBlock({ day: 7, start: "09:00", end: "10:00", title: "Deep work" }), "Pick a day from Monday to Sunday.");
  assert.equal(validateTimeBlock({ day: 1.5, start: "09:00", end: "10:00", title: "Deep work" }), "Pick a day from Monday to Sunday.");
  assert.equal(validateTimeBlock({ day: 0, start: "25:00", end: "10:00", title: "Deep work" }), "Add a start time and an end time.");
  assert.equal(validateTimeBlock({ day: 0, start: "09:00", end: "09:00", title: "Deep work" }), "The end time must be after the start time.");
  assert.equal(validateTimeBlock({ day: 0, start: "10:00", end: "09:00", title: "Deep work" }), "The end time must be after the start time.");
});

test("sanitizeTimeBlock normalizes a valid block and rejects bad ones", () => {
  assert.deepEqual(sanitizeTimeBlock({ id: "b1", day: 2, start: "9:05", end: "10:30", title: "  Deep work ", category: "deep", done: true }), {
    id: "b1",
    day: 2,
    start: "09:05",
    end: "10:30",
    title: "Deep work",
    category: "deep",
    done: true,
  });
  assert.equal(sanitizeTimeBlock({ day: 2, start: "10:00", end: "09:00", title: "Backwards" }), null);
  assert.equal(sanitizeTimeBlock({ day: 7, start: "09:00", end: "10:00", title: "Bad day" }), null);
  assert.equal(sanitizeTimeBlock({ day: 0, start: "09:00", end: "10:00", title: "  " }), null);
  assert.equal(sanitizeTimeBlock(null), null);
  const fallback = sanitizeTimeBlock({ day: 0, start: "09:00", end: "10:00", title: "Misc", category: "nope" });
  assert.equal(fallback.category, "other");
  assert.equal(fallback.done, false);
});

test("addTimeBlock, remove and toggle done keep a clean list", () => {
  let blocks = addTimeBlock([], { day: 1, start: "9:00", end: "10:00", title: " Write report ", category: "deep" }, "b1");
  assert.equal(blocks.length, 1);
  assert.deepEqual(blocks[0], {
    id: "b1",
    day: 1,
    start: "09:00",
    end: "10:00",
    title: "Write report",
    category: "deep",
    done: false,
  });
  const copy = blocks;
  assert.deepEqual(addTimeBlock(blocks, { day: 1, start: "10:00", end: "09:00", title: "Bad" }, "b2"), copy);
  assert.deepEqual(addTimeBlock(blocks, { day: 1, start: "10:00", end: "11:00", title: "  " }, "b3"), copy);
  blocks = toggleTimeBlockDone(blocks, "b1");
  assert.equal(blocks[0].done, true);
  blocks = toggleTimeBlockDone(blocks, "missing");
  assert.equal(blocks[0].done, true);
  assert.equal(addTimeBlock(blocks, { day: 0, start: "08:00", end: "08:30", title: "Plan day" }, "b4").at(-1).category, "other");
  assert.equal(removeTimeBlock(blocks, "b1").length, 0);
});

test("sortTimeBlocks and blocksForDay order by day, start and end", () => {
  const block = (id, day, start, end) => ({ id, day, start, end, title: id, category: "deep", done: false });
  const blocks = [
    block("sun", 6, "09:00", "10:00"),
    block("mon-late", 0, "11:00", "12:00"),
    block("tue", 1, "08:00", "09:00"),
    block("mon-early", 0, "09:00", "10:00"),
    block("mon-short", 0, "09:00", "09:30"),
    block("mon-same", 0, "09:00", "09:30"),
  ];
  assert.deepEqual(
    sortTimeBlocks(blocks).map((item) => item.id),
    ["mon-short", "mon-same", "mon-early", "mon-late", "tue", "sun"]
  );
  assert.deepEqual(
    blocksForDay(blocks, 0).map((item) => item.id),
    ["mon-short", "mon-same", "mon-early", "mon-late"]
  );
  assert.deepEqual(blocksForDay(blocks, 3), []);
  assert.equal(blockDuration(block("a", 0, "09:00", "10:30")), 90);
  assert.equal(blockDuration(block("a", 0, "10:00", "09:00")), 0);
});

test("findBlockConflicts finds overlapping pairs only", () => {
  const block = (id, day, start, end) => ({ id, day, start, end, title: id, category: "deep", done: false });
  assert.deepEqual(findBlockConflicts(sampleTimeBlocks()), []);
  assert.deepEqual(
    findBlockConflicts([
      block("a", 0, "09:00", "10:00"),
      block("b", 0, "10:00", "11:00"),
      block("c", 1, "09:30", "10:30"),
      block("d", 2, "10:30", "11:30"),
    ]),
    []
  );
  const conflicts = findBlockConflicts([
    block("a", 0, "09:00", "12:00"),
    block("b", 0, "10:00", "11:00"),
    block("c", 0, "11:00", "11:30"),
    block("d", 1, "10:00", "11:00"),
    block("e", 0, "11:30", "12:00"),
  ]);
  assert.deepEqual(conflicts, [
    { day: 0, firstId: "a", secondId: "b" },
    { day: 0, firstId: "a", secondId: "c" },
    { day: 0, firstId: "a", secondId: "e" },
  ]);
  assert.equal(findBlockConflicts([block("x", 2, "09:00", "10:00"), block("y", 2, "09:30", "09:45")]).length, 1);
});

test("timeBlockStats adds up the week and groups by day and area", () => {
  const blocks = [
    { id: "a", day: 0, start: "09:00", end: "10:30", title: "Deep", category: "deep", done: true },
    { id: "b", day: 0, start: "11:00", end: "11:30", title: "Plan", category: "planning", done: false },
    { id: "c", day: 1, start: "10:00", end: "11:00", title: "Call", category: "meetings", done: false },
    { id: "d", day: 1, start: "13:00", end: "14:00", title: "Deep 2", category: "deep", done: false },
  ];
  const stats = timeBlockStats(blocks);
  assert.equal(stats.total, 4);
  assert.equal(stats.done, 1);
  assert.equal(stats.minutes, 240);
  assert.deepEqual(stats.byDay, [120, 120, 0, 0, 0, 0, 0]);
  assert.deepEqual(
    stats.byCategory.map((category) => [category.id, category.minutes]),
    [
      ["deep", 150],
      ["meetings", 60],
      ["planning", 30],
    ]
  );
  assert.equal(stats.byCategory[0].label, "Deep work");
  assert.equal(stats.byCategory[0].color, "#4f46e5");
  assert.deepEqual(timeBlockStats([]), { total: 0, done: 0, minutes: 0, byDay: [0, 0, 0, 0, 0, 0, 0], byCategory: [] });
});

test("timeBlocksToText lists only days with blocks", () => {
  assert.equal(timeBlocksToText([]), "");
  const blocks = toggleTimeBlockDone(sampleTimeBlocks(), "tb1");
  const text = timeBlocksToText(blocks);
  assert.match(text, /^Weekly time-block plan/);
  assert.match(text, /Monday \(2 h\)/);
  assert.match(text, /\[x\] 09:00–10:30  Deep work: main project \(Deep work\)/);
  assert.match(text, /Friday \(1 h\)/);
  assert.equal(text.includes("Saturday"), false);
  assert.equal(text.includes("Sunday"), false);
});

test("sampleTimeBlocks is a valid week with no overlaps", () => {
  const blocks = sampleTimeBlocks();
  assert.equal(blocks.length, 7);
  for (const block of blocks) {
    assert.equal(validateTimeBlock(block), "");
    assert.ok(block.day >= 0 && block.day <= 5);
  }
  assert.deepEqual(findBlockConflicts(blocks), []);
  assert.equal(timeBlockStats(blocks).minutes, 390);
});

test("parseTimeBlocks sanitizes saved blocks and fills ids", () => {
  assert.deepEqual(parseTimeBlocks(null), []);
  assert.deepEqual(parseTimeBlocks("nope"), []);
  assert.deepEqual(parseTimeBlocks("[]"), []);
  const parsed = parseTimeBlocks(
    JSON.stringify([
      "text",
      { day: 0, start: "10:00", end: "09:00", title: "Bad" },
      { day: 7, start: "09:00", end: "10:00", title: "Bad day" },
      { day: 0, start: "9:00", end: "10:00", title: " Good ", category: "deep", done: 1, extra: true },
      { id: "tb9", day: 3, start: "14:00", end: "15:00", title: "Learn", category: "learning", done: true },
    ])
  );
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], {
    id: "block-1",
    day: 0,
    start: "09:00",
    end: "10:00",
    title: "Good",
    category: "deep",
    done: false,
  });
  assert.deepEqual(parsed[1], {
    id: "tb9",
    day: 3,
    start: "14:00",
    end: "15:00",
    title: "Learn",
    category: "learning",
    done: true,
  });
  const raw = JSON.stringify(
    Array.from({ length: MAX_TIME_BLOCKS + 5 }, () => ({ day: 0, start: "09:00", end: "10:00", title: "Block" }))
  );
  assert.equal(parseTimeBlocks(raw).length, MAX_TIME_BLOCKS);
});

/* ------------------------------------------------------------------ */
/* Productivity Dashboard                                              */
/* ------------------------------------------------------------------ */

test("parseStoredTodos reads the to-do list shape", () => {
  assert.deepEqual(parseStoredTodos(null), []);
  assert.deepEqual(parseStoredTodos("nope"), []);
  assert.deepEqual(parseStoredTodos("{}"), []);
  const parsed = parseStoredTodos(
    JSON.stringify([
      null,
      { title: "  " },
      { id: "t1", title: "  Plan the week ", priority: "high", done: true },
      { title: "No priority", priority: "urgent", done: "yes" },
    ])
  );
  assert.deepEqual(parsed, [
    { id: "t1", title: "Plan the week", priority: "high", done: true },
    { id: "todo-2", title: "No priority", priority: "medium", done: false },
  ]);
});

test("parseStoredDailyPlan reads the daily planner shape", () => {
  assert.deepEqual(parseStoredDailyPlan(null), []);
  assert.deepEqual(parseStoredDailyPlan("nope"), []);
  const parsed = parseStoredDailyPlan(
    JSON.stringify([
      "text",
      { time: "25:00", title: "Bad time" },
      { time: "bad", title: "Bad time" },
      { time: "9:05", title: "  Morning walk ", done: true },
      { id: "p2", time: "14:00", title: "Deep work", done: false },
    ])
  );
  assert.deepEqual(parsed, [
    { id: "block-1", time: "09:05", title: "Morning walk", done: true },
    { id: "p2", time: "14:00", title: "Deep work", done: false },
  ]);
});

test("parseStoredDailyPlans keeps one list per date and moves an old single list to today", () => {
  const raw = JSON.stringify({
    "2026-12-24": [
      { id: "a1", time: "09:00", title: "Deep work", done: false },
      { id: "a2", time: "14:00", title: "Review", done: true },
    ],
    "2026-12-25": [{ id: "b1", time: "10:00", title: "Family lunch", done: false }],
    "not-a-date": [{ time: "09:00", title: "Ignored" }],
    "2026-12-26": "bad",
  });
  assert.deepEqual(parseStoredDailyPlans(raw, "2026-12-24"), {
    "2026-12-24": [
      { id: "a1", time: "09:00", title: "Deep work", done: false },
      { id: "a2", time: "14:00", title: "Review", done: true },
    ],
    "2026-12-25": [{ id: "b1", time: "10:00", title: "Family lunch", done: false }],
  });
  assert.deepEqual(parseStoredDailyPlan(raw, "2026-12-25"), [
    { id: "b1", time: "10:00", title: "Family lunch", done: false },
  ]);
  assert.deepEqual(parseStoredDailyPlan(raw, "2026-12-26"), []);
  assert.deepEqual(parseStoredDailyPlan(raw, "2026-12-27"), []);
  assert.deepEqual(parseStoredDailyPlans(null, "2026-12-24"), {});
  assert.deepEqual(parseStoredDailyPlans("nope", "2026-12-24"), {});

  const oldList = JSON.stringify([{ id: "p1", time: "07:30", title: "Morning routine", done: false }]);
  assert.deepEqual(parseStoredDailyPlans(oldList, "2026-12-24"), {
    "2026-12-24": [{ id: "p1", time: "07:30", title: "Morning routine", done: false }],
  });
  assert.deepEqual(parseStoredDailyPlan(oldList, "2026-12-24"), [
    { id: "p1", time: "07:30", title: "Morning routine", done: false },
  ]);
  assert.deepEqual(parseStoredDailyPlans(JSON.stringify([]), "2026-12-24"), { "2026-12-24": [] });
});

test("parseStoredHabits reads the habit tracker shape", () => {
  assert.deepEqual(parseStoredHabits(null), []);
  assert.deepEqual(parseStoredHabits("nope"), []);
  const parsed = parseStoredHabits(
    JSON.stringify([
      null,
      { name: "   " },
      { id: "h1", name: " Walk 30 minutes ", target: 5, days: [true, false, true] },
      { name: "Read", target: "bad", days: "no" },
      { name: "Water", target: 99, days: [true, true, true, true, true, true, true, true] },
    ])
  );
  assert.deepEqual(parsed, [
    { id: "h1", name: "Walk 30 minutes", target: 5, days: [true, false, true, false, false, false, false] },
    { id: "habit-2", name: "Read", target: 7, days: [false, false, false, false, false, false, false] },
    { id: "habit-3", name: "Water", target: 7, days: [true, true, true, true, true, true, true] },
  ]);
});

test("buildDashboard handles a first visit with no data", () => {
  const view = buildDashboard({ today: "2026-12-24" });
  assert.equal(view.today, "2026-12-24");
  assert.equal(view.dateLabel, "Thursday 24 December 2026");
  assert.equal(view.weekday, "Thursday");
  assert.equal(view.dayIndex, 3);
  assert.deepEqual(view.stats, {
    openTasks: 0,
    doneTasks: 0,
    activeGoals: 0,
    goalsDueSoon: 0,
    goalsOverdue: 0,
    trackedMinutes: 0,
    plannedMinutes: 0,
    habitsDone: 0,
    habitsTotal: 0,
  });
  assert.deepEqual(view.focusTasks, []);
  assert.deepEqual(view.todayBlocks, []);
  assert.deepEqual(view.dailyPlan, { total: 0, done: 0, openTitles: [] });
  assert.deepEqual(view.goals, []);
  assert.deepEqual(view.habitsToday, []);
  assert.deepEqual(view.topTodos, []);
  assert.equal(view.weekAudit.totalMinutes, 0);

  const text = dashboardToText(view);
  assert.match(text, /^Productivity dashboard — Thursday 24 December 2026/);
  assert.match(text, /No tasks in the priority matrix yet\./);
  assert.match(text, /No blocks planned for today\./);
  assert.match(text, /No active goals yet\./);
  assert.match(text, /No time tracked yet\./);
  assert.match(text, /No open tasks\./);
  assert.match(text, /No habits yet\./);
});

test("buildDashboard joins the saved data into one daily view", () => {
  const goal = (id, targetDate, doneSteps, totalSteps) => ({
    id,
    title: `Goal ${id}`,
    why: "",
    targetDate,
    status: "active",
    steps: Array.from({ length: totalSteps }, (_, index) => ({
      id: `${id}-s${index}`,
      title: "Step",
      done: index < doneSteps,
    })),
    createdAt: "2026-12-01",
  });
  const view = buildDashboard({
    today: "2026-12-24",
    todos: [
      { id: "t1", title: "Low job", priority: "low", done: false },
      { id: "t2", title: "High job", priority: "high", done: false },
      { id: "t3", title: "Done job", priority: "high", done: true },
      { id: "t4", title: "Medium job", priority: "medium", done: false },
      { id: "t5", title: "Second high job", priority: "high", done: false },
    ],
    dailyPlan: [
      { id: "p1", time: "14:00", title: "Afternoon", done: false },
      { id: "p2", time: "09:00", title: "Morning", done: true },
      { id: "p3", time: "11:00", title: "Mid morning", done: false },
      { id: "p4", time: "15:00", title: "Afternoon two", done: false },
    ],
    habits: [
      { id: "h1", name: "Walk 30 minutes", target: 5, days: [false, false, false, true, false, false, false] },
      { id: "h2", name: "Read 10 pages", target: 5, days: [false, false, false, false, true, false, false] },
    ],
    goals: [
      goal("overdue", "2026-12-22", 1, 2),
      goal("later", "2027-02-01", 0, 2),
      goal("soon", "2026-12-29", 0, 1),
      { ...goal("done", "2026-12-20", 0, 0), status: "done" },
      { ...goal("paused", "2026-12-26", 0, 1), status: "paused" },
    ],
    matrix: [
      { id: "m1", title: "Schedule task", urgent: false, important: true, done: false },
      { id: "m2", title: "Do task A", urgent: true, important: true, done: false },
      { id: "m3", title: "Done task", urgent: true, important: true, done: true },
      { id: "m4", title: "Do task B", urgent: true, important: true, done: false },
      { id: "m5", title: "Delegate task", urgent: true, important: false, done: false },
      { id: "m6", title: "Drop task", urgent: false, important: false, done: false },
    ],
    timeEntries: [
      { id: "e1", date: "2026-12-21", label: "Deep", category: "deep", minutes: 120 },
      { id: "e2", date: "2026-12-22", label: "Call", category: "meetings", minutes: 60 },
      { id: "e3", date: "2026-12-20", label: "Last week", category: "deep", minutes: 999 },
    ],
    timeBlocks: [
      { id: "b1", day: 0, start: "09:00", end: "10:30", title: "Monday deep", category: "deep", done: false },
      { id: "b2", day: 3, start: "11:00", end: "12:00", title: "Team meeting", category: "meetings", done: true },
      { id: "b3", day: 3, start: "09:00", end: "10:00", title: "Write report", category: "deep", done: false },
      { id: "b4", day: 4, start: "09:00", end: "10:00", title: "Friday block", category: "learning", done: false },
    ],
  });

  assert.deepEqual(view.stats, {
    openTasks: 4,
    doneTasks: 1,
    activeGoals: 3,
    goalsDueSoon: 1,
    goalsOverdue: 1,
    trackedMinutes: 180,
    plannedMinutes: 270,
    habitsDone: 1,
    habitsTotal: 2,
  });
  assert.deepEqual(
    view.topTodos.map((todo) => todo.title),
    ["High job", "Second high job", "Medium job"]
  );
  assert.deepEqual(
    view.focusTasks.map((task) => task.title),
    ["Do task A", "Do task B", "Schedule task"]
  );
  assert.deepEqual(
    view.todayBlocks.map((block) => block.id),
    ["b3", "b2"]
  );
  assert.deepEqual(view.dailyPlan, {
    total: 4,
    done: 1,
    openTitles: ["11:00 Mid morning", "14:00 Afternoon", "15:00 Afternoon two"],
  });
  assert.deepEqual(view.goals, [
    { id: "overdue", title: "Goal overdue", percent: 50, daysLeft: -2, deadlineLabel: "Overdue by 2 days", tone: "overdue" },
    { id: "soon", title: "Goal soon", percent: 0, daysLeft: 5, deadlineLabel: "5 days left", tone: "soon" },
    { id: "later", title: "Goal later", percent: 0, daysLeft: 39, deadlineLabel: "39 days left", tone: "later" },
  ]);
  assert.deepEqual(view.habitsToday, [
    { id: "h1", name: "Walk 30 minutes", done: true },
    { id: "h2", name: "Read 10 pages", done: false },
  ]);
  assert.equal(view.weekAudit.totalMinutes, 180);
  assert.equal(view.weekAudit.topCategory.id, "deep");

  const text = dashboardToText(view);
  assert.match(text, /^Productivity dashboard — Thursday 24 December 2026/);
  assert.match(text, /Open tasks: 4 · Active goals: 3 · Tracked this week: 3 h · Planned each week: 4 h 30 min/);
  assert.match(text, /Do first:\n- Do task A \(Do now\)\n- Do task B \(Do now\)\n- Schedule task \(Schedule\)/);
  assert.match(text, /Today's time blocks \(Thursday\):\n- 09:00–10:00 Write report\n- 11:00–12:00 Team meeting/);
  assert.match(text, /Goals:\n- Goal overdue: 50% · Overdue by 2 days/);
  assert.match(text, /Time this week:\n- Total: 3 h · Top area: Deep work \(67%\)/);
  assert.match(text, /Open tasks:\n- High job \(high\)/);
  assert.match(text, /Habits today:\n- \[x\] Walk 30 minutes\n- \[ \] Read 10 pages/);
});

test("buildDashboard falls back to today when the date is invalid", () => {
  const view = buildDashboard({ today: "bad" });
  assert.equal(isIsoDate(view.today), true);
  assert.equal(view.weekday, WEEKDAY_NAMES[view.dayIndex]);
});
