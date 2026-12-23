#!/usr/bin/env node
/**
 * Browser smoke test for the HTML to EXE tool.
 *
 * Opens /tools/html-to-exe in headless Chrome (or Edge) and runs the real UI:
 *   1. try the built-in sample site
 *   2. open a .zip file and a single .html page with the file picker
 *   3. pick a site folder, add a PNG icon and an app name, build the EXE,
 *      download it, check the EXE icon and file details, run it with the real
 *      launcher (secret link, cookie, server) and reset its app folder
 *   4. reload, drop the same folder on the drop zone with real drag events,
 *      set window options and shortcuts, build, download and check the EXE
 * It also saves screenshots when HTML_TO_EXE_SHOTS is set to a folder.
 *
 * Start the site first (npm run dev), then run: npm run test:html-to-exe-ui
 *   HTML_TO_EXE_URL    test another URL (default http://localhost:3000)
 *   CHROME_PATH        use a specific browser executable
 *   HTML_TO_EXE_SHOTS  folder for screenshots (optional)
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { deflateSync } from "node:zlib";
import JSZip from "jszip";

const BASE = (process.env.HTML_TO_EXE_URL || "http://localhost:3000").replace(/\/$/, "");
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
const launcherPath = join(process.cwd(), "public/downloads/html-to-exe/launcher.bin");
if (!existsSync(launcherPath)) {
  console.log("FAIL: launcher.bin is missing. Run npm run build:html-to-exe-launcher first.");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = mkdtempSync(join(tmpdir(), "html-to-exe-smoke-"));
const work = mkdtempSync(join(tmpdir(), "html-to-exe-site-"));
const downloads = join(work, "downloads");
mkdirSync(downloads);
/* The folder input needs a real folder, the way a person picks one. */
const siteDir = join(work, "site", "Smoke Website");
mkdirSync(siteDir, { recursive: true });
const results = [];
const extractedDirs = [];
let failed = false;

function check(name, ok, detail = "") {
  results.push({ name, ok });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${String(detail).replace(/\s+/g, " ").slice(0, 180)}` : ""}`);
}

/* A small site: HTML, CSS and a real 1x1 PNG. */
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);
const siteHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Smoke Site</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1 id="hello">Hello from the smoke test</h1>
  <img src="pic.png" alt="dot" width="1" height="1">
</body>
</html>`;
writeFileSync(join(siteDir, "index.html"), siteHtml);
writeFileSync(join(siteDir, "style.css"), "body { background: #0e7490; color: #f8fafc; }");
writeFileSync(join(siteDir, "pic.png"), png);

/* A solid red 64x64 PNG for the app icon. */
function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function makePng(width, height, r, g, b, a) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const at = row + 1 + x * 4;
      raw[at] = r;
      raw[at + 1] = g;
      raw[at + 2] = b;
      raw[at + 3] = a;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const name = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
    return Buffer.concat([len, name, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const iconPath = join(work, "icon.png");
writeFileSync(iconPath, makePng(64, 64, 220, 30, 30, 255));

/* A ZIP site and a single HTML page for the file picker checks. */
const zipPath = join(work, "Zipped Site.zip");
{
  const zip = new JSZip();
  zip.file("index.html", "<!doctype html><title>Zipped Site</title><h1>From a zip</h1>");
  zip.file("style.css", "body { color: #123; }");
  writeFileSync(zipPath, await zip.generateAsync({ type: "nodebuffer" }));
}
const htmlPath = join(work, "Landing.html");
writeFileSync(htmlPath, "<!doctype html><title>Landing</title><h1>One page</h1>");

const browser = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--window-size=1280,1100",
    "about:blank",
  ],
  { stdio: "ignore" }
);

let child = null;
let ws = null;

function rawGet(port, target, cookie = "") {
  return new Promise((resolve, reject) => {
    const socket = connect(Number(port), "127.0.0.1", () => {
      const cookieLine = cookie ? `Cookie: ${cookie}\r\n` : "";
      socket.write(`GET ${target} HTTP/1.1\r\nHost: 127.0.0.1\r\n${cookieLine}Connection: close\r\n\r\n`);
    });
    let text = "";
    socket.setEncoding("utf8");
    socket.on("data", (chunk) => {
      text += chunk;
    });
    socket.on("end", () => resolve(text));
    socket.on("error", reject);
  });
}

function ps(script, env = {}) {
  const res = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8",
    timeout: 30000,
    env: { ...process.env, ...env },
  });
  return (res.stdout || "").trim();
}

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
  if (child) {
    try {
      child.kill();
    } catch {
      /* Already closed. */
    }
    await sleep(400);
  }
  for (const dir of extractedDirs) {
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    } catch {
      /* Cache cleanup is best effort. */
    }
  }
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* Temp cleanup is best effort. */
  }
}

try {
  /* The tool can be found with the tools search. */
  const listPage = await fetch(`${BASE}/tools?q=html+to+exe`).then((r) => r.text());
  check("the tools search lists HTML to EXE", /HTML to EXE/.test(listPage) && /\/tools\/html-to-exe/.test(listPage));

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
  const shot = async (name) => {
    const dir = process.env.HTML_TO_EXE_SHOTS;
    if (!dir) return;
    mkdirSync(dir, { recursive: true });
    const res = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(dir, name), Buffer.from(res.data, "base64"));
    console.log("screenshot:", join(dir, name));
  };
  const openTool = async () => {
    await send("Page.navigate", { url: `${BASE}/tools/html-to-exe` });
    const loaded = await waitFor(
      `document.readyState === "complete" && document.body.innerText.includes("Choose your website folder")`
    );
    /* The handlers and folder attributes need the page to be interactive. */
    const ready = await waitFor(
      `document.querySelector('input[type="file"]')?.hasAttribute("webkitdirectory") === true`,
      10000
    );
    return loaded && ready;
  };
  const setFileInput = async (selector, files) => {
    const doc = await send("DOM.getDocument", { depth: -1 });
    const found = await send("DOM.querySelector", { nodeId: doc.root.nodeId, selector });
    if (!found.nodeId) throw new Error(`no file input for ${selector}`);
    await send("DOM.setFileInputFiles", { nodeId: found.nodeId, files });
  };
  const typeInto = async (selector, text) => {
    await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.focus(); el.select(); })()`);
    await send("Input.insertText", { text });
    await sleep(150);
  };
  const setNumberInput = async (index, value) => {
    await evaluate(`(() => {
      const el = document.querySelectorAll('input[type="number"]')[${index}];
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(el, ${JSON.stringify(String(value))});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await sleep(100);
  };
  const setSwitch = async (label, on) => {
    const res = await evaluate(`(() => {
      const el = document.querySelector('button[role="switch"][aria-label="${label}"]');
      if (!el) return false;
      if ((el.getAttribute("aria-checked") === "true") !== ${on ? "true" : "false"}) el.click();
      return true;
    })()`);
    await sleep(100);
    return res;
  };
  const waitDownload = async (path) => {
    for (let i = 0; i < 100; i += 1) {
      await sleep(150);
      if (existsSync(path) && readFileSync(path).length > 47616) return true;
    }
    return false;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("DOM.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 1100, deviceScaleFactor: 1, mobile: false });
  await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads, eventsEnabled: true });
  await send("Page.bringToFront");

  check("the tool page loads", await openTool());
  const head = await evaluate(`({
    title: document.title,
    text: document.body.innerText,
    headerOk: (() => { const img = document.querySelector('img[src*="/headers/html-to-exe.svg"]'); return Boolean(img && img.complete && img.naturalWidth > 0); })(),
    buildDisabled: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Build EXE") && b.disabled),
  })`);
  check("the page title names the tool", /HTML to EXE/i.test(head.title), head.title);
  check("the header art loads", head.headerOk);
  check("the intro copy is on the page", /Turn a folder with index\.html/.test(head.text) && /Download EXE|Build the Windows app/.test(head.text));
  check("Build EXE is off until a folder is chosen", head.buildDisabled);
  check("the delivery note is shown", /clean window/i.test(head.text) && /Windows 10 and 11/i.test(head.text) && /Nothing is uploaded/i.test(head.text));
  await shot("html-to-exe-empty.png");

  /* The folder input picks a whole folder. */
  const folderReady = await waitFor(
    `document.querySelector('input[type="file"]')?.hasAttribute("webkitdirectory") === true`,
    10000
  );
  const attrs = await evaluate(`(() => { const el = document.querySelector('input[type="file"]'); return { dir: el.hasAttribute("webkitdirectory"), multiple: el.multiple }; })()`);
  check("the file input picks a whole folder", folderReady && attrs.dir && attrs.multiple, JSON.stringify(attrs));

  /* 1. The sample site. */
  await evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Try a sample site")).click()`);
  const sampleListed = await waitFor(`document.body.innerText.includes("Sample Site") && document.body.innerText.includes("4 files")`, 10000);
  check("the sample site loads with its files", sampleListed);
  const sampleState = await evaluate(`({
    text: document.body.innerText,
    name: document.querySelector('input[placeholder="My App"]')?.value ?? "",
    buildDisabled: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Build EXE") && b.disabled),
  })`);
  check("the sample shows its folder, size and main page", /4 files/.test(sampleState.text) && /Main page: index\.html/.test(sampleState.text), sampleState.text.match(/4 files[^\n]*/)?.[0] ?? "");
  check("the sample has no folder warnings", !/Folder check/.test(sampleState.text));
  check("the sample default app name is Sample Site", sampleState.name === "Sample Site", sampleState.name);
  check("Build EXE turns on for the sample", !sampleState.buildDisabled);

  /* 2. A ZIP file and a single HTML page from the file picker. */
  check("the tool page reloads for the ZIP check", await openTool());
  await setFileInput('input[accept*=".zip"]', [zipPath]);
  const zipListed = await waitFor(`document.body.innerText.includes("2 files")`, 10000);
  check("a ZIP file is read and listed", zipListed);
  const zipState = await evaluate(`({
    text: document.body.innerText,
    name: document.querySelector('input[placeholder="My App"]')?.value ?? "",
    buildDisabled: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Build EXE") && b.disabled),
  })`);
  check("the ZIP shows the folder name from the file and the main page", /Zipped Site/.test(zipState.text) && /Main page: index\.html/.test(zipState.text), zipState.name);
  check("Build EXE turns on for a ZIP", !zipState.buildDisabled);

  check("the tool page reloads for the HTML check", await openTool());
  await setFileInput('input[accept*=".zip"]', [htmlPath]);
  const htmlListed = await waitFor(`document.body.innerText.includes("Landing") && document.body.innerText.includes("1 file ")`, 10000);
  check("a single HTML page is read and listed", htmlListed);
  const htmlState = await evaluate(`document.body.innerText`);
  check("the single HTML page becomes index.html", /Main page: index\.html/.test(htmlState));

  /* 3. Pick the site folder, add an icon, build, download and check the EXE. */
  check("the tool page reloads for the folder pick", await openTool());
  await setFileInput('input[type="file"]', [siteDir]);
  const listed = await waitFor(`document.body.innerText.includes("3 files")`, 10000);
  check("the chosen files are listed", listed);
  const afterPick = await evaluate(`({
    text: document.body.innerText,
    name: document.querySelector('input[placeholder="My App"]')?.value ?? "",
    buildDisabled: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Build EXE") && b.disabled),
  })`);
  check("the summary shows the folder, size and main page", /Smoke Website/.test(afterPick.text) && /3 files/.test(afterPick.text) && /Main page: index\.html/.test(afterPick.text), afterPick.text.match(/3 files[^\n]*/)?.[0] ?? "");
  check("Build EXE turns on", !afterPick.buildDisabled);
  check("the default app name comes from the folder", afterPick.name === "Smoke Website", afterPick.name);

  /* Add a PNG icon: it is turned into an .ico with several sizes. */
  await setFileInput('input[accept*=".ico"]', [iconPath]);
  const iconShown = await waitFor(`Boolean(document.querySelector('img[alt="Selected app icon"]'))`, 10000);
  check("the PNG icon is accepted and previewed", iconShown);
  const iconState = await evaluate(`document.body.innerText`);
  check("the icon card names the chosen file", /icon\.png is used for the EXE file/.test(iconState));

  /* Type a real app name into the input. */
  await typeInto('input[placeholder="My App"]', "Smoke Site");
  const hint = await evaluate(`document.body.innerText`);
  check("the file name hint follows the app name", /Smoke Site\.exe/.test(hint));

  await evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Build EXE")).click()`);
  const ready = await waitFor(`document.body.innerText.includes("Your EXE is ready")`, 30000);
  check("the build finishes and shows the result", ready);
  const resultText = await evaluate(`document.body.innerText`);
  check("the result names the EXE", /Smoke Site\.exe/.test(resultText) && /Download EXE/.test(resultText));
  check("the SmartScreen note is shown", /Windows protected your PC/.test(resultText) && /not signed/.test(resultText) && /certificate you make yourself does not remove this warning/.test(resultText));
  check("the result shows the app data folder and reset command", /%LOCALAPPDATA%\\TryToolsApps\\[0-9a-f]{16}/.test(resultText) && /Smoke Site\.exe --reset/.test(resultText));
  await shot("html-to-exe-result.png");

  await evaluate(`document.querySelector("a[download]").click()`);
  const exePath = join(downloads, "Smoke Site.exe");
  const downloaded = await waitDownload(exePath);
  check("the browser downloads Smoke Site.exe", downloaded);
  if (!downloaded) throw new Error("the EXE was not downloaded");

  const exeSize = statSync(exePath).size;
  check("the EXE is larger than the plain launcher", exeSize > statSync(launcherPath).size);

  /* The EXE shows the app name in File properties and the red icon in Explorer. */
  if (process.platform === "win32") {
    const info = ps(
      'Add-Type -AssemblyName System.Drawing; $v = (Get-Item $env:SMOKE_EXE).VersionInfo; ' +
        '$ico = [System.Drawing.Icon]::ExtractAssociatedIcon($env:SMOKE_EXE); $b = $ico.ToBitmap(); ' +
        '$c = $b.GetPixel([int]($b.Width / 2), [int]($b.Height / 2)); ' +
        '@($v.FileDescription, $v.ProductName, $v.OriginalFilename, $v.FileVersion, $c.R, $c.G, $c.B) -join "|"',
      { SMOKE_EXE: exePath }
    );
    const [desc, product, original, version, r, g, b] = info.split("|");
    check("the EXE file details show the app name", desc === "Smoke Site" && product === "Smoke Site" && original === "Smoke Site.exe" && /^1\.0\.0\.0$/.test(version), info);
    check("the EXE file icon is the chosen red icon", Number(r) > 180 && Number(g) < 70 && Number(b) < 70, info);
  }

  /* Check the downloaded file with the real launcher. */
  if (process.platform !== "win32") {
    console.log("SKIP: the launcher checks run only on Windows.");
  } else {
    const report = join(work, "check.txt");
    const checkRun = spawnSync(exePath, ["--check", report], { timeout: 30000, encoding: "utf8" });
    check("the downloaded EXE extracts itself", checkRun.status === 0, checkRun.stderr || checkRun.error?.message || "");
    const extracted = existsSync(report) ? readFileSync(report, "utf8").trim() : "";
    if (extracted) extractedDirs.push(dirname(extracted));
    check("the extracted app has index.html", extracted.toLowerCase().endsWith("index.html") && existsSync(extracted));
    check("the extracted index.html matches the folder", existsSync(extracted) && readFileSync(extracted, "utf8") === siteHtml);
    check("the extracted CSS matches the folder", existsSync(join(dirname(extracted), "style.css")) && readFileSync(join(dirname(extracted), "style.css"), "utf8").includes("#0e7490"));
    check("the extracted image matches the folder", existsSync(join(dirname(extracted), "pic.png")) && Buffer.compare(readFileSync(join(dirname(extracted), "pic.png")), png) === 0);
    const shownId = resultText.match(/%LOCALAPPDATA%\\TryToolsApps\\([0-9a-f]{16})/)?.[1] ?? "";
    check("the app data folder shown in the result is the real one", Boolean(shownId) && dirname(extracted).endsWith(shownId), shownId);

    const urlFile = join(work, "url.txt");
    child = spawn(exePath, ["--serve", urlFile], { stdio: "ignore" });
    let url = "";
    for (let i = 0; i < 150 && !url; i += 1) {
      await sleep(100);
      try {
        url = readFileSync(urlFile, "utf8").trim();
      } catch {
        /* The launcher writes the URL when it is ready. */
      }
    }
    check("the downloaded EXE starts its local server with a secret link", /^http:\/\/127\.0\.0\.1:\d+\/__open\/[0-9a-f]{32}$/.test(url), url);
    if (url) {
      const base = url.replace(/\/__open\/[0-9a-f]{32}$/, "/");
      const anon = await fetch(base);
      check("the local server refuses requests without the session cookie", anon.status === 403);
      const opened = await fetch(url, { redirect: "manual" });
      const cookie = (opened.headers.get("set-cookie") ?? "").split(";")[0];
      check("the secret link sets the session cookie", opened.status === 302 && opened.headers.get("location") === "/" && /^tt_session=[0-9a-f]{32}$/.test(cookie), cookie);
      const get = (path, init = {}) => fetch(`${base}${path}`, { ...init, headers: { ...(init.headers ?? {}), Cookie: cookie } });
      const home = await get("");
      check("the app serves its page", home.status === 200 && /Hello from the smoke test/.test(await home.text()));
      const css = await get("style.css");
      check("the app serves its CSS", css.status === 200 && /text\/css/.test(css.headers.get("content-type") ?? ""));
      const img = await get("pic.png");
      const imgBytes = Buffer.from(await img.arrayBuffer());
      check("the app serves its image", img.status === 200 && Buffer.compare(imgBytes, png) === 0);
      const missing = await get("nope.png");
      check("missing files return 404", missing.status === 404);
      const outside = await rawGet(new URL(base).port, "/%2e%2e/%2e%2e/Windows/win.ini", cookie);
      check("paths outside the app are blocked", /^HTTP\/1\.1 403/.test(outside), outside.split("\r\n")[0]);
    }

    child.kill();
    child = null;
    await sleep(500);
    const resetReport = join(work, "reset.txt");
    const resetRun = spawnSync(exePath, ["--reset", resetReport], { timeout: 30000, encoding: "utf8" });
    check("reset removes the app folder", resetRun.status === 0 && existsSync(resetReport) && readFileSync(resetReport, "utf8").trim() === "ok" && !existsSync(dirname(extracted)));
  }

  /* 4. Reload and drop the website folder on the drop zone with real drag events. */
  check("the tool page reloads for the drop test", await openTool());
  await send("Page.bringToFront");
  await sleep(300);
  const box = await evaluate(`(() => {
    const el = document.querySelector('[aria-label="Choose a website folder, or drop one here"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  check("the drop zone is on the page", Boolean(box && box.x > 0 && box.y > 0));
  const dragData = { items: [], files: [siteDir], dragOperationsMask: 1 };
  await send("Input.dispatchDragEvent", { type: "dragEnter", x: box.x, y: box.y, data: dragData });
  await send("Input.dispatchDragEvent", { type: "dragOver", x: box.x, y: box.y, data: dragData });
  const overZone = await waitFor(`document.body.innerText.includes("Drop the folder to add it")`, 5000);
  check("the drop zone shows the drop hint while dragging over it", overZone);
  await send("Input.dispatchDragEvent", { type: "drop", x: box.x, y: box.y, data: dragData });

  const dropped = await waitFor(`document.body.innerText.includes("3 files")`, 10000);
  check("the dropped folder is read and listed", dropped);
  const afterDrop = await evaluate(`({
    text: document.body.innerText,
    name: document.querySelector('input[placeholder="My App"]')?.value ?? "",
    zoneText: document.querySelector('[aria-label="Choose a website folder, or drop one here"]')?.innerText ?? "",
    buildDisabled: [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Build EXE") && b.disabled),
  })`);
  check("the drop summary shows the folder, size and main page", /Smoke Website/.test(afterDrop.text) && /3 files/.test(afterDrop.text) && /Main page: index\.html/.test(afterDrop.text), afterDrop.text.match(/3 files[^\n]*/)?.[0] ?? "");
  check("the drop hint clears after the drop", !/Drop the folder to add it/.test(afterDrop.zoneText));
  check("Build EXE turns on after the drop", !afterDrop.buildDisabled);
  check("the default app name comes from the dropped folder", afterDrop.name === "Smoke Website", afterDrop.name);

  /* Options: icon, window size, lockdown, Start menu shortcut. */
  await setFileInput('input[accept*=".ico"]', [iconPath]);
  check("the icon is accepted for the dropped site", await waitFor(`Boolean(document.querySelector('img[alt="Selected app icon"]'))`, 10000));
  await setNumberInput(0, 1000);
  await setNumberInput(1, 700);
  const toggledFull = await setSwitch("Start full screen", true);
  const toggledLock = await setSwitch("Block right-click and F12", true);
  const toggledStart = await setSwitch("Add Start menu shortcut", true);
  const switchState = await evaluate(`(() => {
    const get = (label) => document.querySelector('button[role="switch"][aria-label="' + label + '"]')?.getAttribute("aria-checked");
    return {
      fullscreen: get("Start full screen"), lockdown: get("Block right-click and F12"),
      startMenu: get("Add Start menu shortcut"), desktop: get("Add desktop shortcut"),
      width: document.querySelectorAll('input[type="number"]')[0]?.value, height: document.querySelectorAll('input[type="number"]')[1]?.value,
    };
  })()`);
  check("the window and shortcut switches respond", toggledFull && toggledLock && toggledStart && switchState.fullscreen === "true" && switchState.lockdown === "true" && switchState.startMenu === "true" && switchState.desktop === "false", JSON.stringify(switchState));
  check("the window size fields take new values", switchState.width === "1000" && switchState.height === "700", `${switchState.width}x${switchState.height}`);
  /* Turn full screen back off so the test does not depend on the screen size. */
  await setSwitch("Start full screen", false);
  const fullOff = await evaluate(`document.querySelector('button[role="switch"][aria-label="Start full screen"]')?.getAttribute("aria-checked")`);
  check("a switch can be turned off again", fullOff === "false", fullOff);

  /* Type a new app name so the dropped EXE has its own file name. */
  await typeInto('input[placeholder="My App"]', "Smoke Drop");
  await evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Build EXE")).click()`);
  const readyFromDrop = await waitFor(`document.body.innerText.includes("Your EXE is ready")`, 30000);
  check("the build from the drop finishes and shows the result", readyFromDrop);
  const dropResult = await evaluate(`document.body.innerText`);
  check("the result from the drop names the EXE", /Smoke Drop\.exe/.test(dropResult) && /Download EXE/.test(dropResult));

  await evaluate(`document.querySelector("a[download]").click()`);
  const dropExePath = join(downloads, "Smoke Drop.exe");
  const dropDownloaded = await waitDownload(dropExePath);
  check("the browser downloads Smoke Drop.exe from the drop", dropDownloaded);

  if (dropDownloaded && process.platform === "win32") {
    const shortcuts = join(work, "shortcuts");
    const dropReport = join(work, "drop-check.txt");
    const dropCheck = spawnSync(dropExePath, ["--check", dropReport], {
      timeout: 30000,
      encoding: "utf8",
      env: { ...process.env, HTML_TO_EXE_SHORTCUT_DIR: shortcuts },
    });
    check("the EXE from the drop extracts itself", dropCheck.status === 0, dropCheck.stderr || dropCheck.error?.message || "");
    const dropExtracted = existsSync(dropReport) ? readFileSync(dropReport, "utf8").trim() : "";
    if (dropExtracted) extractedDirs.push(dirname(dropExtracted));
    const dropFolder = dirname(dropExtracted);
    const dropHtml = existsSync(dropExtracted) ? readFileSync(dropExtracted, "utf8") : "";
    check("the extracted app from the drop has the same page content", dropHtml.includes("Hello from the smoke test") && dropHtml.includes("<title>Smoke Site</title>"));
    check("the lockdown script is in the extracted page", dropHtml.includes("data-trytools-lockdown"), dropHtml.slice(-160));
    check("the extracted app from the drop has the CSS", existsSync(join(dropFolder, "style.css")) && readFileSync(join(dropFolder, "style.css"), "utf8").includes("#0e7490"));
    check("the extracted app from the drop has the image", existsSync(join(dropFolder, "pic.png")) && Buffer.compare(readFileSync(join(dropFolder, "pic.png")), png) === 0);
    const savedConfig = existsSync(join(dropFolder, ".trytools-app.json"))
      ? JSON.parse(readFileSync(join(dropFolder, ".trytools-app.json"), "utf8"))
      : null;
    check(
      "the app window options are saved in the app",
      Boolean(savedConfig) && savedConfig.appName === "Smoke Drop" && savedConfig.width === 1000 && savedConfig.height === 700 && savedConfig.startMenu === true && savedConfig.desktop === false && savedConfig.fullscreen === false,
      JSON.stringify(savedConfig)
    );
    const link = join(shortcuts, "Start Menu", "Smoke Drop.lnk");
    check("the Start menu shortcut is added on first run", existsSync(link) && readFileSync(link).subarray(0, 4).equals(Buffer.from([0x4c, 0, 0, 0])) && !existsSync(join(shortcuts, "Desktop")), link);
  }
} catch (error) {
  check("the smoke test runs to the end", false, error?.message || String(error));
} finally {
  await cleanup();
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
