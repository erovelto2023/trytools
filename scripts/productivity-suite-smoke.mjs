#!/usr/bin/env node
/**
 * Browser smoke test for the five productivity tools and the Planner guide.
 *
 * Opens each page in headless Chrome (or Edge) and uses the real UI:
 *   1. Goal Tracker: starter goals, add a goal with steps, tick a step, status
 *   2. Priority Matrix: add a task, move it between boxes, tick it done
 *   3. Time-Blocking Planner: add a block for today, validation, overlap warning
 *   4. Time Tracker: timer start/save, manual entry, week audit, week arrows
 *   5. Productivity Dashboard: reads the saved work from every tool, refresh
 *   6. All five pages at 390 px with no sideways scroll
 *   7. Planner category guide and five tool links
 * It also fails on any page error or console error.
 *
 * Start the site first (npm run dev), then run: npm run test:productivity-suite-ui
 *   PRODUCTIVITY_SMOKE_URL  test another URL (default http://127.0.0.1:3000)
 *   CHROME_PATH             use a specific browser executable
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.env.PRODUCTIVITY_SMOKE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);
const chromePath = CANDIDATES.find((path) => existsSync(path));
if (!chromePath) {
  console.log("SKIP: no Chrome or Edge found. Set CHROME_PATH to run the browser smoke test.");
  process.exit(0);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = mkdtempSync(join(tmpdir(), "productivity-suite-smoke-"));
const results = [];
let failed = false;

function check(name, ok, detail = "") {
  results.push({ name, ok });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${String(detail).replace(/\s+/g, " ").slice(0, 180)}` : ""}`);
}

const pad2 = (value) => String(value).padStart(2, "0");
function localIso(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
function isoAfter(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localIso(date);
}
const TODAY = localIso(new Date());
const DAY_INDEX = (new Date().getDay() + 6) % 7;
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TODAY_NAME = WEEKDAY_NAMES[DAY_INDEX];
const TRACKED_DAYS = DAY_INDEX >= 5 ? 6 : 5;

const browser = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--window-size=1440,1000",
    "about:blank",
  ],
  { stdio: "ignore" }
);

let ws = null;

async function cleanup() {
  try {
    ws?.close();
  } catch {
    /* Already closed. */
  }
  try {
    browser.kill();
  } catch {
    /* Browser may already be closed. */
  }
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* Temp cleanup is best effort. */
  }
}

try {
  let port = 0;
  for (let i = 0; i < 150 && !port; i += 1) {
    await sleep(100);
    try {
      port = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]);
    } catch {
      /* The port file appears when the browser is ready. */
    }
  }
  if (!port) throw new Error("the browser did not open a debug port");

  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json());
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", () => reject(new Error("cannot connect to the browser")));
  });

  let nextId = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      const details = msg.params.exceptionDetails;
      pageErrors.push(details?.exception?.description || details?.text || "page exception");
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      pageErrors.push(msg.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    return res.result?.value;
  };
  const waitFor = async (expression, timeout = 30000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      try {
        if (await evaluate(expression)) return true;
      } catch {
        /* Page may still be loading. */
      }
      await sleep(120);
    }
    return false;
  };
  const go = async (path) => {
    await send("Page.navigate", { url: `${BASE}${path}` });
    await sleep(350);
  };
  const hydrated = (buttonText) =>
    `[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(
      buttonText
    )}) && Object.keys(b).some((k) => k.startsWith("__react")))`;
  const bodyText = `document.body.textContent.replace(/\\s+/g, " ")`;
  const clickButton = (label) =>
    evaluate(
      `(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(
        label
      )}); if (!b) return false; b.click(); return true; })()`
    );
  const hasButton = (label) =>
    evaluate(
      `[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(
        label
      )}))`
    );
  const clickAria = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); if (!el) return false; el.click(); return true; })()`
    );
  const ariaPressed = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label][aria-pressed]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); return el ? el.getAttribute("aria-pressed") : null; })()`
    );
  const setField = (labelText, value) =>
    evaluate(
      `(() => { const label = [...document.querySelectorAll("label")].find((el) => el.textContent.trim() === ${JSON.stringify(
        labelText
      )}); if (!label) return "no-label"; const el = document.getElementById(label.htmlFor); if (!el) return "no-input"; const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(
        value
      )}); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); return "ok"; })()`
    );
  const viewport = (width, height, mobile = false) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  const previewText = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); return el ? el.textContent.replace(/\\s+/g, " ").trim() : ""; })()`
    );
  const waitPreview = async (label, needle, timeout = 12000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if ((await previewText(label)).includes(needle)) return true;
      await sleep(120);
    }
    return false;
  };
  const sectionText = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); return el ? el.textContent.replace(/\\s+/g, " ").trim() : ""; })()`
    );
  const waitSection = async (label, needle, timeout = 12000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if ((await sectionText(label)).includes(needle)) return true;
      await sleep(120);
    }
    return false;
  };
  const statValue = (label) =>
    evaluate(
      `(() => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === ${JSON.stringify(
        label
      )}); return p && p.nextElementSibling ? p.nextElementSibling.textContent.trim() : null; })()`
    );
  const stored = (key) =>
    evaluate(
      `(() => { try { return JSON.parse(localStorage.getItem(${JSON.stringify(key)}) || "null"); } catch { return null; } })()`
    );
  const artReady = (slug) =>
    waitFor(
      `(() => { const img = document.querySelector('img[src*="/headers/${slug}.svg"]'); return Boolean(img && img.complete && img.naturalWidth > 0); })()`,
      8000
    );

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.bringToFront");
  await viewport(1440, 900, false);

  /* Start clean on the site origin, then reload the first tool. */
  await go("/tools/goal-tracker");
  await waitFor(hydrated("Add goal"));
  await evaluate("localStorage.clear()");

  /* 1. Goal Tracker */
  await go("/tools/goal-tracker");
  check("Goal Tracker loads and is interactive", await waitFor(hydrated("Add goal")));
  check("Goal Tracker header art loads", await artReady("goal-tracker"));
  check(
    "Starter goals load and save in the browser",
    await waitFor(
      `(${bodyText}).includes("Finish the quarterly report") && [...document.querySelectorAll('article[aria-label]')].filter((el) => (el.getAttribute("aria-label") || "").startsWith("Goal: ")).length === 3 && (JSON.parse(localStorage.getItem("trytools-goals") || "[]")).length === 3`
    )
  );

  await setField("Goal title", "Finish the tax return");
  await setField("Target date (optional)", isoAfter(10));
  await setField("Why it matters (optional)", "File on time and avoid a late fee");
  await setField("Steps (one per line, optional)", "Collect the papers\nFill in the form");
  check("Add goal button works", (await clickButton("Add goal")) === true);
  check(
    "New goal appears with its steps and saved data",
    await waitFor(
      `(() => { const goals = JSON.parse(localStorage.getItem("trytools-goals") || "[]"); const goal = goals.find((g) => g.title === "Finish the tax return"); return Boolean(goal && goal.steps.length === 2 && goal.targetDate === ${JSON.stringify(
        isoAfter(10)
      )} && [...document.querySelectorAll('article[aria-label]')].some((el) => el.getAttribute("aria-label") === "Goal: Finish the tax return")); })()`
    )
  );
  check("Ticking a step updates progress to 50%", (await clickAria('Mark step "Collect the papers" as done')) && (await waitSection("Goal: Finish the tax return", "50%")) && (await waitSection("Goal: Finish the tax return", "1 of 2 steps")));
  check(
    "Status select marks the goal done and back to active",
    (await evaluate(
      `(() => { const el = [...document.querySelectorAll('article[aria-label]')].find((node) => node.getAttribute("aria-label") === "Goal: Finish the tax return"); const select = el && el.querySelector("select"); if (!select) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, "done"); select.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`
    )) === true &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-goals") || "[]").some((g) => g.title === "Finish the tax return" && g.status === "done")`)) &&
      (await evaluate(
        `(() => { const el = [...document.querySelectorAll('article[aria-label]')].find((node) => node.getAttribute("aria-label") === "Goal: Finish the tax return"); const select = el && el.querySelector("select"); if (!select) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, "active"); select.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`
      )) === true &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-goals") || "[]").some((g) => g.title === "Finish the tax return" && g.status === "active")`))
  );
  check("Goal Tracker shows Copy goals", await hasButton("Copy goals"));

  /* 2. Priority Matrix */
  await go("/tools/priority-matrix");
  check("Priority Matrix loads and is interactive", await waitFor(hydrated("Add task")));
  check("Priority Matrix header art loads", await artReady("priority-matrix"));
  const boxes = await evaluate(
    `(() => { const names = ["Do now", "Schedule", "Delegate", "Drop or delay"]; return names.map((name) => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === "Matrix box: " + name); return el ? el.textContent.replace(/\\s+/g, " ").trim() : ""; }); })()`
  );
  check(
    "Starter tasks fill the four matrix boxes",
    boxes.length === 4 &&
      ["Send the client report", "Plan next week's priorities", "Book the team lunch", "Sort old browser bookmarks"].every((title) =>
        boxes.some((text) => text.includes(title))
      )
  );

  await setField("Task", "Pay the electricity bill");
  const checked = await evaluate(
    `(() => { const form = [...document.querySelectorAll("form")].find((f) => f.textContent.includes("This task will go to")); const inputs = form ? [...form.querySelectorAll('input[type="checkbox"]')] : []; if (inputs.length !== 2) return false; if (!inputs[0].checked) inputs[0].click(); if (!inputs[1].checked) inputs[1].click(); return inputs[0].checked && inputs[1].checked; })()`
  );
  check("Urgent and Important preview says Do now", checked && (await waitFor(`(${bodyText}).includes("This task will go to Do now")`)));
  check("Add task button works", (await clickButton("Add task")) === true);
  check(
    "New task lands in the Do now box and is saved",
    (await waitSection("Matrix box: Do now", "Pay the electricity bill")) &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-priority-matrix") || "[]").some((t) => t.title === "Pay the electricity bill" && t.urgent === true && t.important === true && t.done === false)`))
  );
  check(
    "Urgent button moves the task to Schedule and back",
    (await clickAria("Urgent: Pay the electricity bill")) &&
      (await waitSection("Matrix box: Schedule", "Pay the electricity bill")) &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-priority-matrix") || "[]").some((t) => t.title === "Pay the electricity bill" && t.urgent === false && t.important === true)`)) &&
      (await clickAria("Urgent: Pay the electricity bill")) &&
      (await waitSection("Matrix box: Do now", "Pay the electricity bill")) &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-priority-matrix") || "[]").some((t) => t.title === "Pay the electricity bill" && t.urgent === true && t.important === true)`))
  );
  check(
    "Done button ticks and unticks a task",
    (await clickAria('Mark "Pay the electricity bill" as done')) &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-priority-matrix") || "[]").some((t) => t.title === "Pay the electricity bill" && t.done === true)`)) &&
      (await clickAria('Mark "Pay the electricity bill" as not done')) &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-priority-matrix") || "[]").some((t) => t.title === "Pay the electricity bill" && t.done === false)`))
  );
  check("Priority Matrix shows Copy matrix", await hasButton("Copy matrix"));

  /* 3. Time-Blocking Planner */
  await go("/tools/time-blocking-planner");
  check("Time-Blocking Planner loads and is interactive", await waitFor(hydrated("Add block")));
  check("Time-Blocking Planner header art loads", await artReady("time-blocking-planner"));
  check(
    "Starter week has seven blocks with no overlaps",
    (await stored("trytools-time-blocks"))?.length === 7 &&
      (await waitSection("Monday time blocks", "Deep work: main project")) &&
      (await statValue("Blocks")) === "7" &&
      (await statValue("Planned each week")) === "6 h 30 min" &&
      (await statValue("Overlaps")) === "0"
  );

  await setField("Block title", "Write launch notes");
  await setField("Day", String(DAY_INDEX));
  await setField("Start time", "08:00");
  await setField("End time", "08:30");
  await setField("Block area", "deep");
  check("Add block button works", (await clickButton("Add block")) === true);
  check(
    "New block shows on today with the Today badge",
    (await waitSection(`${TODAY_NAME} time blocks`, "Write launch notes")) &&
      (await waitSection(`${TODAY_NAME} time blocks`, "08:00–08:30")) &&
      (await waitSection(`${TODAY_NAME} time blocks`, "Today")) &&
      (await waitFor(`JSON.parse(localStorage.getItem("trytools-time-blocks") || "[]").some((b) => b.title === "Write launch notes" && b.day === ${DAY_INDEX} && b.start === "08:00" && b.end === "08:30")`))
  );

  await setField("Block title", "Bad block");
  await setField("Start time", "11:00");
  await setField("End time", "10:00");
  await clickButton("Add block");
  check(
    "An end time before the start time shows an error and adds nothing",
    (await waitFor(`(${bodyText}).includes("The end time must be after the start time.")`)) &&
      (await stored("trytools-time-blocks"))?.length === 8
  );

  await setField("Block title", "Overlapping block");
  await setField("Start time", "08:15");
  await setField("End time", "08:45");
  await clickButton("Add block");
  check(
    "Overlapping blocks show a warning with the day",
    (await waitFor(`(${bodyText}).includes("1 pair of blocks overlaps on ${TODAY_NAME}")`)) &&
      (await statValue("Overlaps")) === "1" &&
      (await stored("trytools-time-blocks"))?.length === 9
  );
  check(
    "Removing the overlapping block clears the warning",
    (await clickAria('Remove "Overlapping block"')) &&
      (await waitFor(`!(${bodyText}).includes("pair of blocks overlaps")`)) &&
      (await stored("trytools-time-blocks"))?.length === 8
  );
  check("Time-Blocking Planner shows Copy plan", await hasButton("Copy plan"));

  /* 4. Time Tracker and Weekly Time Audit */
  await go("/tools/time-tracker");
  check("Time Tracker loads and is interactive", await waitFor(`(${bodyText}).includes("6 h 25 min") && ${hydrated("Stop and save")}`));
  check("Time Tracker header art loads", await artReady("time-tracker"));
  const auditInfo = await evaluate(
    `(() => { const bars = [...document.querySelectorAll('[aria-label="Time by day chart"] [role="img"]')].map((el) => el.getAttribute("aria-label")); const sec = [...document.querySelectorAll('[aria-label]')].find((el) => el.getAttribute("aria-label") === "Weekly time audit"); const text = sec ? sec.textContent.replace(/\\s+/g, " ") : ""; return { bars: bars.length, firstBar: bars[0], text }; })()`
  );
  check(
    "Starter week audit shows totals, categories and seven day bars",
    (await statValue("Total time")) === "6 h 25 min" &&
      (await statValue("Tracked days")) === "5 of 7" &&
      (await statValue("Top area")) === "Deep work" &&
      auditInfo.bars === 7 &&
      auditInfo.firstBar?.startsWith("Mon ") &&
      /Monday to Sunday/.test(auditInfo.text) &&
      auditInfo.text.includes("Entries this week (7)"),
    JSON.stringify({ bars: auditInfo.bars, firstBar: auditInfo.firstBar })
  );

  await setField("What are you working on?", "Draft the newsletter");
  const timerStarted = (await clickButton("Start")) && (await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Pause")`));
  await sleep(1400);
  const timerText = await previewText("Running timer");
  check("Timer starts and counts up", timerStarted && timerText !== "0:00", timerText);
  await clickButton("Stop and save");
  check("Stop and save adds the time to the log", await waitFor(`(${bodyText}).includes("Saved ") && JSON.parse(localStorage.getItem("trytools-time-entries") || "[]").some((e) => e.label === "Draft the newsletter")`));
  const timerEntry = await evaluate(`(() => { const list = JSON.parse(localStorage.getItem("trytools-time-entries") || "[]"); return list.find((e) => e.label === "Draft the newsletter") || null; })()`);
  check(
    "Saved timer entry uses today and at least one minute",
    Boolean(timerEntry && timerEntry.date === TODAY && timerEntry.minutes >= 1 && timerEntry.category === "deep"),
    JSON.stringify(timerEntry)
  );

  await setField("Entry label", "Client call");
  await setField("Entry area", "meetings");
  await setField("Entry date", TODAY);
  await setField("Minutes", "30");
  check("Add entry button works", (await clickButton("Add entry")) === true);
  check(
    "Manual entry is saved, listed and counted in the audit",
    (await waitFor(`(() => { const list = JSON.parse(localStorage.getItem("trytools-time-entries") || "[]"); return list.some((e) => e.label === "Client call" && e.category === "meetings" && e.minutes === 30 && e.date === ${JSON.stringify(
      TODAY
    )}); })()`)) &&
      (await waitFor(`(${bodyText}).includes("Entries this week (9)")`)) &&
      (await waitSection("Weekly time audit", "Client call")) &&
      (await hasButton("Copy audit"))
  );
  check(
    "Previous week shows an empty audit and Next week returns",
    (await clickButton("Previous week")) &&
      (await waitFor(`(${bodyText}).includes("No entries in this week. Start the timer above")`)) &&
      (await clickButton("Next week")) &&
      (await waitFor(`(${bodyText}).includes("Entries this week (9)")`))
  );
  check(
    "Deleting an entry removes it from the list and the audit",
    (await clickAria('Delete entry "Client call"')) &&
      (await waitFor(`!JSON.parse(localStorage.getItem("trytools-time-entries") || "[]").some((e) => e.label === "Client call")`)) &&
      (await waitFor(`(${bodyText}).includes("Entries this week (8)")`))
  );

  /* 5. Productivity Dashboard */
  const habitDaysA = Array.from({ length: 7 }, (_, index) => index === DAY_INDEX);
  const habitDaysB = Array.from({ length: 7 }, () => false);
  await evaluate(
    `(() => {
      localStorage.setItem("trytools-todo-list", ${JSON.stringify(
        JSON.stringify([
          { id: "t1", title: "Renew the car insurance", priority: "high", done: false },
          { id: "t2", title: "Clear inbox", priority: "medium", done: false },
          { id: "t3", title: "Old task", priority: "low", done: true },
        ])
      )});
      localStorage.setItem("trytools-daily-planner", ${JSON.stringify(
        JSON.stringify([
          { id: "p1", time: "09:00", title: "Morning review", done: true },
          { id: "p2", time: "15:00", title: "Call the supplier", done: false },
        ])
      )});
      localStorage.setItem("trytools-daily-habits", ${JSON.stringify(
        JSON.stringify([
          { id: "h1", name: "Walk 30 minutes", target: 5, days: habitDaysA },
          { id: "h2", name: "Read 10 pages", target: 5, days: habitDaysB },
        ])
      )});
      return true;
    })()`
  );

  await go("/tools/productivity-dashboard");
  check("Dashboard loads and is interactive", await waitFor(hydrated("Refresh")));
  check("Dashboard header art loads", await artReady("productivity-dashboard"));
  const dashStats = {
    openTasks: await statValue("Open tasks"),
    activeGoals: await statValue("Active goals"),
    tracked: await statValue("Tracked this week"),
    planned: await statValue("Planned each week"),
  };
  check(
    "Dashboard stats add up the saved data",
    dashStats.openTasks === "2" &&
      dashStats.activeGoals === "4" &&
      dashStats.tracked === "6 h 26 min" &&
      dashStats.planned === "7 h",
    JSON.stringify(dashStats)
  );
  const dashSections = {
    doFirst: await sectionText("Dashboard: do first"),
    today: await sectionText("Dashboard: today"),
    goals: await sectionText("Dashboard: goals"),
    time: await sectionText("Dashboard: time this week"),
    tasks: await sectionText("Dashboard: open tasks"),
    habits: await sectionText("Dashboard: habits today"),
  };
  check(
    "Dashboard Do first shows matrix tasks in order",
    dashSections.doFirst.includes("Send the client report") &&
      dashSections.doFirst.includes("Pay the electricity bill") &&
      dashSections.doFirst.includes("Plan next week's priorities")
  );
  check(
    "Dashboard Today shows today's block and the daily planner",
    dashSections.today.includes("Write launch notes") &&
      dashSections.today.includes("08:00–08:30") &&
      dashSections.today.includes("1 of 2 done.") &&
      dashSections.today.includes("15:00 Call the supplier"),
    dashSections.today.slice(0, 160)
  );
  check(
    "Dashboard Goals shows progress and deadline",
    dashSections.goals.includes("Finish the tax return") &&
      dashSections.goals.includes("50%") &&
      dashSections.goals.includes("10 days left")
  );
  check(
    "Dashboard time card shows the week and top area",
    dashSections.time.includes("Logged on " + TRACKED_DAYS + " of 7 days") && dashSections.time.includes("Deep work")
  );
  check(
    "Dashboard tasks and habits cards show saved items",
    dashSections.tasks.includes("Renew the car insurance") &&
      dashSections.tasks.includes("2 open · 1 done") &&
      dashSections.habits.includes("Walk 30 minutes") &&
      dashSections.habits.includes("Read 10 pages") &&
      dashSections.habits.includes("1 of 2 done today")
  );
  const dashLinks = await evaluate(
    `(() => { const sec = [...document.querySelectorAll("[aria-label]")].find((el) => el.getAttribute("aria-label") === "Open a productivity tool"); return sec ? [...sec.querySelectorAll("a")].map((a) => a.getAttribute("href")) : []; })()`
  );
  check(
    "Dashboard links to all the tools it reads",
    [
      "/tools/goal-tracker",
      "/tools/priority-matrix",
      "/tools/time-blocking-planner",
      "/tools/time-tracker",
      "/tools/todo-list-creator",
      "/tools/daily-planner",
      "/tools/daily-habit-tracker",
      "/tools/pomodoro-timer",
    ].every((href) => dashLinks.includes(href)),
    dashLinks.join(",")
  );
  await evaluate(
    `(() => { const list = JSON.parse(localStorage.getItem("trytools-priority-matrix") || "[]"); list.push({ id: "mx-refresh", title: "Check the backup drive", urgent: true, important: true, done: false }); localStorage.setItem("trytools-priority-matrix", JSON.stringify(list)); return true; })()`
  );
  check(
    "Refresh reads new data from the browser",
    (await clickButton("Refresh")) && (await waitSection("Dashboard: do first", "Check the backup drive")) && (await hasButton("Copy summary"))
  );

  /* 6. All five pages at phone width */
  const mobilePages = [
    { name: "Goal Tracker", path: "/tools/goal-tracker", button: "Add goal" },
    { name: "Priority Matrix", path: "/tools/priority-matrix", button: "Add task" },
    { name: "Time-Blocking Planner", path: "/tools/time-blocking-planner", button: "Add block" },
    { name: "Time Tracker", path: "/tools/time-tracker", button: "Stop and save" },
    { name: "Productivity Dashboard", path: "/tools/productivity-dashboard", button: "Refresh" },
  ];
  for (const page of mobilePages) {
    await viewport(390, 844, true);
    await go(page.path);
    const ready = await waitFor(hydrated(page.button));
    await sleep(250);
    const size = await evaluate(
      `({ overflow: document.documentElement.scrollWidth > window.innerWidth, scroll: document.documentElement.scrollWidth, width: window.innerWidth })`
    );
    check(`${page.name} has no sideways scroll at 390 px`, ready && !size.overflow, JSON.stringify(size));
  }

  /* 7. Planner category guide */
  await viewport(1440, 900, false);
  await go("/categories/planner");
  check("Planner category shows the how-to guide", await waitFor(`(${bodyText}).includes("How to use these together")`));
  const guide = await evaluate(
    `(() => { const sec = [...document.querySelectorAll("section[aria-label]")].find((el) => el.getAttribute("aria-label") === "How to use the Productivity tools together"); if (!sec) return null; return { steps: sec.querySelectorAll("li").length, links: [...sec.querySelectorAll("a")].map((a) => a.getAttribute("href")).join(",") }; })()`
  );
  check(
    "Guide lists five steps with the five tool links",
    Boolean(
      guide &&
        guide.steps === 5 &&
        guide.links ===
          "/tools/productivity-dashboard,/tools/goal-tracker,/tools/priority-matrix,/tools/time-blocking-planner,/tools/time-tracker"
    ),
    JSON.stringify(guide)
  );

  /* 8. No runtime errors */
  check("No page errors or console errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

  const passed = results.filter((item) => item.ok).length;
  console.log(`\nProductivity UI smoke: ${passed}/${results.length} checks passed.`);
  await cleanup();
  process.exit(failed ? 1 : 0);
} catch (error) {
  console.error("FAIL productivity UI smoke:", error?.message || error);
  await cleanup();
  process.exit(1);
}
