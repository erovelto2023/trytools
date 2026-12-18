#!/usr/bin/env node
/**
 * Browser smoke test for Crystal Crush 2030.
 *
 * Opens the game in headless Chrome (or Edge) and checks the main flows:
 * menu, map preview, play screen, keyboard cursor, pause, resume after a
 * reload, and the mobile layout. No test framework is needed.
 *
 * Start the site first (npm run dev), then run: npm run test:crystalcrush-ui
 *   CC_SMOKE_URL  test another URL (default http://localhost:3000/tools/crystal-crush)
 *   CHROME_PATH   use a specific browser executable
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL = process.env.CC_SMOKE_URL || "http://localhost:3000/tools/crystal-crush";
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
const profile = mkdtempSync(join(tmpdir(), "cc-smoke-"));
const results = [];

function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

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
  const errors = [];
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      errors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || "exception");
    } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      errors.push(msg.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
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

  const clickText = (text) =>
    evaluate(`(() => {
      const button = [...document.querySelectorAll("button")].find((b) => (b.innerText || "").includes(${JSON.stringify(text)}));
      if (!button) return false;
      button.click();
      return true;
    })()`);

  const press = async (key, code, keyCode) => {
    await send("Input.dispatchKeyEvent", {
      type: "rawKeyDown",
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key,
      code,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
    });
    await sleep(120);
  };

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: URL });

  // 1. Menu
  const menuReady = await waitFor(`document.body && document.body.innerText.includes("PLAY CAMPAIGN")`);
  check("menu renders", menuReady);
  if (!menuReady) throw new Error("the game menu did not render");
  await evaluate(`localStorage.removeItem("tt-crystal-crush-progress-v1"); localStorage.removeItem("tt-crystal-crush-resume-v1"); true`);

  // 2. Map with level preview
  await clickText("PLAY CAMPAIGN");
  const mapReady = await waitFor(
    `document.body.innerText.includes("Crystal Network Map") && document.body.innerText.includes("Goal:") && document.body.innerText.includes("Play level 1")`
  );
  check("map shows level preview with goal", mapReady);

  // 3. Start level 1 from the preview
  await clickText("Play level 1");
  const playReady = await waitFor(`Boolean(document.querySelector("canvas.cc-canvas"))`);
  check("level 1 opens the board", playReady);
  if (!playReady) throw new Error("the board did not open");
  await sleep(600);

  const boardInfo = await evaluate(`(() => {
    const c = document.querySelector("canvas.cc-canvas");
    const r = c.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), backing: c.width };
  })()`);
  check("canvas is drawn at screen size", boardInfo.w > 200 && boardInfo.backing >= boardInfo.w, JSON.stringify(boardInfo));

  const bgLoaded = await evaluate(`fetch("/crystal-crush/backgrounds/forest.jpg").then((r) => r.ok && (r.headers.get("content-type") || "").includes("image"))`);
  check("world background image is served", bgLoaded === true);

  // 4. Keyboard cursor and selection
  await press("ArrowRight", "ArrowRight", 39);
  const cursorStatus = await evaluate(`document.getElementById("cc-board-status")?.textContent || ""`);
  check("arrow key shows a keyboard cursor", /^Row \d, column \d:/.test(cursorStatus), cursorStatus);
  await press("Enter", "Enter", 13);
  const selectStatus = await evaluate(`document.getElementById("cc-board-status")?.textContent || ""`);
  check("Enter selects a crystal", selectStatus.includes("Selected row"), selectStatus);

  // 5. Pause and resume
  await press("Escape", "Escape", 27);
  const paused = await waitFor(`Boolean(document.querySelector('[aria-label="Game paused"]'))`, 3000);
  check("Escape pauses the game", paused);
  await press("Escape", "Escape", 27);
  const resumed = await waitFor(`!document.querySelector('[aria-label="Game paused"]')`, 3000);
  check("Escape resumes the game", resumed);

  // 6. Resume after a reload
  await sleep(300);
  const hasSave = await evaluate(`Boolean(localStorage.getItem("tt-crystal-crush-resume-v1"))`);
  check("a run is saved while playing", hasSave === true);
  await send("Page.reload", { ignoreCache: false });
  // The panel text is shown in capitals by CSS, so compare without case.
  const backAtMenu = await waitFor(
    `document.body && document.body.innerText.toUpperCase().includes("SAVED RUN")`,
    30000
  );
  check("saved run appears on the menu after reload", backAtMenu);
  if (backAtMenu) {
    await clickText("Resume");
    const restored = await waitFor(
      `Boolean(document.querySelector("canvas.cc-canvas")) && document.body.innerText.includes("Level 1")`,
      10000
    );
    check("Resume restores the level", restored);
  }

  // 7. Mobile layout
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(700);
  const mobile = await evaluate(`(() => {
    const c = document.querySelector("canvas.cc-canvas");
    const r = c ? c.getBoundingClientRect() : { width: 0 };
    const overflow = [...document.querySelectorAll(".cc-root *")].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).length;
    return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, canvas: Math.round(r.width), overflow };
  })()`);
  check(
    "mobile layout has no horizontal overflow",
    mobile.scrollWidth <= mobile.innerWidth && mobile.canvas > 200 && mobile.overflow === 0,
    JSON.stringify(mobile)
  );

  // 8. No console errors
  check("no console errors or exceptions", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (error) {
  check("smoke test run", false, error instanceof Error ? error.message : String(error));
} finally {
  try {
    ws?.close();
  } catch {
    /* Socket may already be closed. */
  }
  cleanup();
}

const failed = results.filter((item) => !item.ok);
if (failed.length > 0) {
  console.log(`\n${failed.length} check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} checks passed.`);
