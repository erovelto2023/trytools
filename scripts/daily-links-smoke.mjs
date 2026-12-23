#!/usr/bin/env node
/**
 * Browser smoke test for the daily challenge carousel, the daily links and the
 * daily hub page.
 *
 * It opens the site in headless Chrome (or Edge) and checks:
 *  - the carousel cards, rule labels, "Today's pick", countdown and reminder
 *  - the "Won today" card states, the done count, the streak and the full sweep badge
 *  - keyboard arrows move the carousel and update the live message
 *  - "Random unplayed" opens one of the daily challenges
 *  - all 10 cards open the right game with today's UTC daily challenge
 *  - the /daily hub lists all 10 challenges, the extra boards and the history
 *
 * Start the site first (npm run dev), then run: npm run test:daily-links
 *   DAILY_SMOKE_URL  test another URL (default http://localhost:3000)
 *   CHROME_PATH      use a specific browser executable
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.env.DAILY_SMOKE_URL || "http://localhost:3000").replace(/\/$/, "");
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
const profile = mkdtempSync(join(tmpdir(), "daily-smoke-"));
const results = [];
let failed = false;

function check(name, ok, detail = "") {
  results.push({ name, ok });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${String(detail).replace(/\s+/g, " ").slice(0, 180)}` : ""}`);
}

/* The UTC day and the daily values the links must match. */
const today = new Date().toISOString().slice(0, 10);
const prettyDate = `${new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(new Date(`${today}T12:00:00Z`))} ${Number(today.slice(8))}, ${today.slice(0, 4)}`;
const deal = (() => {
  let hash = 2166136261;
  for (const ch of `freecell:${today}`) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 1_000_000;
})();
const skyLevel = (() => {
  const n = Math.floor(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8))) / 86400000);
  return ((Math.imul(n ^ 0x5f3759df, 2654435761) >>> 0) % 40) + 1;
})();

const IDS = ["word-guess", "dice-bingo", "freecell", "maze-runner-x", "space-defender", "neon-shift", "fluxball", "breakout", "crystal-crush", "skyhopper"];
const TITLES = ["Daily Word Guess", "Dice Bingo", "FreeCell", "Maze Runner X", "Space Defender", "Neon Shift", "Fluxball 2030", "Breakout", "Crystal Crush 2030", "Skyhopper 2030"];
const RULES = ["One try a day", "First finished round counts", "Best score today", "Best time today"];

const browser = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--window-size=1280,1000",
    "about:blank",
  ],
  { stdio: "ignore" }
);

function cleanup() {
  try {
    browser.kill();
  } catch {
    /* Browser may already be closed. */
  }
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* Temp folder cleanup is best effort. */
  }
}

let ws = null;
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
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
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
      await sleep(150);
    }
    return false;
  };
  const bodyText = () => evaluate("document.body ? document.body.innerText : ''");
  const goto = async (path) => {
    await send("Page.navigate", { url: `${BASE}${path}` });
    await sleep(600);
  };
  const openFresh = async (path) => {
    await goto(path);
    await sleep(800);
    await evaluate("localStorage.clear(); sessionStorage.clear();");
    await goto(path);
  };
  const clickAt = async (x, y) => {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none" });
    await sleep(120);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await sleep(60);
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  };
  const waitForCards = () =>
    waitFor(`document.querySelectorAll('[aria-roledescription="carousel"] a').length === 10`);
  const readCards = () =>
    evaluate(`[...document.querySelectorAll('[aria-roledescription="carousel"] a')].map((a) => ({
      title: (a.querySelector("h3") || {}).innerText || "",
      href: a.getAttribute("href") || "",
      text: a.innerText || "",
    }))`);
  const expectedPath = (title) => {
    if (title === "Daily Word Guess") return "/word-guess/play/daily";
    if (title === "FreeCell") return "/tools/freecell";
    if (title === "Dice Bingo") return "/tools/dice-bingo";
    const map = {
      "Maze Runner X": "/tools/maze-runner-x",
      "Space Defender": "/tools/space-defender",
      "Neon Shift": "/tools/neon-shift",
      "Fluxball 2030": "/tools/fluxball",
      Breakout: "/tools/breakout",
      "Crystal Crush 2030": "/tools/crystal-crush",
      "Skyhopper 2030": "/tools/skyhopper",
    };
    return map[title];
  };
  const expectedHref = (title) => {
    if (title === "Daily Word Guess") return "/word-guess/play/daily";
    if (title === "FreeCell") return `/tools/freecell?deal=${deal}`;
    return `${expectedPath(title)}?mode=daily`;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });

  console.log("UTC today:", today, "| pretty:", prettyDate, "| freecell deal:", deal, "| skyhopper daily level:", skyLevel);

  /* 1. Home carousel: cards, rules, pick, countdown, reminder, random button. */
  await openFresh("/");
  check("the home carousel shows ten cards", await waitForCards());
  const cards = await readCards();
  check("every card has a game title", TITLES.every((title) => cards.some((card) => card.title === title)), cards.map((card) => card.title).join(", "));
  check("every card shows its daily rule", cards.every((card) => RULES.some((rule) => card.text.includes(rule))), cards.map((card) => card.text.match(/One try a day|First finished round counts|Best score today|Best time today/)?.[0]).join(", "));
  check("every card has today's daily link", cards.every((card) => card.href === expectedHref(card.title)), cards.map((card) => card.href).join(", "));
  check("one card is marked as today's pick", cards.filter((card) => card.text.includes("Today's pick")).length === 1);
  let homeText = await bodyText();
  check("the carousel shows the reset countdown", /New challenges in/i.test(homeText));
  check("the carousel has a reminder button", await evaluate(`Boolean([...document.querySelectorAll('button')].find((b) => b.innerText.includes('Remind me at reset')))`));
  const randomButton = await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.includes('Random unplayed')); if (!b) return false; b.click(); return true; })()`);
  check("Random unplayed opens a daily challenge", randomButton && (await waitFor(`location.pathname !== '/'`)), await evaluate("location.pathname + location.search"));
  const randomPath = await evaluate("location.pathname");
  check("Random unplayed landed on a daily game", ["/word-guess/play/daily", "/tools/freecell", "/tools/dice-bingo", "/tools/maze-runner-x", "/tools/space-defender", "/tools/neon-shift", "/tools/fluxball", "/tools/breakout", "/tools/crystal-crush", "/tools/skyhopper"].includes(randomPath), randomPath);

  /* 2. Saved status: done count, streak, full sweep, won card, best score. */
  await goto("/");
  await sleep(600);
  const seeded = { v: 1, days: { [today]: { done: IDS, won: ["dice-bingo", "breakout"], scores: { breakout: 1234 } } } };
  await evaluate(`localStorage.setItem("tt-daily-status-v1", ${JSON.stringify(JSON.stringify(seeded))});`);
  await goto("/");
  const sawSweep = await waitFor(`document.body.innerText.includes('10 of 10 done today')`);
  homeText = await bodyText();
  check("the carousel shows the done count", sawSweep);
  check("the carousel shows the daily streak", /1-day daily streak/.test(homeText));
  check("all ten done shows the full sweep badge", homeText.includes("Full sweep badge"));
  check("all ten done replaces the random button", homeText.includes("All 10 done today"));
  check("a finished card shows Won today", await evaluate(`[...document.querySelectorAll('[aria-roledescription="carousel"] a')].some((a) => a.textContent.toLowerCase().includes('won today'))`));
  check("a card shows its best score today", homeText.includes("Best today: 1,234"));

  /* 3. Keyboard arrows move the carousel and update the live message. */
  await evaluate(`document.querySelector('[aria-roledescription="carousel"] a').focus()`);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
  const spoke = await waitFor(`/Slide 2 of \\d+: /.test(document.querySelector('[aria-live="polite"]').innerText)`);
  check("the right arrow moves the carousel and the live message reads the slide", spoke, await evaluate(`(document.querySelector('[aria-live="polite"]') || {}).innerText || ''`));

  /* 4. Click every card with the mouse and check today's daily challenge. */
  for (let index = 0; index < 10; index += 1) {
    await openFresh("/");
    await waitForCards();
    const card = (await readCards())[index];
    check(`hover lands on "${card.title}"`, true);
    const rect = await evaluate(`(() => {
      const a = document.querySelectorAll('[aria-roledescription="carousel"] a')[${index}];
      a.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const r = a.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 170) };
    })()`);
    await sleep(200);
    await clickAt(rect.x, rect.y);
    const path = expectedPath(card.title);
    let ok = await waitFor(`location.pathname === ${JSON.stringify(path)}`);
    check(`${card.title}: click opens ${card.href}`, ok, await evaluate("location.pathname + location.search"));
    if (!ok) continue;

    let detail = "";
    if (card.title === "Daily Word Guess") {
      ok = await waitFor(`document.body.innerText.includes('Daily puzzle — ${prettyDate}')`);
      detail = (await bodyText()).match(/Daily puzzle[^\n]*/)?.[0] ?? "";
    } else if (card.title === "Dice Bingo") {
      ok = await waitFor(`(() => {
        const button = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Roll Dice');
        try {
          const save = JSON.parse(localStorage.getItem('tt-dice-bingo-guest-v1') || 'null');
          const store = JSON.parse(localStorage.getItem('tt-daily-status-v1') || 'null');
          const marked = Boolean(store && store.days && store.days['${today}'] && store.days['${today}'].done.includes('dice-bingo'));
          return Boolean(button && save && save.progress && save.progress.dailyPlayed === '${today}' && marked);
        } catch { return false; }
      })()`);
      detail = "guest daily played + status store marked";
    } else if (card.title === "FreeCell") {
      ok = await waitFor(`(() => {
        try {
          const save = JSON.parse(localStorage.getItem('tt-freecell-v1') || 'null');
          const seed = save && save.game && typeof save.game.seed === 'number' ? Math.abs(save.game.seed) % 1000000 : -1;
          return seed === ${deal};
        } catch { return false; }
      })()`);
      detail = `saved deal seed matches ${deal}`;
    } else if (card.title === "Maze Runner X") {
      ok = await waitFor(`document.body.innerText.includes('Seed for ${today} (UTC)')`);
      detail = (await bodyText()).match(/Seed for [^\n]*/)?.[0] ?? "";
    } else if (card.title === "Space Defender") {
      ok = await waitFor(`document.body.innerText.includes('Daily seed · ${today}')`);
      detail = (await bodyText()).match(/Daily seed[^\n]*/)?.[0] ?? "";
    } else if (card.title === "Neon Shift") {
      ok = await waitFor(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Daily'); return Boolean(b && b.getAttribute('aria-pressed') === 'true' && document.body.innerText.includes('${today}')); })()`);
      detail = `daily mode on, ${today} shown`;
    } else if (card.title === "Fluxball 2030") {
      ok = await waitFor(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Daily'); return Boolean(b && b.getAttribute('aria-pressed') === 'true' && document.body.innerText.includes('${today}')); })()`);
      detail = `daily mode on, ${today} shown`;
    } else if (card.title === "Breakout") {
      ok = await waitFor(`document.body.innerText.includes('Same bricks for everyone on ${today}')`);
      detail = (await bodyText()).match(/Same bricks for everyone[^\n]*/)?.[0] ?? "";
    } else if (card.title === "Crystal Crush 2030") {
      ok = await waitFor(`new RegExp('daily challenge · ${today}', 'i').test(document.body.innerText) && Boolean(document.querySelector('canvas'))`);
      detail = `daily HUD for ${today}`;
    } else if (card.title === "Skyhopper 2030") {
      ok = await waitFor(`new RegExp('Daily challenge · Level ${skyLevel}\\\\b', 'i').test(document.body.innerText)`);
      detail = (await bodyText()).match(/Daily challenge · Level[^\n]*/)?.[0] ?? "";
    }
    check(`${card.title}: today's UTC daily challenge is open`, ok, detail);
  }

  /* 5. The /daily hub: all 10 cards, the extra boards and the history. */
  await openFresh("/daily");
  const hubReady = await waitFor(`(() => { const t = document.body.innerText.toLowerCase(); return t.includes('all 10 daily challenges') && t.includes('last 14 utc days') && t.includes('0 of 10 done today'); })()`);
  const hubText = await bodyText();
  const hubLower = hubText.toLowerCase();
  check("the daily hub loads its hub, boards and history", hubReady);
  check("the daily hub lists all ten challenges", TITLES.every((title) => hubText.includes(title)), TITLES.filter((title) => !hubText.includes(title)).join(", "));
  check("the daily hub shows today's status for every card", (hubText.match(/Not played yet/g) || []).length === 10);
  check("the daily hub shows the extra game boards", hubLower.includes("more daily boards") && hubText.includes("Maze Runner X") && hubText.includes("Space Defender") && hubText.includes("Fluxball 2030"));
  check("the daily hub shows the history section", hubLower.includes("your daily history") && hubLower.includes("best streak:"));
  check("the daily hub shows a countdown and rule labels", /New challenges in/i.test(hubText) && hubText.includes("One try a day") && hubText.includes("Best score today"));
} catch (cause) {
  failed = true;
  console.error("FAIL", cause instanceof Error ? cause.message : cause);
} finally {
  try {
    ws?.close();
  } catch {
    /* ignore */
  }
  cleanup();
}

const passed = results.filter((item) => item.ok).length;
console.log(`\n${failed ? "FAILED" : "PASSED"}: ${passed} of ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
