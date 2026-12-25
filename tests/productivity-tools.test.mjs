import test from "node:test";
import assert from "node:assert/strict";
import {
  CHECKLIST_TEMPLATES,
  DEFAULT_POMODORO,
  DEFAULT_RENAME_RULE,
  POMODORO_MODES,
  VAULT_ITERATIONS,
  WEEK_DAYS,
  addChecklistItem,
  addHabit,
  addIsoDays,
  addPlanBlock,
  addTodo,
  addWorkdays,
  agendaToText,
  applyRenameCase,
  buildAgenda,
  buildRenamePlan,
  buildTimeline,
  checklistFromTemplate,
  checklistProgress,
  checklistToText,
  clampPomodoroSettings,
  clearDoneChecklistItems,
  createHabit,
  daysBetweenIso,
  filterTodos,
  filterVaultEntries,
  formatClock,
  formatMinutesAsTime,
  formatShortDateIso,
  generateStrongPassword,
  habitProgress,
  habitSummary,
  habitsToText,
  isWeekendIso,
  isValidIsoDate,
  makeVaultEntry,
  nextPomodoroMode,
  nextWorkday,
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
  sanitizeFileName,
  sealVault,
  sortPlanBlocks,
  sortTodos,
  sortVaultEntries,
  splitFileName,
  timelineToCsv,
  todoStats,
  todosToText,
  toggleChecklistItem,
  toggleHabitDay,
  togglePlanBlock,
  toggleTodo,
} from "../src/lib/productivity-tools.ts";

/* ---------------------------- To-Do list ---------------------------- */

test("to-do titles are trimmed and empty tasks are ignored", () => {
  assert.equal(normalizeTodoTitle("  Buy   milk  "), "Buy milk");
  assert.deepEqual(addTodo([], "   ", "high"), []);
  const list = addTodo([], "  Pay  rent ", "high", "t1");
  assert.deepEqual(list, [{ id: "t1", title: "Pay rent", priority: "high", done: false }]);
  assert.equal(parseTodoPriority("urgent"), "medium");
});

test("to-do toggle, remove, sort and filter work together", () => {
  let list = [];
  list = addTodo(list, "Low task", "low", "a");
  list = addTodo(list, "Done high", "high", "b");
  list = addTodo(list, "High task", "high", "c");
  list = addTodo(list, "Medium task", "medium", "d");
  list = toggleTodo(list, "b");
  assert.equal(list.find((t) => t.id === "b").done, true);
  assert.deepEqual(
    sortTodos(list).map((t) => t.id),
    ["c", "d", "a", "b"]
  );
  assert.deepEqual(
    filterTodos(sortTodos(list), "active").map((t) => t.id),
    ["c", "d", "a"]
  );
  assert.deepEqual(
    filterTodos(list, "done").map((t) => t.id),
    ["b"]
  );
  assert.deepEqual(todoStats(list), { total: 4, active: 3, done: 1, highActive: 1 });
  assert.deepEqual(
    removeTodo(list, "a").map((t) => t.id),
    ["b", "c", "d"]
  );
});

test("todosToText lists open tasks first with checkboxes", () => {
  let list = addTodo([], "Second", "low", "a");
  list = addTodo(list, "First", "high", "b");
  list = toggleTodo(list, "a");
  assert.equal(todosToText(list), "- [ ] First (high)\n- [x] Second (low)");
});

/* ----------------------------- Timeline ----------------------------- */

test("ISO date helpers step over weekends", () => {
  assert.equal(isValidIsoDate("2027-01-04"), true);
  assert.equal(isValidIsoDate("2027-02-30"), false);
  assert.equal(isValidIsoDate("04/01/2027"), false);
  assert.equal(isWeekendIso("2027-01-02"), true);
  assert.equal(isWeekendIso("2027-01-04"), false);
  assert.equal(addIsoDays("2027-01-04", 5), "2027-01-09");
  assert.equal(nextWorkday("2027-01-02"), "2027-01-04");
  assert.equal(addWorkdays("2027-01-04", 5), "2027-01-11");
  assert.equal(daysBetweenIso("2027-01-04", "2027-01-11"), 7);
  assert.equal(formatShortDateIso("2027-01-04"), "Mon, Jan 4");
  assert.equal(formatShortDateIso("nope"), "");
});

test("timeline lays tasks out in order on calendar days", () => {
  const result = buildTimeline({
    startDate: "2027-01-04",
    skipWeekends: false,
    tasks: [
      { name: "Design", days: 3 },
      { name: "Build", days: 5 },
      { name: "Launch", days: 1 },
    ],
  });
  assert.equal(result.error, "");
  assert.deepEqual(
    result.entries.map((e) => [e.name, e.start, e.end, e.offsetDays]),
    [
      ["Design", "2027-01-04", "2027-01-06", 0],
      ["Build", "2027-01-07", "2027-01-11", 3],
      ["Launch", "2027-01-12", "2027-01-12", 8],
    ]
  );
  assert.equal(result.end, "2027-01-12");
  assert.equal(result.calendarDays, 9);
  assert.equal(result.workDays, 9);
  assert.equal(result.weeks, 1.3);
});

test("timeline skips weekends by default and starts on a workday", () => {
  const result = buildTimeline({
    startDate: "2027-01-02",
    tasks: [
      { name: "Design", days: 3 },
      { name: "Build", days: 5 },
      { name: "Launch", days: 1 },
    ],
  });
  assert.equal(result.entries[0].start, "2027-01-04");
  assert.equal(result.entries[0].end, "2027-01-06");
  assert.equal(result.entries[1].start, "2027-01-07");
  assert.equal(result.entries[1].end, "2027-01-13");
  assert.equal(result.entries[2].start, "2027-01-14");
  assert.equal(result.end, "2027-01-14");
  assert.equal(result.calendarDays, 13);
  assert.equal(result.workDays, 9);
});

test("timeline reports bad start dates and ignores empty tasks", () => {
  const bad = buildTimeline({ startDate: "2027-13-01", tasks: [{ name: "A", days: 2 }] });
  assert.equal(bad.error, "Choose a valid start date.");
  assert.deepEqual(bad.entries, []);

  const empty = buildTimeline({
    startDate: "2027-01-04",
    tasks: [
      { name: "  ", days: 2 },
      { name: "Zero", days: 0 },
    ],
  });
  assert.equal(empty.error, "");
  assert.deepEqual(empty.entries, []);
  assert.equal(empty.calendarDays, 0);
});

test("timeline CSV quotes names with commas and quotes", () => {
  const result = buildTimeline({
    startDate: "2027-01-04",
    tasks: [{ name: 'Plan, "phase 1"', days: 2 }],
  });
  const csv = timelineToCsv(result);
  assert.equal(csv.split("\n")[0], "Task,Days,Start,End");
  assert.equal(csv.split("\n")[1], '"Plan, ""phase 1""",2,2027-01-04,2027-01-05');
});

/* --------------------------- Meeting agenda -------------------------- */

test("time parser and 12-hour formatter handle edges", () => {
  assert.equal(parseTimeToMinutes("09:30"), 570);
  assert.equal(parseTimeToMinutes("9:05"), 545);
  assert.equal(parseTimeToMinutes("24:00"), null);
  assert.equal(parseTimeToMinutes("10:60"), null);
  assert.equal(parseTimeToMinutes("noon"), null);
  assert.equal(formatMinutesAsTime(0), "12:00 AM");
  assert.equal(formatMinutesAsTime(9 * 60 + 5), "9:05 AM");
  assert.equal(formatMinutesAsTime(12 * 60), "12:00 PM");
  assert.equal(formatMinutesAsTime(13 * 60 + 5), "1:05 PM");
  assert.equal(formatMinutesAsTime(23 * 60 + 59), "11:59 PM");
});

test("agenda schedules topics and flags overrun", () => {
  const result = buildAgenda({
    startTime: "10:00",
    meetingMinutes: 30,
    items: [
      { title: "Welcome", minutes: 5 },
      { title: "Review", minutes: 20 },
      { title: "Next steps", minutes: 10 },
      { title: "   ", minutes: 5 },
    ],
  });
  assert.equal(result.entries.length, 3);
  assert.deepEqual(
    result.entries.map((e) => [e.start, e.end]),
    [
      ["10:00 AM", "10:05 AM"],
      ["10:05 AM", "10:25 AM"],
      ["10:25 AM", "10:35 AM"],
    ]
  );
  assert.equal(result.totalMinutes, 35);
  assert.equal(result.remainingMinutes, -5);
  assert.equal(result.overrun, true);

  const short = buildAgenda({
    startTime: "13:30",
    meetingMinutes: 60,
    items: [{ title: "Only item", minutes: 15 }],
  });
  assert.equal(short.remainingMinutes, 45);
  assert.equal(short.overrun, false);
});

test("agenda text includes details, times and the overrun note", () => {
  const text = agendaToText({
    title: "Weekly team meeting",
    date: "2027-01-04",
    startTime: "10:00",
    meetingMinutes: 30,
    location: "Room A",
    attendees: "Ana, Ben",
    items: [
      { title: "Welcome", minutes: 5 },
      { title: "Review", minutes: 30 },
    ],
  });
  assert.match(text, /^Weekly team meeting\nMonday, January 4, 2027 at 10:00 AM\nLocation: Room A\nAttendees: Ana, Ben/);
  assert.match(text, /Agenda \(total 35 min, meeting 30 min\)/);
  assert.match(text, /1\. 10:00 AM - 10:05 AM {2}Welcome \(5 min\)/);
  assert.match(text, /2\. 10:05 AM - 10:35 AM {2}Review \(30 min\)/);
  assert.match(text, /runs 5 min past the meeting length/);
});

/* --------------------------- Daily planner --------------------------- */

test("daily planner adds, sorts and ticks timed blocks", () => {
  let blocks = [];
  blocks = addPlanBlock(blocks, "9:00", "  Deep   work ", "a");
  blocks = addPlanBlock(blocks, "07:30", "Morning routine", "b");
  blocks = addPlanBlock(blocks, "25:00", "Bad time", "c");
  blocks = addPlanBlock(blocks, "12:00", "  ", "d");
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].time, "09:00");
  assert.deepEqual(
    sortPlanBlocks(blocks).map((b) => b.id),
    ["b", "a"]
  );
  blocks = togglePlanBlock(blocks, "a");
  assert.deepEqual(planStats(blocks), { total: 2, done: 1, left: 1 });
  assert.equal(planBlocksToText(blocks), "[ ] 7:30 AM  Morning routine\n[x] 9:00 AM  Deep work");
  assert.deepEqual(
    removePlanBlock(blocks, "b").map((b) => b.id),
    ["a"]
  );
});

/* ---------------------------- Habit tracker -------------------------- */

test("habits validate names, targets and duplicates", () => {
  assert.equal(createHabit("  ", 5), null);
  let habits = addHabit([], "Drink water", 9, "h1");
  assert.equal(habits[0].target, 7);
  habits = addHabit(habits, "drink WATER", 5, "h2");
  assert.equal(habits.length, 1);
  habits = addHabit(habits, "Read", 0, "h3");
  assert.equal(habits.length, 2);
  assert.equal(habits[1].target, 1);
  assert.equal(habits[1].days.length, 7);
});

test("habit ticks drive progress, weekly totals and text output", () => {
  let habits = addHabit([], "Walk", 5, "h1");
  habits = addHabit(habits, "Read", 3, "h2");
  habits = toggleHabitDay(habits, "h1", 0);
  habits = toggleHabitDay(habits, "h1", 2);
  habits = toggleHabitDay(habits, "h1", 9);
  habits = toggleHabitDay(habits, "h2", 0);
  habits = toggleHabitDay(habits, "h2", 1);
  habits = toggleHabitDay(habits, "h2", 4);
  assert.deepEqual(habitProgress(habits[0]), { done: 2, target: 5, percent: 40, met: false });
  assert.equal(habitProgress(habits[1]).met, true);

  const summary = habitSummary(habits);
  assert.equal(summary.habits, 2);
  assert.equal(summary.done, 5);
  assert.equal(summary.target, 8);
  assert.equal(summary.percent, 63);
  assert.deepEqual(summary.days, [2, 1, 1, 0, 1, 0, 0]);

  assert.equal(WEEK_DAYS.length, 7);
  assert.equal(
    habitsToText(habits),
    "Walk (2/5): Mon, Wed\nRead (3/3): Mon, Tue, Fri"
  );
  assert.equal(habitsToText([{ ...habits[0], days: [false, false, false, false, false, false, false] }]), "Walk (0/5): none yet");
  assert.equal(habitsToText([]), "");
  assert.deepEqual(
    removeHabit(habits, "h1").map((h) => h.id),
    ["h2"]
  );
});

/* ------------------------------ Pomodoro ----------------------------- */

test("pomodoro settings are clamped and phase lengths follow the mode", () => {
  const clamped = clampPomodoroSettings({ focus: 0, short: 99, long: 7.6, rounds: 1 });
  assert.equal(clamped.focus, 1);
  assert.equal(clamped.short, 60);
  assert.equal(clamped.long, 8);
  assert.equal(clamped.rounds, 2);
  assert.deepEqual(clampPomodoroSettings({}), DEFAULT_POMODORO);
  assert.equal(phaseSeconds("focus", DEFAULT_POMODORO), 1500);
  assert.equal(phaseSeconds("short", DEFAULT_POMODORO), 300);
  assert.equal(phaseSeconds("long", DEFAULT_POMODORO), 900);
  assert.equal(POMODORO_MODES.length, 3);
});

test("pomodoro clock format and mode sequence", () => {
  assert.equal(formatClock(1500), "25:00");
  assert.equal(formatClock(59), "00:59");
  assert.equal(formatClock(0), "00:00");
  assert.equal(formatClock(-20), "00:00");
  assert.equal(formatClock(6005), "100:05");
  assert.equal(nextPomodoroMode("focus", 0, 4), "short");
  assert.equal(nextPomodoroMode("focus", 2, 4), "short");
  assert.equal(nextPomodoroMode("focus", 3, 4), "long");
  assert.equal(nextPomodoroMode("focus", 7, 4), "long");
  assert.equal(nextPomodoroMode("short", 1, 4), "focus");
  assert.equal(nextPomodoroMode("long", 3, 4), "focus");
});

/* --------------------------- Decision maker -------------------------- */

test("choices are parsed from lines, cleaned and deduplicated", () => {
  assert.deepEqual(parseChoices(" Pizza \n\nSushi\npizza\n  Tacos  \n"), ["Pizza", "Sushi", "Tacos"]);
  assert.deepEqual(parseChoices(""), []);
});

test("pickChoice uses the random roll and handles empty lists", () => {
  assert.equal(pickChoice([]), null);
  assert.equal(pickChoice(["A", "B", "C"], () => 0), "A");
  assert.equal(pickChoice(["A", "B", "C"], () => 0.99), "C");
  assert.equal(pickChoice(["A", "B", "C"], () => 0.4), "B");
  assert.equal(pickChoice(["A", "B"], () => 1), "B");
  assert.deepEqual(removeChoice(["A", "B", "A"], "A"), ["B", "A"]);
  assert.deepEqual(removeChoice(["A"], "Z"), ["A"]);
});

/* ----------------------------- Checklist ----------------------------- */

test("checklist templates create fresh lists", () => {
  assert.ok(CHECKLIST_TEMPLATES.length >= 5);
  const travel = checklistFromTemplate("travel");
  assert.equal(travel.length, 6);
  assert.equal(travel[0].text, "Passport or ID");
  assert.equal(travel[0].done, false);
  assert.deepEqual(checklistFromTemplate("missing"), []);
  travel[0].done = true;
  assert.equal(checklistFromTemplate("travel")[0].done, false);
});

test("checklist add, toggle, reset, cleanup and progress", () => {
  let items = checklistFromTemplate("weekly");
  const count = items.length;
  items = addChecklistItem(items, "Call the bank", "extra");
  items = addChecklistItem(items, "call THE bank", "dupe");
  items = addChecklistItem(items, "   ", "blank");
  assert.equal(items.length, count + 1);
  items = toggleChecklistItem(items, items[0].id);
  items = toggleChecklistItem(items, "extra");
  assert.deepEqual(checklistProgress(items), { total: 7, done: 2, percent: 29 });
  const reset = resetChecklist(items);
  assert.equal(reset.every((item) => !item.done), true);
  assert.equal(clearDoneChecklistItems(items).some((item) => item.id === "extra"), false);
  assert.equal(checklistProgress([]).percent, 0);
});

test("checklist text output has a title and checkboxes", () => {
  const items = [
    { id: "1", text: "Milk", done: true },
    { id: "2", text: "Bread", done: false },
  ];
  assert.equal(checklistToText("Groceries", items), "Groceries\n\n- [x] Milk\n- [ ] Bread");
  assert.equal(checklistToText("", items), "- [x] Milk\n- [ ] Bread");
  assert.equal(checklistToText("Groceries", []), "Groceries");
});

/* --------------------------- Password vault -------------------------- */

const sampleEntries = [
  { id: "e1", site: "Mail", username: "me@example.com", password: "p@ss", notes: "work" },
  { id: "e2", site: "Bank", username: "me", password: "secret", notes: "" },
];

test("vault entries are validated, sorted and searched", () => {
  assert.equal(makeVaultEntry({ site: "   ", username: "x" }), null);
  const entry = makeVaultEntry({ site: "  Mail ", username: " me ", password: " pw ", notes: " n " }, "e1");
  assert.deepEqual(entry, { id: "e1", site: "Mail", username: "me", password: " pw ", notes: "n" });
  assert.deepEqual(
    sortVaultEntries(sampleEntries).map((e) => e.site),
    ["Bank", "Mail"]
  );
  assert.equal(filterVaultEntries(sampleEntries, "WORK").length, 1);
  assert.equal(filterVaultEntries(sampleEntries, "").length, 2);
  assert.equal(filterVaultEntries(sampleEntries, "zzz").length, 0);
});

test("vault encrypts and decrypts entries with the right password", async () => {
  const blob = await sealVault(sampleEntries, "correct horse", 1000);
  assert.equal(blob.v, 1);
  assert.ok(VAULT_ITERATIONS >= 100_000);
  const raw = JSON.stringify(blob);
  assert.equal(raw.includes("Mail"), false);
  assert.equal(raw.includes("secret"), false);

  const opened = await openVault(blob, "correct horse");
  assert.deepEqual(opened.entries, sampleEntries);
  assert.equal(opened.vaultKey.iterations, 1000);
});

test("vault rejects a wrong password and tampered data", async () => {
  const blob = await sealVault(sampleEntries, "correct horse", 1000);
  await assert.rejects(() => openVault(blob, "wrong horse"), /Wrong master password/);

  const data = blob.data;
  const tampered = { ...blob, data: data.slice(0, -4) + (data.endsWith("AAAA") ? "BBBB" : "AAAA") };
  await assert.rejects(() => openVault(tampered, "correct horse"), /Wrong master password/);
  await assert.rejects(() => openVault({ v: 2 }, "correct horse"), /damaged/);
});

test("strong passwords have the requested length and all character groups", () => {
  const password = generateStrongPassword(20);
  assert.equal(password.length, 20);
  assert.match(password, /[a-z]/);
  assert.match(password, /[A-Z]/);
  assert.match(password, /[0-9]/);
  assert.match(password, /[!@#$%^&*\-_=+?]/);
  assert.equal(generateStrongPassword(2).length, 8);
  assert.equal(generateStrongPassword(500).length, 64);
  assert.notEqual(generateStrongPassword(16), generateStrongPassword(16));
});

/* --------------------------- File renaming --------------------------- */

test("file names split into base and extension", () => {
  assert.deepEqual(splitFileName("photo.JPG"), { base: "photo", ext: ".JPG" });
  assert.deepEqual(splitFileName("archive.tar.gz"), { base: "archive.tar", ext: ".gz" });
  assert.deepEqual(splitFileName("noext"), { base: "noext", ext: "" });
  assert.deepEqual(splitFileName(".hidden"), { base: ".hidden", ext: "" });
});

test("file name cleaning removes illegal and reserved names", () => {
  assert.equal(sanitizeFileName(' a<b>c:d"e/f\\g|h?i*j '), "a-b-c-d-e-f-g-h-i-j");
  assert.equal(sanitizeFileName("report... "), "report");
  assert.equal(sanitizeFileName("CON"), "_CON");
  assert.equal(sanitizeFileName("  "), "");
  assert.equal(applyRenameCase("IMG_001 photo", "lower"), "img_001 photo");
  assert.equal(applyRenameCase("photo one", "title"), "Photo One");
  assert.equal(applyRenameCase("AbC", "keep"), "AbC");
});

test("rename plan applies prefix, suffix, replace, case and number", () => {
  const rule = {
    ...DEFAULT_RENAME_RULE,
    prefix: "Trip-",
    suffix: "-edit",
    find: "IMG_",
    replace: "day",
    caseMode: "lower",
    addNumber: true,
    startNumber: 7,
    padding: 3,
    numberPosition: "before",
  };
  const rows = buildRenamePlan(["IMG_001.JPG", "IMG_002.JPG"], rule);
  assert.deepEqual(
    rows.map((r) => r.renamed),
    ["Trip-007-day001-edit.JPG", "Trip-008-day002-edit.JPG"]
  );
  assert.equal(rows[0].changed, true);
  assert.equal(rows[0].conflict, false);
  assert.deepEqual(renameSummary(rows), { total: 2, changed: 2, conflicts: 0 });

  const replaceName = buildRenamePlan(["a.pdf", "b.pdf"], {
    ...DEFAULT_RENAME_RULE,
    prefix: "scan-",
    addNumber: true,
    startNumber: 1,
    padding: 2,
    numberPosition: "replace",
  });
  assert.deepEqual(replaceName.map((r) => r.renamed), ["scan-01.pdf", "scan-02.pdf"]);

  const after = buildRenamePlan(["a.png"], {
    ...DEFAULT_RENAME_RULE,
    addNumber: true,
    startNumber: 3,
    padding: 1,
    numberPosition: "after",
  });
  assert.equal(after[0].renamed, "a-3.png");
});

test("rename plan keeps names unchanged without rules and marks clashes", () => {
  const plain = buildRenamePlan(["report.txt"], DEFAULT_RENAME_RULE);
  assert.deepEqual(plain, [{ original: "report.txt", renamed: "report.txt", changed: false, conflict: false }]);

  const numbered = buildRenamePlan(["a-1.txt", "b-1.txt"], {
    ...DEFAULT_RENAME_RULE,
    addNumber: true,
    numberPosition: "replace",
    startNumber: 1,
    padding: 1,
  });
  assert.deepEqual(numbered.map((r) => r.renamed), ["1.txt", "2.txt"]);
  assert.equal(numbered.some((r) => r.conflict), false);

  const clash = buildRenamePlan(["a.txt", "x.txt"], {
    ...DEFAULT_RENAME_RULE,
    find: "a",
    replace: "x",
  });
  assert.deepEqual(clash.map((r) => r.renamed), ["x.txt", "x.txt"]);
  assert.equal(clash.every((r) => r.conflict), true);
  assert.equal(renameSummary(clash).conflicts, 2);
});
