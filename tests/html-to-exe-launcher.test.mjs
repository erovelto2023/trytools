import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildSiteZip,
  collectSiteFiles,
  packExe,
} from "../src/lib/html-to-exe.ts";

const encoder = new TextEncoder();
const launcherPath = fileURLToPath(new URL("../public/downloads/html-to-exe/launcher.bin", import.meta.url));
const appsRoot = join(process.env.LOCALAPPDATA || join(tmpdir(), "localappdata"), "TryToolsApps");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function entry(path, text) {
  return { path, data: text, size: encoder.encode(text).length };
}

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

async function waitForUrl(urlFile, timeoutMs = 15000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const value = readFileSync(urlFile, "utf8").trim();
      if (value) return value;
    } catch {
      /* The launcher writes the file when the server is ready. */
    }
    await sleep(100);
  }
  return "";
}

test("the launcher uses a session cookie, a stable port, shortcuts and reset", async (t) => {
  if (process.platform !== "win32") {
    t.skip("the launcher is a Windows program");
    return;
  }
  if (!existsSync(launcherPath)) {
    t.skip("launcher.bin is not built. Run node scripts/html-to-exe-launcher/build.mjs");
    return;
  }

  const launcher = new Uint8Array(readFileSync(launcherPath));
  const image = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 3, 250, 251, 252, 253]);
  const html = "<!doctype html><title>Launcher Test</title><h1>Hello from the cookie test</h1><link rel=stylesheet href=style.css>";
  const config = {
    appName: "Launcher Test App",
    width: 1200,
    height: 800,
    fullscreen: false,
    startMenu: true,
    desktop: true,
  };
  const site = collectSiteFiles([
    entry("launcher-test/index.html", html),
    entry("launcher-test/style.css", "h1 { color: teal; }"),
    { path: "launcher-test/assets/dot.png", data: image, size: image.length },
  ]);
  const zipBytes = await buildSiteZip(site.files, { config });
  const hash = createHash("sha1").update(zipBytes).digest("hex").slice(0, 16);
  const exe = packExe(launcher, zipBytes);

  const work = mkdtempSync(join(tmpdir(), "html-to-exe-launcher-test-"));
  const shortcutRoot = join(work, "shortcuts");
  const exePath = join(work, "Launcher Test App.exe");
  writeFileSync(exePath, exe);
  const env = { ...process.env, HTML_TO_EXE_SHORTCUT_DIR: shortcutRoot };
  const appDir = join(appsRoot, hash);
  const profileDir = join(appsRoot, `${hash}-profile`);
  let child = null;
  try {
    /* --check extracts the app and makes the first-run shortcuts. */
    const report = join(work, "check.txt");
    const check = spawnSync(exePath, ["--check", report], { timeout: 30000, encoding: "utf8", env });
    assert.equal(check.status, 0, check.stderr || check.error?.message || "launcher check failed");
    const extracted = readFileSync(report, "utf8").trim();
    assert.ok(extracted.toLowerCase().endsWith("index.html"), "index.html is found");
    assert.equal(readFileSync(extracted, "utf8"), html);
    assert.ok(existsSync(appDir), "the app is extracted into the hash folder");

    const menuLink = join(shortcutRoot, "Start Menu", "Launcher Test App.lnk");
    const desktopLink = join(shortcutRoot, "Desktop", "Launcher Test App.lnk");
    assert.ok(existsSync(menuLink), "the Start menu shortcut is made");
    assert.ok(existsSync(desktopLink), "the desktop shortcut is made");
    for (const link of [menuLink, desktopLink]) {
      const bytes = readFileSync(link);
      assert.ok(bytes.length > 0, "the shortcut is not empty");
      assert.deepEqual([...bytes.subarray(0, 4)], [0x4c, 0x00, 0x00, 0x00], "the shortcut is a real .lnk file");
    }

    /* Start only the local server and check the cookie gate. */
    const urlFile = join(work, "url.txt");
    child = spawn(exePath, ["--serve", urlFile], { stdio: "ignore", env });
    const openUrl = await waitForUrl(urlFile);
    const match = /^http:\/\/127\.0\.0\.1:(\d+)\/__open\/([0-9a-f]{32})$/.exec(openUrl);
    assert.ok(match, `the open link has a secret token: ${openUrl}`);
    const port = match[1];
    const token = match[2];
    const base = `http://127.0.0.1:${port}`;
    const cookie = `tt_session=${token}`;

    const noCookie = await fetch(`${base}/`);
    assert.equal(noCookie.status, 403, "requests without the cookie are refused");
    const wrongOpen = await fetch(`${base}/__open/${"0".repeat(32)}`);
    assert.equal(wrongOpen.status, 403, "a wrong open link is refused");

    const open = await fetch(openUrl, { redirect: "manual" });
    assert.equal(open.status, 302);
    assert.equal(open.headers.get("location"), "/");
    assert.match(open.headers.get("set-cookie") ?? "", new RegExp(`tt_session=${token}; Path=/; SameSite=Strict`));
    assert.match(open.headers.get("cache-control") ?? "", /no-store/);

    const home = await fetch(`${base}/`, { headers: { Cookie: cookie } });
    assert.equal(home.status, 200);
    assert.match(home.headers.get("content-type") ?? "", /text\/html/);
    assert.match(await home.text(), /Hello from the cookie test/);

    const css = await fetch(`${base}/style.css`, { headers: { Cookie: cookie } });
    assert.equal(css.status, 200);
    assert.match(css.headers.get("content-type") ?? "", /text\/css/);

    const png = await fetch(`${base}/assets/dot.png`, { headers: { Cookie: cookie } });
    assert.equal(png.status, 200);
    assert.deepEqual([...new Uint8Array(await png.arrayBuffer())], [...image]);

    const partial = await fetch(`${base}/assets/dot.png`, {
      headers: { Cookie: cookie, Range: "bytes=1-3" },
    });
    assert.equal(partial.status, 206);
    assert.deepEqual([...new Uint8Array(await partial.arrayBuffer())], [80, 78, 71]);

    const head = await fetch(`${base}/style.css`, { method: "HEAD", headers: { Cookie: cookie } });
    assert.equal(head.status, 200);
    assert.equal((await head.text()).length, 0);

    const route = await fetch(`${base}/some/route`, { headers: { Cookie: cookie } });
    assert.equal(route.status, 200, "extensionless paths fall back to index.html");
    assert.match(await route.text(), /Hello from the cookie test/);

    const missing = await fetch(`${base}/missing.png`, { headers: { Cookie: cookie } });
    assert.equal(missing.status, 404);

    const post = await fetch(`${base}/`, { method: "POST", headers: { Cookie: cookie } });
    assert.equal(post.status, 405);

    /* Raw requests: fetch resolves ".." before the request leaves Node. */
    const outside = await rawGet(port, "/%2e%2e/%2e%2e/Windows/win.ini", cookie);
    assert.match(outside, /^HTTP\/1\.1 403 Forbidden/, "encoded parent paths are refused");
    const sibling = await rawGet(port, "/../secret.txt", cookie);
    assert.match(sibling, /^HTTP\/1\.1 403 Forbidden/, "plain parent paths are refused");
    const outsideNoCookie = await rawGet(port, "/style.css");
    assert.match(outsideNoCookie, /^HTTP\/1\.1 403 Forbidden/, "no cookie is refused on raw requests");

    /* Stop the server and start it again: the port must be the same. */
    child.kill();
    await sleep(500);
    child = null;
    const urlFile2 = join(work, "url2.txt");
    child = spawn(exePath, ["--serve", urlFile2], { stdio: "ignore", env });
    const openUrl2 = await waitForUrl(urlFile2);
    const match2 = /^http:\/\/127\.0\.0\.1:(\d+)\/__open\/([0-9a-f]{32})$/.exec(openUrl2);
    assert.ok(match2, `the second open link has a token: ${openUrl2}`);
    assert.equal(match2[1], port, "the app keeps the same local port between launches");
    child.kill();
    await sleep(500);
    child = null;

    /* --reset removes the extracted app and its profile folder. */
    mkdirSync(profileDir, { recursive: true });
    writeFileSync(join(profileDir, "profile.txt"), "x");
    const resetReport = join(work, "reset.txt");
    const reset = spawnSync(exePath, ["--reset", resetReport], { timeout: 30000, encoding: "utf8", env });
    assert.equal(reset.status, 0, reset.stderr || reset.error?.message || "reset failed");
    assert.equal(readFileSync(resetReport, "utf8").trim(), "ok");
    assert.equal(existsSync(appDir), false, "the app folder is removed");
    assert.equal(existsSync(profileDir), false, "the profile folder is removed");

    /* A reset without a report file also works. */
    const again = spawnSync(exePath, ["--reset"], { timeout: 30000, encoding: "utf8", env });
    assert.equal(again.status, 0);
  } finally {
    if (child) {
      try {
        child.kill();
      } catch {
        /* Already closed. */
      }
      await sleep(400);
    }
    try {
      rmSync(dirname(exePath), { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    } catch {
      /* Best effort. */
    }
    try {
      rmSync(appDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
      rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    } catch {
      /* Best effort. */
    }
  }
});
