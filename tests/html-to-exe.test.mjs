import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import {
  CONFIG_FILE,
  DEFAULT_APP_CONFIG,
  EXE_FOOTER_BYTES,
  MAX_SITE_BYTES,
  SAMPLE_SITE_FOLDER,
  appDataId,
  appDataPath,
  appNameFromFolder,
  applyLockdown,
  buildSiteZip,
  collectSiteFiles,
  findFaviconPath,
  findIndexFile,
  isCompressible,
  isJunkPath,
  normalizeAppConfig,
  normalizeAppName,
  outputFileName,
  packExe,
  prepareSiteFiles,
  preflightSite,
  readExeLayout,
  readSiteZip,
  sampleSiteInputs,
  siteFromSingleHtml,
} from "../src/lib/html-to-exe.ts";

const encoder = new TextEncoder();

function entry(path, text) {
  return { path, data: text, size: encoder.encode(text).length };
}

test("app names become safe Windows file names", () => {
  assert.equal(normalizeAppName("My Site"), "My Site");
  assert.equal(normalizeAppName("My Site.exe"), "My Site");
  assert.equal(normalizeAppName('bad<>:"/\\|?*name'), "badname");
  assert.equal(normalizeAppName("  spaced   out.  "), "spaced out");
  assert.equal(normalizeAppName(""), "My App");
  assert.equal(normalizeAppName("   "), "My App");
  assert.equal(normalizeAppName("CON"), "CON App");
  assert.equal(normalizeAppName("lpt1"), "lpt1 App");
  assert.equal(normalizeAppName("x".repeat(90)).length, 60);
  assert.equal(outputFileName("Portfolio"), "Portfolio.exe");
  assert.equal(outputFileName(""), "My App.exe");
});

test("folder names make a friendly default app name", () => {
  assert.equal(appNameFromFolder("my-portfolio"), "my portfolio");
  assert.equal(appNameFromFolder("my_cool_site"), "my cool site");
  assert.equal(appNameFromFolder(""), "My App");
  assert.equal(appNameFromFolder(null), "My App");
});

test("junk files and text compression are detected", () => {
  assert.equal(isJunkPath(".DS_Store"), true);
  assert.equal(isJunkPath("site/Thumbs.db"), true);
  assert.equal(isJunkPath("__MACOSX/site/._index.html"), true);
  assert.equal(isJunkPath("site/.git/config"), true);
  assert.equal(isJunkPath("site/../secret.txt"), true);
  assert.equal(isJunkPath("site/index.html"), false);
  assert.equal(isJunkPath("site/.gitignore"), false);

  assert.equal(isCompressible("index.html"), true);
  assert.equal(isCompressible("css/site.css"), true);
  assert.equal(isCompressible("assets/picture.png"), false);
  assert.equal(isCompressible("assets/font.woff2"), false);
});

test("picked files lose their outer folder and skip system files", () => {
  const site = collectSiteFiles([
    entry("MySite/index.html", "<h1>Hello</h1>"),
    entry("MySite/css/style.css", "h1{color:red}"),
    entry("MySite/assets/pic.png", "fake"),
    entry("MySite/.DS_Store", "junk"),
    entry("MySite/__MACOSX/._index.html", "junk"),
  ]);

  assert.equal(site.folder, "MySite");
  assert.equal(site.skipped, 2);
  assert.deepEqual(
    site.files.map((file) => file.path),
    ["assets/pic.png", "css/style.css", "index.html"]
  );
  assert.equal(findIndexFile(site.files), "index.html");
});

test("files without a shared outer folder keep their paths", () => {
  const site = collectSiteFiles([entry("index.html", "<h1>Flat</h1>"), entry("style.css", "body{}")]);
  assert.equal(site.folder, null);
  assert.deepEqual(
    site.files.map((file) => file.path),
    ["index.html", "style.css"]
  );
  assert.equal(findIndexFile(site.files), "index.html");
  assert.equal(findIndexFile(collectSiteFiles([entry("site/Index.html", "x")]).files), "Index.html");
  assert.equal(findIndexFile(collectSiteFiles([entry("site/pages/index.html", "x")]).files), null);
});

test("bad folders give clear errors", () => {
  assert.throws(() => collectSiteFiles([]), /No files found/);
  assert.throws(() => collectSiteFiles([entry("site/.DS_Store", "x")]), /No files found/);
  assert.throws(
    () => collectSiteFiles([entry("site/index.html", "a"), entry("site/Index.html", "b")]),
    /Windows ignores letter case/
  );
  assert.throws(
    () => collectSiteFiles([entry("site/index.html", "a"), entry("site/index.html/inner.txt", "b")]),
    /used as both a file and a folder/
  );
  assert.throws(
    () => collectSiteFiles([{ path: "site/index.html", data: "x", size: MAX_SITE_BYTES + 1 }]),
    /too large/
  );
});

test("the site ZIP holds every file and compresses text", async () => {
  const bytes = new Uint8Array([137, 80, 78, 71, 0, 255, 10, 13]);
  const html = `<!doctype html><h1>Hello</h1>${"<p>same words</p>".repeat(40)}`;
  const site = collectSiteFiles([
    { path: "site/index.html", data: html, size: encoder.encode(html).length },
    entry("site/css/site.css", "body { color: teal; }"),
    { path: "site/assets/pic.png", data: bytes, size: bytes.length, lastModified: Date.UTC(2026, 0, 2) },
  ]);

  const zipBytes = await buildSiteZip(site.files);
  const zip = await JSZip.loadAsync(zipBytes);
  assert.deepEqual(Object.keys(zip.files).sort(), ["assets/pic.png", "css/site.css", "index.html"]);
  assert.equal(await zip.file("index.html").async("string"), html);
  assert.equal(await zip.file("css/site.css").async("string"), "body { color: teal; }");
  assert.deepEqual([...new Uint8Array(await zip.file("assets/pic.png").async("uint8array"))], [...bytes]);
  /* The repeated HTML should shrink well. */
  assert.ok(zipBytes.length < encoder.encode(html).length, "text files are compressed");
});

test("the exe footer points at the ZIP payload", () => {
  const launcher = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 1, 2, 3, 4]);
  const zip = new Uint8Array([0x50, 0x4b, 3, 4, 5, 6, 7]);
  const exe = packExe(launcher, zip);

  assert.equal(exe.length, launcher.length + zip.length + EXE_FOOTER_BYTES);
  assert.deepEqual([...exe.slice(0, launcher.length)], [...launcher]);
  assert.deepEqual([...exe.slice(launcher.length, launcher.length + zip.length)], [...zip]);
  assert.equal(new TextDecoder().decode(exe.slice(-EXE_FOOTER_BYTES, -16)), "HTMLEXE1");
  assert.deepEqual(readExeLayout(exe), { zipOffset: launcher.length, zipLength: zip.length });
  assert.equal(readExeLayout(new Uint8Array(10)), null);
  assert.equal(readExeLayout(new Uint8Array(40)), null);
  assert.throws(() => packExe(new Uint8Array(), zip), /launcher/);
  assert.throws(() => packExe(launcher, new Uint8Array()), /archive/);
});

test("app config is cleaned and clamped", () => {
  assert.deepEqual(normalizeAppConfig(), DEFAULT_APP_CONFIG);
  const cfg = normalizeAppConfig({
    appName: "My<>App",
    width: 100,
    height: 99999,
    fullscreen: 1,
    startMenu: true,
  });
  assert.equal(cfg.appName, "MyApp");
  assert.equal(cfg.width, 320);
  assert.equal(cfg.height, 2160);
  assert.equal(cfg.fullscreen, true);
  assert.equal(cfg.startMenu, true);
  assert.equal(cfg.desktop, false);
  assert.equal(normalizeAppConfig({ width: Number.NaN }).width, 1100);
});

test("the site ZIP carries the app settings and reports progress", async () => {
  const site = collectSiteFiles([entry("demo/index.html", "<h1>x</h1>")]);
  const seen = [];
  const zipBytes = await buildSiteZip(site.files, {
    config: { appName: "Demo", width: 900, height: 600, desktop: true, startMenu: false },
    onProgress: (percent) => seen.push(percent),
  });
  const zip = await JSZip.loadAsync(zipBytes);
  assert.ok(zip.file(CONFIG_FILE), "the config file is in the ZIP");
  const cfg = JSON.parse(await zip.file(CONFIG_FILE).async("string"));
  assert.equal(cfg.appName, "Demo");
  assert.equal(cfg.width, 900);
  assert.equal(cfg.height, 600);
  assert.equal(cfg.desktop, true);
  assert.equal(cfg.startMenu, false);
  assert.ok(seen.length > 0, "progress is reported");
  assert.ok(seen.every((p) => p >= 0 && p <= 100));
  assert.equal(seen[seen.length - 1], 100);
});

test("an app config file in a picked folder is left out", () => {
  const site = collectSiteFiles([
    entry("site/index.html", "x"),
    entry("site/.trytools-app.json", "{}"),
  ]);
  assert.deepEqual(site.files.map((file) => file.path), ["index.html"]);
  assert.equal(site.skipped, 1);
});

test("the sample site is a complete small site", async () => {
  const site = collectSiteFiles(sampleSiteInputs());
  assert.equal(site.folder, SAMPLE_SITE_FOLDER);
  assert.deepEqual(site.files.map((file) => file.path), ["app.js", "index.html", "mark.svg", "style.css"]);
  assert.equal(findIndexFile(site.files), "index.html");
  assert.deepEqual(await preflightSite(site.files), []);
});

test("a ZIP file and a single HTML page become sites", async () => {
  const zip = new JSZip();
  zip.file("index.html", "<h1>Zip site</h1>");
  zip.file("css/site.css", "body{}");
  zip.file("__MACOSX/._index.html", "junk");
  const bytes = await zip.generateAsync({ type: "uint8array" });
  const site = await readSiteZip(bytes, "Portfolio.zip");
  assert.equal(site.folder, "Portfolio");
  assert.deepEqual(site.files.map((file) => file.path), ["css/site.css", "index.html"]);

  const wrapped = new JSZip();
  wrapped.file("My Site/index.html", "<h1>x</h1>");
  const wrappedSite = await readSiteZip(await wrapped.generateAsync({ type: "uint8array" }), "Other.zip");
  assert.equal(wrappedSite.folder, "My Site");
  assert.deepEqual(wrappedSite.files.map((file) => file.path), ["index.html"]);

  await assert.rejects(() => readSiteZip(new Uint8Array([1, 2, 3]), "bad.zip"), /normal \.zip/);
  const one = siteFromSingleHtml("Landing.html", "<h1>One</h1>");
  assert.equal(one.folder, "Landing");
  assert.deepEqual(one.files.map((file) => file.path), ["index.html"]);
  assert.equal(siteFromSingleHtml("index.html", "<h1>x</h1>").folder, "My App");
});

test("preflight finds external hosts, missing files and large files", async () => {
  const html = [
    '<!doctype html><link rel="stylesheet" href="style.css">',
    '<script src="https://cdn.example.com/lib.js"></script>',
    '<img src="pics/missing.png">',
    '<img src="data:image/png;base64,AA">',
    '<a href="about.html">About</a>',
  ].join("");
  const files = collectSiteFiles([
    entry("site/index.html", html),
    entry(
      "site/style.css",
      'body{background:url("https://fonts.example.com/f.woff2")} @font-face{src:url(missing.woff2)}'
    ),
    { path: "site/big.bin", data: new Uint8Array(1), size: 60 * 1024 * 1024 },
  ]).files;
  const notes = await preflightSite(files);
  const text = notes.map((note) => note.message).join(" ");
  assert.match(text, /cdn\.example\.com/);
  assert.match(text, /fonts\.example\.com/);
  assert.match(text, /pics\/missing\.png/);
  assert.match(text, /missing\.woff2/);
  assert.match(text, /big\.bin/);
  assert.ok(!/data:/.test(text));
  assert.ok(!/about\.html/.test(text), "page links are not flagged as missing files");

  const clean = await preflightSite(
    collectSiteFiles([entry("s/index.html", '<img src="a.png">'), entry("s/a.png", "x")]).files
  );
  assert.deepEqual(clean, []);
});

test("lockdown adds the script once and touches only index.html", async () => {
  const files = collectSiteFiles([
    entry("s/index.html", "<html><body><h1>Hi</h1></body></html>"),
    entry("s/app.js", "console.log(1)"),
  ]).files;
  const locked = await prepareSiteFiles(files, true);
  const html = locked.find((file) => file.path === "index.html").data;
  assert.match(html, /data-trytools-lockdown/);
  assert.match(html, /<\/script><\/body>/);
  assert.equal(applyLockdown(html), html);
  assert.equal(locked.find((file) => file.path === "app.js").data, "console.log(1)");
  assert.equal(await prepareSiteFiles(files, false), files);
  assert.ok(applyLockdown("<p>hi</p>").endsWith("</script>"));

  /* A page picked from disk arrives as a File, not a string. */
  const blobFiles = files.map((file) =>
    file.path === "index.html"
      ? { ...file, data: new File(["<html><body>From a File</body></html>"], "index.html") }
      : file
  );
  const blobLocked = await prepareSiteFiles(blobFiles, true);
  const blobHtml = String(blobLocked.find((file) => file.path === "index.html").data);
  assert.match(blobHtml, /From a File/);
  assert.match(blobHtml, /data-trytools-lockdown/);
});

test("the app data id matches the launcher folder name and favicons are found", async () => {
  const id = await appDataId(new Uint8Array([1, 2, 3]));
  assert.match(id, /^[0-9a-f]{16}$/);
  assert.equal(appDataPath(id), `%LOCALAPPDATA%\\TryToolsApps\\${id}`);
  const html = '<link rel="icon" href="assets/logo.png">';
  assert.equal(findFaviconPath(html, ["assets/logo.png", "index.html"]), "assets/logo.png");
  assert.equal(findFaviconPath('<link rel="icon" href="https://x.com/a.ico">', ["a.ico"]), null);
  assert.equal(findFaviconPath('<link rel="icon" href="mark.svg">', ["mark.svg"]), null);
});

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

/* The real launcher runs only on Windows, and only after it has been built. */
test("the built launcher extracts and serves a packed site", async (t) => {
  if (process.platform !== "win32") {
    t.skip("the launcher is a Windows program");
    return;
  }
  const launcherPath = fileURLToPath(new URL("../public/downloads/html-to-exe/launcher.bin", import.meta.url));
  if (!existsSync(launcherPath)) {
    t.skip("launcher.bin is not built. Run node scripts/html-to-exe-launcher/build.mjs");
    return;
  }

  const launcher = new Uint8Array(readFileSync(launcherPath));
  const image = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 3, 250, 251, 252, 253]);
  const html = "<!doctype html><title>Demo App</title><h1>Hello from EXE</h1><link rel=stylesheet href=style.css>";
  const site = collectSiteFiles([
    entry("demo/index.html", html),
    entry("demo/style.css", "h1 { color: teal; }"),
    { path: "demo/assets/dot.png", data: image, size: image.length },
  ]);
  const zipBytes = await buildSiteZip(site.files);
  const exe = packExe(launcher, zipBytes);
  const dataId = await appDataId(zipBytes);

  const work = mkdtempSync(join(tmpdir(), "html-to-exe-test-"));
  const exePath = join(work, "Demo App.exe");
  writeFileSync(exePath, exe);
  let extracted = "";
  let child = null;
  try {
    const report = join(work, "check.txt");
    const check = spawnSync(exePath, ["--check", report], { timeout: 30000, encoding: "utf8" });
    assert.equal(check.status, 0, check.stderr || check.error?.message || "launcher check failed");
    extracted = readFileSync(report, "utf8").trim();
    assert.ok(extracted.toLowerCase().endsWith("index.html"), "index.html is found in the extracted app");
    assert.ok(existsSync(extracted), "the extracted index.html exists");
    const folder = dirname(extracted);
    assert.ok(folder.endsWith(dataId), "the app data folder uses the payload hash");
    assert.match(readFileSync(extracted, "utf8"), /Hello from EXE/);
    assert.deepEqual([...readFileSync(join(folder, "assets", "dot.png"))], [...image]);

    /* Start the local server only (no window) and fetch files from it. */
    const urlFile = join(work, "url.txt");
    child = spawn(exePath, ["--serve", urlFile], { stdio: "ignore" });
    let url = "";
    for (let i = 0; i < 150 && !url; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      try {
        url = readFileSync(urlFile, "utf8").trim();
      } catch {
        /* The launcher writes the URL when the server is ready. */
      }
    }
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/__open\/[0-9a-f]{32}$/);
    assert.equal(Number(new URL(url).port), 40000 + (parseInt(dataId.slice(0, 8), 16) % 20000), "the port is stable for the app");

    const base = url.replace(/\/__open\/[0-9a-f]{32}$/, "/");
    const anon = await fetch(base);
    assert.equal(anon.status, 403, "requests without the session cookie are refused");
    const opened = await fetch(url, { redirect: "manual" });
    assert.equal(opened.status, 302);
    assert.equal(opened.headers.get("location"), "/");
    const cookie = (opened.headers.get("set-cookie") ?? "").split(";")[0];
    assert.match(cookie, /^tt_session=[0-9a-f]{32}$/);
    const get = (path, init = {}) =>
      fetch(`${base}${path}`, {
        ...init,
        headers: { ...(init.headers ?? {}), Cookie: cookie },
      });

    const home = await get("");
    assert.equal(home.status, 200);
    assert.match(home.headers.get("content-type") ?? "", /text\/html/);
    assert.match(await home.text(), /Hello from EXE/);

    const css = await get("style.css");
    assert.equal(css.status, 200);
    assert.match(css.headers.get("content-type") ?? "", /text\/css/);
    assert.equal((await css.text()).trim(), "h1 { color: teal; }");

    const png = await get("assets/dot.png");
    assert.equal(png.status, 200);
    assert.equal(png.headers.get("content-type"), "image/png");
    assert.deepEqual([...new Uint8Array(await png.arrayBuffer())], [...image]);

    const partial = await get("assets/dot.png", { headers: { Range: "bytes=1-3" } });
    assert.equal(partial.status, 206);
    assert.deepEqual([...new Uint8Array(await partial.arrayBuffer())], [80, 78, 71]);

    const head = await get("style.css", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal((await head.text()).length, 0);

    const pageRoute = await get("some/route");
    assert.equal(pageRoute.status, 200, "extensionless paths fall back to index.html");
    assert.match(await pageRoute.text(), /Hello from EXE/);

    const missing = await get("missing.png");
    assert.equal(missing.status, 404);

    /* Send raw requests: fetch resolves ".." before the request leaves Node. */
    const port = new URL(url).port;
    const normal = await rawGet(port, "/style.css", cookie);
    assert.match(normal, /^HTTP\/1\.1 200 OK/);
    const outside = await rawGet(port, "/%2e%2e/%2e%2e/Windows/win.ini", cookie);
    assert.match(outside, /^HTTP\/1\.1 403 Forbidden/, "encoded parent paths are refused");
    const sibling = await rawGet(port, "/../secret.txt", cookie);
    assert.match(sibling, /^HTTP\/1\.1 403 Forbidden/, "plain parent paths are refused");
    const noCookie = await rawGet(port, "/style.css");
    assert.match(noCookie, /^HTTP\/1\.1 403 Forbidden/, "raw requests without the cookie are refused");
  } finally {
    if (child) {
      child.kill();
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    if (extracted) {
      try {
        rmSync(dirname(extracted), { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
      } catch {
        /* The cache folder cleanup is best effort. */
      }
    }
    rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  }
});
