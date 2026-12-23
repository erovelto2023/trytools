/**
 * Build helpers for the HTML to EXE tool.
 *
 * The browser packs the folder into a ZIP, then joins it to a small Windows
 * launcher: [launcher EXE][ZIP payload][24-byte footer]. The launcher reads the
 * footer at the end of its own file, extracts the ZIP to the user's app data
 * folder and shows index.html in a clean app window (Microsoft Edge or Chrome
 * in app mode). Nothing is uploaded.
 */
import JSZip from "jszip";

/** The small Windows launcher, built by scripts/html-to-exe-launcher/build.mjs. */
export const LAUNCHER_URL = "/downloads/html-to-exe/launcher.bin";
/** Footer layout: 8 magic bytes, then the ZIP offset and length as Int64 little endian. */
export const EXE_MAGIC = "HTMLEXE1";
export const EXE_FOOTER_BYTES = 24;
/** A folder larger than this is refused, so the browser stays responsive. */
export const MAX_SITE_BYTES = 300 * 1024 * 1024;

export type SiteInput = {
  /** Path inside the folder, with "/" between folders. */
  path: string;
  /** File bytes or text. */
  data: Blob | Uint8Array | ArrayBuffer | string;
  lastModified?: number;
  size: number;
};

export type SiteFile = SiteInput & { path: string };

export type CollectedSite = {
  files: SiteFile[];
  /** The outer folder name that was removed from every path, if any. */
  folder: string | null;
  /** Files left out, such as .DS_Store and Thumbs.db. */
  skipped: number;
};

const JUNK_NAMES = new Set([".ds_store", "thumbs.db", "desktop.ini"]);

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function cleanPath(raw: string): string {
  return raw.replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+/g, "/");
}

/** True for files and paths that should not go into the app. */
export function isJunkPath(path: string): boolean {
  const parts = path.toLowerCase().split("/");
  for (const part of parts) {
    if (!part || part === "." || part === "..") return true;
    if (part === "__macosx" || part === ".git" || JUNK_NAMES.has(part)) return true;
  }
  return false;
}

/** True for text files that shrink well with ZIP compression. */
export function isCompressible(path: string): boolean {
  const name = path.toLowerCase().split("/").pop() ?? "";
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot + 1) : "";
  return [
    "html",
    "htm",
    "css",
    "js",
    "mjs",
    "cjs",
    "json",
    "map",
    "svg",
    "txt",
    "xml",
    "md",
    "csv",
    "tsv",
    "yml",
    "yaml",
    "webmanifest",
  ].includes(ext);
}

function wrapperFolder(paths: string[]): string | null {
  if (paths.length === 0) return null;
  const first = paths[0].split("/")[0];
  if (!first) return null;
  const allInside = paths.every((path) => {
    const parts = path.split("/");
    return parts.length >= 2 && parts[0] === first;
  });
  return allInside ? first : null;
}

/**
 * Clean the picked files: skip system junk, remove the outer folder name that
 * folder pickers add, sort the list and check for problems that would break the
 * app on Windows.
 */
export function collectSiteFiles(inputs: SiteInput[]): CollectedSite {
  const cleaned: SiteFile[] = [];
  let skipped = 0;

  for (const input of inputs) {
    const path = cleanPath(input.path ?? "");
    if (!path || isJunkPath(path) || path.toLowerCase().split("/").pop() === CONFIG_FILE) {
      skipped += 1;
      continue;
    }
    cleaned.push({ ...input, path, size: input.size || (typeof input.data === "string" ? byteLength(input.data) : 0) });
  }

  if (cleaned.length === 0) {
    throw new Error("No files found in that folder.");
  }

  const folder = wrapperFolder(cleaned.map((file) => file.path));
  const files = cleaned.map((file) =>
    folder ? { ...file, path: file.path.slice(folder.length + 1) } : file
  );

  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_SITE_BYTES) {
    throw new Error(
      `The folder is too large. The limit is ${Math.round(MAX_SITE_BYTES / 1024 / 1024)} MB.`
    );
  }

  const seen = new Map<string, string>();
  for (const file of files) {
    const key = file.path.toLowerCase();
    const previous = seen.get(key);
    if (previous !== undefined) {
      throw new Error(
        previous === file.path
          ? `Two files use the same path: ${file.path}.`
          : `Windows ignores letter case, so "${previous}" and "${file.path}" cannot both be in the app. Rename one of them.`
      );
    }
    seen.set(key, file.path);
  }

  const fileKeys = new Set(seen.keys());
  for (const file of files) {
    const parts = file.path.split("/");
    for (let i = 1; i < parts.length; i += 1) {
      const parent = parts.slice(0, i).join("/").toLowerCase();
      if (fileKeys.has(parent)) {
        throw new Error(
          `"${parts.slice(0, i).join("/")}" is used as both a file and a folder. Rename one of them.`
        );
      }
    }
  }

  files.sort((a, b) => a.path.localeCompare(b.path));
  return { files, folder, skipped };
}

/** The root index.html path (any letter case), or null when it is missing. */
export function findIndexFile(files: { path: string }[]): string | null {
  const match = files.find(
    (file) => !file.path.includes("/") && file.path.toLowerCase() === "index.html"
  );
  return match ? match.path : null;
}

/** A safe file and folder name for Windows, without the .exe suffix. */
export function normalizeAppName(raw: string): string {
  let name = (raw ?? "")
    .replace(/\.exe$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "");
  if (!name) return "My App";
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)) name = `${name} App`;
  if (name.length > 60) name = name.slice(0, 60).trim().replace(/[. ]+$/g, "");
  return name || "My App";
}

/** The app name to suggest for a picked folder, such as "My Site". */
export function appNameFromFolder(folder: string | null): string {
  const base = (folder ?? "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return normalizeAppName(base || "My App");
}

/** The exe file name to download. */
export function outputFileName(raw: string): string {
  return `${normalizeAppName(raw)}.exe`;
}

/** Name of the app settings file inside the ZIP. The launcher reads it. */
export const CONFIG_FILE = ".trytools-app.json";

/** Window and first-run settings saved in the app. */
export type AppConfig = {
  appName: string;
  width: number;
  height: number;
  fullscreen: boolean;
  startMenu: boolean;
  desktop: boolean;
};

export const DEFAULT_APP_CONFIG: AppConfig = {
  appName: "My App",
  width: 1100,
  height: 760,
  fullscreen: false,
  startMenu: false,
  desktop: false,
};

/** Clean and clamp the app settings to the ranges the launcher accepts. */
export function normalizeAppConfig(partial: Partial<AppConfig> = {}): AppConfig {
  const clamp = (value: unknown, min: number, max: number, fallback: number): number => {
    const number = typeof value === "number" ? Math.round(value) : Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  };
  return {
    appName: normalizeAppName(partial.appName ?? DEFAULT_APP_CONFIG.appName),
    width: clamp(partial.width, 320, 3840, DEFAULT_APP_CONFIG.width),
    height: clamp(partial.height, 240, 2160, DEFAULT_APP_CONFIG.height),
    fullscreen: Boolean(partial.fullscreen),
    startMenu: Boolean(partial.startMenu),
    desktop: Boolean(partial.desktop),
  };
}

export type BuildZipOptions = {
  /** When set, the app settings are written to CONFIG_FILE inside the ZIP. */
  config?: Partial<AppConfig>;
  /** Called with the percent done, 0 to 100. */
  onProgress?: (percent: number) => void;
};

/** Pack the site files into a ZIP. Text files are compressed; media is stored. */
export async function buildSiteZip(files: SiteFile[], options: BuildZipOptions = {}): Promise<Uint8Array> {
  if (files.length === 0) throw new Error("There are no files to pack.");
  const zip = new JSZip();
  const now = new Date();

  const list: SiteFile[] = [...files];
  if (options.config) {
    const text = JSON.stringify(normalizeAppConfig(options.config));
    list.push({ path: CONFIG_FILE, data: text, size: byteLength(text), lastModified: now.getTime() });
  }

  for (const file of list) {
    const date = new Date(file.lastModified ?? now.getTime());
    const fileOptions: JSZip.JSZipFileOptions = {
      binary: typeof file.data !== "string",
      createFolders: false,
      date: Number.isNaN(date.getTime()) ? now : date,
    };
    if (isCompressible(file.path)) {
      fileOptions.compression = "DEFLATE";
      fileOptions.compressionOptions = { level: 6 };
    } else {
      fileOptions.compression = "STORE";
    }
    zip.file(file.path, file.data, fileOptions);
  }

  let lastPercent = -1;
  return zip.generateAsync(
    { type: "uint8array", platform: "DOS", compression: "STORE" },
    (metadata) => {
      if (!options.onProgress) return;
      const percent = Math.max(0, Math.min(100, Math.round(metadata.percent)));
      if (percent !== lastPercent) {
        lastPercent = percent;
        options.onProgress(percent);
      }
    }
  );
}

/**
 * The folder name the launcher keeps the app in: the first 16 hex characters
 * of SHA1 of the ZIP payload. The launcher computes the same value.
 */
export async function appDataId(zip: Uint8Array): Promise<string> {
  const copy = new Uint8Array(zip.byteLength);
  copy.set(zip);
  const digest = await crypto.subtle.digest("SHA-1", copy.buffer);
  let hex = "";
  for (const byte of new Uint8Array(digest)) hex += byte.toString(16).padStart(2, "0");
  return hex.slice(0, 16);
}

/** The app data folder the launcher uses on Windows. */
export function appDataPath(id: string): string {
  return `%LOCALAPPDATA%\\TryToolsApps\\${id}`;
}

/* ------------------------------ app window ------------------------------- */

/** Small script added to index.html when the user blocks right-click and F12. */
export const LOCKDOWN_SCRIPT =
  "<script>(function(){document.addEventListener('contextmenu',function(e){e.preventDefault();});" +
  "document.addEventListener('keydown',function(e){var k=(e.key||'').toLowerCase();" +
  "if(k==='f12'||((e.ctrlKey||e.metaKey)&&e.shiftKey&&(k==='i'||k==='j'||k==='c'))||" +
  "((e.ctrlKey||e.metaKey)&&k==='u')){e.preventDefault();e.stopPropagation();}},true);})();</script>";

/** Put the lockdown script at the end of the HTML page. */
export function applyLockdown(html: string): string {
  if (html.includes("trytools-lockdown")) return html;
  const tag = LOCKDOWN_SCRIPT.replace("<script>", '<script data-trytools-lockdown="trytools-lockdown">');
  const at = html.toLowerCase().lastIndexOf("</body>");
  if (at >= 0) return html.slice(0, at) + tag + html.slice(at);
  return html + tag;
}

/** Make the files that go into the app: apply the lockdown option to index.html. */
export async function prepareSiteFiles(files: SiteFile[], blockDevtools: boolean): Promise<SiteFile[]> {
  if (!blockDevtools) return files;
  const out: SiteFile[] = [];
  for (const file of files) {
    if (file.path.toLowerCase() !== "index.html") {
      out.push(file);
      continue;
    }
    let html: string | null = null;
    if (typeof file.data === "string") html = file.data;
    else if (file.data instanceof Blob) html = await file.data.text();
    else if (file.data instanceof Uint8Array) html = new TextDecoder().decode(file.data);
    else if (file.data instanceof ArrayBuffer) html = new TextDecoder().decode(new Uint8Array(file.data));
    if (html === null) {
      out.push(file);
      continue;
    }
    const changed = applyLockdown(html);
    out.push({ ...file, data: changed, size: byteLength(changed) });
  }
  return out;
}

/* ------------------------------ sample site ------------------------------ */

export const SAMPLE_SITE_FOLDER = "Sample Site";

const SAMPLE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sample Site</title>
  <link rel="stylesheet" href="style.css">
  <link rel="icon" href="mark.svg" type="image/svg+xml">
</head>
<body>
  <main>
    <img class="mark" src="mark.svg" alt="">
    <h1>Sample Site</h1>
    <p>This small page was packed into an app with HTML to EXE.</p>
    <button id="count" type="button">Click me</button>
  </main>
  <script src="app.js"></script>
</body>
</html>
`;

const SAMPLE_CSS = `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #0f172a;
  color: #e2e8f0;
}
main { text-align: center; padding: 32px; }
.mark { width: 64px; height: 64px; }
h1 { margin: 12px 0 8px; font-size: 32px; }
p { margin: 0 0 20px; color: #94a3b8; }
button {
  border: 0;
  border-radius: 12px;
  padding: 12px 22px;
  font-size: 15px;
  font-weight: 600;
  color: #082f49;
  background: #38bdf8;
  cursor: pointer;
}
`;

const SAMPLE_JS = `(function () {
  var clicks = 0;
  var button = document.getElementById("count");
  if (!button) return;
  button.addEventListener("click", function () {
    clicks += 1;
    button.textContent = "Button clicks: " + clicks;
  });
})();
`;

const SAMPLE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect width="64" height="64" rx="14" fill="#0ea5e9"/>' +
  '<path d="M18 22l14 22 14-22" fill="none" stroke="#fff" stroke-width="6" ' +
  'stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** A small built-in site so a first-time user can try the whole flow at once. */
export function sampleSiteInputs(): SiteInput[] {
  const inputs: [string, string][] = [
    ["index.html", SAMPLE_HTML],
    ["style.css", SAMPLE_CSS],
    ["app.js", SAMPLE_JS],
    ["mark.svg", SAMPLE_SVG],
  ];
  return inputs.map(([name, text]) => ({
    path: `${SAMPLE_SITE_FOLDER}/${name}`,
    data: text,
    size: byteLength(text),
  }));
}

/* --------------------------- archive and HTML ---------------------------- */

/** Read a site from a .zip file, keeping the root index.html in place. */
export async function readSiteZip(data: ArrayBuffer | Uint8Array, fileName: string): Promise<CollectedSite> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new Error("Could not read that ZIP file. Make sure it is a normal .zip archive.");
  }
  const inputs: SiteInput[] = [];
  const entries = Object.values(zip.files).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.dir) continue;
    const name = entry.name.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!name || isJunkPath(name)) continue;
    const bytes = await entry.async("uint8array");
    inputs.push({ path: name, data: bytes, size: bytes.length });
  }
  if (inputs.length === 0) throw new Error("That ZIP file is empty.");
  const collected = collectSiteFiles(inputs);
  if (!collected.folder) {
    const base = fileName.replace(/\.zip$/i, "").trim();
    if (base) return { ...collected, folder: base };
  }
  return collected;
}

/** Make a one-page site from a single .html file. */
export function siteFromSingleHtml(fileName: string, html: string): CollectedSite {
  const base = fileName.replace(/\.x?html?$/i, "").trim();
  const folder = base && base.toLowerCase() !== "index" ? base : "My App";
  const file: SiteFile = { path: "index.html", data: html, size: byteLength(html) };
  return { files: [file], folder, skipped: 0 };
}

/* ------------------------------ preflight -------------------------------- */

export type PreflightNote = { kind: "external" | "missing" | "large"; message: string };

async function readText(data: SiteInput["data"]): Promise<string | null> {
  if (typeof data === "string") return data;
  if (data instanceof Blob) {
    try {
      return await data.text();
    } catch {
      return null;
    }
  }
  if (data instanceof Uint8Array) return new TextDecoder().decode(data);
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(new Uint8Array(data));
  return null;
}

function isExternalRef(ref: string): boolean {
  return /^(?:https?:)?\/\//i.test(ref) || /^data:/i.test(ref) || /^blob:/i.test(ref);
}

function resolveLocalRef(fromFile: string, rawRef: string): string | null {
  const ref = rawRef.trim().replace(/[?#].*$/, "");
  if (!ref || ref.startsWith("#") || isExternalRef(ref)) return null;
  if (/^(?:mailto|tel|javascript):/i.test(ref)) return null;
  if (/[{}<>]|\$\{/.test(ref)) return null;
  let decoded = ref;
  try {
    decoded = decodeURIComponent(ref);
  } catch {
    /* Keep the raw text. */
  }
  const parts = decoded.startsWith("/")
    ? decoded.split("/").filter(Boolean)
    : [...fromFile.split("/").slice(0, -1), ...decoded.split("/")];
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (out.length === 0) return null;
      out.pop();
    } else {
      out.push(part);
    }
  }
  return out.length > 0 ? out.join("/") : null;
}

/**
 * Look at the site files and list things that can surprise the user: pages
 * that need the internet, files the page asks for but the folder does not
 * have, and very large files.
 */
export async function preflightSite(files: SiteFile[]): Promise<PreflightNote[]> {
  const notes: PreflightNote[] = [];
  const known = new Set(files.map((file) => file.path.toLowerCase()));
  const external = new Set<string>();
  const missing = new Set<string>();
  const large: string[] = [];

  for (const file of files) {
    if (file.size > 50 * 1024 * 1024) {
      large.push(`${file.path} (${Math.round(file.size / 1024 / 1024)} MB)`);
    }
    const lower = file.path.toLowerCase();
    const isHtml = lower.endsWith(".html") || lower.endsWith(".htm");
    const isCss = lower.endsWith(".css");
    if (!isHtml && !isCss) continue;
    if (file.size > 2 * 1024 * 1024) continue;
    const text = await readText(file.data);
    if (!text) continue;
    const refs: string[] = [];
    if (isHtml) {
      const tags = text.match(/<(?:img|script|link|source|video|audio|iframe|embed|object)\b[^>]*>/gi) ?? [];
      for (const tag of tags) {
        const attrs = tag.match(/(?:src|href|data)\s*=\s*["']([^"']+)["']/gi) ?? [];
        for (const attr of attrs) {
          const value = attr.replace(/^[^=]+=\s*["']/, "").replace(/["']$/, "");
          refs.push(value);
        }
      }
    } else {
      const urls = text.match(/url\(\s*["']?([^"')]+)["']?\s*\)/gi) ?? [];
      for (const url of urls) {
        refs.push(url.replace(/^url\(\s*["']?/i, "").replace(/["']?\s*\)$/, ""));
      }
    }
    for (const ref of refs) {
      if (isExternalRef(ref)) {
        if (/^https?:/i.test(ref) || ref.startsWith("//")) {
          try {
            external.add(new URL(ref.startsWith("//") ? `https:${ref}` : ref).host);
          } catch {
            /* Not a host name we can show. */
          }
        }
        continue;
      }
      const resolved = resolveLocalRef(file.path, ref);
      if (!resolved || resolved.endsWith("/")) continue;
      const name = resolved.split("/").pop() ?? "";
      /* Extensionless links are often page routes; the app serves index.html for them. */
      if (!name.includes(".")) continue;
      if (!known.has(resolved.toLowerCase())) missing.add(resolved);
    }
  }

  if (external.size > 0) {
    const hosts = [...external].slice(0, 3).join(", ");
    notes.push({
      kind: "external",
      message: `The site loads files from the internet (${hosts}${external.size > 3 ? ", and more" : ""}). Those parts need an online connection.`,
    });
  }
  if (missing.size > 0) {
    const list = [...missing].slice(0, 4).join(", ");
    const more = missing.size > 4 ? ` and ${missing.size - 4} more` : "";
    notes.push({
      kind: "missing",
      message: `Some local files the site asks for are not in the folder: ${list}${more}.`,
    });
  }
  if (large.length > 0) {
    notes.push({
      kind: "large",
      message: `Large files make the EXE slow to build and big: ${large.slice(0, 3).join(", ")}${large.length > 3 ? " and more" : ""}.`,
    });
  }
  return notes;
}

/** Find the site's own icon file in index.html, e.g. <link rel="icon" href="favicon.ico">. */
export function findFaviconPath(indexHtml: string, paths: string[]): string | null {
  const tags = indexHtml.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (!/rel\s*=\s*["']?[^"'>]*icon[^"'>]*["']?/i.test(tag)) continue;
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const resolved = resolveLocalRef("index.html", href);
    if (!resolved) continue;
    if (!/\.(?:ico|png)$/i.test(resolved)) continue;
    const match = paths.find((path) => path.toLowerCase() === resolved.toLowerCase());
    if (match) return match;
  }
  return null;
}

/** Join the launcher, the ZIP payload and the footer into one exe file. */
export function packExe(launcher: Uint8Array, zip: Uint8Array): Uint8Array {
  if (launcher.length === 0) throw new Error("The launcher file is empty.");
  if (zip.length === 0) throw new Error("The site archive is empty.");
  const out = new Uint8Array(launcher.length + zip.length + EXE_FOOTER_BYTES);
  out.set(launcher, 0);
  out.set(zip, launcher.length);
  const footer = new DataView(out.buffer, out.byteOffset + launcher.length + zip.length, EXE_FOOTER_BYTES);
  for (let i = 0; i < EXE_MAGIC.length; i += 1) footer.setUint8(i, EXE_MAGIC.charCodeAt(i));
  footer.setBigInt64(8, BigInt(launcher.length), true);
  footer.setBigInt64(16, BigInt(zip.length), true);
  return out;
}

/** Read the footer of a packed exe. Returns null when the magic is missing. */
export function readExeLayout(bytes: Uint8Array): { zipOffset: number; zipLength: number } | null {
  if (bytes.length < EXE_FOOTER_BYTES) return null;
  const start = bytes.length - EXE_FOOTER_BYTES;
  for (let i = 0; i < EXE_MAGIC.length; i += 1) {
    if (bytes[start + i] !== EXE_MAGIC.charCodeAt(i)) return null;
  }
  const footer = new DataView(bytes.buffer, bytes.byteOffset + start, EXE_FOOTER_BYTES);
  const zipOffset = Number(footer.getBigInt64(8, true));
  const zipLength = Number(footer.getBigInt64(16, true));
  const payloadEnd = zipOffset + zipLength;
  if (zipOffset < 0 || zipLength <= 0 || payloadEnd > start) return null;
  return { zipOffset, zipLength };
}
