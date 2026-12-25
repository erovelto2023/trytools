#!/usr/bin/env node
/**
 * Browser smoke test for Clipwright Studio (/clipwright).
 *
 * Opens the studio in headless Chrome (or Edge) and uses the real UI:
 *   1. Home: starter project, templates, form check, create a project
 *   2. Storyboard: scene edits, add, move, duplicate, delete, preview, draft, script split, SRT
 *   3. Prompter: auto-scroll, pause, reset, mirror, text size
 *   4. Shorts: clip finder, results, make a short project
 *   5. Cuts: add local videos, trim, reorder, play all, CSV, reload, remove
 *   6. Brand & data: brand kit, backup, delete all, restore, bad backup file
 *   7. New tools: undo/redo, user templates, preview guides and title card,
 *      subtitle import and clip trimming, voice recording, cut-list captions,
 *      video render, camera and screen recorder, one-project export/import,
 *      drag and drop, older copy, save-state warning, project search,
 *      keyboard shortcuts
 *   8. Phone width: no sideways scroll on every workspace
 * It also fails on any page error or console error.
 *
 * Start the site first (npm run dev), then run: npm run test:clipwright-ui
 *   CLIPWRIGHT_SMOKE_URL  test another URL (default http://127.0.0.1:3000)
 *   CHROME_PATH           use a specific browser executable
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const BASE = (process.env.CLIPWRIGHT_SMOKE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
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
const profile = mkdtempSync(join(tmpdir(), "clipwright-smoke-"));
const workDir = mkdtempSync(join(tmpdir(), "clipwright-files-"));
const downloadDir = mkdtempSync(join(tmpdir(), "clipwright-downloads-"));
const results = [];
let failed = false;

function check(name, ok, detail = "") {
  results.push({ name, ok });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${String(detail).replace(/\s+/g, " ").slice(0, 200)}` : ""}`);
}

function clock(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** A small mono WAV file, used as editor music in the smoke test. */
function makeWav(seconds = 1.5, rate = 8000) {
  const samples = Math.floor(seconds * rate);
  const buf = Buffer.alloc(44 + samples * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i += 1) {
    buf.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 440) * 0.3 * 32767), 44 + i * 2);
  }
  return buf;
}

/** A WAV with three loud tone bursts and two clear pauses, used for loudness, beats and pause cutting. */
function makeTonesWav() {
  const rate = 8000;
  const seconds = 4;
  const samples = seconds * rate;
  const buf = Buffer.alloc(44 + samples * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i += 1) {
    const t = i / rate;
    const loud = (t >= 0.1 && t < 1.0) || (t >= 1.8 && t < 2.6) || (t >= 3.5 && t < 4.0);
    buf.writeInt16LE(loud ? Math.round(Math.sin(t * 2 * Math.PI * 440) * 0.35 * 32767) : 0, 44 + i * 2);
  }
  return buf;
}

/** A small solid-colour PNG file, used for exact colour checks in the editor preview. */
function makeSolidPng(r, g, b, width = 8, height = 8) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    for (let x = 0; x < width; x += 1) {
      raw[row + 1 + x * 3] = r;
      raw[row + 2 + x * 3] = g;
      raw[row + 3 + x * 3] = b;
    }
  }
  const table = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = table[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body), 0);
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const browser = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--autoplay-policy=no-user-gesture-required",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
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
  for (const dir of [profile, workDir, downloadDir]) {
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* Temp cleanup is best effort. */
    }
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
  const viewport = (width, height, mobile = false) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });

  const bodyText = `document.body.textContent.replace(/\\s+/g, " ")`;
  const projectsExpr = `JSON.parse(localStorage.getItem("clipwright-projects-v1") || "null")`;
  const brandExpr = `JSON.parse(localStorage.getItem("clipwright-brand-v1") || "null")`;
  const activeExpr = `localStorage.getItem("clipwright-active-v1")`;
  const hasButton = (label) =>
    evaluate(
      `[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(
        label
      )} || b.getAttribute("aria-label") === ${JSON.stringify(label)})`
    );
  const hasAria = (label) =>
    evaluate(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === ${JSON.stringify(label)})`);
  const clickExact = (label) =>
    evaluate(
      `(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(
        label
      )}); if (!b) return false; b.click(); return true; })()`
    );
  const clickInclude = (label) =>
    evaluate(
      `(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(
        label
      )})); if (!b) return false; b.click(); return true; })()`
    );
  const clickAria = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); if (!el) return false; el.click(); return true; })()`
    );
  const confirmAria = async (label) => {
    const first = await clickAria(label);
    await sleep(160);
    const second = await clickAria(label);
    return first && second;
  };
  const clickNav = (label) =>
    evaluate(
      `(() => { const nav = document.querySelector('nav[aria-label="Studio workspaces"]'); if (!nav) return false; const b = [...nav.querySelectorAll("button")].find((x) => x.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(
        label
      )}); if (!b) return false; b.click(); return true; })()`
    );
  const clickSidebarProject = (name) =>
    evaluate(
      `(() => { const aside = document.querySelector("aside"); if (!aside) return false; const b = [...aside.querySelectorAll("button")].find((x) => x.textContent.includes(${JSON.stringify(
        name
      )}) && x.textContent.includes("scenes")); if (!b) return false; b.click(); return true; })()`
    );
  const setAria = (label, value) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); if (!el) return "no-el"; const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype; const setter = Object.getOwnPropertyDescriptor(proto, "value").set; setter.call(el, ${JSON.stringify(
        value
      )}); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); return "ok"; })()`
    );
  const ariaValue = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); return el ? el.value : null; })()`
    );
  const ariaPressed = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); return el ? el.getAttribute("aria-pressed") : null; })()`
    );
  const ariaSelected = (label) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); return el ? el.getAttribute("aria-selected") : null; })()`
    );
  const editorStep = async (label) => {
    const ok = await clickAria(`Editor step ${label}`);
    if (ok) await sleep(200);
    return ok;
  };
  const statValue = (label) =>
    evaluate(
      `(() => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === ${JSON.stringify(
        label
      )}); return p && p.nextElementSibling ? p.nextElementSibling.textContent.trim() : null; })()`
    );
  const sectionExpr = (label) =>
    `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((node) => node.getAttribute("aria-label") === ${JSON.stringify(
      label
    )}); return el ? el.textContent.replace(/\\s+/g, " ").trim() : ""; })()`;
  const sectionText = (label) => evaluate(sectionExpr(label));
  const storedProjects = () => evaluate(projectsExpr);
  const storedBrand = () => evaluate(brandExpr);
  const storedActive = () => evaluate(activeExpr);
  const countText = (needle) =>
    evaluate(`(${bodyText}).split(${JSON.stringify(needle)}).length - 1`);
  const setFiles = async (selector, files) => {
    const { root } = await send("DOM.getDocument", { depth: 1 });
    const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error(`file input not found: ${selector}`);
    await send("DOM.setFileInputFiles", { nodeId, files });
  };
  const waitDownload = async (name, timeout = 10000) => {
    const end = Date.now() + timeout;
    const path = join(downloadDir, name);
    while (Date.now() < end) {
      if (existsSync(path) && !existsSync(`${path}.crdownload`)) {
        const text = readFileSync(path, "utf8");
        if (text.length > 0) return text;
      }
      await sleep(150);
    }
    return "";
  };
  const waitFileSize = async (name, timeout = 12000) => {
    const end = Date.now() + timeout;
    const path = join(downloadDir, name);
    while (Date.now() < end) {
      if (existsSync(path) && !existsSync(`${path}.crdownload`)) {
        const size = statSync(path).size;
        if (size > 0) return size;
      }
      await sleep(150);
    }
    return 0;
  };
  const dropFile = (name, content, type = "application/json") =>
    evaluate(`(() => {
      const dt = new DataTransfer();
      dt.items.add(new File([${JSON.stringify(content)}], ${JSON.stringify(name)}, { type: ${JSON.stringify(type)} }));
      const target = document.querySelector("#clipwright-workspace") || document.body;
      target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
      return true;
    })()`);
  const recordVideo = (ms) =>
    evaluate(`(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 160;
      canvas.height = 90;
      const ctx = canvas.getContext("2d");
      const stream = canvas.captureStream(15);
      const mime = ["video/webm;codecs=vp8", "video/webm", "video/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mime) return { error: "no recorder format" };
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data && event.data.size) chunks.push(event.data); };
      const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
      let tick = 0;
      const paint = setInterval(() => {
        tick += 1;
        ctx.fillStyle = tick % 2 ? "#0a0d12" : "#c8f560";
        ctx.fillRect(0, 0, 160, 90);
        ctx.fillStyle = tick % 2 ? "#ff8a5b" : "#0a0d12";
        ctx.fillRect((tick * 9) % 140, 25, 20, 40);
      }, 40);
      recorder.start();
      await new Promise((resolve) => setTimeout(resolve, ${Number(ms)}));
      recorder.stop();
      await stopped;
      clearInterval(paint);
      const bytes = new Uint8Array(await new Blob(chunks, { type: mime }).arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return { mime, size: bytes.length, b64: btoa(binary) };
    })()`);

  await send("Page.enable");
  await send("Runtime.enable");
  await send("DOM.enable");
  await send("Page.bringToFront");
  try {
    await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloadDir, eventsEnabled: false });
  } catch {
    await send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: downloadDir });
  }
  await viewport(1440, 1000, false);

  /* 1. Home */
  await go("/clipwright");
  check(
    "Clipwright Studio loads and is interactive",
    await waitFor(
      `(${bodyText}).includes("Plan the next video in one clear flow.") && [...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Create project")`
    )
  );
  check(
    "The site header and footer step aside on /clipwright",
    await evaluate(
      `document.querySelectorAll('a[aria-label="TryTools home"], a[href="/tools"], footer').length === 0 && Boolean(document.querySelector('nav[aria-label="Studio workspaces"]'))`
    )
  );
  check(
    "First visit starts with the sample project",
    await waitFor(`(() => { const list = ${projectsExpr}; return Array.isArray(list) && list.length === 1 && list[0].id === "proj-sample" && list[0].name === "Northstar report demo" && list[0].scenes.length === 5; })()`)
  );
  check(
    "Home lists eight templates and the sample project",
    (await sectionText("Video templates")).includes("8 original structures") &&
      (await evaluate(`document.querySelectorAll('[aria-label="Video templates"] button').length`)) === 8 &&
      (await sectionText("Recent projects")).includes("Northstar report demo") &&
      (await storedActive()) === "proj-sample"
  );
  check("Home checks the project name", (await clickExact("Create project")) && (await waitFor(`(${bodyText}).includes("Add a project name first.")`)) && (await storedProjects()).length === 1);
  check(
    "A template card can be picked",
    (await clickInclude("Three quick tips")) &&
      (await waitFor(`(() => { const b = [...document.querySelectorAll('[aria-label="Video templates"] button')].find((x) => x.textContent.includes("Three quick tips")); return b && b.getAttribute("aria-pressed") === "true"; })()`))
  );
  await setAria("Project name", "Spring launch test");
  await setAria("Topic or angle", "a calmer inbox");
  await setAria("Audience", "founders");
  check("Create project opens the new storyboard", (await clickExact("Create project")) && (await waitFor(`(${bodyText}).includes("Draft or rebuild scenes") && document.body.textContent.includes("Spring launch test")`)));
  const created = await storedProjects();
  const spring = created[0];
  check(
    "New project is saved with template scenes and topic words",
    created.length === 2 &&
      spring.name === "Spring launch test" &&
      spring.templateId === "listicle" &&
      spring.aspect === "9:16" &&
      spring.scenes.length === 5 &&
      spring.scenes.some((scene) => scene.narration.includes("a calmer inbox")),
    JSON.stringify({ name: spring?.name, templateId: spring?.templateId, scenes: spring?.scenes?.length })
  );
  check(
    "Storyboard header shows the new project stats",
    (await statValue("Scenes")) === "5" &&
      (await statValue("Runtime")) === clock(spring.scenes.reduce((sum, scene) => sum + scene.seconds, 0)) &&
      (await statValue("Template")) === "Three quick tips"
  );

  /* 2. Storyboard editing */
  const originalIds = spring.scenes.map((scene) => scene.id);
  const originalFirst = spring.scenes[0].seconds;
  const originalTotal = spring.scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  await setAria("Scene 1 narration", "Here is my custom opening line for the test.");
  await setAria("Scene 1 title", "Custom open");
  await setAria("Scene 1 seconds", "8");
  check(
    "Editing scene 1 saves the line, title and seconds",
    await waitFor(`(() => { const s = ${projectsExpr}[0].scenes[0]; return s.narration === "Here is my custom opening line for the test." && s.title === "Custom open" && s.seconds === 8; })()`)
  );
  check(
    "Runtime stat follows the new scene timing",
    (await waitFor(`(() => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === "Runtime"); return p && p.nextElementSibling && p.nextElementSibling.textContent.trim() === ${JSON.stringify(
      clock(originalTotal - originalFirst + 8)
    )}; })()`))
  );
  check("Add scene adds a scene at the end", (await clickExact("Add scene")) && (await waitFor(`${projectsExpr}[0].scenes.length === 6`)) && (await statValue("Scenes")) === "6");
  check(
    "Scene moves down and back up",
    (await clickAria("Move scene 1 down")) &&
      (await waitFor(`${projectsExpr}[0].scenes[0].id === ${JSON.stringify(originalIds[1])}`)) &&
      (await clickAria("Move scene 2 up")) &&
      (await waitFor(`${projectsExpr}[0].scenes[0].id === ${JSON.stringify(originalIds[0])}`))
  );
  check("Duplicate scene copies scene 1", (await clickAria("Duplicate scene 1")) && (await waitFor(`${projectsExpr}[0].scenes.length === 7 && ${projectsExpr}[0].scenes[1].title === "Custom open"`)));
  check(
    "Delete scene asks to confirm, then removes the copy and the added scene",
    (await confirmAria("Delete scene 2")) &&
      (await waitFor(`${projectsExpr}[0].scenes.length === 6 && ${projectsExpr}[0].scenes[0].id === ${JSON.stringify(originalIds[0])} && ${projectsExpr}[0].scenes[1].id === ${JSON.stringify(originalIds[1])}`)) &&
      (await confirmAria("Delete scene 6")) &&
      (await waitFor(`${projectsExpr}[0].scenes.length === 5`))
  );
  const previewOpened = (await clickExact("Preview")) && (await waitFor(`(${sectionExpr("Storyboard preview")}).includes("Scene 1 of 5")`));
  const previewPlaying = previewOpened && (await clickAria("Play preview")) && (await waitFor(`(${sectionExpr("Storyboard preview")}).includes("Pause")`, 5000));
  await sleep(1300);
  const previewAdvanced = /Scene 1 of 5 · 0:0[1-9]/.test(await sectionText("Storyboard preview"));
  check(
    "Preview plays scene 1, moves to scene 2 and closes",
    previewPlaying &&
      previewAdvanced &&
      (await clickAria("Next scene")) &&
      (await waitFor(`(${sectionExpr("Storyboard preview")}).includes("Scene 2 of 5")`)) &&
      (await clickExact("Close")) &&
      (await waitFor(`!(${bodyText}).includes("Storyboard preview")`)),
    await sectionText("Storyboard preview")
  );
  await setAria("Draft template", "demo");
  await setAria("Draft topic", "the new report");
  await setAria("Draft audience", "team leads");
  check(
    "Build draft replaces scenes from a template with the project words",
    (await confirmAria("Build draft from template")) &&
      (await waitFor(`(() => { const p = ${projectsExpr}[0]; return p.templateId === "demo" && p.scenes.length === 5 && p.scenes[0].kind === "hook" && p.scenes[0].narration.includes("the new report") && p.scenes[2].narration.includes("Spring launch test"); })()`)) &&
      (await waitFor(`(${bodyText}).includes('Built 5 scenes from "Product demo"')`))
  );
  await setAria("Paste a script", "First paragraph line here.\n\nSecond paragraph with more words.\n\nThird paragraph call to action.");
  check(
    "Split into scenes turns three paragraphs into hook, point and call to action",
    (await confirmAria("Split script into scenes")) &&
      (await waitFor(`(() => { const s = ${projectsExpr}[0].scenes; return s.length === 3 && s[0].kind === "hook" && s[1].kind === "point" && s[2].kind === "cta" && s[1].narration === "Second paragraph with more words."; })()`)) &&
      (await waitFor(`(${bodyText}).includes("Split the script into 3 scenes")`)),
    await sectionText("Scenes")
  );
  check(
    "Copy buttons and SRT download are offered",
    (await hasAria("Copy narration script")) && (await hasAria("Copy the full shot sheet")) && (await clickExact("Download SRT")) === true
  );
  const srt = await waitDownload("Spring-launch-test.srt");
  check(
    "SRT file has three timed cues from the scenes",
    srt.startsWith("1\n00:00:00,000 --> 00:00:02,000\nFirst paragraph line here.") &&
      srt.includes("Third paragraph call to action.") &&
      srt.split("-->").length - 1 === 3,
    srt.slice(0, 120)
  );

  /* 3. Prompter */
  check("Open prompter goes to the Prompter workspace", (await clickExact("Open prompter")) && (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Prompter screen")`)));
  check(
    "Prompter shows the narration and word count",
    (await sectionText("Scrolling script")).includes("First paragraph line here.") &&
      (await evaluate(`(${bodyText}).includes("14 words · about")`)) &&
      (await evaluate(`(${bodyText}).includes("to read")`)),
    await sectionText("Prompter controls")
  );
  const scrollTop = () => evaluate(`[...document.querySelectorAll("[aria-label]")].find((el) => el.getAttribute("aria-label") === "Scrolling script").scrollTop`);
  const scrollStarted =
    (await clickAria("Start scrolling")) &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Pause scrolling")`));
  await sleep(900);
  const scrolledTo = await scrollTop();
  check("Start scrolls the script down", scrollStarted && scrolledTo > 8, `scrollTop=${scrolledTo}`);
  await clickAria("Pause scrolling");
  await sleep(200);
  const pausedAt = await scrollTop();
  await sleep(450);
  check("Pause stops the scroll", Math.abs((await scrollTop()) - pausedAt) <= 1, `${pausedAt} -> ${await scrollTop()}`);
  const resetOk =
    (await clickAria("Reset prompter")) &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].find((el) => el.getAttribute("aria-label") === "Scrolling script").scrollTop === 0`)) &&
    (await evaluate(`(${bodyText}).includes("Ready when you are.")`));
  check("Reset returns the script to the top", resetOk);
  const toggleMirror = () =>
    evaluate(`(() => { const label = [...document.querySelectorAll("label")].find((el) => el.textContent.trim() === "Mirror text"); const box = label && label.querySelector('input[type="checkbox"]'); if (!box) return false; box.click(); return true; })()`);
  const mirroredExpr = `[...document.querySelectorAll('[aria-label="Scrolling script"] div')].some((el) => el.style.transform === "scaleX(-1)")`;
  check("Mirror text flips the script and flips back", (await toggleMirror()) && (await waitFor(mirroredExpr)) && (await toggleMirror()) && (await waitFor(`!(${mirroredExpr})`)));
  check(
    "Text size slider changes the script size",
    (await setAria("Text size", "70")) === "ok" && (await waitFor(`[...document.querySelectorAll('[aria-label="Scrolling script"] div')].some((el) => el.style.fontSize === "70px")`))
  );

  /* 4. Shorts */
  await clickNav("Shorts");
  check(
    "Shorts starts with the project script in the box",
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Script or transcript")`)) &&
      (await ariaValue("Script or transcript")).includes("First paragraph line here.")
  );
  const transcript = [
    "0:00 How do busy teams waste a whole afternoon on a weekly report?",
    "0:06 They copy numbers from five tabs into one slide.",
    "0:12 Then they rewrite the same update for three people.",
    "0:19 The fix is one simple template that fills itself.",
    "0:25 You open it, pick the week, and share the link.",
    "0:31 Here is another question that keeps people reading.",
    "0:37 What if the numbers could write the first draft for you?",
    "0:44 You paste the raw export and check the summary.",
    "0:50 Edit two lines, add one note, and send it.",
    "0:56 Most teams finish the whole update before lunch.",
    "1:02 What else takes too long in your week?",
    "1:08 Tell us in the comments and try the template at the link below.",
  ].join("\n");
  await setAria("Script or transcript", transcript);
  await setAria("Target clip length", "30");
  check("Find clips shows suggested clips", (await clickExact("Find clips")) && (await waitFor(`[...document.querySelectorAll('article[aria-label]')].some((el) => el.getAttribute("aria-label") === "Clip 1")`)));
  const clipCount = await evaluate(`document.querySelectorAll('article[aria-label^="Clip "]').length`);
  const clipOne = await sectionText("Clip 1");
  check(
    "Clip 1 opens with the question and explains its score",
    clipCount >= 1 &&
      clipOne.includes("Opens with a question") &&
      clipOne.includes("How do busy teams waste a whole afternoon on a weekly report?") &&
      clipOne.includes("weekly report?") &&
      clipOne.includes("Copy clip"),
    `clips=${clipCount} ${clipOne.slice(0, 160)}`
  );
  check("Shorts offers copy and target length choices", (await hasAria("Copy all clip plans")) && (await evaluate(`[...document.querySelectorAll('[aria-label="Target clip length"] option')].length === 4`)));
  check(
    "Make short project creates a new vertical blank project from the clip",
    (await evaluate(`(() => { const article = [...document.querySelectorAll('article[aria-label]')].find((el) => el.getAttribute("aria-label") === "Clip 1"); const b = article && [...article.querySelectorAll("button")].find((x) => x.textContent.includes("Make short project")); if (!b) return false; b.click(); return true; })()`)) &&
      (await waitFor(`(() => { const list = ${projectsExpr}; return list.length === 3 && list[0].name.startsWith("Short · How do busy teams waste") && list[0].templateId === "blank" && list[0].aspect === "9:16" && list[0].scenes.length >= 1 && ${activeExpr} === list[0].id; })()`)) &&
      (await waitFor(`(${bodyText}).includes("Draft or rebuild scenes")`)),
    JSON.stringify((await storedProjects())[0]?.name)
  );
  check(
    "Sidebar switches back to the Spring project",
    (await clickSidebarProject("Spring launch test")) && (await waitFor(`${activeExpr} === ${JSON.stringify(spring.id)}`)) && (await statValue("Scenes")) === "3"
  );

  /* 5. Cuts */
  await clickNav("Cuts");
  check(
    "Cuts starts with an empty cut list",
    (await waitFor(`(${bodyText}).includes("No local clips yet.")`)) && (await statValue("Clips")) === "0" && (await statValue("Run time")) === "0:00"
  );
  const videoA = await recordVideo(1200);
  const videoB = await recordVideo(900);
  const ext = videoA.mime?.includes("mp4") ? "mp4" : "webm";
  const fileA = join(workDir, `clip-a.${ext}`);
  const fileB = join(workDir, `clip-b.${ext}`);
  if (videoA.b64 && videoB.b64) {
    writeFileSync(fileA, Buffer.from(videoA.b64, "base64"));
    writeFileSync(fileB, Buffer.from(videoB.b64, "base64"));
  }
  check("The browser can make test video files", Boolean(videoA.b64 && videoB.b64 && videoA.size > 100 && videoB.size > 100), JSON.stringify({ a: videoA.size, b: videoB.size, error: videoA.error || videoB.error }));
  await setFiles('input[aria-label="Choose video files"]', [fileA, fileB]);
  const added = await waitFor(`(() => { const list = ${projectsExpr}; const p = list.find((x) => x.id === ${JSON.stringify(spring.id)}); return Boolean(p && p.clips && p.clips.length === 2 && p.clips[0].name.startsWith("clip-a") && p.clips[1].name.startsWith("clip-b")); })()`, 20000);
  check("Add video clips reads both files and saves clip plans", added && (await waitFor(`(${bodyText}).includes("Added 2 clips.")`)), await sectionText("Cut list summary"));
  const clipsA = (await storedProjects()).find((project) => project.id === spring.id).clips;
  check(
    "Cuts shows both clips with media ready",
    clipsA.length === 2 &&
      clipsA[0].duration > 0.6 &&
      clipsA[1].duration > 0.5 &&
      (await statValue("Clips")) === "2" &&
      (await statValue("Media ready")) === "2 of 2" &&
      (await hasAria("Clip 1: clip-a." + ext)) &&
      (await hasAria("Clip 2: clip-b." + ext)),
    JSON.stringify(clipsA.map((clip) => ({ name: clip.name, duration: clip.duration })))
  );
  check(
    "Trim sliders set the in and out points and keep a valid range",
    (await setAria("In point for clip 1", "0.2")) === "ok" &&
      (await waitFor(`(() => { const c = ${projectsExpr}.find((p) => p.id === ${JSON.stringify(spring.id)}).clips[0]; return c.inSec === 0.2 && c.outSec === c.duration; })()`)) &&
      (await setAria("Out point for clip 1", "0.6")) === "ok" &&
      (await waitFor(`(() => { const c = ${projectsExpr}.find((p) => p.id === ${JSON.stringify(spring.id)}).clips[0]; return c.outSec === 0.6 && Math.round((c.outSec - c.inSec) * 100) === 40; })()`)) &&
      (await sectionText("Clip 1: clip-a." + ext)).includes("Cut length 0:00.4"),
    (await sectionText("Clip 1: clip-a." + ext)).slice(0, 160)
  );
  check(
    "An in point past the out point is pulled back",
    (await setAria("In point for clip 1", "0.9")) === "ok" &&
      (await waitFor(`(() => { const c = ${projectsExpr}.find((p) => p.id === ${JSON.stringify(spring.id)}).clips[0]; return Math.round((c.outSec - c.inSec) * 100) === 10; })()`)) &&
      (await setAria("In point for clip 1", "0.2")) === "ok" &&
      (await setAria("Out point for clip 1", "0.6")) === "ok" &&
      (await waitFor(`(() => { const c = ${projectsExpr}.find((p) => p.id === ${JSON.stringify(spring.id)}).clips[0]; return c.inSec === 0.2 && c.outSec === 0.6; })()`))
  );
  check(
    "Clips move down and back up in the cut order",
    (await clickAria("Move clip 1 down")) &&
      (await waitFor(`(() => { const c = ${projectsExpr}.find((p) => p.id === ${JSON.stringify(spring.id)}).clips; return c[0].name.startsWith("clip-b") && c[1].name.startsWith("clip-a"); })()`)) &&
      (await clickAria("Move clip 2 up")) &&
      (await waitFor(`(() => { const c = ${projectsExpr}.find((p) => p.id === ${JSON.stringify(spring.id)}).clips; return c[0].name.startsWith("clip-a") && c[1].name.startsWith("clip-b"); })()`))
  );
  const previewOn = await clickAria("Preview clip 1");
  check(
    "Preview clip opens the local video with its trim points",
    previewOn &&
      (await waitFor(`(${sectionExpr("Clip preview")}).includes("clip-a.") && (${sectionExpr("Clip preview")}).includes("0:00.2–0:00.6")`)) &&
      (await waitFor(`(() => { const v = document.querySelector('[aria-label="Clip preview"] video'); return Boolean(v && v.src.startsWith("blob:") && v.readyState >= 1); })()`, 8000)),
    await sectionText("Clip preview")
  );
  const playAllStarted = await clickAria("Play all clips");
  check(
    "Play all runs both clips to the end",
    playAllStarted &&
      (await waitFor(`(() => { const v = document.querySelector('[aria-label="Clip preview"] video'); return Boolean(v && !v.paused); })()`, 6000)) &&
      (await waitFor(`(${bodyText}).includes("End of the run.")`, 12000)) &&
      !(await hasAria("Clip preview")),
    await sectionText("Cut list summary")
  );
  check("Copy cut list is offered and CSV downloads", (await hasAria("Copy the cut list")) && (await clickExact("Download CSV")) === true);
  const csv = await waitDownload("Spring-launch-test-cut-list.csv");
  check(
    "CSV has the header and both clips",
    csv.startsWith("Order,File,In,Out,Length") && csv.includes("clip-a.") && csv.includes("clip-b.") && csv.trim().split("\n").length === 3,
    csv.slice(0, 140)
  );
  check(
    "Remove clip asks to confirm, then removes it",
    (await confirmAria("Remove clip 2")) &&
      (await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.id === ${JSON.stringify(spring.id)}); return p.clips.length === 1 && p.clips[0].name.startsWith("clip-a"); })()`)) &&
      (await statValue("Media ready")) === "1 of 1"
  );
  await go("/clipwright");
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Create project")`);
  await clickNav("Cuts");
  check(
    "Reload keeps the active project, clip trim points and local media",
    (await waitFor(`(${bodyText}).includes("Cut order")`)) &&
      (await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.id === ${JSON.stringify(spring.id)}); return p.clips.length === 1 && p.clips[0].inSec === 0.2 && p.clips[0].outSec === 0.6 && ${activeExpr} === p.id; })()`)) &&
      (await waitFor(`(() => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === "Media ready"); return p && p.nextElementSibling && p.nextElementSibling.textContent.trim() === "1 of 1"; })()`, 10000)),
    JSON.stringify({ media: await statValue("Media ready"), active: await storedActive() })
  );
  check(
    "Remove the last clip empties the cut list",
    (await confirmAria("Remove clip 1")) &&
      (await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.id === ${JSON.stringify(spring.id)}); return p.clips.length === 0; })()`)) &&
      (await waitFor(`(${bodyText}).includes("No local clips yet.")`))
  );

  /* 6. Brand & data */
  await clickNav("Brand & data");
  check("Brand panel opens", await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Brand kit")`));
  await setAria("Brand name", "Northstar Labs");
  await setAria("What you offer", "fast weekly reports");
  await setAria("Audience", "team leads");
  await setAria("Tone and voice notes", "Warm and direct");
  check("Accent swatch can be picked", (await clickAria("Use accent #ff8a5b")) && (await waitFor(`${brandExpr}.accent === "#ff8a5b"`)));
  const brandSaved = await storedBrand();
  check(
    "Brand kit saves every field and shows the preview",
    brandSaved.name === "Northstar Labs" &&
      brandSaved.offer === "fast weekly reports" &&
      brandSaved.audience === "team leads" &&
      brandSaved.tone === "Warm and direct" &&
      brandSaved.accent === "#ff8a5b" &&
      (await sectionText("Brand kit")).includes("Northstar Labs") &&
      (await sectionText("Brand kit")).includes("fast weekly reports"),
    JSON.stringify(brandSaved)
  );
  await go("/clipwright");
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Create project")`);
  await clickNav("Brand & data");
  check(
    "Reload keeps the brand kit",
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Brand kit")`)) &&
      (await ariaValue("Brand name")) === "Northstar Labs" &&
      (await ariaValue("What you offer")) === "fast weekly reports" &&
      (await ariaValue("Tone and voice notes")) === "Warm and direct" &&
      (await ariaPressed("Use accent #ff8a5b")) === "true"
  );
  check("Download backup starts a file download", (await clickExact("Download backup")) === true);
  const backupText = await waitDownload("clipwright-backup.json");
  let backup = null;
  try {
    backup = JSON.parse(backupText);
  } catch {
    backup = null;
  }
  check(
    "Backup file has the studio name, projects and brand kit",
    Boolean(backup && backup.app === "clipwright-studio" && Array.isArray(backup.projects) && backup.projects.length === 3 && backup.brand && backup.brand.name === "Northstar Labs" && backup.projects.some((project) => project.name === "Spring launch test")),
    backupText.slice(0, 120)
  );
  check(
    "Delete all local data clears every project and the brand kit",
    (await confirmAria("Delete all local data")) &&
      (await waitFor(`(() => { const list = ${projectsExpr}; const brand = ${brandExpr}; return Array.isArray(list) && list.length === 0 && brand && brand.name === "" && brand.accent === "#5aa9ff"; })()`)) &&
      (await countText("All local projects and brand details were removed.")) === 1,
    `projects=${JSON.stringify((await storedProjects())?.length)} brand=${JSON.stringify((await storedBrand())?.name)}`
  );
  check("Home shows the empty state after delete all", (await clickNav("Home")) && (await waitFor(`(${bodyText}).includes("No projects yet.") && (${bodyText}).includes("8 original structures")`)));
  await go("/clipwright");
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Create project")`);
  check(
    "An emptied studio stays empty after reload",
    (await waitFor(`Array.isArray(${projectsExpr}) && ${projectsExpr}.length === 0`)) && (await evaluate(`(${bodyText}).includes("No projects yet.")`))
  );
  await clickNav("Brand & data");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Brand kit")`);
  const backupPath = join(downloadDir, "clipwright-backup.json");
  await setFiles('input[aria-label="Choose a backup file"]', [backupPath]);
  check(
    "Restore asks before replacing data",
    (await waitFor(`(${bodyText}).includes("has 3 projects. Replace the current 0 projects and brand kit?")`)) && (await hasButton("Replace data"))
  );
  check(
    "Restore from backup brings back projects, brand kit and returns Home",
    (await clickExact("Replace data")) &&
      (await waitFor(`(() => { const list = ${projectsExpr}; const brand = ${brandExpr}; return list.length === 3 && brand.name === "Northstar Labs" && brand.accent === "#ff8a5b" && ${activeExpr} === list[0].id; })()`)) &&
      (await waitFor(`(${bodyText}).includes("3 saved in this browser") && (${bodyText}).includes("Spring launch test") && (${bodyText}).includes("Northstar report demo")`)),
    `projects=${JSON.stringify((await storedProjects())?.map((p) => p.name))}`
  );
  await clickNav("Brand & data");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Backup and restore")`);
  const badBackup = join(workDir, "not-a-backup.json");
  writeFileSync(badBackup, JSON.stringify({ hello: "world" }));
  await setFiles('input[aria-label="Choose a backup file"]', [badBackup]);
  check(
    "A file that is not a backup shows an error and keeps data",
    (await waitFor(`(${bodyText}).includes("That file is not a Clipwright Studio backup.")`)) &&
      (await evaluate(`JSON.parse(localStorage.getItem("clipwright-projects-v1") || "[]").length`)) === 3
  );

  /* 6b. New tools */
  await clickNav("Home");
  await clickAria("Open Spring launch test");
  await waitFor(`(${bodyText}).includes("Draft or rebuild scenes")`);
  const springSceneExpr = `(() => { const l = ${projectsExpr}; const p = l.find((x) => x.id === ${JSON.stringify(spring.id)}); return p || null; })()`;
  const beforeUndo = await evaluate(`(() => { const p = ${springSceneExpr}; return p ? p.scenes[0].narration : ""; })()`);
  const narrationIs = (text) => waitFor(`(() => { const p = ${springSceneExpr}; return Boolean(p && p.scenes[0].narration === ${JSON.stringify(text)}); })()`);
  await setAria("Scene 1 narration", "Undo test line.");
  await narrationIs("Undo test line.");
  const undoBtnOk = (await hasAria("Undo")) && (await clickAria("Undo"));
  const undoWorked = undoBtnOk && (await narrationIs(beforeUndo));
  const redoBtnOk = (await hasAria("Redo")) && (await clickAria("Redo"));
  const redoWorked = redoBtnOk && (await narrationIs("Undo test line."));
  check("Undo and redo buttons restore scene edits", undoWorked && redoWorked, `undo=${undoWorked} redo=${redoWorked}`);
  const keyUndoOk = (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })), true`)) && (await narrationIs(beforeUndo));
  const keyRedoOk = (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "Z", ctrlKey: true, shiftKey: true, bubbles: true })), true`)) && (await narrationIs("Undo test line."));
  const keyAgainOk = (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })), true`)) && (await narrationIs(beforeUndo));
  check("Ctrl+Z and Ctrl+Shift+Z undo and redo", keyUndoOk && keyRedoOk && keyAgainOk, `undo=${keyUndoOk} redo=${keyRedoOk} again=${keyAgainOk}`);

  await setAria("Template name", "My test format");
  const templateSaved = (await clickExact("Save as template")) && (await waitFor(`(${bodyText}).includes('Saved "My test format" as a template with 3 scenes.')`));
  const customId = await evaluate(`JSON.parse(localStorage.getItem("clipwright-templates-v1") || "[]")[0]?.id || ""`);
  check(
    "Save as template stores the scene structure",
    templateSaved && Boolean(customId) && (await evaluate(`[...document.querySelectorAll('[aria-label="Draft template"] option')].length`)) === 9
  );
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  check(
    "Home shows the saved template with a remove button",
    (await sectionText("Video templates")).includes("My test format") &&
      (await sectionText("Video templates")).includes("9 original structures") === false &&
      (await sectionText("Video templates")).includes("8 original structures") &&
      (await sectionText("Video templates")).includes("1 yours") &&
      (await evaluate(`document.querySelectorAll('[aria-label="Video templates"] button[aria-pressed]').length`)) === 9 &&
      (await hasAria("Delete template My test format")) &&
      (await sectionText("Your saved templates")).includes("My test format")
  );
  await setAria("Video template", customId);
  await setAria("Project name", "Custom format project");
  check(
    "A project can be created from a saved template",
    (await clickExact("Create project")) &&
      (await waitFor(`(() => { const p = ${projectsExpr}[0]; return p.name === "Custom format project" && p.templateId === ${JSON.stringify(customId)} && p.scenes.length === 3 && p.scenes[0].kind === "hook"; })()`)) &&
      (await waitFor(`(${bodyText}).includes("Draft or rebuild scenes")`))
  );
  check(
    "Preview offers guides and a title card",
    (await clickExact("Preview")) &&
      (await waitFor(`(${sectionExpr("Storyboard preview")}).includes("Scene 1 of 3")`)) &&
      (await hasAria("Show guides")) &&
      (await hasAria("Save title card"))
  );
  check(
    "Guides draw a safe area over the preview",
    (await clickAria("Show guides")) &&
      (await waitFor(`(${sectionExpr("Storyboard preview")}).includes("Safe area")`)) &&
      (await ariaPressed("Show guides")) === "true"
  );
  const titleCardClicked = await clickAria("Save title card");
  const pngSize = await waitFileSize("Custom-format-project-card-1.png");
  check("Save title card downloads a PNG image", titleCardClicked && pngSize > 1000, `size=${pngSize}`);
  await clickExact("Close");
  await waitFor(`!(${bodyText}).includes("Storyboard preview")`);

  await clickNav("Shorts");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Script or transcript")`);
  check("Shorts starts with the real project scene times", await waitFor(`(${bodyText}).includes("Times from: real project scene times.")`));
  const srtFile = join(workDir, "podcast.srt");
  writeFileSync(
    srtFile,
    [
      "1",
      "00:00:00,000 --> 00:00:06,000",
      "How do busy teams waste a whole afternoon on a weekly report?",
      "",
      "2",
      "00:00:06,000 --> 00:00:12,000",
      "They copy numbers from five tabs into one slide.",
      "",
      "3",
      "00:00:12,000 --> 00:00:20,000",
      "The fix is one simple template that fills itself.",
      "",
      "4",
      "00:00:20,000 --> 00:00:26,000",
      "You open it, pick the week, and share the link.",
      "",
      "5",
      "00:00:26,000 --> 00:00:32,000",
      "That is it. Try the template at the link below.",
    ].join("\n")
  );
  await setFiles('input[aria-label="Choose a transcript or subtitle file"]', [srtFile]);
  check(
    "Subtitle import switches to exact file times",
    (await waitFor(`(${bodyText}).includes("Imported 5 subtitle lines with exact times.")`)) &&
      (await waitFor(`(${bodyText}).includes("Times from: exact subtitle file times.")`)) &&
      (await ariaValue("Script or transcript")).includes("share the link.")
  );
  await setAria("Target clip length", "30");
  const clipOneHas = (text) =>
    waitFor(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Clip 1"); return Boolean(el && el.textContent.includes(${JSON.stringify(text)})); })()`);
  check(
    "Find clips uses subtitle times for the first window",
    (await clickExact("Find clips")) && (await clipOneHas("0:00 – 0:32")),
    await sectionText("Clip 1")
  );
  const lineCountBefore = await evaluate(`document.querySelectorAll('ol[aria-label="Transcript lines for clip 1"] li').length`);
  check(
    "Each found clip shows its transcript lines with start and end marks",
    lineCountBefore === 6 &&
      (await sectionText("Transcript lines for clip 1")).includes("Start") &&
      (await sectionText("Transcript lines for clip 1")).includes("End"),
    `lines=${lineCountBefore}`
  );
  const trimStartOk = (await setAria("Start line for clip 1", "1")) === "ok" && (await clipOneHas("0:06 – 0:32"));
  const trimEndOk = (await setAria("End line for clip 1", "3")) === "ok" && (await clipOneHas("0:06 – 0:26 · 20s"));
  const trimLines = await evaluate(`document.querySelectorAll('ol[aria-label="Transcript lines for clip 1"] li').length`);
  check(
    "Start and End line selects trim the suggested clip",
    trimStartOk && trimEndOk && trimLines === 3 && !(await sectionText("Clip 1")).includes("whole afternoon"),
    `start=${trimStartOk} end=${trimEndOk} lines=${trimLines} ${(await sectionText("Clip 1")).slice(0, 120)}`
  );

  await clickNav("Prompter");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Prompter screen")`);
  check("Prompter has a voice recording section", (await hasAria("Voice recording")) && (await hasAria("Record voice")));
  const recStarted = (await clickAria("Record voice")) && (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Stop recording")`, 8000));
  await sleep(900);
  const recStopped = recStarted && (await clickAria("Stop recording"));
  const recSaved =
    recStopped &&
    (await waitFor(`(() => { const audio = document.querySelector('audio[aria-label="Voice recording player"]'); return Boolean(audio && audio.src.startsWith("blob:")); })()`, 8000)) &&
    (await waitFor(`(${bodyText}).includes("Recorded ") && (${bodyText}).includes("Saved in this browser.")`, 5000));
  check("Record voice saves a clip and shows a player", recStarted && recSaved, await sectionText("Voice recording"));
  const fitOk =
    (await hasAria("Fit scenes to recording length")) &&
    (await clickAria("Fit scenes to recording length")) &&
    (await waitFor(`(() => { const p = ${projectsExpr}[0]; if (!p || p.name !== "Custom format project" || p.scenes.length !== 3) return false; const total = p.scenes.reduce((sum, s) => sum + s.seconds, 0); return p.scenes.every((s) => s.seconds >= 1) && total >= 3 && total < 6; })()`));
  check("Fit scenes to recording length sets the scene times", fitOk);
  await go("/clipwright");
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Create project")`);
  await clickNav("Prompter");
  check(
    "Saved voice recording comes back after a reload",
    await waitFor(`(() => { const audio = document.querySelector('audio[aria-label="Voice recording player"]'); return Boolean(audio && audio.src.startsWith("blob:")); })()`, 15000)
  );

  await clickNav("Cuts");
  await waitFor(`(${bodyText}).includes("No local clips yet.")`);
  await setFiles('input[aria-label="Choose video files"]', [fileA, fileB]);
  const cutAdded = await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.name === "Custom format project"); return Boolean(p && p.clips && p.clips.length === 2); })()`, 20000);
  check("Both test clips are added to the new project", cutAdded && (await waitFor(`(${bodyText}).includes("Added 2 clips.")`)));
  await setAria("Caption for clip 1", "Weekly reports in one click");
  check(
    "Clip caption is saved",
    await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.name === "Custom format project"); return Boolean(p && p.clips[0].caption === "Weekly reports in one click"); })()`)
  );
  const capsClicked = await clickExact("Download captions");
  const capsSrt = await waitDownload("Custom-format-project-captions.srt");
  check(
    "Download captions writes an SRT for the cut list",
    capsClicked && capsSrt.includes("Weekly reports in one") && capsSrt.includes("click") && capsSrt.split("-->").length - 1 === 2,
    capsSrt.slice(0, 120)
  );
  const clipSrtClicked = await clickAria("Download caption file for clip 1");
  const clipSrt = await waitDownload("Custom-format-project-clip-1.srt");
  check(
    "Each clip with caption text offers its own SRT",
    clipSrtClicked && clipSrt.startsWith("1\n00:00:00,000 --> ") && clipSrt.includes("Weekly reports in one") && clipSrt.includes("click") && clipSrt.split("-->").length - 1 === 2,
    clipSrt.slice(0, 100)
  );
  check(
    "Clips trim short for a quick render",
    (await setAria("Out point for clip 1", "0.7")) === "ok" &&
      (await setAria("Out point for clip 2", "0.5")) === "ok" &&
      (await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.name === "Custom format project"); return Boolean(p && p.clips[0].outSec === 0.7 && p.clips[1].outSec === 0.5); })()`))
  );
  const renderClicked = await clickAria("Render video");
  const renderDone =
    renderClicked &&
    (await waitFor(`(() => { const a = [...document.querySelectorAll('a[download]')].find((x) => x.textContent.includes("Download video")); const v = document.querySelector('[aria-label="Rendered video player"]'); return Boolean(a && v && v.src.startsWith("blob:")); })()`, 30000));
  const renderProbe = renderDone
    ? await evaluate(`(async () => {
        const v = document.querySelector('[aria-label="Rendered video player"]');
        if (!v) return null;
        const probe = document.createElement("video");
        probe.preload = "metadata";
        probe.src = v.src;
        await new Promise((resolve) => { probe.onloadedmetadata = resolve; probe.onerror = resolve; setTimeout(resolve, 6000); });
        const res = await fetch(v.src);
        const blob = await res.blob();
        return { size: blob.size, type: blob.type, width: probe.videoWidth, height: probe.videoHeight };
      })()`)
    : null;
  check(
    "Render video joins the cuts into a vertical video file",
    renderDone &&
      Boolean(renderProbe) &&
      renderProbe.size > 1000 &&
      renderProbe.width === 720 &&
      renderProbe.height === 1280 &&
      (await waitFor(`(${bodyText}).includes("Rendered 2 clips into one video.")`)),
    JSON.stringify(renderProbe)
  );
  const renderName = await evaluate(`(() => { const a = [...document.querySelectorAll('a[download]')].find((x) => x.textContent.includes("Download video")); return a ? a.getAttribute("download") || "" : ""; })()`);
  const renderDownloadClicked = renderDone && (await evaluate(`(() => { const a = [...document.querySelectorAll('a[download]')].find((x) => x.textContent.includes("Download video")); if (!a) return false; a.click(); return true; })()`));
  const renderedFileSize = renderName ? await waitFileSize(renderName, 12000) : 0;
  check("Rendered video can be downloaded", renderDownloadClicked && renderedFileSize > 1000, `file=${renderName} size=${renderedFileSize}`);

  /* 6c. Recorder */
  await clickNav("Recorder");
  const recorderReady = await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Recorder source")`);
  const pickSource = (label) =>
    evaluate(`(() => { const g = document.querySelector('[aria-label="What to record"]'); if (!g) return false; const b = [...g.querySelectorAll("button")].find((x) => x.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(label)}); if (!b) return false; b.click(); return true; })()`);
  const sourcePressed = (label) =>
    evaluate(`(() => { const g = document.querySelector('[aria-label="What to record"]'); if (!g) return null; const b = [...g.querySelectorAll("button")].find((x) => x.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(label)}); return b ? b.getAttribute("aria-pressed") : null; })()`);
  const micChecked = () =>
    evaluate(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Use microphone"); return Boolean(el && el.checked); })()`);
  const computerAudioChecked = () =>
    evaluate(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Include computer audio"); return el ? el.checked : null; })()`);
  const setMic = async (on) => {
    if ((await micChecked()) === on) return true;
    await clickAria("Use microphone");
    return waitFor(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Use microphone"); return Boolean(el && el.checked === ${on ? "true" : "false"}); })()`, 2000);
  };
  const recordingPlayerReady = () =>
    waitFor(`(() => { const v = document.querySelector('[aria-label="Recording player"]'); return Boolean(v && v.src.startsWith("blob:")); })()`, 10000);
  const probeRecording = () =>
    evaluate(`(async () => {
      const v = document.querySelector('[aria-label="Recording player"]');
      if (!v || !v.src.startsWith("blob:")) return null;
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.muted = true;
      probe.src = v.src;
      await new Promise((resolve) => { probe.onloadedmetadata = resolve; probe.onerror = resolve; setTimeout(resolve, 6000); });
      const blob = await (await fetch(v.src)).blob();
      return { size: blob.size, type: blob.type, width: probe.videoWidth, height: probe.videoHeight };
    })()`);
  const probeRecordingAudio = () =>
    evaluate(`(async () => {
      const v = document.querySelector('[aria-label="Recording player"]');
      if (!v || !v.src.startsWith("blob:")) return null;
      const blob = await (await fetch(v.src)).blob();
      const bytes = await blob.arrayBuffer();
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      try {
        const buffer = await ctx.decodeAudioData(bytes.slice(0));
        const data = buffer.getChannelData(0);
        let sum = 0;
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          sum += data[i] * data[i];
          const value = Math.abs(data[i]);
          if (value > peak) peak = value;
        }
        return { duration: buffer.duration, channels: buffer.numberOfChannels, rate: buffer.sampleRate, rms: Math.sqrt(sum / Math.max(1, data.length)), peak };
      } catch (error) {
        return { error: String(error) };
      } finally {
        ctx.close();
      }
    })()`);
  const customProjectClips = () =>
    evaluate(`(() => { const p = ${projectsExpr}.find((x) => x.name === "Custom format project"); return p && p.clips ? p.clips.map((c) => ({ id: c.id, name: c.name, duration: c.duration, size: c.size, type: c.type, caption: c.caption, inSec: c.inSec, outSec: c.outSec })) : []; })()`);
  const storedClipBlob = (clipId) =>
    evaluate(`(async () => {
      const p = ${projectsExpr}.find((x) => x.name === "Custom format project");
      if (!p) return null;
      const db = await new Promise((resolve) => { const r = indexedDB.open("clipwright-media"); r.onsuccess = () => resolve(r.result); r.onerror = () => resolve(null); });
      if (!db) return null;
      const blob = await new Promise((resolve) => { const r = db.transaction("clips", "readonly").objectStore("clips").get(p.id + ":" + ${JSON.stringify(clipId)}); r.onsuccess = () => resolve(r.result || null); r.onerror = () => resolve(null); });
      db.close();
      return blob && blob instanceof Blob ? { size: blob.size, type: blob.type } : null;
    })()`);
  const stopButtonShown = (timeout = 12000) =>
    waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Stop recording")`, timeout);
  check(
    "Recorder opens on Camera with the microphone turned on",
    recorderReady && (await sourcePressed("Camera")) === "true" && (await micChecked()) && (await hasAria("Start recording")),
    JSON.stringify({ camera: await sourcePressed("Camera"), mic: await micChecked() })
  );
  const computerHiddenOnCamera = (await computerAudioChecked()) === null;
  const computerOnScreen = (await pickSource("Screen")) && (await computerAudioChecked()) === true;
  const computerOnBoth = (await pickSource("Camera and screen")) && (await computerAudioChecked()) === true;
  const computerBackOnCamera = (await pickSource("Camera")) && (await computerAudioChecked()) === null;
  check(
    "Computer audio option is hidden for Camera and on by default for Screen and Camera and screen",
    computerHiddenOnCamera && computerOnScreen && computerOnBoth && computerBackOnCamera,
    JSON.stringify({ hidden: computerHiddenOnCamera, screen: computerOnScreen, both: computerOnBoth, back: computerBackOnCamera })
  );

  const camStarted = (await clickAria("Start recording")) && (await stopButtonShown());
  const camPreview =
    camStarted &&
    (await waitFor(`(() => { const v = document.querySelector('[aria-label="Live camera preview"]'); return Boolean(v && v.srcObject && v.srcObject.getVideoTracks && v.srcObject.getVideoTracks().length > 0); })()`, 6000));
  await sleep(1400);
  const camMeter = camStarted && (await waitFor(`(${bodyText}).includes("Microphone level")`, 3000));
  const camStopped = camPreview && (await clickAria("Stop recording"));
  const camPlayer = camStopped && (await recordingPlayerReady());
  const camProbe = camPlayer ? await probeRecording() : null;
  const camAudio = camPlayer ? await probeRecordingAudio() : null;
  const camNote = await waitFor(`(${bodyText}).includes("of camera video.") && (${bodyText}).includes("Recorded ") && (${bodyText}).includes("Camera · Microphone · ")`, 5000);
  check(
    "Recorder records the camera with the microphone into a video",
    camStarted && camPreview && camMeter && camStopped && camPlayer && camNote && Boolean(camProbe) && camProbe.size > 1000 && camProbe.type.startsWith("video/") && camProbe.width > 0 && camProbe.height > 0 && Boolean(camAudio) && !camAudio.error && camAudio.channels >= 1 && camAudio.peak > 0.001,
    JSON.stringify({ started: camStarted, preview: camPreview, meter: camMeter, note: camNote, probe: camProbe, audio: camAudio })
  );
  const camSaveClicked = await clickAria("Save to Cuts");
  const camInCuts =
    camSaveClicked &&
    (await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.name === "Custom format project"); return Boolean(p && p.clips.length === 3 && p.clips[2].name === "Camera recording 1" && p.clips[2].caption === "" && p.clips[2].size > 1000 && p.clips[2].type.startsWith("video/") && p.clips[2].duration >= 0.8 && p.clips[2].inSec === 0 && p.clips[2].outSec === p.clips[2].duration); })()`));
  const camNoteSaved = await waitFor(`(${bodyText}).includes('Saved "Camera recording 1" to Cuts for this project.')`);
  const camClips = await customProjectClips();
  const camStored = camClips[2] ? await storedClipBlob(camClips[2].id) : null;
  check(
    "Save to Cuts keeps the camera recording as a local clip with stored media",
    camInCuts && camNoteSaved && Boolean(camStored) && camStored.size > 1000,
    JSON.stringify({ clips: camClips.length, stored: camStored })
  );
  const openCutsOk = (await hasAria("Open Cuts")) && (await clickAria("Open Cuts"));
  const cutsRecReady =
    openCutsOk && (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Clip 3: Camera recording 1")`, 10000));
  const cutsRecReadyCount = await waitFor(`(() => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === "Media ready"); return p && p.nextElementSibling && p.nextElementSibling.textContent.trim() === "3 of 3"; })()`, 10000);
  const cutsRecPreview =
    cutsRecReadyCount &&
    (await clickAria("Preview clip 3")) &&
    (await waitFor(`(() => { const v = document.querySelector('[aria-label="Clip preview"] video'); return Boolean(v && v.src.startsWith("blob:") && v.readyState >= 1); })()`, 8000));
  check(
    "The camera recording works in Cuts as clip 3 with ready media",
    cutsRecReady && cutsRecReadyCount && cutsRecPreview,
    JSON.stringify({ shown: cutsRecReady, preview: cutsRecPreview, ready: await statValue("Media ready") })
  );
  await go("/clipwright");
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Create project")`);
  await clickNav("Cuts");
  check(
    "Recorded clip media comes back after a reload",
    await waitFor(`(() => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === "Media ready"); return p && p.nextElementSibling && p.nextElementSibling.textContent.trim() === "3 of 3"; })()`, 12000)
  );

  await clickNav("Recorder");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Recorder source")`);
  const screenPicked = await pickSource("Screen");
  const screenOptionsOn = (await computerAudioChecked()) === true && (await micChecked());
  const screenStarted = screenPicked && screenOptionsOn && (await clickAria("Start recording")) && (await stopButtonShown());
  const screenPreview =
    screenStarted &&
    (await waitFor(`(() => { const v = document.querySelector('[aria-label="Live screen preview"]'); return Boolean(v && v.srcObject && v.srcObject.getVideoTracks && v.srcObject.getVideoTracks().length > 0); })()`, 6000));
  await sleep(1400);
  const screenStopped = screenPreview && (await clickAria("Stop recording"));
  const screenPlayer = screenStopped && (await recordingPlayerReady());
  const screenProbe = screenPlayer ? await probeRecording() : null;
  const screenNote = await waitFor(`(${bodyText}).includes("of screen video.")`, 5000);
  const screenMeta = await waitFor(`(${bodyText}).includes("Screen · Microphone + computer audio · ")`, 5000);
  const screenAudio = screenPlayer ? await probeRecordingAudio() : null;
  check(
    "Recorder records the screen with computer audio mixed with the microphone",
    screenStarted &&
      screenPreview &&
      screenStopped &&
      screenPlayer &&
      screenNote &&
      screenMeta &&
      Boolean(screenProbe) &&
      screenProbe.size > 1000 &&
      screenProbe.width > 0 &&
      screenProbe.height > 0 &&
      Boolean(screenAudio) &&
      !screenAudio.error &&
      screenAudio.channels >= 1 &&
      screenAudio.duration > 0.5 &&
      screenAudio.peak > 0.001,
    JSON.stringify({ picked: screenPicked, options: screenOptionsOn, meta: screenMeta, audio: screenAudio, probe: screenProbe })
  );
  const screenSaved =
    (await clickAria("Save to Cuts")) &&
    (await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.name === "Custom format project"); return Boolean(p && p.clips.length === 4 && p.clips[3].name === "Screen recording 1" && p.clips[3].size > 1000 && p.clips[3].outSec === p.clips[3].duration); })()`)) &&
    (await waitFor(`(${bodyText}).includes('Saved "Screen recording 1" to Cuts for this project.')`));
  check("Screen recording saves to Cuts as clip 4", screenSaved, JSON.stringify((await customProjectClips()).map((clip) => clip.name)));

  const micOff = await setMic(false);
  const systemOnlyStarted = micOff && (await clickAria("Start recording")) && (await stopButtonShown());
  await sleep(1400);
  const systemOnlyStopped = systemOnlyStarted && (await clickAria("Stop recording"));
  const systemOnlyPlayer = systemOnlyStopped && (await recordingPlayerReady());
  const systemOnlyMeta = systemOnlyPlayer && (await waitFor(`(${bodyText}).includes("Screen · Computer audio · ")`, 5000));
  const systemOnlyAudio = systemOnlyPlayer ? await probeRecordingAudio() : null;
  const micBack = await setMic(true);
  check(
    "Computer audio still records when the microphone is off",
    systemOnlyStarted && systemOnlyStopped && systemOnlyPlayer && systemOnlyMeta && micBack && Boolean(systemOnlyAudio) && !systemOnlyAudio.error && systemOnlyAudio.channels >= 1,
    JSON.stringify({ micOff, started: systemOnlyStarted, meta: systemOnlyMeta, micBack, audio: systemOnlyAudio })
  );

  const bothPicked = await pickSource("Camera and screen");
  const bothOptionsOn = (await computerAudioChecked()) === true && (await micChecked());
  const bothStarted = bothPicked && bothOptionsOn && (await clickAria("Start recording")) && (await stopButtonShown());
  const bothCanvas = bothStarted && (await waitFor(`Boolean(document.querySelector('[aria-label="Live combined preview"]'))`, 6000));
  await sleep(900);
  const combinedPixels = bothCanvas
    ? await evaluate(`(() => { const c = document.querySelector('[aria-label="Live combined preview"]'); if (!c) return null; const ctx = c.getContext("2d"); if (!ctx) return null; const data = ctx.getImageData(950, 520, 150, 100).data; let lit = 0; for (let i = 0; i < data.length; i += 4) { if (data[i] > 40 || data[i + 1] > 40 || data[i + 2] > 40) lit += 1; } return { lit, total: data.length / 4 }; })()`)
    : null;
  await sleep(800);
  const bothStopped = bothCanvas && (await clickAria("Stop recording"));
  const bothPlayer = bothStopped && (await recordingPlayerReady());
  const bothProbe = bothPlayer ? await probeRecording() : null;
  const bothNote = await waitFor(`(${bodyText}).includes("of camera and screen video.")`, 5000);
  const bothMeta = bothPlayer && (await waitFor(`(${bodyText}).includes("Camera and screen · Microphone + computer audio · ")`, 5000));
  const bothAudio = bothPlayer ? await probeRecordingAudio() : null;
  check(
    "Recorder combines screen and camera with computer audio mixed in, in one 1280 x 720 video",
    bothPicked &&
      bothStarted &&
      bothCanvas &&
      Boolean(combinedPixels) &&
      combinedPixels.lit > 50 &&
      bothStopped &&
      bothPlayer &&
      bothNote &&
      bothMeta &&
      Boolean(bothAudio) &&
      !bothAudio.error &&
      bothAudio.channels >= 1 &&
      bothAudio.duration > 0.5 &&
      bothAudio.peak > 0.001 &&
      Boolean(bothProbe) &&
      bothProbe.size > 1000 &&
      bothProbe.width === 1280 &&
      bothProbe.height === 720,
    JSON.stringify({ options: bothOptionsOn, pixels: combinedPixels, meta: bothMeta, audio: bothAudio, probe: bothProbe })
  );
  const bothSaved =
    (await clickAria("Save to Cuts")) &&
    (await waitFor(`(() => { const p = ${projectsExpr}.find((x) => x.name === "Custom format project"); return Boolean(p && p.clips.length === 5 && p.clips[4].name === "Camera and screen recording 1" && p.clips[4].size > 1000 && p.clips[4].outSec === p.clips[4].duration); })()`)) &&
    (await waitFor(`(${bodyText}).includes('Saved "Camera and screen recording 1" to Cuts for this project.')`));
  check("Camera and screen recording saves to Cuts as clip 5", bothSaved, JSON.stringify((await customProjectClips()).map((clip) => clip.name)));
  const lastOpen =
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Open Cuts")`, 5000)) &&
    (await clickAria("Open Cuts"));
  check(
    "All three recordings show in Cuts with ready media",
    lastOpen &&
      (await waitFor(`(() => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === "Media ready"); return p && p.nextElementSibling && p.nextElementSibling.textContent.trim() === "5 of 5"; })()`, 12000)) &&
      (await hasAria("Clip 5: Camera and screen recording 1")),
    JSON.stringify({ ready: await statValue("Media ready") })
  );

  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  const exportClicked = await clickAria("Export Spring launch test");
  const projectFileRaw = await waitDownload("Spring-launch-test.clipwright.json");
  let projectFile = null;
  try {
    projectFile = JSON.parse(projectFileRaw);
  } catch {
    projectFile = null;
  }
  check(
    "Export project downloads one project file",
    exportClicked && Boolean(projectFile) && projectFile.kind === "project" && projectFile.project.name === "Spring launch test" && projectFile.project.scenes.length === 3,
    projectFileRaw.slice(0, 100)
  );
  const beforeImport = (await storedProjects()).length;
  await setFiles('input[aria-label="Choose a project file"]', [join(downloadDir, "Spring-launch-test.clipwright.json")]);
  check(
    "Import project file adds a copy and opens it",
    (await waitFor(`(() => { const l = ${projectsExpr}; return l.length === ${beforeImport + 1} && l.filter((p) => p.name === "Spring launch test").length === 2 && new Set(l.map((p) => p.id)).size === l.length && ${activeExpr} === l[0].id; })()`)) &&
      (await waitFor(`(${bodyText}).includes('Imported "Spring launch test" from a project file.')`)),
    `count=${(await storedProjects()).length}`
  );
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  await setFiles('input[aria-label="Choose a project file"]', [join(workDir, "not-a-backup.json")]);
  check(
    "A file that is not a project shows an error",
    (await waitFor(`(${bodyText}).includes("That file is not a Clipwright project file. For a full backup, use Brand & data.")`)) &&
      (await storedProjects()).length === beforeImport + 1
  );
  await dropFile("Spring-launch-test.clipwright.json", projectFileRaw);
  check(
    "Dropping a project file adds it and opens it",
    (await waitFor(`(() => { const l = ${projectsExpr}; return l.length === ${beforeImport + 2} && ${activeExpr} === l[0].id && l[0].name === "Spring launch test"; })()`)) &&
      (await waitFor(`(${bodyText}).includes("Draft or rebuild scenes")`)),
    `count=${(await storedProjects()).length}`
  );
  await dropFile("clipwright-backup.json", backupText);
  check(
    "Dropping a backup asks before replacing data",
    (await waitFor(`(${bodyText}).includes("is a backup with 3 projects.")`)) && (await hasButton("Use this backup"))
  );
  const cancelDropOk = (await clickExact("Cancel")) && (await waitFor(`!(${bodyText}).includes("is a backup with 3 projects.")`)) && (await storedProjects()).length === beforeImport + 2;
  await dropFile("clipwright-backup.json", backupText);
  const useDropOk =
    (await waitFor(`(${bodyText}).includes("is a backup with 3 projects.")`)) &&
    (await clickExact("Use this backup")) &&
    (await waitFor(`(() => { const l = ${projectsExpr}; return l.length === 3 && l.some((p) => p.name === "Spring launch test"); })()`)) &&
    (await waitFor(`(${bodyText}).includes("Restored 3 projects from the backup.")`)) &&
    (await waitFor(`document.querySelector("main h1") && document.querySelector("main h1").textContent === "Home"`));
  check("Dropping a backup can replace the studio data", cancelDropOk && useDropOk, `cancel=${cancelDropOk} use=${useDropOk}`);
  await clickNav("Brand & data");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Brand kit")`);
  const olderOk =
    (await hasAria("Older copy")) &&
    (await sectionText("Older copy")).includes("Older copy from the last change") &&
    (await confirmAria("Restore older copy"));
  check(
    "Older copy from the last change can be restored",
    olderOk &&
      (await waitFor(`(() => { const l = ${projectsExpr}; return l.length === ${beforeImport + 2}; })()`)) &&
      (await waitFor(`(${bodyText}).includes("Restored the older copy from this browser.")`)),
    `count=${(await storedProjects()).length}`
  );
  await clickNav("Brand & data");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Brand kit")`);
  await evaluate(`window.__cwSetItem = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new Error("QuotaExceededError"); }; true`);
  await setAria("Brand name", "Blocked Co");
  const blockedShown = await waitFor(`(${bodyText}).includes("Not saved — storage is full or blocked") && (${bodyText}).includes("did not save your latest change")`);
  await evaluate(`Storage.prototype.setItem = window.__cwSetItem; true`);
  await setAria("Brand name", "Northstar Labs");
  const savedAgain = await waitFor(`(${bodyText}).includes("Saved locally") && !(${bodyText}).includes("Not saved — storage is full or blocked") && !(${bodyText}).includes("did not save your latest change")`);
  check("Save badge reports a failed save and clears when storage works", blockedShown && savedAgain, `blocked=${blockedShown} saved=${savedAgain}`);
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  await setAria("Search projects", "north");
  const searchNarrow = await waitFor(`(() => { const aside = document.querySelector("aside"); const buttons = [...aside.querySelectorAll("button")].filter((x) => x.textContent.includes("scenes")); return buttons.length === 1 && buttons[0].textContent.includes("Northstar report demo"); })()`);
  await setAria("Search projects", "zzzz");
  const searchEmpty = await waitFor(`(${bodyText}).includes("No projects match.")`);
  await setAria("Search projects", "");
  const searchCleared = await waitFor(`(() => { const aside = document.querySelector("aside"); return [...aside.querySelectorAll("button")].filter((x) => x.textContent.includes("scenes")).length === ${beforeImport + 2}; })()`);
  check("Project search filters the sidebar and clears", searchNarrow && searchEmpty && searchCleared, `narrow=${searchNarrow} empty=${searchEmpty} cleared=${searchCleared}`);
  const helpOpened = (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true })), true`)) && (await waitFor(`document.querySelectorAll('section[aria-label="Keyboard shortcuts"]').length === 1`));
  const escClosed = helpOpened && (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })), true`)) && (await waitFor(`document.querySelectorAll('section[aria-label="Keyboard shortcuts"]').length === 0`));
  const digitRecorder = (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "5", bubbles: true })), true`)) && (await waitFor(`document.querySelector("main h1") && document.querySelector("main h1").textContent === "Recorder"`));
  const digitOk = digitRecorder && (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "6", bubbles: true })), true`)) && (await waitFor(`document.querySelector("main h1") && document.querySelector("main h1").textContent === "Cuts"`));
  const backHome = (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true })), true`)) && (await waitFor(`document.querySelector("main h1") && document.querySelector("main h1").textContent === "Home"`));
  const slashFocused = (await evaluate(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true })), true`)) && (await waitFor(`document.activeElement && document.activeElement.getAttribute("aria-label") === "Search projects"`));
  await evaluate(`document.activeElement && document.activeElement.blur(), true`);
  check("Keyboard shortcuts switch workspaces, focus search, and open help", helpOpened && escClosed && digitOk && backHome && slashFocused, `help=${helpOpened} digit=${digitOk} home=${backHome} slash=${slashFocused}`);
  check(
    "Skip link, main landmark and focus styles are present",
    await evaluate(`Boolean(document.querySelector('a[href="#clipwright-workspace"]')) && Boolean(document.querySelector('main#clipwright-workspace')) && Boolean([...document.querySelectorAll('button')].find((b) => b.className.includes('focus-visible:outline-2')))`)
  );

  /* 6e. Editor timeline */
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  await setAria("Project name", "Editor timeline test");
  const madeEditorProject =
    (await clickExact("Create project")) &&
    (await waitFor(`(() => { const p = ${projectsExpr}[0]; return Boolean(p && p.name === "Editor timeline test"); })()`));
  const editorProjectId = (await storedProjects()).find((project) => project.name === "Editor timeline test")?.id;
  const edProjectExpr = `(${projectsExpr}).find((project) => project.id === ${JSON.stringify(editorProjectId)})`;
  await clickNav("Prompter");
  await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Prompter screen")`);
  const edVoiceStart =
    (await clickAria("Record voice")) &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Stop recording")`, 8000));
  await sleep(800);
  const edVoiceStop = edVoiceStart && (await clickAria("Stop recording"));
  const edVoiceSaved =
    edVoiceStop &&
    (await waitFor(`(() => { const audio = document.querySelector('audio[aria-label="Voice recording player"]'); return Boolean(audio && audio.src.startsWith("blob:")); })()`, 8000));
  await clickNav("Editor");
  const editorReady = await waitFor(
    `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Timeline") && Boolean(document.querySelector('canvas[aria-label="Timeline preview"]'))`
  );
  const edTabs = await waitFor(`[...document.querySelectorAll("[aria-label]")].filter((el) => (el.getAttribute("aria-label") || "").startsWith("Editor step ")).length === 3`);
  const edOnEdit =
    (await ariaSelected("Editor step Edit")) === "true" &&
    (await hasAria("Preview")) &&
    (await hasAria("Clip inspector")) &&
    (await hasAria("Timeline")) &&
    !(await hasAria("Editor media library")) &&
    !(await hasAria("Export video")) &&
    (await sectionText("Timeline")).includes("The timeline is empty");
  check(
    "Editor opens on the Edit step with the preview, the empty timeline and three step tabs",
    madeEditorProject && edVoiceSaved && editorReady && edTabs && edOnEdit,
    `made=${madeEditorProject} voice=${edVoiceSaved} ready=${editorReady} tabs=${edTabs} edit=${edOnEdit}`
  );
  const edToMedia = await editorStep("Media");
  const edMediaStep =
    edToMedia &&
    (await ariaSelected("Editor step Media")) === "true" &&
    (await waitFor(`(${sectionExpr("Editor media library")}).includes("Voice recording (Prompter)")`, 8000)) &&
    (await hasAria("Voiceover recorder")) &&
    (await hasAria("Preview")) &&
    !(await hasAria("Timeline")) &&
    !(await hasAria("Clip inspector"));
  check(
    "The Media step shows the library and the voiceover recorder, and the Prompter voice is in the library",
    edMediaStep,
    await sectionText("Editor media library")
  );
  const pngFile = join(workDir, "title-card.png");
  writeFileSync(
    pngFile,
    Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64")
  );
  const wavFile = join(workDir, "sound-track.wav");
  writeFileSync(wavFile, makeWav(1.5));
  await setFiles('input[aria-label="Choose media files"]', [fileA, pngFile, wavFile]);
  const edLibraryAdded = await waitFor(
    `(() => { const p = ${edProjectExpr}; return Boolean(p && p.clips.length === 1 && p.clips[0].name === "clip-a.${ext}" && p.media.length === 2 && p.media[0].name === "title-card.png" && p.media[0].type.startsWith("image/") && p.media[0].duration === 5 && p.media[1].name === "sound-track.wav" && p.media[1].type.startsWith("audio/") && p.media[1].duration > 1); })()`,
    20000
  );
  check(
    "Editor adds a video, an image and a sound file to the library",
    edLibraryAdded &&
      (await waitFor(`(${sectionExpr("Editor media library")}).includes("title-card.png") && (${sectionExpr("Editor media library")}).includes("sound-track.wav")`)),
    await sectionText("Editor media library")
  );
  const edClickClip = (prefix) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label]')].find((n) => (n.getAttribute("aria-label") || "").startsWith(${JSON.stringify(
        prefix
      )})); if (!el) return false; const r = el.getBoundingClientRect(); const base = { bubbles: true, cancelable: true, pointerId: 3, pointerType: "mouse", button: 0, clientX: r.left + Math.min(24, r.width / 2), clientY: r.top + r.height / 2 }; el.dispatchEvent(new PointerEvent("pointerdown", { ...base, buttons: 1 })); el.dispatchEvent(new PointerEvent("pointerup", { ...base, buttons: 0 })); return true; })()`
    );
  const edClips = async () =>
    evaluate(`(() => { const p = ${edProjectExpr}; return p ? p.timeline.clips.map((c) => ({ id: c.id, kind: c.kind, name: c.name, sourceId: c.sourceId, start: c.startSec, inSec: c.inSec, outSec: c.outSec, speed: c.speed, volume: c.volume, effect: c.effect, text: c.text, background: c.textStyle.background })) : []; })()`);
  const edVoiceAdded =
    (await clickAria("Add Voice recording (Prompter) to timeline")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "audio" && x.sourceId === "voice"); return Boolean(c && c.startSec === 0); })()`));
  check("Prompter voice joins the timeline as an audio clip", edVoiceAdded, JSON.stringify(await edClips()));
  const edVideoAdded =
    (await clickAria(`Add clip-a.${ext} to timeline`)) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; return Boolean(p && p.timeline.clips.some((x) => x.kind === "video" && x.name === "clip-a.${ext}")); })()`));
  const edPixel =
    edVideoAdded &&
    (await waitFor(`(() => { const c = document.querySelector('canvas[aria-label="Timeline preview"]'); if (!c) return false; const d = c.getContext("2d").getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data; return !(d[0] === 7 && d[1] === 14 && d[2] === 28); })()`, 10000));
  check("Adding a video shows its frame in the preview canvas", edVideoAdded && edPixel, `added=${edVideoAdded} pixel=${edPixel}`);
  await editorStep("Edit");
  const edText =
    (await clickAria("Add text clip")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; return Boolean(p && p.timeline.clips.some((x) => x.kind === "text" && x.text === "New title")); })()`)) &&
    (await setAria("Clip text", "Opening title")) === "ok" &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "text"); return Boolean(c && c.text === "Opening title" && c.name === "Opening title"); })()`));
  const edPreset =
    (await clickAria("Apply Caption style")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "text"); return Boolean(c && c.textStyle.background === true && c.textStyle.position === "bottom" && c.textStyle.size === 5.5); })()`));
  check("Text clips can be typed and styled with presets", edText && edPreset, await sectionText("Clip inspector"));
  await editorStep("Media");
  const edImage =
    (await clickAria("Add title-card.png to timeline")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; return Boolean(p && p.timeline.clips.some((x) => x.kind === "image" && x.name === "title-card.png" && x.startSec > 0)); })()`));
  const edSound =
    (await clickAria("Add sound-track.wav to timeline")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; return Boolean(p && p.timeline.clips.filter((x) => x.kind === "audio").length === 2 && p.timeline.clips.some((x) => x.kind === "audio" && x.name === "sound-track.wav")); })()`));
  check("Images and sound files join the timeline after busy tracks", edImage && edSound, JSON.stringify(await edClips()));
  await editorStep("Edit");
  const edClipId = await evaluate(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "video"); return c ? c.id : ""; })()`);
  const edSelected = await edClickClip(`clip-a.${ext}`);
  await sleep(150);
  const edThumbs = await waitFor(
    `(() => { const list = [...document.querySelectorAll('[aria-label="Timeline"] canvas[data-thumbnails="video"]')]; if (list.length === 0) return false; return list.some((n) => { const ctx = n.getContext("2d"); if (!ctx || !n.width || !n.height) return false; const d = ctx.getImageData(0, 0, n.width, n.height).data; let painted = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 100) painted += 1; } return painted > 200; }); })()`,
    8000
  );
  check("Video clips show frame thumbnails on the timeline", Boolean(edThumbs), `canvases=${await evaluate(`document.querySelectorAll('[aria-label="Timeline"] canvas[data-thumbnails="video"]').length`)}`);
  const edSplit =
    edSelected &&
    (await setAria("Playhead", "0.5")) === "ok" &&
    (await sleep(150), true) &&
    (await clickAria("Split clip at playhead")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.filter((x) => x.kind === "video"); return Boolean(c && c.length === 2 && Math.round(c[0].outSec * 100) >= 48 && Math.round(c[0].outSec * 100) <= 52 && Math.round(c[1].inSec * 100) >= 48 && Math.round(c[1].inSec * 100) <= 52 && c[1].startSec === 0.5); })()`));
  check("Split at the playhead makes two clips that play the same source", edSplit, JSON.stringify((await edClips()).filter((clip) => clip.kind === "video")));
  const edEffect =
    (await setAria("Clip effect", "fade")) === "ok" &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.id === ${JSON.stringify(edClipId)}); return Boolean(c && c.effect === "fade"); })()`));
  const edTrim =
    (await setAria("Playhead", "0.3")) === "ok" &&
    (await sleep(150), true) &&
    (await clickAria("Trim clip end to playhead")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.id === ${JSON.stringify(edClipId)}); return Boolean(c && Math.round(c.outSec * 100) === 30 && c.inSec === 0); })()`));
  check("Clip effect and trim to playhead are saved on the timeline", edEffect && edTrim, JSON.stringify((await edClips()).filter((clip) => clip.kind === "video")));
  const edDrag = await evaluate(
    `(() => { const el = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label]')].find((n) => (n.getAttribute("aria-label") || "").startsWith(${JSON.stringify(
      `clip-a.${ext}`
    )})); if (!el) return "no-clip"; const r = el.getBoundingClientRect(); const y = r.top + r.height / 2; const x0 = r.left + Math.min(24, r.width / 2); const ev = (type, x, buttons) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType: "mouse", button: 0, buttons, clientX: x, clientY: y }); el.dispatchEvent(ev("pointerdown", x0, 1)); el.dispatchEvent(ev("pointermove", x0 + 192, 1)); el.dispatchEvent(ev("pointerup", x0 + 192, 0)); return "sent"; })()`
  );
  const edMoved = await waitFor(
    `(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.id === ${JSON.stringify(edClipId)}); return Boolean(c && c.startSec > 2.5); })()`
  );
  check("Dragging a clip on the timeline moves it", edDrag === "sent" && edMoved, `drag=${edDrag} ${JSON.stringify((await edClips()).filter((clip) => clip.kind === "video"))}`);
  const edSpeed =
    (await setAria("Clip speed", "2")) === "ok" &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.id === ${JSON.stringify(edClipId)}); return Boolean(c && c.speed === 2); })()`));
  const edVolume =
    (await setAria("Clip volume", "0.5")) === "ok" &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const c = p && p.timeline.clips.find((x) => x.id === ${JSON.stringify(edClipId)}); return Boolean(c && c.volume === 0.5); })()`));
  const edDetach =
    (await clickAria("Detach audio from clip")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; if (!p) return false; const v = p.timeline.clips.find((x) => x.id === ${JSON.stringify(edClipId)}); const a = p.timeline.clips.find((x) => x.kind === "audio" && x.sourceId === p.clips[0].id && x.name.includes("(audio)")); return Boolean(v && a && v.volume === 0 && a.volume === 0.5 && a.id !== v.id); })()`));
  check("Speed, volume and detach audio edit the selected clip", edSpeed && edVolume && edDetach, JSON.stringify(await edClips()));
  const edHide =
    (await clickAria("Hide Video 1")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.name === "Video 1"); return Boolean(t && t.hidden === true); })()`));
  const edShow =
    (await clickAria("Show Video 1")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.name === "Video 1"); return Boolean(t && t.hidden === false); })()`));
  const edMute =
    (await clickAria("Mute Audio 1")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.name === "Audio 1"); return Boolean(t && t.muted === true); })()`)) &&
    (await clickAria("Unmute Audio 1")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.name === "Audio 1"); return Boolean(t && t.muted === false); })()`));
  const edLock =
    (await clickAria("Lock Video 1")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.name === "Video 1"); return Boolean(t && t.locked === true); })()`)) &&
    (await clickAria("Unlock Video 1")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.name === "Video 1"); return Boolean(t && t.locked === false); })()`));
  const edTrack =
    (await clickAria("Add overlay track")) &&
    (await waitFor(`(() => { const p = ${edProjectExpr}; return Boolean(p && p.timeline.tracks.length === 4 && p.timeline.tracks.some((x) => x.kind === "overlay" && x.name === "Overlay 1")); })()`));
  check("Tracks can be hidden, muted, locked and added", edHide && edShow && edMute && edLock && edTrack, JSON.stringify((await storedProjects()).find((p) => p.id === editorProjectId)?.timeline?.tracks));
  /* 6e-2. Editor voiceover recording */
  await editorStep("Media");
  const edTimelineEnd = () =>
    evaluate(`(() => { const p = ${edProjectExpr}; let end = 0; for (const c of p.timeline.clips) end = Math.max(end, c.startSec + (c.outSec - c.inSec) / c.speed); return Math.round(end * 100) / 100; })()`);
  const voAt = Math.max(0, Math.round(((await edTimelineEnd()) - 3) * 20) / 20);
  const voSetPlayhead = (await setAria("Playhead", String(voAt))) === "ok";
  await sleep(200);
  const voStarted =
    voSetPlayhead &&
    (await clickAria("Record voiceover")) &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Stop voiceover recording")`, 10000));
  const voPlaying =
    voStarted &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Pause timeline")`, 5000));
  await sleep(1100);
  const voStopped = voStarted && (await clickAria("Stop voiceover recording"));
  const voSaved =
    voStopped &&
    (await waitFor(
      `(() => { const p = ${edProjectExpr}; if (!p) return false; const m = p.media.find((x) => x.name === "Voiceover 1"); const audio = p.timeline.tracks.find((t) => t.kind === "audio"); const c = p.timeline.clips.find((x) => x.kind === "audio" && m && x.sourceId === m.id); return Boolean(m && m.type.startsWith("audio/") && m.size > 0 && m.duration > 0.4 && c && audio && c.trackId === audio.id && Math.abs(c.startSec - ${voAt}) < 0.01 && c.outSec > 0.4); })()`,
      15000
    ));
  const voStored = voSaved
    ? await evaluate(
        `(async () => { const p = ${edProjectExpr}; const m = p && p.media.find((x) => x.name === "Voiceover 1"); if (!m) return false; const db = await new Promise((resolve) => { const req = indexedDB.open("clipwright-media", 3); req.onsuccess = () => resolve(req.result); req.onerror = () => resolve(null); req.onblocked = () => resolve(null); }); if (!db) return false; const blob = await new Promise((resolve) => { const r = db.transaction("clips", "readonly").objectStore("clips").get(p.id + ":" + m.id); r.onsuccess = () => resolve(r.result); r.onerror = () => resolve(null); }); db.close(); return blob instanceof Blob && blob.size > 0 && String(blob.type).startsWith("audio/"); })()`
      )
    : false;
  const voPaused =
    voStopped && (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Play timeline")`, 5000));
  const voListedLibrary = voSaved && (await waitFor(`(${sectionExpr("Editor media library")}).includes("Voiceover 1")`, 8000));
  const voBackToEdit = await editorStep("Edit");
  const voListed = Boolean(voListedLibrary) && voBackToEdit && (await waitFor(`(${sectionExpr("Timeline")}).includes("Voiceover 1")`, 8000));
  check(
    "Voiceover records while the timeline plays and lands on the audio track",
    voStarted && voPlaying && voStopped && voSaved && voStored && voPaused && voListed,
    `started=${voStarted} playing=${voPlaying} stopped=${voStopped} saved=${voSaved} stored=${voStored} paused=${voPaused} listed=${voListed} at=${voAt} ${JSON.stringify(await edClips())}`
  );
  await editorStep("Media");
  const voAutoAt = Math.max(0, Math.round(((await edTimelineEnd()) - 0.5) * 20) / 20);
  const voAutoSet = (await setAria("Playhead", String(voAutoAt))) === "ok";
  await sleep(200);
  const voAutoStarted =
    voAutoSet &&
    (await clickAria("Record voiceover")) &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Stop voiceover recording")`, 10000));
  const voAutoSaved =
    voAutoStarted &&
    (await waitFor(
      `(() => { const p = ${edProjectExpr}; if (!p) return false; const m = p.media.find((x) => x.name === "Voiceover 2"); const c = p.timeline.clips.find((x) => x.kind === "audio" && m && x.sourceId === m.id); const rec = [...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Stop voiceover recording"); return Boolean(m && c && !rec && Math.abs(c.startSec - ${voAutoAt}) < 0.02 && c.outSec > 0.15); })()`,
      15000
    ));
  check(
    "Voiceover recording stops by itself when the timeline reaches the end",
    voAutoStarted && voAutoSaved,
    `started=${voAutoStarted} saved=${voAutoSaved} at=${voAutoAt} total=${await edTimelineEnd()} ${JSON.stringify(await edClips())}`
  );
  await editorStep("Export");
  const edExportStart = await clickAria("Export timeline video");
  const edExportDone =
    edExportStart &&
    (await waitFor(`(() => { const v = document.querySelector('video[aria-label="Exported video player"]'); const a = document.querySelector('a[aria-label="Download exported video"]'); return Boolean(v && a && v.src.startsWith("blob:")); })()`, 60000));
  const edExportProbe = edExportDone
    ? await evaluate(`(async () => { const v = document.querySelector('video[aria-label="Exported video player"]'); const a = document.querySelector('a[aria-label="Download exported video"]'); if (!v || !a) return null; const probe = document.createElement("video"); probe.preload = "metadata"; probe.src = v.src; await new Promise((resolve) => { probe.onloadedmetadata = resolve; probe.onerror = resolve; setTimeout(resolve, 8000); }); const res = await fetch(v.src); const blob = await res.blob(); return { size: blob.size, type: blob.type, width: probe.videoWidth, height: probe.videoHeight, duration: probe.duration, name: a.getAttribute("download") || "" }; })()`)
    : null;
  check(
    "Export renders the timeline into a downloadable video file",
    edExportDone &&
      Boolean(edExportProbe) &&
      edExportProbe.size > 1000 &&
      edExportProbe.type.startsWith("video/") &&
      edExportProbe.width === 720 &&
      edExportProbe.height === 1280 &&
      edExportProbe.name.startsWith("Editor-timeline-test-9x16-standard."),
    JSON.stringify(edExportProbe)
  );

  /* 6e-3. Editor clip transitions and audio fades */
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  await setAria("Project name", "Editor transitions test");
  const madeTrProject =
    (await clickExact("Create project")) &&
    (await waitFor(`(() => { const p = ${projectsExpr}[0]; return Boolean(p && p.name === "Editor transitions test"); })()`));
  const trProjectId = (await storedProjects()).find((project) => project.name === "Editor transitions test")?.id;
  const trProjectExpr = `(${projectsExpr}).find((project) => project.id === ${JSON.stringify(trProjectId)})`;
  await clickNav("Editor");
  const trReady = await waitFor(
    `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Timeline") && Boolean(document.querySelector('canvas[aria-label="Timeline preview"]'))`
  );
  // 9:16 images fill the vertical preview frame exactly, so a slide can be measured by pixel.
  const solidA = join(workDir, "solid-red.png");
  writeFileSync(solidA, makeSolidPng(240, 60, 60, 9, 16));
  const solidB = join(workDir, "solid-green.png");
  writeFileSync(solidB, makeSolidPng(40, 200, 80, 9, 16));
  await editorStep("Media");
  await setFiles('input[aria-label="Choose media files"]', [solidA, solidB, wavFile]);
  const trLibrary = await waitFor(
    `(() => { const p = ${trProjectExpr}; return Boolean(p && p.media.length === 3 && p.media.some((m) => m.name === "solid-red.png" && m.duration === 5) && p.media.some((m) => m.name === "solid-green.png" && m.duration === 5)); })()`,
    20000
  );
  const trImageA =
    (await clickAria("Add solid-red.png to timeline")) &&
    (await waitFor(`(() => { const p = ${trProjectExpr}; return Boolean(p && p.timeline.clips.some((c) => c.kind === "image" && c.name === "solid-red.png" && c.startSec === 0)); })()`));
  const trImageB =
    (await clickAria("Add solid-green.png to timeline")) &&
    (await waitFor(`(() => { const p = ${trProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.kind === "video"); const b = p && p.timeline.clips.find((c) => c.kind === "image" && c.name === "solid-green.png"); return Boolean(t && b && b.startSec === 5 && b.trackId === t.id && p.timeline.clips.filter((c) => c.kind === "image").length === 2); })()`));
  await editorStep("Edit");
  const trSelectedB = (await edClickClip("solid-green.png")) && (await sleep(150), true);
  const trPicker = await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Clip transition")`);
  check(
    "Two touching images load on the video track and the second shows transition controls",
    madeTrProject && trReady && trLibrary && trImageA && trImageB && trSelectedB && trPicker,
    `made=${madeTrProject} ready=${trReady} lib=${trLibrary} a=${trImageA} b=${trImageB} sel=${trSelectedB} picker=${trPicker}`
  );
  const trPixel = (xr, yr) =>
    evaluate(
      `(() => { const c = document.querySelector('canvas[aria-label="Timeline preview"]'); if (!c) return null; const d = c.getContext("2d").getImageData(Math.floor(c.width * ${xr}), Math.floor(c.height * ${yr}), 1, 1).data; return [d[0], d[1], d[2]]; })()`
    );
  const trNear = (px, want, tol = 6) => Array.isArray(px) && px.length === 3 && want.every((value, index) => Math.abs(px[index] - value) <= tol);
  const trAt = async (xr, yr, at) => {
    if ((await setAria("Playhead", String(at))) !== "ok") return null;
    await sleep(260);
    return trPixel(xr, yr);
  };
  const trClipExpr = `(() => { const p = ${trProjectExpr}; return p ? p.timeline.clips.find((x) => x.name === "solid-green.png") : null; })()`;
  const trSetType = async (type) => {
    if ((await setAria("Clip transition", type)) !== "ok") return false;
    return waitFor(`(() => { const c = ${trClipExpr}; return Boolean(c && c.transition === ${JSON.stringify(type)}); })()`);
  };
  const trSetLength = async (sec) => {
    if ((await setAria("Transition length", String(sec))) !== "ok") return false;
    return waitFor(`(() => { const c = ${trClipExpr}; return Boolean(c && Math.abs(c.transitionSec - ${Number(sec)}) < 0.001); })()`);
  };
  const trCrossSet = (await trSetType("crossfade")) && (await trSetLength(1));
  const trCrossA = await trAt(0.5, 0.5, 4.9);
  const trCrossMid = await trAt(0.5, 0.5, 5.5);
  const trCrossB = await trAt(0.5, 0.5, 6.2);
  const trHint = (await sectionText("Clip inspector")).includes('Blends with "solid-red.png" over the first 1.0 s');
  check(
    "Crossfade blends both clips over one second and ends on the second clip",
    trCrossSet && trHint && trNear(trCrossA, [240, 60, 60]) && trNear(trCrossMid, [140, 130, 70]) && trNear(trCrossB, [40, 200, 80]),
    `set=${trCrossSet} hint=${trHint} a=${JSON.stringify(trCrossA)} mid=${JSON.stringify(trCrossMid)} b=${JSON.stringify(trCrossB)}`
  );
  const trDipSet = await trSetType("dip");
  const trDipFirst = await trAt(0.5, 0.5, 5.25);
  const trDipBlack = await trAt(0.5, 0.5, 5.5);
  const trDipSecond = await trAt(0.5, 0.5, 5.75);
  check(
    "Dip to black fades the first clip out, shows the dark frame, then fades the second clip in",
    trDipSet && trNear(trDipFirst, [124, 37, 44]) && trNear(trDipBlack, [7, 14, 28], 3) && trNear(trDipSecond, [24, 107, 54]),
    `set=${trDipSet} first=${JSON.stringify(trDipFirst)} black=${JSON.stringify(trDipBlack)} second=${JSON.stringify(trDipSecond)}`
  );
  const trSlideSet = await trSetType("slide");
  const trSlideLeft = await trAt(0.1, 0.5, 5.5);
  const trSlideRight = await trAt(0.9, 0.5, 5.5);
  const trSlideEnd = await trAt(0.1, 0.5, 6.2);
  check(
    "Slide brings the second clip in from the right over the first clip",
    trSlideSet && trNear(trSlideLeft, [240, 60, 60]) && trNear(trSlideRight, [40, 200, 80]) && trNear(trSlideEnd, [40, 200, 80]),
    `set=${trSlideSet} left=${JSON.stringify(trSlideLeft)} right=${JSON.stringify(trSlideRight)} end=${JSON.stringify(trSlideEnd)}`
  );
  if ((await setAria("Playhead", "0")) !== "ok") throw new Error("could not move the playhead");
  await sleep(200);
  await editorStep("Media");
  const trWavAdded =
    (await clickAria("Add sound-track.wav to timeline")) &&
    (await waitFor(`(() => { const p = ${trProjectExpr}; const a = p && p.timeline.tracks.find((t) => t.kind === "audio"); const c = p && p.timeline.clips.find((x) => x.kind === "audio" && x.name === "sound-track.wav"); return Boolean(a && c && c.trackId === a.id && c.startSec === 0); })()`));
  await editorStep("Edit");
  const trWavSelected = (await edClickClip("sound-track.wav")) && (await sleep(150), true);
  const trFadeIn =
    (await setAria("Audio fade in", "0.4")) === "ok" &&
    (await waitFor(`(() => { const p = ${trProjectExpr}; const c = p && p.timeline.clips.find((x) => x.name === "sound-track.wav"); return Boolean(c && Math.abs(c.fadeInSec - 0.4) < 0.001); })()`));
  const trFadeOut =
    (await setAria("Audio fade out", "0.6")) === "ok" &&
    (await waitFor(`(() => { const p = ${trProjectExpr}; const c = p && p.timeline.clips.find((x) => x.name === "sound-track.wav"); return Boolean(c && Math.abs(c.fadeOutSec - 0.6) < 0.001); })()`));
  const trInspector = await sectionText("Clip inspector");
  check(
    "Audio fades set the fade in and fade out of a sound clip",
    trWavAdded && trWavSelected && trFadeIn && trFadeOut && trInspector.includes("Fade in: 0.4 s") && trInspector.includes("Fade out: 0.6 s") && trInspector.includes("Audio fades"),
    `added=${trWavAdded} selected=${trWavSelected} in=${trFadeIn} out=${trFadeOut} inspector=${trInspector.slice(0, 180)}`
  );
  // The inspector groups its controls into foldable sections: Basics open, the rest closed.
  const trSections = await evaluate(
    `[...document.querySelectorAll('[aria-label="Clip inspector"] section')].map((s) => ({ title: (s.querySelector("button span span")?.textContent || "").trim(), open: s.querySelector("button")?.getAttribute("aria-expanded") }))`
  );
  check(
    "The clip inspector groups its controls into Basics, Looks, Sound and Keyframes sections",
    Array.isArray(trSections) &&
      trSections.map((s) => s.title).join(",") === "Basics,Sound,Keyframes" &&
      trSections[0].open === "true" &&
      trSections[1].open === "false" &&
      trSections[2].open === "false",
    JSON.stringify(trSections)
  );
  const trSoundToggle = await evaluate(
    `(() => { const s = [...document.querySelectorAll('[aria-label="Clip inspector"] section')].find((x) => (x.querySelector("button span span")?.textContent || "").trim() === "Sound"); if (!s) return false; s.querySelector("button").click(); return true; })()`
  );
  await sleep(150);
  const trSoundOpen = await evaluate(
    `(() => { const s = [...document.querySelectorAll('[aria-label="Clip inspector"] section')].find((x) => (x.querySelector("button span span")?.textContent || "").trim() === "Sound"); const panel = s?.querySelector("button + div"); return Boolean(s && s.querySelector("button")?.getAttribute("aria-expanded") === "true" && panel && !panel.classList.contains("hidden")); })()`
  );
  check("A closed inspector section opens when its header is clicked", trSoundToggle && trSoundOpen, `click=${trSoundToggle} open=${trSoundOpen}`);

  /* 6e-4. Editor creative tools: looks, effects, keyframes, shapes, stickers, audio tools, templates, format */
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  await setAria("Project name", "Editor creative test");
  const madeCrProject =
    (await clickExact("Create project")) &&
    (await waitFor(`(() => { const p = ${projectsExpr}[0]; return Boolean(p && p.name === "Editor creative test"); })()`));
  const crProjectId = (await storedProjects()).find((project) => project.name === "Editor creative test")?.id;
  const crProjectExpr = `(${projectsExpr}).find((project) => project.id === ${JSON.stringify(crProjectId)})`;
  await clickNav("Editor");
  const crReady = await waitFor(
    `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Timeline") && Boolean(document.querySelector('canvas[aria-label="Timeline preview"]'))`
  );
  await editorStep("Media");
  await setFiles('input[aria-label="Choose media files"]', [solidA, solidB, wavFile]);
  const crLibrary = await waitFor(
    `(() => { const p = ${crProjectExpr}; return Boolean(p && p.media.length === 3 && p.media.some((m) => m.name === "solid-red.png")); })()`,
    20000
  );
  const crImageA =
    (await clickAria("Add solid-red.png to timeline")) &&
    (await waitFor(`(() => { const p = ${crProjectExpr}; return Boolean(p && p.timeline.clips.some((c) => c.kind === "image" && c.name === "solid-red.png" && c.startSec === 0)); })()`));
  await editorStep("Edit");
  const crSelected = (await edClickClip("solid-red.png")) && (await sleep(200), true);
  const crLookPicker = await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Clip look")`);
  check(
    "A 9:16 image loads and the inspector shows the look and effect controls",
    madeCrProject && crReady && crLibrary && crImageA && crSelected && crLookPicker,
    `made=${madeCrProject} ready=${crReady} lib=${crLibrary} a=${crImageA} sel=${crSelected} picker=${crLookPicker}`
  );
  const crPixel = (xr, yr) =>
    evaluate(
      `(() => { const c = document.querySelector('canvas[aria-label="Timeline preview"]'); if (!c) return null; const d = c.getContext("2d").getImageData(Math.floor(c.width * ${xr}), Math.floor(c.height * ${yr}), 1, 1).data; return [d[0], d[1], d[2]]; })()`
    );
  const crNear = (px, want, tol = 6) => Array.isArray(px) && px.length === 3 && want.every((value, index) => Math.abs(px[index] - value) <= tol);
  const crClipExpr = `(() => { const p = ${crProjectExpr}; return p ? p.timeline.clips.find((x) => x.name === "solid-red.png") : null; })()`;
  const crColumnDiff = (want) =>
    evaluate(
      `(() => { const c = document.querySelector('canvas[aria-label="Timeline preview"]'); if (!c) return -1; const ctx = c.getContext("2d"); let count = 0; for (let i = 0; i < 9; i += 1) { const d = ctx.getImageData(Math.floor(c.width * 0.5), Math.floor(c.height * (0.2 + i * 0.07)), 1, 1).data; if (Math.abs(d[0] - ${want[0]}) > 6 || Math.abs(d[1] - ${want[1]}) > 6 || Math.abs(d[2] - ${want[2]}) > 6) count += 1; } return count; })()`
    );
  const crPlay = async (at) => {
    if ((await setAria("Playhead", String(at))) !== "ok") return false;
    await sleep(500);
    return true;
  };
  const crPlayA = await crPlay(1);
  const crBase = await crPixel(0.5, 0.5);
  const crMonoSet =
    (await setAria("Clip look", "mono")) === "ok" &&
    (await waitFor(`(() => { const c = ${crClipExpr}; return Boolean(c && c.look === "mono" && c.grade.saturation === 0); })()`));
  await sleep(500);
  const crMono = await crPixel(0.5, 0.5);
  const crGray = Array.isArray(crMono) && Math.abs(crMono[0] - crMono[1]) <= 4 && Math.abs(crMono[1] - crMono[2]) <= 4 && crMono[0] > 70 && crMono[0] < 130;
  const crVigSet =
    (await setAria("Vignette", "100")) === "ok" &&
    (await waitFor(`(() => { const c = ${crClipExpr}; return Boolean(c && c.grade.vignette === 100 && c.look === "custom"); })()`));
  await sleep(500);
  const crVigCenter = await crPixel(0.5, 0.5);
  const crVigCorner = await crPixel(0.02, 0.02);
  const crVigDark =
    Array.isArray(crVigCorner) && Array.isArray(crVigCenter) && crVigCorner[0] + crVigCorner[1] + crVigCorner[2] < (crVigCenter[0] + crVigCenter[1] + crVigCenter[2]) * 0.5;
  const crResetSet =
    (await setAria("Clip look", "")) === "ok" &&
    (await waitFor(`(() => { const c = ${crClipExpr}; return Boolean(c && c.look === "" && c.grade.saturation === 100 && c.grade.vignette === 0); })()`));
  await sleep(500);
  const crReset = await crPixel(0.5, 0.5);
  check(
    "A look changes the preview colour, vignette darkens the corners, and clearing the look restores the frame",
    crPlayA && crNear(crBase, [240, 60, 60]) && crMonoSet && crGray && crVigSet && crVigDark && crResetSet && crNear(crReset, [240, 60, 60]),
    `play=${crPlayA} base=${JSON.stringify(crBase)} monoSet=${crMonoSet} mono=${JSON.stringify(crMono)} gray=${crGray} vigSet=${crVigSet} center=${JSON.stringify(crVigCenter)} corner=${JSON.stringify(crVigCorner)} dark=${crVigDark} resetSet=${crResetSet} reset=${JSON.stringify(crReset)}`
  );
  const crFxSet =
    (await setAria("Clip picture effect", "grain")) === "ok" &&
    (await waitFor(`(() => { const c = ${crClipExpr}; return Boolean(c && c.fx === "grain"); })()`)) &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Picture effect strength")`));
  const crFxAmount =
    (await setAria("Picture effect strength", "1")) === "ok" &&
    (await waitFor(`(() => { const c = ${crClipExpr}; return Boolean(c && c.fxAmount === 1); })()`));
  await sleep(500);
  const crGrainDiff = await crColumnDiff([240, 60, 60]);
  const crFxOff =
    (await setAria("Clip picture effect", "")) === "ok" &&
    (await waitFor(`(() => { const c = ${crClipExpr}; return Boolean(c && c.fx === ""); })()`));
  await sleep(500);
  const crFxReset = await crPixel(0.5, 0.5);
  check(
    "A picture effect draws grain on the clip and turning it off restores the frame",
    crFxSet && crFxAmount && crGrainDiff >= 5 && crFxOff && crNear(crFxReset, [240, 60, 60]),
    `set=${crFxSet} amount=${crFxAmount} diff=${crGrainDiff} off=${crFxOff} reset=${JSON.stringify(crFxReset)}`
  );
  // Keyframes: two opacity keys with an ease, then a fade in preset and a remove.
  const crKfKeysExpr = `(() => { const c = ${crClipExpr}; return c ? c.keyframes.filter((k) => k.property === "opacity") : []; })()`;
  const crKfAt = async (at, value) => {
    if (!(await crPlay(at))) return false;
    if ((await setAria("Keyframe value", String(value))) !== "ok") return false;
    if (!(await clickAria("Add keyframe at playhead"))) return false;
    await sleep(200);
    return true;
  };
  const crKfOne =
    (await crKfAt(0.5, 0)) &&
    (await waitFor(`(() => { const k = ${crKfKeysExpr}; return k.length === 1 && k[0].atSec === 0.5 && k[0].value === 0; })()`));
  const crKfTwo =
    (await crKfAt(1.5, 1)) &&
    (await waitFor(`(() => { const k = ${crKfKeysExpr}; return k.length === 2 && k[1].atSec === 1.5 && k[1].value === 1; })()`));
  const crKfEase =
    (await setAria("Keyframe ease at 1.5", "easeIn")) === "ok" &&
    (await waitFor(`(() => { const k = ${crKfKeysExpr}; return k.length === 2 && k[1].ease === "easeIn"; })()`));
  await crPlay(1);
  const crKfMid = await crPixel(0.5, 0.5);
  const crPresetBtn = await clickAria("Apply Fade in keyframes");
  const crPresetSet =
    crPresetBtn &&
    (await waitFor(`(() => { const k = ${crKfKeysExpr}; return k.length === 2 && k[0].atSec === 0 && k[0].value === 0 && k[1].atSec === 0.6 && k[1].value === 1 && k[1].ease === "easeOut"; })()`));
  await crPlay(0.3);
  const crKfFade = await crPixel(0.5, 0.5);
  const crKfRemoved =
    (await clickAria("Remove keyframe at 0")) &&
    (await waitFor(`(() => { const k = ${crKfKeysExpr}; return k.length === 1 && k[0].atSec === 0.6; })()`));
  check(
    "Keyframes save with an ease, a preset replaces them, and the preview opacity follows the curve",
    crKfOne && crKfTwo && crKfEase && crNear(crKfMid, [65, 26, 36], 8) && crPresetSet && crNear(crKfFade, [182, 49, 52], 8) && crKfRemoved,
    `one=${crKfOne} two=${crKfTwo} ease=${crKfEase} mid=${JSON.stringify(crKfMid)} preset=${crPresetSet} fade=${JSON.stringify(crKfFade)} removed=${crKfRemoved}`
  );
  // Shapes on an overlay track, then a sticker on the text track.
  await crPlay(1);
  const crShapeBtn = await clickAria("Add shape clip");
  const crShapeAdded = await waitFor(
    `(() => { const p = ${crProjectExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "shape"); const t = p && c && p.timeline.tracks.find((x) => x.id === c.trackId); return Boolean(c && t && t.kind === "overlay" && c.shape === "box" && c.startSec === 1 && Math.abs(c.transform.y - 0.28) < 0.001); })()`
  );
  const crShapeControls = await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Shape kind")`);
  const crShapeKind =
    (await setAria("Shape kind", "circle")) === "ok" &&
    (await waitFor(`(() => { const p = ${crProjectExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "shape"); return Boolean(c && c.shape === "circle" && c.name === "Circle shape"); })()`));
  const crShapeColor =
    (await setAria("Shape color", "#ffd166")) === "ok" &&
    (await waitFor(`(() => { const p = ${crProjectExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "shape"); return Boolean(c && c.shapeColor === "#ffd166"); })()`));
  await sleep(500);
  const crShapePx = await crPixel(0.5, 0.78);
  const crShapeDone = crShapeBtn && crShapeAdded && crShapeControls && crShapeKind && crShapeColor && crNear(crShapePx, [255, 209, 102], 8);
  check(
    "A shape clip joins an overlay track as a gold circle at the chosen place",
    crShapeDone,
    `btn=${crShapeBtn} added=${crShapeAdded} controls=${crShapeControls} kind=${crShapeKind} color=${crShapeColor} px=${JSON.stringify(crShapePx)}`
  );
  /* Track order sets which track is in front: move an overlay track down behind video and back up. */
  const crOverlayId = await evaluate(`(() => { const p = ${crProjectExpr}; const t = p && p.timeline.tracks.find((x) => x.kind === "overlay"); return t ? t.id : ""; })()`);
  const crMoveOverlayDown =
    Boolean(crOverlayId) &&
    (await clickAria("Move Overlay 1 down")) &&
    (await waitFor(`(() => { const p = ${crProjectExpr}; const v = p && p.timeline.tracks.findIndex((x) => x.kind === "video"); const o = p && p.timeline.tracks.findIndex((x) => x.kind === "overlay"); return v >= 0 && o >= 0 && o > v; })()`, 4000));
  await sleep(600);
  const crLayerBehind = await crPixel(0.5, 0.78);
  const crMoveOverlayUp =
    crMoveOverlayDown &&
    (await clickAria("Move Overlay 1 up")) &&
    (await waitFor(`(() => { const p = ${crProjectExpr}; const v = p && p.timeline.tracks.findIndex((x) => x.kind === "video"); const o = p && p.timeline.tracks.findIndex((x) => x.kind === "overlay"); return v >= 0 && o >= 0 && o < v; })()`, 4000));
  await sleep(600);
  const crLayerFront = await crPixel(0.5, 0.78);
  check(
    "Moving a track down puts it behind and moving it up brings it in front in the preview",
    crNear(crShapePx, [255, 209, 102], 8) && crMoveOverlayDown && crNear(crLayerBehind, [240, 60, 60], 8) && crMoveOverlayUp && crNear(crLayerFront, [255, 209, 102], 8),
    `before=${JSON.stringify(crShapePx)} behind=${JSON.stringify(crLayerBehind)} front=${JSON.stringify(crLayerFront)} down=${crMoveOverlayDown} up=${crMoveOverlayUp}`
  );
  const crStickerBtn = await clickAria("Add sticker clip");
  const crStickerAdded = await waitFor(
    `(() => { const p = ${crProjectExpr}; const c = p && p.timeline.clips.find((x) => x.name === "Sticker"); return Boolean(c && c.kind === "text" && c.text === "⭐" && c.textStyle.size === 18 && c.textStyle.background === false && c.textStyle.position === "middle"); })()`
  );
  check("A sticker clip adds a text clip with an emoji", crStickerBtn && crStickerAdded, `btn=${crStickerBtn} added=${crStickerAdded}`);
  // Audio tools on a sound clip.
  await crPlay(0);
  await editorStep("Media");
  const crWavAdded =
    (await clickAria("Add sound-track.wav to timeline")) &&
    (await waitFor(`(() => { const p = ${crProjectExpr}; const a = p && p.timeline.tracks.find((t) => t.kind === "audio"); const c = p && p.timeline.clips.find((x) => x.kind === "audio" && x.name === "sound-track.wav"); return Boolean(a && c && c.trackId === a.id && c.startSec === 0); })()`));
  await editorStep("Edit");
  const crWavSelected = (await edClickClip("sound-track.wav")) && (await sleep(200), true);
  const crAudioControls = await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "EQ low")`);
  const crWavExpr = `(() => { const p = ${crProjectExpr}; return p ? p.timeline.clips.find((x) => x.name === "sound-track.wav") : null; })()`;
  const crEq =
    (await setAria("EQ low", "6")) === "ok" &&
    (await setAria("EQ mid", "-4")) === "ok" &&
    (await setAria("EQ high", "3")) === "ok" &&
    (await waitFor(`(() => { const c = ${crWavExpr}; return Boolean(c && c.audio.low === 6 && c.audio.mid === -4 && c.audio.high === 3); })()`));
  const crCompress = (await clickAria("Compress audio")) && (await waitFor(`(() => { const c = ${crWavExpr}; return Boolean(c && c.audio.compress === true); })()`));
  const crDenoise = (await clickAria("Reduce noise")) && (await waitFor(`(() => { const c = ${crWavExpr}; return Boolean(c && c.audio.denoise === true); })()`));
  const crDuck = (await clickAria("Duck under voice")) && (await waitFor(`(() => { const c = ${crWavExpr}; return Boolean(c && c.audio.duck === true); })()`));
  const crAudioText = (await sectionText("Clip inspector")).includes("Audio tools");
  check(
    "Audio tools save the three EQ bands, compression, the noise cut and ducking",
    crWavAdded && crWavSelected && crAudioControls && crEq && crCompress && crDenoise && crDuck && crAudioText,
    `added=${crWavAdded} sel=${crWavSelected} controls=${crAudioControls} eq=${crEq} compress=${crCompress} denoise=${crDenoise} duck=${crDuck} text=${crAudioText}`
  );
  // Timeline template at the end of the current timeline.
  const crSeekEnd = (await setAria("Playhead", "99")) === "ok" && (await sleep(300), true);
  const crTplAt = Number(await ariaValue("Playhead"));
  const crTplBtn = await clickAria("Add template clips");
  const crTplAdded =
    crTplBtn &&
    (await waitFor(
      `(() => { const p = ${crProjectExpr}; if (!p) return false; const h = p.timeline.clips.find((c) => c.name === "Hook title"); const cap = p.timeline.clips.find((c) => c.name === "Caption"); const bar = p.timeline.clips.find((c) => c.name === "Bar shape"); return Boolean(h && h.text === "Stop scrolling" && h.startSec === ${crTplAt} && h.effect === "slide" && h.textStyle.size === 11 && cap && cap.text === "One clear idea here" && cap.startSec === ${crTplAt + 2} && bar && bar.kind === "shape" && bar.shape === "bar" && Math.abs(bar.startSec - ${crTplAt + 1.6}) < 0.001); })()`
    ));
  check(
    "A timeline template adds styled title, caption and shape clips at the playhead",
    crSeekEnd && crTplAdded,
    `seek=${crSeekEnd} at=${crTplAt} added=${crTplAdded}`
  );
  // Project format: 1:1, then 16:9, then back to 9:16, in the Export step.
  await editorStep("Export");
  const crDims = async () =>
    evaluate(`(() => { const c = document.querySelector('canvas[aria-label="Timeline preview"]'); return c ? [c.width, c.height] : null; })()`);
  const crSetAspect = async (id) => {
    if ((await setAria("Project format", id)) !== "ok") return false;
    const saved = await waitFor(`(() => { const p = ${crProjectExpr}; return Boolean(p && p.aspect === ${JSON.stringify(id)}); })()`);
    await sleep(600);
    return Boolean(saved);
  };
  const crSquareSet = await crSetAspect("1:1");
  const crSquareDims = await crDims();
  const crWideSet = await crSetAspect("16:9");
  const crWideDims = await crDims();
  const crTallSet = await crSetAspect("9:16");
  const crTallDims = await crDims();
  const crSquareOk = Array.isArray(crSquareDims) && crSquareDims[0] === crSquareDims[1] && crSquareDims[0] > 0;
  const crWideOk = Array.isArray(crWideDims) && crWideDims[0] > crWideDims[1];
  const crTallOk = Array.isArray(crTallDims) && crTallDims[1] > crTallDims[0];
  check(
    "Project format switches the preview between 9:16, 1:1 and 16:9",
    crSquareSet && crSquareOk && crWideSet && crWideOk && crTallSet && crTallOk,
    `square=${JSON.stringify(crSquareDims)} wide=${JSON.stringify(crWideDims)} tall=${JSON.stringify(crTallDims)}`
  );

  /* 6e-5. Dashboard, sidebar groups and step navigation */
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Your video in six steps")`);
  const dashCards = await evaluate(`document.querySelectorAll('section[aria-label="Video steps"] button[aria-label^="Open step "]').length`);
  const dashEnabled = await evaluate(`(() => { const buttons = [...document.querySelectorAll('section[aria-label="Video steps"] button')]; return buttons.length === 6 && buttons.every((b) => !b.disabled); })()`);
  const dashText = await sectionText("Video steps");
  const dashStates = dashText.includes("on the timeline") && dashText.includes("Current format: 9:16");
  const dashActive = (await sectionText("Dashboard")).includes("Editor creative test");
  const sideGroups = await evaluate(`(() => { const aside = document.querySelector("aside"); const texts = [...aside.querySelectorAll("p")].map((p) => p.textContent.trim()); return ["Plan", "Record", "Finish", "Setup"].every((g) => texts.includes(g)); })()`);
  check(
    "The dashboard shows the active project and six step cards, and the sidebar groups the workspaces",
    dashCards === 6 && dashEnabled && dashStates && dashActive && sideGroups,
    `cards=${dashCards} enabled=${dashEnabled} states=${dashStates} active=${dashActive} groups=${sideGroups}`
  );
  const barCurrent = (label) =>
    evaluate(`[...document.querySelectorAll('nav[aria-label="Video steps"] button')].some((b) => b.getAttribute("aria-label") === ${JSON.stringify(label)} && b.getAttribute("aria-current") === "step")`);
  const stepCardEditor = await clickAria("Open step 5: Editor");
  const stepIntoEditor =
    stepCardEditor &&
    (await waitFor(`document.querySelector("main h1") && document.querySelector("main h1").textContent === "Editor"`)) &&
    (await ariaSelected("Editor step Edit")) === "true" &&
    (await hasAria("Clip inspector")) &&
    (await barCurrent("Step 5: Editor"));
  const barExport = await clickAria("Step 6: Export");
  const stepToExport =
    barExport &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Project format")`)) &&
    (await ariaSelected("Editor step Export")) === "true" &&
    !(await hasAria("Clip inspector")) &&
    !(await hasAria("Timeline")) &&
    (await barCurrent("Step 6: Export"));
  const barBackToEdit = await clickAria("Step 5: Editor");
  const stepBackToEdit =
    barBackToEdit &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Clip inspector")`)) &&
    (await ariaSelected("Editor step Edit")) === "true";
  const barStory = await clickAria("Step 1: Storyboard");
  const stepStory =
    barStory &&
    (await waitFor(`document.querySelector("main h1") && document.querySelector("main h1").textContent === "Storyboard"`)) &&
    (await barCurrent("Step 1: Storyboard"));
  check(
    "The step cards and the step bar switch workspaces and Editor steps in order",
    stepIntoEditor && stepToExport && stepBackToEdit && stepStory,
    `editor=${stepIntoEditor} export=${stepToExport} back=${stepBackToEdit} story=${stepStory}`
  );

  /* 6e-9. Priority 1 editor tools */
  await clickNav("Home");
  await waitFor(`(${bodyText}).includes("Start from a template")`);
  await setAria("Project name", "Editor tools test");
  const madeToolsProject =
    (await clickExact("Create project")) &&
    (await waitFor(`(() => { const p = ${projectsExpr}[0]; return Boolean(p && p.name === "Editor tools test"); })()`));
  const toolsId = (await storedProjects()).find((project) => project.name === "Editor tools test")?.id;
  const toolsExpr = `(${projectsExpr}).find((project) => project.id === ${JSON.stringify(toolsId)})`;
  await clickNav("Editor");
  const toolsReady = await waitFor(
    `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Timeline") && Boolean(document.querySelector('canvas[aria-label="Timeline preview"]'))`
  );
  const toolsRed = join(workDir, "tools-red.png");
  writeFileSync(toolsRed, makeSolidPng(240, 60, 60, 9, 16));
  const toolsGreen = join(workDir, "tools-green.png");
  writeFileSync(toolsGreen, makeSolidPng(0, 177, 64, 9, 16));
  const toolsWav = join(workDir, "tones.wav");
  writeFileSync(toolsWav, makeTonesWav());
  await editorStep("Media");
  await setFiles('input[aria-label="Choose media files"]', [toolsRed, toolsGreen, toolsWav]);
  const toolsLibrary = await waitFor(
    `(() => { const p = ${toolsExpr}; return Boolean(p && p.media.length === 3 && p.media.some((m) => m.name === "tools-red.png" && m.duration === 5) && p.media.some((m) => m.name === "tools-green.png" && m.duration === 5) && p.media.some((m) => m.name === "tones.wav" && Math.abs(m.duration - 4) < 0.05)); })()`,
    20000
  );
  const toolsAddRed =
    (await clickAria("Add tools-red.png to timeline")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && p.timeline.clips.some((c) => c.kind === "image" && c.name === "tools-red.png" && c.startSec === 0)); })()`));
  const toolsAddGreen =
    (await clickAria("Add tools-green.png to timeline")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const g = p && p.timeline.clips.find((c) => c.kind === "image" && c.name === "tools-green.png"); return Boolean(g && g.startSec === 5); })()`));
  const toolsAddWav =
    (await clickAria("Add tones.wav to timeline")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const a = p && p.timeline.clips.find((c) => c.kind === "audio" && c.name === "tones.wav"); return Boolean(a && a.startSec === 0); })()`));
  await editorStep("Edit");
  check(
    "Tools project loads two images and a tone file and places them on the timeline",
    madeToolsProject && toolsReady && toolsLibrary && toolsAddRed && toolsAddGreen && toolsAddWav,
    `made=${madeToolsProject} ready=${toolsReady} lib=${toolsLibrary} red=${toolsAddRed} green=${toolsAddGreen} wav=${toolsAddWav}`
  );
  const toolsClip = (name) =>
    evaluate(`(() => { const p = ${toolsExpr}; return p ? p.timeline.clips.find((c) => c.name === ${JSON.stringify(name)}) || null : null; })()`);
  const toolsClickClip = (prefix, shift = false) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label]')].find((n) => (n.getAttribute("aria-label") || "").startsWith(${JSON.stringify(
        prefix
      )})); if (!el) return false; const r = el.getBoundingClientRect(); const base = { bubbles: true, cancelable: true, pointerId: 7, pointerType: "mouse", button: 0, shiftKey: ${shift}, clientX: r.left + Math.min(24, r.width / 2), clientY: r.top + r.height / 2 }; el.dispatchEvent(new PointerEvent("pointerdown", { ...base, buttons: 1 })); el.dispatchEvent(new PointerEvent("pointerup", { ...base, buttons: 0 })); return true; })()`
    );
  const toolsEnd = () =>
    evaluate(`(() => { const p = ${toolsExpr}; if (!p) return 0; let end = 0; for (const c of p.timeline.clips) end = Math.max(end, c.startSec + (c.outSec - c.inSec) / c.speed); return Math.round(end * 100) / 100; })()`);
  const toolsKey = (label, key) =>
    evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === ${JSON.stringify(
        label
      )}); if (!el) return false; el.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true })); return true; })()`
    );

  /* Preview handles */
  const toolsSelRed = await toolsClickClip("tools-red.png");
  await sleep(200);
  const toolsHandles =
    (await hasAria("Move clip on preview")) && (await hasAria("Resize clip on preview")) && (await hasAria("Rotate clip on preview"));
  const toolsMoveOk =
    (await toolsKey("Move clip on preview", "ArrowRight")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.transform.x === 0.02); })()`));
  const toolsScaleOk =
    (await toolsKey("Resize clip on preview", "ArrowUp")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.transform.scale === 1.05); })()`));
  const toolsRotateOk =
    (await toolsKey("Rotate clip on preview", "ArrowRight")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.transform.rotation === 5); })()`));
  const toolsDragOk =
    (await evaluate(
      `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Move clip on preview"); const canvas = document.querySelector('canvas[aria-label="Timeline preview"]'); if (!el || !canvas) return false; const r = el.getBoundingClientRect(); const cw = canvas.getBoundingClientRect().width; const sx = r.left + r.width / 2; const sy = r.top + r.height / 2; const opt = { bubbles: true, cancelable: true, pointerId: 9, pointerType: "mouse", button: 0, bits: 1, clientX: sx, clientY: sy }; el.dispatchEvent(new PointerEvent("pointerdown", { ...opt, buttons: 1 })); el.dispatchEvent(new PointerEvent("pointermove", { ...opt, buttons: 1, clientX: sx - cw * 0.1, clientY: sy })); el.dispatchEvent(new PointerEvent("pointerup", { ...opt, buttons: 0, clientX: sx - cw * 0.1, clientY: sy })); return cw > 50; })()`
    )) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.transform.x < -0.04 && c.transform.x > -0.2); })()`));
  check(
    "Preview handles move, resize and rotate the selected clip with keys and pointer drags",
    toolsSelRed && toolsHandles && toolsMoveOk && toolsScaleOk && toolsRotateOk && toolsDragOk,
    `sel=${toolsSelRed} handles=${toolsHandles} move=${toolsMoveOk} scale=${toolsScaleOk} rotate=${toolsRotateOk} drag=${toolsDragOk} ${JSON.stringify(await toolsClip("tools-red.png"))}`
  );

  /* Looks: mirror, mask, speed curve, crop, chroma */
  const toolsMirrorClick = await clickAria("Mirror clip");
  const toolsMirrorSet = toolsMirrorClick && (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.mirror === true); })()`));
  const toolsMaskClick = (await setAria("Clip mask", "circle")) === "ok";
  const toolsCurveClick = (await setAria("Clip speed curve", "montage")) === "ok";
  const toolsCropClick = (await setAria("Crop left", "0.2")) === "ok";
  const toolsLookSet = await waitFor(
    `(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.mask === "circle" && c.speedCurve === "montage" && Math.abs(c.crop.left - 0.2) < 0.001); })()`
  );
  const toolsCropReset = (await clickAria("Reset crop")) && (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.crop.left === 0 && c.crop.right === 0); })()`));
  check(
    "Clip looks take mirror, mask, speed curve and crop, and crop resets",
    toolsMirrorClick && toolsMirrorSet && toolsMaskClick && toolsCurveClick && toolsCropClick && toolsLookSet && toolsCropReset,
    `mirror=${toolsMirrorSet} mask=${toolsMaskClick} curve=${toolsCurveClick} crop=${toolsCropClick} set=${toolsLookSet} reset=${toolsCropReset}`
  );
  await clickAria("Mirror clip");
  await setAria("Clip mask", "");
  await setAria("Clip speed curve", "");
  await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); return Boolean(c && c.mirror === false && c.mask === "" && c.speedCurve === ""); })()`);

  const toolsSelGreen = await toolsClickClip("tools-green.png");
  await sleep(150);
  await setAria("Playhead", "5.5");
  await sleep(320);
  const toolsGreenPx = await trPixel(0.5, 0.5);
  const toolsChromaClick = await clickAria("Chroma key");
  const toolsChromaOn = toolsChromaClick && (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-green.png"); return Boolean(c && c.chroma.on === true); })()`));
  await sleep(320);
  const toolsKeyedPx = await trPixel(0.5, 0.5);
  check(
    "Chroma key removes the green screen colour from the frame",
    toolsSelGreen && toolsChromaOn && trNear(toolsGreenPx, [0, 177, 64], 8) && trNear(toolsKeyedPx, [7, 14, 28], 6),
    `on=${toolsChromaOn} before=${JSON.stringify(toolsGreenPx)} keyed=${JSON.stringify(toolsKeyedPx)}`
  );
  const toolsChromaOff = (await clickAria("Chroma key")) && (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-green.png"); return Boolean(c && c.chroma.on === false); })()`));
  const toolsMaskSet = (await setAria("Clip mask", "circle")) === "ok";
  await sleep(320);
  const toolsMaskCentre = await trPixel(0.5, 0.5);
  const toolsMaskCorner = await trPixel(0.06, 0.06);
  check(
    "A circle mask keeps the centre and hides the corners of the clip",
    toolsChromaOff && toolsMaskSet && trNear(toolsMaskCentre, [0, 177, 64], 8) && trNear(toolsMaskCorner, [7, 14, 28], 8),
    `off=${toolsChromaOff} centre=${JSON.stringify(toolsMaskCentre)} corner=${JSON.stringify(toolsMaskCorner)}`
  );
  await setAria("Clip mask", "");

  /* Text polish */
  const toolsAddText = await clickAria("Add text clip");
  const toolsTextTyped =
    toolsAddText &&
    (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && p.timeline.clips.some((x) => x.kind === "text")); })()`)) &&
    (await setAria("Clip text", "Opening title")) === "ok" &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "text"); return Boolean(c && c.text === "Opening title" && c.name === "Opening title"); })()`));
  const toolsTextStyled =
    toolsTextTyped &&
    (await setAria("Text font", "serif")) === "ok" &&
    (await setAria("Text animation", "typewriter")) === "ok" &&
    (await setAria("Text outline", "0.1")) === "ok" &&
    (await setAria("Text outline color", "#ffd166")) === "ok" &&
    (await clickAria("Text shadow")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "text"); return Boolean(c && c.textStyle.font === "serif" && c.textStyle.animation === "typewriter" && Math.abs(c.textStyle.outline - 0.1) < 0.001 && c.textStyle.outlineColor === "#ffd166" && c.textStyle.shadow === true); })()`));
  check("Text clips take a font, an entrance animation, an outline and a shadow", toolsTextStyled, JSON.stringify(await toolsClip("Opening title")));

  /* Markers */
  await setAria("Playhead", "1");
  await sleep(200);
  const toolsMarkerAdd = await clickAria("Add marker at playhead");
  const toolsMarkerOn = toolsMarkerAdd && (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && p.timeline.markers.length === 1 && p.timeline.markers[0].label === "Marker 1" && p.timeline.markers[0].atSec === 1); })()`));
  const toolsMarkerChip = toolsMarkerOn && (await hasAria("Remove Marker 1")) && (await sectionText("Timeline")).includes("Marker 1");
  const toolsMarkerGone = toolsMarkerChip && (await clickAria("Remove Marker 1")) && (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && p.timeline.markers.length === 0); })()`));
  check("Markers land on the ruler at the playhead, show as chips and can be removed", toolsMarkerOn && toolsMarkerChip && toolsMarkerGone, `on=${toolsMarkerOn} chip=${toolsMarkerChip} gone=${toolsMarkerGone}`);

  /* Waveform and sound tools */
  const toolsSelWav = await toolsClickClip("tones.wav");
  await sleep(150);
  const toolsWaveDrawn = await waitFor(
    `(() => { const c = document.querySelector('[aria-label="Timeline"] canvas[data-waveform]'); if (!c || c.width < 10) return false; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true; return false; })()`,
    12000
  );
  check("Sound clips draw a waveform on the timeline", toolsSelWav && toolsWaveDrawn, `sel=${toolsSelWav} wave=${toolsWaveDrawn}`);
  const toolsNormClick = await clickAria("Even out clip level");
  const toolsNorm = toolsNormClick && (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "audio" && x.name === "tones.wav"); return Boolean(c && c.volume !== 1 && c.volume >= 0.25 && c.volume <= 2); })()`, 12000));
  const toolsNormValue = (await toolsClip("tones.wav"))?.volume;
  check("Even out level sets the clip volume from the sound it reads", toolsNorm && toolsNormValue < 1, `ok=${toolsNorm} volume=${toolsNormValue}`);
  const toolsBeatsClick = await clickAria("Find beats in clip");
  const toolsBeats = toolsBeatsClick && (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && p.timeline.markers.filter((m) => /^Beat \\d+$/.test(m.label)).length >= 2); })()`, 12000));
  const toolsBeatLabels = await evaluate(`(() => { const p = ${toolsExpr}; return p ? p.timeline.markers.map((m) => m.label) : []; })()`);
  check("Find beats adds beat markers on the ruler", toolsBeats, JSON.stringify(toolsBeatLabels));
  const toolsCutBeats = (await clickAria("Cut clips at beat markers")) && (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && p.timeline.clips.filter((c) => c.kind === "image" && c.name === "tools-red.png").length >= 3); })()`));
  check("Cut at markers splits picture clips on the beat markers", toolsCutBeats, `red pieces=${await evaluate(`(${toolsExpr}) ? (${toolsExpr}).timeline.clips.filter((c) => c.name === "tools-red.png").length : -1`)}`);
  const toolsPauseBefore = await toolsEnd();
  const toolsPauseClick = await clickAria("Cut long pauses in clip");
  const toolsPauseOk = toolsPauseClick && (await waitFor(`(() => { const p = ${toolsExpr}; let end = 0; for (const c of p.timeline.clips) end = Math.max(end, c.startSec + (c.outSec - c.inSec) / c.speed); return end < ${toolsPauseBefore} - 0.5; })()`, 12000));
  check("Cut long pauses removes quiet gaps and shortens the timeline", toolsPauseOk && (await toolsEnd()) < toolsPauseBefore - 0.5, `before=${toolsPauseBefore} after=${await toolsEnd()}`);
  const toolsRevClick = await clickAria("Reverse audio clip");
  const toolsReversed = toolsRevClick && (await waitFor(`(() => { const p = ${toolsExpr}; const m = p && p.media.find((x) => x.name === "tones (reversed).wav"); const c = p && p.timeline.clips.find((x) => x.kind === "audio" && x.name === "tones (reversed).wav"); return Boolean(m && m.type === "audio/wav" && m.size > 1000 && c && c.sourceId === m.id); })()`, 15000));
  check("Reverse audio makes a new sound file and swaps it into the clip", toolsReversed, JSON.stringify(await toolsClip("tones (reversed).wav")));

  /* Freeze frame */
  await setAria("Playhead", "1");
  await sleep(280);
  const toolsFreezeClick = await clickAria("Freeze frame at playhead");
  const toolsFreeze = toolsFreezeClick && (await waitFor(`(() => { const p = ${toolsExpr}; const m = p && p.media.find((x) => x.name.startsWith("Freeze frame")); const c = p && p.timeline.clips.find((x) => x.kind === "image" && m && x.sourceId === m.id); const t = c && p.timeline.tracks.find((tr) => tr.id === c.trackId); return Boolean(m && m.type === "image/png" && m.duration === 2 && c && t && t.kind === "overlay"); })()`, 10000));
  check("Freeze frame grabs the playhead frame as a 2 second clip on an overlay track", toolsFreeze, `click=${toolsFreezeClick} ok=${toolsFreeze}`);

  /* Captions and transcript panel */
  const toolsCaptionPanel =
    (await hasAria("Make captions from selected clip")) &&
    (await ariaValue("Caption 1 text")) === "Opening title" &&
    (await hasAria("Cut out caption 1"));
  const toolsCaptionEdit =
    toolsCaptionPanel &&
    (await setAria("Caption 1 text", "Hello captions")) === "ok" &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.kind === "text"); return Boolean(c && c.text === "Hello captions"); })()`));
  const toolsCaptionBefore = await toolsEnd();
  const toolsCaptionCut = toolsCaptionEdit && (await clickAria("Cut out caption 1")) && (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && !p.timeline.clips.some((x) => x.text === "Hello captions")); })()`, 8000));
  check(
    "Captions panel lists, edits and cuts out caption text",
    toolsCaptionEdit && toolsCaptionCut && (await toolsEnd()) < toolsCaptionBefore - 2,
    `panel=${toolsCaptionPanel} edit=${toolsCaptionEdit} cut=${toolsCaptionCut} before=${toolsCaptionBefore} after=${await toolsEnd()}`
  );
  const toolsSttInfo = await evaluate(`fetch("/api/clipwright/transcribe").then((r) => r.json()).catch(() => null)`);
  if (toolsSttInfo && toolsSttInfo.configured === false) {
    await toolsClickClip("tones (reversed)");
    await sleep(150);
    const toolsSttClick = await clickAria("Make captions from selected clip");
    const toolsSttMsg = toolsSttClick && (await waitFor(`(() => { const s = document.querySelector('section[aria-label="Captions and transcript"]'); const a = s && s.querySelector('[role="alert"]'); return Boolean(a && /speech-to-text|key|CLIPWRIGHT_STT_KEY/i.test(a.textContent)); })()`, 5000));
    check("Make captions explains the missing speech-to-text key", toolsSttMsg, `click=${toolsSttClick} msg=${toolsSttMsg}`);
  }

  /* Multi-select, ripple delete and close gaps */
  const toolsSelOne = await toolsClickClip("tools-green.png");
  await sleep(150);
  const toolsSelTwo = (await toolsClickClip("Freeze frame", true)) && (await waitFor(`(${sectionExpr("Clip inspector")}).includes("2 clips selected")`));
  const toolsRippleBefore = await toolsEnd();
  const toolsRippleIds = await evaluate(`(() => { const p = ${toolsExpr}; if (!p) return []; const g = p.timeline.clips.find((c) => c.name === "tools-green.png"); const f = p.timeline.clips.find((c) => c.name.startsWith("Freeze frame")); return [g && g.id, f && f.id].filter(Boolean); })()`);
  const toolsRippleConfirm = toolsSelOne && toolsSelTwo && (await confirmAria("Ripple delete selected clips"));
  const toolsRippled = toolsRippleConfirm && (await waitFor(`(() => { const p = ${toolsExpr}; const ids = ${JSON.stringify(toolsRippleIds)}; return Boolean(p && ids.length === 2 && ids.every((id) => !p.timeline.clips.some((c) => c.id === id))); })()`, 8000));
  check(
    "Shift-click selects two clips and ripple delete removes them and pulls later clips left",
    toolsSelOne && toolsSelTwo && toolsRippleConfirm && toolsRippled && (await toolsEnd()) < toolsRippleBefore - 0.3,
    `one=${toolsSelOne} two=${toolsSelTwo} confirm=${toolsRippleConfirm} gone=${toolsRippled} before=${toolsRippleBefore} after=${await toolsEnd()}`
  );
  const toolsCloseClick = await clickAria("Close gaps");
  const toolsCloseNote = toolsCloseClick && (await waitFor(`(${bodyText}).includes("no gaps between clips")`, 5000));
  check("Close gaps reports when the tracks have no gaps left", toolsCloseNote, `click=${toolsCloseClick} note=${toolsCloseNote}`);

  /* Timeline icon toolbar, frame thumbnails and track colours */
  await setAria("Timeline zoom", "200");
  await sleep(250);
  const toolsThumbs = await waitFor(
    `(() => { const list = [...document.querySelectorAll('[aria-label="Timeline"] canvas[data-thumbnails="image"]')]; if (list.length === 0) return false; return list.some((n) => { const ctx = n.getContext("2d"); if (!ctx || !n.width || !n.height) return false; const d = ctx.getImageData(0, 0, n.width, n.height).data; let painted = 0; let red = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 100) { painted += 1; if (d[i] > 180 && d[i + 1] < 120) red += 1; } } return painted > 200 && red > 100; }); })()`,
    6000
  );
  check("Image clips show frame thumbnails on the timeline", Boolean(toolsThumbs), `canvases=${await evaluate(`document.querySelectorAll('[aria-label="Timeline"] canvas[data-thumbnails="image"]').length`)}`);
  const toolsToolbarLabels = await evaluate(`(() => { const bar = document.querySelector('[data-timeline-tools]'); return bar ? [...bar.querySelectorAll("button")].map((b) => b.getAttribute("aria-label")) : []; })()`);
  const toolsToolbarWanted = ["Split clip", "Delete clip", "Duplicate selected clip", "Move clip up one track", "Move clip down one track", "Ripple delete selected clips", "Freeze frame at playhead", "Add marker at playhead", "Close gaps", "Zoom to fit"];
  const toolsToolbarOk =
    toolsToolbarWanted.every((label) => toolsToolbarLabels.includes(label)) &&
    toolsToolbarLabels.length === toolsToolbarWanted.length &&
    (await hasAria("Zoom in timeline")) &&
    (await hasAria("Zoom out timeline")) &&
    (await clickAria("Zoom to fit")) &&
    (await waitFor(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Timeline zoom"); const v = el ? Number(el.value) : 0; return v > 0 && v < 200; })()`, 4000));
  check("Timeline icon toolbar holds ten tools and zoom fit refits the timeline", toolsToolbarOk, `labels=${toolsToolbarLabels.join(",")} zoom=${await ariaValue("Timeline zoom")}`);
  const toolsTrackColors = await evaluate(`(() => { const heads = [...document.querySelectorAll("[data-track-kind]")]; const map = {}; for (const h of heads) { map[h.getAttribute("data-track-kind")] = getComputedStyle(h).backgroundColor; } return { count: heads.length, map }; })()`);
  const toolsTrackColorOk =
    toolsTrackColors.count >= 2 &&
    Object.values(toolsTrackColors.map).every((bg) => Boolean(bg) && bg !== "rgba(0, 0, 0, 0)") &&
    new Set(Object.values(toolsTrackColors.map)).size === Object.keys(toolsTrackColors.map).length;
  check("Track headers have a colour by track type", toolsTrackColorOk, JSON.stringify(toolsTrackColors));

  /* Move tracks and clips up and down */
  const toolsOverlayReady = (await evaluate(`(${toolsExpr}).timeline.tracks.some((t) => t.kind === "overlay")`)) || (await clickAria("Add overlay track"));
  await sleep(200);
  const toolsMoveSel = await toolsClickClip("tools-red.png");
  await sleep(200);
  const toolsOnTrack = (kind) =>
    `(() => { const p = ${toolsExpr}; const c = p && p.timeline.clips.find((x) => x.name === "tools-red.png"); const t = p && p.timeline.tracks.find((tr) => tr.kind === ${JSON.stringify(kind)}); return Boolean(c && t && c.trackId === t.id); })()`;
  const toolsKeyClip = (key, ctrl) =>
    evaluate(`(() => { const clip = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label][aria-pressed="true"]')].find((n) => (n.getAttribute("aria-label") || "").startsWith("tools-red.png")); if (!clip) return false; clip.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(key)}, ctrlKey: ${ctrl}, bubbles: true, cancelable: true })); return true; })()`);
  const toolsMoveUp = toolsOverlayReady && toolsMoveSel && (await clickAria("Move clip up one track")) && (await waitFor(toolsOnTrack("overlay"), 4000));
  const toolsMoveKeyDown = toolsMoveUp && (await toolsKeyClip("ArrowDown", true)) && (await waitFor(toolsOnTrack("video"), 4000));
  const toolsMoveKeyUp = toolsMoveKeyDown && (await toolsKeyClip("ArrowUp", true)) && (await waitFor(toolsOnTrack("overlay"), 4000));
  const toolsMoveDownBtn = toolsMoveKeyUp && (await clickAria("Move clip down")) && (await waitFor(toolsOnTrack("video"), 4000));
  check(
    "Chosen clip moves up and back down with the toolbar, the keys and the clip buttons",
    toolsMoveUp && toolsMoveKeyDown && toolsMoveKeyUp && toolsMoveDownBtn,
    `sel=${toolsMoveSel} up=${toolsMoveUp} keyDown=${toolsMoveKeyDown} keyUp=${toolsMoveKeyUp} btnDown=${toolsMoveDownBtn}`
  );
  const toolsDragTrackSent = await evaluate(
    `(() => { const clip = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label][aria-pressed="true"]')].find((n) => (n.getAttribute("aria-label") || "").startsWith("tools-red.png")); const p = ${toolsExpr}; const overlay = p && p.timeline.tracks.find((t) => t.kind === "overlay"); const lane = overlay && document.querySelector('[data-track-lane="' + overlay.id + '"]'); if (!clip || !lane) return "missing"; const r = clip.getBoundingClientRect(); const lr = lane.getBoundingClientRect(); const x = r.left + Math.min(24, r.width / 2); const y = r.top + r.height / 2; const ty = lr.top + lr.height / 2; const ev = (type, cx, cy, buttons) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 13, pointerType: "mouse", button: 0, buttons, clientX: cx, clientY: cy }); clip.dispatchEvent(ev("pointerdown", x, y, 1)); clip.dispatchEvent(ev("pointermove", x + 4, ty, 1)); clip.dispatchEvent(ev("pointerup", x + 4, ty, 0)); return "sent"; })()`
  );
  const toolsDragTrackOk = toolsDragTrackSent === "sent" && (await waitFor(toolsOnTrack("overlay"), 4000));
  check("A clip drags onto the track under the pointer", toolsDragTrackOk, `sent=${toolsDragTrackSent}`);
  const toolsTrackOrderBefore = await evaluate(`(${toolsExpr}).timeline.tracks.map((t) => t.id)`);
  const toolsReorderUp =
    (await clickAria("Move Audio 1 up")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; if (!p) return false; const a = p.timeline.tracks.findIndex((t) => t.kind === "audio"); return a >= 0 && a < p.timeline.tracks.length - 1; })()`, 3000));
  const toolsReorderBack =
    toolsReorderUp &&
    (await clickAria("Move Audio 1 down")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; return Boolean(p && JSON.stringify(p.timeline.tracks.map((t) => t.id)) === ${JSON.stringify(JSON.stringify(toolsTrackOrderBefore))}); })()`, 3000));
  check("Track headers move a track up and down", toolsReorderUp && toolsReorderBack, `up=${toolsReorderUp} back=${toolsReorderBack}`);

  /* Rename a track and add a note that opens in a tooltip */
  const toolsRenameStart = await clickAria("Rename Video 1");
  await sleep(200);
  const toolsRenameInput = toolsRenameStart && (await hasAria("Track name for Video 1"));
  const toolsRenameEnter = (label) =>
    evaluate(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === ${JSON.stringify(label)}); if (!el) return false; el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); return true; })()`);
  const toolsRenameSet =
    toolsRenameInput &&
    (await setAria("Track name for Video 1", "Main camera")) === "ok" &&
    (await toolsRenameEnter("Track name for Video 1")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const t = p && p.timeline.tracks.find((x) => x.kind === "video"); return Boolean(t && t.name === "Main camera"); })()`, 4000));
  const toolsNoteOpen =
    toolsRenameSet &&
    (await clickAria("Add note for Main camera")) &&
    (await waitFor(`[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Track note text")`, 3000));
  const toolsNoteSet =
    toolsNoteOpen &&
    (await setAria("Track note text", "Use this track for the opening shot.")) === "ok" &&
    (await clickAria("Save track note")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const t = p && p.timeline.tracks.find((x) => x.name === "Main camera"); return Boolean(t && t.note === "Use this track for the opening shot."); })()`, 4000));
  const toolsNoteTipFocus =
    toolsNoteSet &&
    (await evaluate(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Note for Main camera"); if (!el) return false; el.focus(); return true; })()`));
  const toolsNoteTip =
    toolsNoteTipFocus &&
    (await waitFor(`(() => { const tip = document.querySelector('[role="tooltip"]'); return Boolean(tip && tip.textContent.includes("Use this track for the opening shot.")); })()`, 3000));
  await evaluate(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Note for Main camera"); if (el) el.blur(); return true; })()`);
  const toolsRenameBack =
    toolsNoteTip &&
    (await clickAria("Rename Main camera")) &&
    (await sleep(200), true) &&
    (await setAria("Track name for Main camera", "Video 1")) === "ok" &&
    (await toolsRenameEnter("Track name for Main camera")) &&
    (await waitFor(`(() => { const p = ${toolsExpr}; const t = p && p.timeline.tracks.find((x) => x.kind === "video"); return Boolean(t && t.name === "Video 1" && t.note === "Use this track for the opening shot."); })()`, 4000));
  check(
    "A track can be renamed and keep a note that opens in a tooltip",
    toolsRenameInput && toolsRenameSet && toolsNoteOpen && toolsNoteSet && toolsNoteTip && toolsRenameBack,
    `input=${toolsRenameInput} rename=${toolsRenameSet} note=${toolsNoteSet} tip=${toolsNoteTip} back=${toolsRenameBack}`
  );

  /* Clip context menu, copy and paste, snapping toggle */
  const toolsMenuOpen = async () => {
    const sent = await evaluate(`(() => { const clip = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label]')].find((n) => (n.getAttribute("aria-label") || "").startsWith("tools-red.png")); if (!clip) return false; const r = clip.getBoundingClientRect(); clip.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + Math.min(30, r.width / 2), clientY: r.top + r.height / 2 })); return true; })()`);
    return sent && (await waitFor(`Boolean(document.querySelector('[role="menu"]'))`, 3000));
  };
  const toolsMenuPick = (label) =>
    evaluate(`(() => { const btn = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].find((b) => b.textContent.replace(/\\s+/g, " ").trim().startsWith(${JSON.stringify(label)})); if (!btn || btn.disabled) return false; btn.click(); return true; })()`);
  const toolsRedCount = `(${toolsExpr}).timeline.clips.filter((c) => c.name === "tools-red.png").length`;
  const toolsMenuShown = await toolsMenuOpen();
  const toolsMenuLabels = toolsMenuShown
    ? await evaluate(`[...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((b) => b.textContent.replace(/\\s+/g, " ").trim())`)
    : [];
  const toolsMenuWanted = ["Split at playhead", "Copy", "Paste", "Duplicate", "Move up a track", "Move down a track", "Detach audio", "Ripple delete", "Delete clip"];
  const toolsRedBefore = await evaluate(toolsRedCount);
  const toolsMenuDup =
    (await toolsMenuPick("Duplicate")) && (await waitFor(`${toolsRedCount} === ${Number(toolsRedBefore) + 1}`, 4000));
  await sleep(150);
  const toolsMenuCopy = (await toolsMenuOpen()) && (await toolsMenuPick("Copy"));
  await sleep(150);
  const toolsMenuPaste =
    (await toolsMenuOpen()) &&
    (await toolsMenuPick("Paste")) &&
    (await waitFor(`${toolsRedCount} === ${Number(toolsRedBefore) + 2}`, 4000));
  await sleep(150);
  const toolsMenuPasteSel = toolsMenuPaste
    ? await evaluate(`(() => { const p = ${toolsExpr}; const list = p.timeline.clips.filter((c) => c.name === "tools-red.png"); const newest = list[list.length - 1]; if (!newest) return false; const el = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label][aria-pressed="true"]')].find((n) => (n.getAttribute("aria-label") || "").startsWith("tools-red.png")); return Boolean(el); })()`)
    : false;
  const toolsMenuKeyDelete =
    toolsMenuPasteSel &&
    (await evaluate(`(() => { const clip = [...document.querySelectorAll('[aria-label="Timeline"] [role="button"][aria-label][aria-pressed="true"]')].find((n) => (n.getAttribute("aria-label") || "").startsWith("tools-red.png")); if (!clip) return false; clip.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true })); return true; })()`)) &&
    (await waitFor(`${toolsRedCount} === ${Number(toolsRedBefore) + 1}`, 4000));
  check(
    "Right-click clip menu copies, pastes, duplicates and the Delete key removes a clip",
    toolsMenuShown && toolsMenuWanted.every((label) => toolsMenuLabels.some((text) => text.startsWith(label))) && toolsMenuDup && toolsMenuCopy && toolsMenuPaste && toolsMenuPasteSel && toolsMenuKeyDelete,
    `menu=${toolsMenuLabels.join("|")} dup=${toolsMenuDup} copy=${toolsMenuCopy} paste=${toolsMenuPaste} sel=${toolsMenuPasteSel} del=${toolsMenuKeyDelete}`
  );
  const toolsSnapState = `(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Toggle snapping"); return el ? el.getAttribute("aria-pressed") : ""; })()`;
  const toolsSnapToggle =
    (await clickAria("Toggle snapping")) &&
    (await waitFor(`${toolsSnapState} === "false"`, 2000)) &&
    (await clickAria("Toggle snapping")) &&
    (await waitFor(`${toolsSnapState} === "true"`, 2000));
  check("Snapping can be turned off and back on", toolsSnapToggle, `snap=${await evaluate(toolsSnapState)}`);

  /* Export options and cover image */
  await editorStep("Export");
  const toolsFormatVal = await ariaValue("Export format");
  const toolsFormatOpts = await evaluate(`(() => { const el = [...document.querySelectorAll("[aria-label]")].find((n) => n.getAttribute("aria-label") === "Export format"); return el ? [...el.options].map((o) => o.value) : []; })()`);
  const toolsFpsVal = await ariaValue("Export frame rate");
  const toolsBitrateVal = await ariaValue("Export bitrate");
  const toolsOptsSet =
    (await setAria("Export frame rate", "24")) === "ok" &&
    (await setAria("Export bitrate", "high")) === "ok" &&
    (await setAria("Export format", "webm")) === "ok" &&
    (await ariaValue("Export frame rate")) === "24" &&
    (await ariaValue("Export bitrate")) === "high" &&
    (await ariaValue("Export format")) === "webm";
  check(
    "Export step offers file format, frame rate and bitrate choices",
    toolsFormatVal === "auto" && toolsFpsVal === "30" && toolsBitrateVal === "auto" && toolsFormatOpts.join(",") === "auto,mp4,webm" && toolsOptsSet,
    `format=${toolsFormatVal} fps=${toolsFpsVal} bitrate=${toolsBitrateVal} opts=${toolsFormatOpts.join(",")} set=${toolsOptsSet}`
  );
  const toolsCoverClick = await clickAria("Save cover image");
  const toolsCoverSize = toolsCoverClick ? await waitFileSize("Editor-tools-test-9x16-cover.png", 15000) : 0;
  check("Save cover image writes a PNG for the frame at the playhead", toolsCoverSize > 0, `click=${toolsCoverClick} size=${toolsCoverSize}`);

  /* 7. Phone width */
  await viewport(390, 844, true);
  await go("/clipwright");
  await waitFor(`[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Create project")`);
  await sleep(300);
  const mobileViews = [
    { name: "Home", ready: `${bodyText}.includes("Start from a template")` },
    { name: "Storyboard", nav: "Storyboard", ready: `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Storyboard project name")` },
    { name: "Prompter", nav: "Prompter", ready: `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Prompter screen")` },
    { name: "Shorts", nav: "Shorts", ready: `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Script or transcript")` },
    { name: "Cuts", nav: "Cuts", ready: `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Cut list summary")` },
    { name: "Recorder", nav: "Recorder", ready: `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Recorder source")` },
    { name: "Editor", nav: "Editor", ready: `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Timeline")` },
    { name: "Brand & data", nav: "Brand & data", ready: `[...document.querySelectorAll("[aria-label]")].some((el) => el.getAttribute("aria-label") === "Brand kit")` },
  ];
  for (const view of mobileViews) {
    if (view.nav) await clickNav(view.nav);
    const ready = await waitFor(view.ready, 10000);
    await sleep(250);
    const size = await evaluate(`({ overflow: document.documentElement.scrollWidth > window.innerWidth + 1, scroll: document.documentElement.scrollWidth, width: window.innerWidth })`);
    check(`${view.name} has no sideways scroll at 390 px`, ready && !size.overflow, JSON.stringify(size));
  }

  /* 8. No runtime errors */
  check("No page errors or console errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

  const passed = results.filter((item) => item.ok).length;
  console.log(`\nClipwright UI smoke: ${passed}/${results.length} checks passed.`);
  await cleanup();
  process.exit(failed ? 1 : 0);
} catch (error) {
  console.error("FAIL Clipwright UI smoke:", error?.message || error);
  await cleanup();
  process.exit(1);
}
