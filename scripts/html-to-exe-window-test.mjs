#!/usr/bin/env node
/**
 * Real window test for HTML to EXE (Windows only).
 *
 * Builds a small EXE, starts it like a user does and checks:
 *   - the browser opens in app mode with the secret link, the app profile and
 *     the window size from the app settings
 *   - one visible window with the page title opens, with no tabs or address bar
 *   - the local port is the stable one for the app
 *   - a second copy of the EXE exits at once (single instance)
 *   - closing the window stops the launcher
 *   - a second launch uses the same port, and --reset removes the app folder
 *
 * Run: npm run test:html-to-exe-window
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildSiteZip,
  collectSiteFiles,
  packExe,
} from "../src/lib/html-to-exe.ts";
import { applyExeResources } from "../src/lib/pe-resources.ts";

if (process.platform !== "win32") {
  console.log("SKIP: the real window test runs only on Windows.");
  process.exit(0);
}
const launcherPath = fileURLToPath(new URL("../public/downloads/html-to-exe/launcher.bin", import.meta.url));
if (!existsSync(launcherPath)) {
  console.log("FAIL: launcher.bin is missing. Run npm run build:html-to-exe-launcher first.");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
let failed = false;
function check(name, ok, detail = "") {
  results.push({ name, ok });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${String(detail).replace(/\s+/g, " ").slice(0, 200)}` : ""}`);
}
function ps(script, env = {}) {
  const res = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8",
    timeout: 30000,
    env: { ...process.env, ...env },
  });
  return (res.stdout || "").trim();
}

const work = mkdtempSync(join(tmpdir(), "html-to-exe-window-"));
const winScript = join(work, "win.ps1");
writeFileSync(
  winScript,
  `param([string]$Action = "list", [long]$Hwnd = 0)
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public class TTWin {
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public static string List() {
    StringBuilder sb = new StringBuilder();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h)) return true;
      StringBuilder t = new StringBuilder(512);
      GetWindowText(h, t, 512);
      if (t.Length == 0) return true;
      uint pid;
      GetWindowThreadProcessId(h, out pid);
      RECT r;
      GetWindowRect(h, out r);
      sb.AppendLine(h.ToInt64() + "|" + pid + "|" + (r.Right - r.Left) + "|" + (r.Bottom - r.Top) + "|" + t.ToString());
      return true;
    }, IntPtr.Zero);
    return sb.ToString();
  }
  public static void Close(long hwnd) { PostMessage(new IntPtr(hwnd), 0x0010, IntPtr.Zero, IntPtr.Zero); }
}
'@
if ($Action -eq "close") { [TTWin]::Close($Hwnd) } else { [TTWin]::List() }
`
);
const psWin = (action, hwnd = 0) =>
  spawnSync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", winScript, "-Action", action, "-Hwnd", String(hwnd)],
    { encoding: "utf8", timeout: 30000 }
  ).stdout?.trim() ?? "";

function listWindows() {
  return psWin("list")
    .split(/\r?\n/)
    .map((line) => {
      const [hwnd, pid, width, height, ...title] = line.split("|");
      return { hwnd: Number(hwnd), pid: Number(pid), width: Number(width), height: Number(height), title: title.join("|") };
    })
    .filter((w) => w.hwnd && w.title);
}

function browserProcesses(profileDir) {
  const raw = ps(
    `Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" | ` +
      `Where-Object { $_.CommandLine -and $_.CommandLine.Contains($env:TT_PROFILE) -and $_.CommandLine -notmatch "--type=" } | ` +
      `Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress`,
    { TT_PROFILE: profileDir }
  );
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [data];
  } catch {
    return [];
  }
}

function closeApp(profileDir) {
  ps(
    `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($env:TT_PROFILE) } | ` +
      `ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
    { TT_PROFILE: profileDir }
  );
}

const title = "Window Test App";
const appName = "Window Test App";
const site = collectSiteFiles([
  {
    path: "window-test/index.html",
    data: `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head>` +
      `<body style="font-family:system-ui;background:#0f172a;color:#e2e8f0"><h1>Window test page</h1>` +
      `<button id="b" type="button">Click me</button><script>document.getElementById("b").onclick=function(){` +
      `document.getElementById("b").textContent="Clicked";};</script></body></html>`,
    size: 0,
  },
]);
site.files[0].size = new TextEncoder().encode(site.files[0].data).length;

let zipBytes;
let exePath;
let appDir;
let profileDir;
let child = null;

async function waitForBrowser(timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const procs = browserProcesses(profileDir);
    if (procs.length > 0) return procs[0];
    await sleep(250);
  }
  return null;
}

async function waitForWindow(browserPid, timeout = 25000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const windows = listWindows();
    const match = windows.find((w) => w.pid === browserPid && w.title === title);
    if (match) return match;
    await sleep(250);
  }
  return null;
}

function windowSummary(browserPid) {
  return listWindows()
    .filter((w) => w.pid === browserPid)
    .map((w) => `${w.title} (${w.width}x${w.height})`)
    .join(", ") || "no window for the browser process";
}

async function waitExit(proc, timeout = 20000) {
  if (proc.exitCode !== null) return true;
  return Promise.race([
    new Promise((resolve) => proc.once("exit", () => resolve(true))),
    sleep(timeout).then(() => false),
  ]);
}

async function launchCycle(label) {
  child = spawn(exePath, [], { stdio: "ignore" });
  const proc = await waitForBrowser();
  check(`${label}: the browser starts in app mode with the secret link`, Boolean(proc), "");
  let port = 0;
  let token = "";
  if (proc) {
    const cmd = String(proc.CommandLine ?? "");
    const appMatch = cmd.match(/--app="?http:\/\/127\.0\.0\.1:(\d+)\/__open\/([0-9a-f]{32})"?/);
    port = appMatch ? Number(appMatch[1]) : 0;
    token = appMatch ? appMatch[2] : "";
    check(`${label}: the browser opens the app window at a secret link`, Boolean(appMatch), cmd.slice(0, 160));
    check(`${label}: the browser uses the app profile folder`, cmd.includes(`--user-data-dir="${profileDir}"`) || cmd.includes(`--user-data-dir=${profileDir}`));
    check(`${label}: the browser uses the saved window size`, cmd.includes("--window-size=1000,700"), cmd.match(/--window-size=\S+/)?.[0] ?? "");
    check(`${label}: no extra tabs or start page are passed`, !/ --(?:new-tab|tab|restore-last-session)\b/.test(cmd));
  }
  const win = await waitForWindow(proc?.ProcessId ?? 0);
  check(`${label}: one clean window opens with the page title`, Boolean(win), win ? `${win.width}x${win.height}` : windowSummary(proc?.ProcessId ?? 0));
  if (win) {
    check(`${label}: the window has the saved size`, win.width >= 900 && win.width <= 1300 && win.height >= 600 && win.height <= 950, `${win.width}x${win.height}`);
  }
  return { port, token, win };
}

try {
  zipBytes = await buildSiteZip(site.files, {
    config: { appName, width: 1000, height: 700, fullscreen: false, startMenu: false, desktop: false },
  });
  const hash = createHash("sha1").update(zipBytes).digest("hex").slice(0, 16);
  const expectedPort = 40000 + (parseInt(hash.slice(0, 8), 16) % 20000);
  const localAppData = process.env.LOCALAPPDATA || join(process.env.USERPROFILE || "", "AppData", "Local");
  appDir = join(localAppData, "TryToolsApps", hash);
  profileDir = `${appDir}-profile`;
  /* Make sure no old app files or browser profile from an earlier run interfere. */
  for (const dir of [appDir, profileDir]) {
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  }

  const launcher = new Uint8Array(readFileSync(launcherPath));
  const patched = applyExeResources(launcher, { appName, fileName: `${appName}.exe`, iconIco: null });
  exePath = join(work, `${appName}.exe`);
  writeFileSync(exePath, packExe(patched, zipBytes));

  /* First launch. */
  const first = await launchCycle("first launch");
  check("the local port is the stable port for this app", first.port === expectedPort, `${first.port} vs ${expectedPort}`);

  /* Single instance: a second start exits at once and leaves the first window alone. */
  if (first.win) {
    const started = Date.now();
    const second = spawnSync(exePath, [], { timeout: 12000, encoding: "utf8" });
    const elapsed = Date.now() - started;
    check("a second copy exits at once", second.status === 0 && !second.error && elapsed < 8000, `status ${second.status} in ${elapsed} ms ${second.error?.message ?? ""}`);
    check("the first app is still running", child.exitCode === null && browserProcesses(profileDir).length > 0);
    const windows = listWindows().filter((w) => w.title === title);
    check("the second copy does not open another window", windows.length === 1, `windows: ${windows.length}`);

    /* Close the window like the close button does. */
    psWin("close", first.win.hwnd);
    const closed = await waitExit(child, 20000);
    check("closing the window stops the launcher", closed, closed ? "" : "launcher still running");
    await sleep(500);
    check("no browser process stays behind", browserProcesses(profileDir).length === 0);
  } else {
    check("the window check ran", false, "no window was found");
  }
  if (child.exitCode === null) {
    closeApp(profileDir);
    child.kill();
  }
  child = null;
  await sleep(600);
  for (let i = 0; i < 40 && browserProcesses(profileDir).length > 0; i += 1) await sleep(250);

  /* Second launch: same port and profile (stable origin), then close. */
  const second = await launchCycle("second launch");
  check("a new launch uses the same local port", second.port === first.port && second.port === expectedPort, `${second.port} vs ${first.port}`);
  check("the app folder has index.html and the settings file", existsSync(join(appDir, "index.html")) && existsSync(join(appDir, ".trytools-app.json")));
  if (second.win) {
    psWin("close", second.win.hwnd);
    await waitExit(child, 20000);
  }
  if (child.exitCode === null) {
    closeApp(profileDir);
    child.kill();
  }
  child = null;
  await sleep(500);
  for (let i = 0; i < 40 && browserProcesses(profileDir).length > 0; i += 1) await sleep(250);

  /* --reset removes the app folder and its browser profile. */
  const report = join(work, "reset.txt");
  const reset = spawnSync(exePath, ["--reset", report], { timeout: 30000, encoding: "utf8" });
  check(
    "--reset removes the app folder and profile",
    reset.status === 0 && existsSync(report) && readFileSync(report, "utf8").trim() === "ok" && !existsSync(appDir) && !existsSync(profileDir)
  );
} catch (error) {
  check("the window test runs to the end", false, error?.message || String(error));
} finally {
  try {
    if (child && child.exitCode === null) child.kill();
  } catch {
    /* Already closed. */
  }
  if (profileDir) closeApp(profileDir);
  await sleep(500);
  for (const dir of [appDir, profileDir]) {
    try {
      if (dir && existsSync(dir)) rmSync(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
    } catch {
      /* Cleanup is best effort. */
    }
  }
  try {
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* Cleanup is best effort. */
  }
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
