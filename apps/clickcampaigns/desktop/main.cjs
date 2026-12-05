// Desktop shell for ClickCampaigns Local.
//
// The app is unchanged: this process starts the same Express server
// (server/index.js) in a hidden child Node process and shows it in a native
// window, so there is no terminal to keep open and no browser tab.
//
// Run it with `npm run app`, double-click ClickCampaigns.bat, or use the
// packaged ClickCampaigns.exe.
//
// Two roots matter once the app is packaged:
//   CODE_ROOT  where the server and public/ live (read-only, inside the install)
//   DATA_ROOT  where data/, outputs/ and logs/ are written (a real user folder)
const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const net = require("node:net");
const { spawn, spawnSync } = require("node:child_process");

const CODE_ROOT = app.isPackaged ? path.join(process.resourcesPath, "app") : path.join(__dirname, "..");
const ICON = path.join(__dirname, "icon.ico");
const DEFAULT_PORT = 4000;

let dataRootCache = null;
let mainWindow = null;
let serverProcess = null;
let quitting = false;
let startingServer = false;

// Packaged builds write beside the user's AppData (never inside Program Files);
// running from this folder keeps using it. CLICKCAMPAIGNS_DATA overrides both.
function dataRoot() {
  if (!dataRootCache) {
    if (process.env.CLICKCAMPAIGNS_DATA) dataRootCache = path.resolve(process.env.CLICKCAMPAIGNS_DATA);
    else if (app.isPackaged) dataRootCache = app.getPath("userData");
    else dataRootCache = CODE_ROOT;
  }
  return dataRootCache;
}

const logFile = () => path.join(dataRoot(), "logs", "desktop.log");

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;
  try {
    fs.mkdirSync(path.dirname(logFile()), { recursive: true });
    fs.appendFileSync(logFile(), line, "utf8");
  } catch {
    // Logging must never take the app down.
  }
  console.log(line.trimEnd());
}

function logTail(lines = 12) {
  try {
    return fs
      .readFileSync(logFile(), "utf8")
      .trimEnd()
      .split(/\r?\n/)
      .slice(-lines)
      .join("\n");
  } catch {
    return "(no log yet)";
  }
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.once("listening", () => probe.close(() => resolve(true)));
    probe.listen(port, "127.0.0.1");
  });
}

// A previous launch (or another program) may hold 4000. Walk up until a port
// is free rather than refusing to start.
async function pickPort(start) {
  for (let port = start; port < start + 40; port += 1) {
    if (await portIsFree(port)) return port;
  }
  throw new Error(`No free port between ${start} and ${start + 39}.`);
}

function startServer(port) {
  const root = dataRoot();
  fs.mkdirSync(path.join(root, "logs"), { recursive: true });
  const serverEntry = path.join(CODE_ROOT, "server", "index.js");
  const out = fs.openSync(logFile(), "a");
  log(`starting server on http://127.0.0.1:${port}`);
  log(`  code: ${serverEntry}`);
  log(`  data: ${root}`);

  serverProcess = spawn(process.execPath, [serverEntry], {
    // The server resolves data/ and outputs/ from its working directory.
    cwd: root,
    env: {
      ...process.env,
      // Electron's own binary can behave as plain Node for the server process.
      ELECTRON_RUN_AS_NODE: "1",
      PORT: String(port),
      HOST: "127.0.0.1",
      APP_URL: `http://127.0.0.1:${port}`,
    },
    stdio: ["ignore", out, out],
    windowsHide: true,
  });

  serverProcess.on("error", (error) => log(`server spawn failed: ${error.message}`));
  serverProcess.on("exit", (code, signal) => {
    log(`server exited (code ${code ?? "null"}, signal ${signal ?? "none"})`);
    serverProcess = null;
    if (quitting || !mainWindow) return;
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: "error",
      title: "ClickCampaigns stopped",
      message: "The local server stopped unexpectedly.",
      detail: logTail(14),
      buttons: ["Restart", "Quit"],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (choice === 0) launch();
    else app.quit();
  });
}

async function waitForServer(port, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!serverProcess) return false;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/catalog`, {
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) return true;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return false;
}

function stopServer() {
  if (!serverProcess) return;
  const pid = serverProcess.pid;
  serverProcess = null;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], { windowsHide: true });
    } else {
      process.kill(pid, "SIGTERM");
    }
  } catch (error) {
    log(`could not stop server: ${error.message}`);
  }
  log(`server stopped (pid ${pid})`);
}

function buildMenu() {
  const openInData = (relative) => () => shell.openPath(path.join(dataRoot(), relative));
  const template = [
    {
      label: "File",
      submenu: [
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: () => mainWindow?.webContents.reload() },
        { type: "separator" },
        { label: "Open data folder", click: openInData("data") },
        { label: "Open outputs folder", click: openInData("outputs") },
        { type: "separator" },
        {
          label: "Restart local server",
          click: () => {
            stopServer();
            launch();
          },
        },
        { type: "separator" },
        { label: "Quit", accelerator: "CmdOrCtrl+Q", click: () => app.quit() },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Help",
      submenu: [
        { label: "App log", click: () => shell.openPath(logFile()) },
        {
          label: "Open Ollama setup",
          click: () => shell.openExternal("https://ollama.com/download"),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1000,
    minHeight: 680,
    show: false,
    backgroundColor: "#f6f5fb",
    title: "ClickCampaigns Local",
    icon: fs.existsSync(ICON) ? ICON : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  // Anything that tries to open a second window is a real website: hand it to
  // the default browser instead of trapping it in the app frame.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("did-fail-load", (_event, code, description, url) => {
    log(`page failed to load (${code} ${description}) ${url}`);
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  return mainWindow;
}

async function launch() {
  if (startingServer) return;
  startingServer = true;
  try {
    const port = await pickPort(DEFAULT_PORT);
    startServer(port);

    if (!mainWindow) createWindow();
    mainWindow.setTitle("ClickCampaigns Local — starting…");
    if (!mainWindow.isVisible()) mainWindow.show();

    const ready = await waitForServer(port);
    if (!ready) {
      log("server did not become ready in time");
      await dialog.showMessageBox(mainWindow, {
        type: "error",
        title: "ClickCampaigns could not start",
        message: "The local server did not start.",
        detail: logTail(20),
        buttons: ["OK"],
        noLink: true,
      });
      return;
    }

    await mainWindow.loadURL(`http://127.0.0.1:${port}/`);
    mainWindow.setTitle("ClickCampaigns Local");
    const title = await mainWindow.webContents
      .executeJavaScript("document.title")
      .catch(() => "unknown");
    log(`window loaded http://127.0.0.1:${port}/ (page title: ${title})`);
  } catch (error) {
    log(`launch failed: ${error.stack || error.message}`);
    await dialog.showMessageBox({
      type: "error",
      title: "ClickCampaigns could not start",
      message: error.message,
      detail: logTail(20),
      buttons: ["OK"],
      noLink: true,
    });
  } finally {
    startingServer = false;
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.on("before-quit", () => {
    quitting = true;
    stopServer();
  });

  // The server is a child of this process; never leave it behind.
  process.on("exit", () => stopServer());
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      quitting = true;
      stopServer();
      app.quit();
    });
  }

  app.whenReady().then(async () => {
    buildMenu();
    await launch();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) launch();
    });
  });

  app.on("window-all-closed", () => {
    app.quit();
  });
}
