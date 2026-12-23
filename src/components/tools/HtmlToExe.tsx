"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  AppWindow,
  CheckCircle2,
  FileArchive,
  FolderOpen,
  FolderUp,
  Image as ImageIcon,
  Loader2,
  MonitorDown,
  Package,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import {
  LAUNCHER_URL,
  appDataId,
  appDataPath,
  appNameFromFolder,
  buildSiteZip,
  collectSiteFiles,
  findFaviconPath,
  findIndexFile,
  normalizeAppConfig,
  outputFileName,
  packExe,
  prepareSiteFiles,
  preflightSite,
  readSiteZip,
  sampleSiteInputs,
  siteFromSingleHtml,
  type AppConfig,
  type CollectedSite,
  type PreflightNote,
  type SiteFile,
} from "@/lib/html-to-exe";
import { imageToIco, isIco } from "@/lib/icon-ico";
import { applyExeResources } from "@/lib/pe-resources";
import { DownloadLink, ErrorNote, Hint, Input, ToolPanel, Toggle } from "./ui";

type PickedFile = { path: string; file: File };

type Site = {
  /** The outer folder name that was removed from every path. */
  folder: string | null;
  files: PickedFile[];
  /** Root index.html path, or null when it is missing. */
  index: string | null;
  totalBytes: number;
  skipped: number;
};

type IconState = { name: string; ico: Uint8Array; preview: string };

type WorkerReply =
  | { type: "progress"; percent: number }
  | { type: "done"; zip: Uint8Array }
  | { type: "error"; message: string };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Copy bytes into a plain ArrayBuffer, which Blob and File accept. */
function plainBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function toFile(path: string, data: SiteFile["data"]): File {
  if (data instanceof File) return data;
  const name = path.split("/").pop() || "file";
  if (typeof data === "string") return new File([data], name);
  if (data instanceof Blob) return new File([data], name);
  if (data instanceof Uint8Array) return new File([plainBuffer(data)], name);
  return new File([new Uint8Array(data)], name);
}

/** Read the files and folders from a drop, keeping their paths. */
async function readDrop(dataTransfer: DataTransfer): Promise<PickedFile[]> {
  /* Entries must be taken before the first await, while the drop event is live. */
  const roots: FileSystemEntry[] = [];
  for (const item of Array.from(dataTransfer.items ?? [])) {
    if (item.kind !== "file") continue;
    const entry = typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null;
    if (entry) roots.push(entry);
  }
  if (roots.length === 0) {
    return Array.from(dataTransfer.files ?? []).map((file) => ({ path: file.name, file }));
  }

  const out: PickedFile[] = [];
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => {
        (entry as FileSystemFileEntry).file(resolve, reject);
      });
      out.push({ path: entry.fullPath.replace(/^\/+/, ""), file });
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
          reader.readEntries(resolve, reject);
        });
        if (batch.length === 0) break;
        for (const child of batch) await walk(child);
      }
    }
  };
  for (const root of roots) await walk(root);
  return out;
}

/** Pack the site ZIP in a background worker, with a main-thread fallback. */
function packSite(
  files: SiteFile[],
  config: AppConfig,
  onProgress: (percent: number) => void
): Promise<Uint8Array> {
  if (typeof Worker === "undefined") return buildSiteZip(files, { config, onProgress });
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("../workers/html-to-exe.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      buildSiteZip(files, { config, onProgress }).then(resolve, reject);
      return;
    }
    let settled = false;
    const stop = () => {
      try {
        worker.terminate();
      } catch {
        /* Already stopped. */
      }
    };
    const fallback = () => {
      if (settled) return;
      settled = true;
      stop();
      buildSiteZip(files, { config, onProgress }).then(resolve, reject);
    };
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const message = event.data;
      if (message.type === "progress") {
        if (!settled) onProgress(message.percent);
      } else if (message.type === "done") {
        if (settled) return;
        settled = true;
        stop();
        resolve(message.zip);
      } else if (message.type === "error") {
        if (settled) return;
        settled = true;
        stop();
        reject(new Error(message.message));
      }
    };
    worker.onerror = fallback;
    worker.postMessage({ files, config });
  });
}

export function HtmlToExe() {
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<Uint8Array | null>(null);
  const resultUrlRef = useRef("");
  const iconPreviewRef = useRef("");
  const acceptSeq = useRef(0);

  const [site, setSite] = useState<Site | null>(null);
  const [appName, setAppName] = useState("My App");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<PreflightNote[]>([]);
  const [icon, setIcon] = useState<IconState | null>(null);
  const [iconError, setIconError] = useState("");
  const [widthText, setWidthText] = useState("1100");
  const [heightText, setHeightText] = useState("760");
  const [fullscreen, setFullscreen] = useState(false);
  const [blockDevtools, setBlockDevtools] = useState(false);
  const [startMenu, setStartMenu] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [result, setResult] = useState<{ url: string; size: number; id: string } | null>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      if (iconPreviewRef.current) URL.revokeObjectURL(iconPreviewRef.current);
    };
  }, []);

  function openPicker() {
    inputRef.current?.click();
  }

  function updateIcon(next: { name: string; ico: Uint8Array } | null) {
    if (iconPreviewRef.current) {
      URL.revokeObjectURL(iconPreviewRef.current);
      iconPreviewRef.current = "";
    }
    if (!next) {
      setIcon(null);
      return;
    }
    const preview = URL.createObjectURL(
      new Blob([plainBuffer(next.ico)], { type: "image/x-icon" })
    );
    iconPreviewRef.current = preview;
    setIcon({ name: next.name, ico: next.ico, preview });
  }

  function applyCollected(collected: CollectedSite) {
    const seq = ++acceptSeq.current;
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = "";
    }
    setResult(null);
    setNotes([]);
    setIconError("");
    updateIcon(null);

    const files: PickedFile[] = collected.files.map((item) => ({
      path: item.path,
      file: toFile(item.path, item.data),
    }));
    const index = findIndexFile(files);
    setSite({
      folder: collected.folder,
      files,
      index,
      totalBytes: files.reduce((sum, item) => sum + item.file.size, 0),
      skipped: collected.skipped,
    });
    setAppName(appNameFromFolder(collected.folder));

    void preflightSite(collected.files).then((list) => {
      if (acceptSeq.current === seq) setNotes(list);
    });
    void applyFavicon(collected.files, index, seq);
  }

  async function applyFavicon(files: SiteFile[], index: string | null, seq: number) {
    if (!index) return;
    const indexFile = files.find((file) => file.path === index);
    if (!indexFile || typeof indexFile.data === "string") return;
    if (!(indexFile.data instanceof Blob)) return;
    try {
      const html = await indexFile.data.text();
      const path = findFaviconPath(
        html,
        files.map((file) => file.path)
      );
      if (!path) return;
      const entry = files.find((file) => file.path === path);
      if (!entry) return;
      const data = entry.data;
      let ico: Uint8Array | null = null;
      if (data instanceof Blob) {
        const bytes = new Uint8Array(await data.arrayBuffer());
        if (isIco(bytes)) ico = bytes;
        else if (path.toLowerCase().endsWith(".png")) ico = await imageToIco(data);
      } else if (data instanceof Uint8Array && isIco(data)) {
        ico = data;
      }
      if (ico && acceptSeq.current === seq) {
        updateIcon({ name: `${path} (site icon)`, ico });
      }
    } catch {
      /* A favicon that cannot be used leaves the default app icon. */
    }
  }

  async function acceptSingleFile(file: File) {
    setError("");
    try {
      let collected: CollectedSite;
      if (/\.zip$/i.test(file.name)) {
        collected = await readSiteZip(await file.arrayBuffer(), file.name);
      } else if (/\.x?html?$/i.test(file.name)) {
        collected = siteFromSingleHtml(file.name, await file.text());
      } else {
        setError("Choose a folder, a .zip file, or a .html file.");
        return;
      }
      applyCollected(collected);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read that file.");
    }
  }

  async function acceptFiles(raw: PickedFile[]) {
    setError("");
    if (raw.length === 0) return;
    if (
      raw.length === 1 &&
      !raw[0].path.includes("/") &&
      /\.(zip|html?|xhtml)$/i.test(raw[0].path)
    ) {
      await acceptSingleFile(raw[0].file);
      return;
    }
    try {
      const collected = collectSiteFiles(
        raw.map(({ path, file }) => ({
          path,
          data: file,
          size: file.size,
          lastModified: file.lastModified,
        }))
      );
      applyCollected(collected);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read that folder.");
    }
  }

  function trySample() {
    const raw: PickedFile[] = sampleSiteInputs().map((item) => {
      const name = item.path.split("/").pop() || "file";
      const file =
        typeof item.data === "string"
          ? new File([item.data], name, { type: name.endsWith(".html") ? "text/html" : "text/plain" })
          : new File([item.data as BlobPart], name);
      return { path: item.path, file };
    });
    void acceptFiles(raw);
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    void acceptFiles(
      picked.map((file) => ({ path: file.webkitRelativePath || file.name, file }))
    );
  }

  function onPickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void acceptSingleFile(file);
  }

  async function onIconPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setIconError("");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let ico: Uint8Array;
      if (isIco(bytes)) {
        ico = bytes;
      } else if (/\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name) || /^image\//.test(file.type)) {
        ico = await imageToIco(file);
      } else {
        throw new Error("Could not read that image. Use a .png or .ico file.");
      }
      updateIcon({ name: file.name, ico });
    } catch (cause) {
      setIconError(cause instanceof Error ? cause.message : "Could not read that image.");
    }
  }

  function removeIcon() {
    setIconError("");
    updateIcon(null);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const transfer = event.dataTransfer;
    if (!transfer) return;
    void readDrop(transfer)
      .then((files) => acceptFiles(files))
      .catch(() => setError("Could not read the dropped folder. Try the Choose folder button."));
  }

  async function build() {
    if (!site || !site.index) {
      setError("Add an index.html file at the top level of the folder first.");
      return;
    }
    setError("");
    setBusy(true);
    setProgress(0);
    setStatus("Loading the launcher…");
    try {
      let launcher = launcherRef.current;
      if (!launcher) {
        const response = await fetch(LAUNCHER_URL, { cache: "force-cache" });
        if (!response.ok) throw new Error("Could not load the app launcher. Try again.");
        launcher = new Uint8Array(await response.arrayBuffer());
        launcherRef.current = launcher;
      }

      const config = normalizeAppConfig({
        appName,
        width: Number(widthText),
        height: Number(heightText),
        fullscreen,
        startMenu,
        desktop,
      });
      const fileName = outputFileName(config.appName);

      setStatus("Making the app launcher…");
      const patched = applyExeResources(launcher, {
        appName: config.appName,
        fileName,
        iconIco: icon?.ico ?? null,
      });

      setStatus("Packing your files…");
      const prepared = await prepareSiteFiles(
        site.files.map(({ path, file }) => ({
          path,
          data: file,
          size: file.size,
          lastModified: file.lastModified,
        })),
        blockDevtools
      );
      const zip = await packSite(prepared, config, (percent) => {
        setProgress(percent);
        setStatus(`Packing files… ${percent}%`);
      });

      setStatus("Making the EXE…");
      const exe = packExe(patched, zip);

      /* Copy the bytes into a plain ArrayBuffer for the Blob. */
      const blob = new Blob([plainBuffer(exe)], {
        type: "application/vnd.microsoft.portable-executable",
      });
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      const id = await appDataId(zip).catch(() => "");
      setResult({ url, size: exe.byteLength, id });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not build the EXE.");
    } finally {
      setBusy(false);
      setStatus("");
      setProgress(null);
    }
  }

  const ready = Boolean(site && site.index);
  const fileName = outputFileName(appName);

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-cyan-50 text-[11px] font-bold text-cyan-700 ring-1 ring-cyan-100">
                1
              </span>
              <h2 className="text-sm font-semibold text-slate-900">Choose your website folder</h2>
            </div>
            <button type="button" onClick={openPicker} className="btn-secondary h-9 px-3 text-xs">
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              Choose folder
            </button>
          </div>

          <input
            ref={inputRef}
            type="file"
            multiple
            onChange={onPick}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,.html,.htm,.xhtml"
            onChange={onPickFile}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />

          <div
            role="button"
            tabIndex={0}
            aria-label="Choose a website folder, or drop one here"
            onClick={openPicker}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openPicker();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center outline-none transition focus-visible:border-brand-400 focus-visible:ring-4 focus-visible:ring-brand-100 ${
              dragging
                ? "border-brand-400 bg-brand-50/70"
                : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br from-cyan-500 to-teal-500 text-white shadow-md shadow-cyan-900/10">
              <FolderUp className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-800">
              {dragging ? "Drop the folder to add it" : "Drop your website folder here"}
            </p>
            <p className="mt-1 max-w-sm text-[12px] leading-5 text-slate-500">
              HTML, CSS, JavaScript, images, fonts and other files in the folder are included. A{" "}
              <code className="rounded bg-white px-1 py-0.5 text-slate-600">.zip</code> file or a
              single <code className="rounded bg-white px-1 py-0.5 text-slate-600">.html</code>{" "}
              page works too.
            </p>
            <p className="mt-2 text-[11.5px] text-slate-400">
              Needs an <code className="rounded bg-white px-1 py-0.5 text-slate-600">index.html</code>{" "}
              at the top level. The folder is not uploaded.
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary h-8 px-3 text-xs"
            >
              <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
              Choose .zip or .html
            </button>
            <button type="button" onClick={trySample} className="btn-secondary h-8 px-3 text-xs">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Try a sample site
            </button>
          </div>

          {site && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700">
                  <FileArchive className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {site.folder ?? "Selected files"}
                  </p>
                  <p className="mt-0.5 text-[12px] text-slate-500">
                    {site.files.length} {site.files.length === 1 ? "file" : "files"} ·{" "}
                    {formatSize(site.totalBytes)} · Main page:{" "}
                    {site.index ? (
                      <span className="font-medium text-slate-700">{site.index}</span>
                    ) : (
                      <span className="font-medium text-rose-600">missing</span>
                    )}
                  </p>
                </div>
              </div>

              {site.skipped > 0 && (
                <p className="mt-2 text-[11px] text-slate-400">
                  Left out {site.skipped} system {site.skipped === 1 ? "file" : "files"}, such as
                  .DS_Store or Thumbs.db.
                </p>
              )}

              {notes.length > 0 && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11.5px] leading-5 text-amber-800">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    Folder check
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {notes.map((note) => (
                      <li key={note.kind}>{note.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              {!site.index && (
                <div className="mt-3">
                  <ErrorNote message="Add an index.html file at the top level of the folder. It is the page the app opens." />
                </div>
              )}

              <details className="mt-3 text-[12px] text-slate-500">
                <summary className="cursor-pointer font-medium text-slate-600 select-none hover:text-slate-900">
                  Show included files
                </summary>
                <ul className="mt-2 max-h-40 space-y-0.5 overflow-auto rounded-lg bg-slate-50 p-2 font-mono text-[11px] leading-5 text-slate-500">
                  {site.files.slice(0, 100).map((item) => (
                    <li key={item.path} className="truncate" title={item.path}>
                      {item.path}
                    </li>
                  ))}
                  {site.files.length > 100 && (
                    <li className="text-slate-400">and {site.files.length - 100} more files</li>
                  )}
                </ul>
              </details>
            </div>
          )}

          <div className="mt-4">
            <Input
              label="App name"
              value={appName}
              maxLength={60}
              onChange={(event) => setAppName(event.target.value)}
              placeholder="My App"
              hint={`Used for the EXE file name (${fileName}), the Start menu shortcut and the File properties. The window title and taskbar icon come from the <title> and favicon in your index.html.`}
            />
          </div>

          {/* App icon */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {icon ? (
                  <img
                    src={icon.preview}
                    alt="Selected app icon"
                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-contain"
                  />
                ) : (
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                    <ImageIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">App icon</p>
                  <p className="truncate text-[11.5px] text-slate-500">
                    {icon
                      ? `${icon.name} is used for the EXE file.`
                      : "The site favicon is used when it is a .ico or .png file."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => iconInputRef.current?.click()}
                  className="btn-secondary h-8 px-2.5 text-xs"
                >
                  Choose icon
                </button>
                {icon && (
                  <button
                    type="button"
                    onClick={removeIcon}
                    className="btn-secondary h-8 px-2.5 text-xs"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <input
              ref={iconInputRef}
              type="file"
              accept=".ico,.png,image/x-icon,image/png"
              onChange={onIconPick}
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
            />
            {iconError && <p className="mt-2 text-[11.5px] text-rose-600">{iconError}</p>}
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              Pick a .ico or .png picture. It becomes the EXE icon in File Explorer and on the
              Start menu shortcut.
            </p>
          </div>

          {/* Window and shortcut options */}
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-cyan-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">App window and shortcuts</h3>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Input
                label="Window width"
                type="number"
                min={320}
                max={3840}
                value={widthText}
                onChange={(event) => setWidthText(event.target.value)}
              />
              <Input
                label="Window height"
                type="number"
                min={240}
                max={2160}
                value={heightText}
                onChange={(event) => setHeightText(event.target.value)}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Toggle
                label="Start full screen"
                checked={fullscreen}
                onChange={setFullscreen}
              />
              <Toggle
                label="Block right-click and F12"
                checked={blockDevtools}
                onChange={setBlockDevtools}
              />
              <Toggle
                label="Add Start menu shortcut"
                checked={startMenu}
                onChange={setStartMenu}
              />
              <Toggle label="Add desktop shortcut" checked={desktop} onChange={setDesktop} />
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              Shortcuts are added once, the first time the app runs. Keep the EXE in the same place
              so the shortcuts still work.
            </p>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-cyan-50 text-[11px] font-bold text-cyan-700 ring-1 ring-cyan-100">
              2
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Build the Windows app</h2>
          </div>

          <ul className="mt-4 space-y-2.5 text-[12.5px] leading-5 text-slate-600">
            <li className="flex gap-2.5">
              <MonitorDown className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600" aria-hidden="true" />
              <span>Opens in its own clean window, with no address bar or browser tabs.</span>
            </li>
            <li className="flex gap-2.5">
              <AppWindow className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600" aria-hidden="true" />
              <span>
                Works offline on Windows 10 and 11. It uses the Microsoft Edge or Google Chrome
                already on the computer.
              </span>
            </li>
            <li className="flex gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600" aria-hidden="true" />
              <span>Your files stay on this device. Nothing is uploaded.</span>
            </li>
          </ul>

          <button
            type="button"
            onClick={() => void build()}
            disabled={!ready || busy}
            className="btn-primary mt-5 w-full justify-center"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Package className="h-4 w-4" aria-hidden="true" />
            )}
            {busy ? status || "Building…" : "Build EXE"}
          </button>

          {busy && (
            <div className="mt-3" aria-live="polite">
              <div
                className="h-2 overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-label="Build progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress ?? 0}
              >
                <div
                  className="h-full rounded-full bg-cyan-500 transition-all"
                  style={{ width: `${progress ?? 0}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">{status || "Working…"}</p>
            </div>
          )}

          {!site && (
            <Hint>
              The button turns on after you add a folder, ZIP file or sample with index.html.
            </Hint>
          )}

          {error && (
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          )}

          {result && (
            <div className="mt-4 rounded-2xl bg-emerald-50 p-4">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-emerald-700">Your EXE is ready</p>
                  <p className="mt-0.5 truncate text-[12px] text-slate-600">
                    {fileName} · {formatSize(result.size)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <DownloadLink href={result.url} filename={fileName} label="Download EXE" />
                <button
                  type="button"
                  onClick={() => void build()}
                  disabled={busy}
                  className="btn-secondary"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Build again
                </button>
              </div>
              <p className="mt-3 text-[11px] leading-5 text-slate-600">
                Windows 10 or 11. The file is not signed with a trusted certificate, so Windows may
                show “Windows protected your PC” the first time. Choose More info → Run anyway. A
                certificate you make yourself does not remove this warning; only a certificate from
                a trusted certificate authority can.
              </p>
              {result.id && (
                <p className="mt-2 text-[11px] leading-5 text-slate-600">
                  Your page keeps its saved data between launches. The app folder is{" "}
                  <code className="rounded bg-white/70 px-1 py-0.5 text-[10.5px] text-slate-700">
                    {appDataPath(result.id)}
                  </code>
                  . To remove the app folder and its saved data, run{" "}
                  <code className="rounded bg-white/70 px-1 py-0.5 text-[10.5px] text-slate-700">
                    {fileName} --reset
                  </code>
                  .
                </p>
              )}
            </div>
          )}

          <p className="mt-4 text-[11px] leading-5 text-slate-400">
            Keep folders small: the limit is 300 MB. A folder with lots of large videos will build
            slowly and make a large EXE.
          </p>
        </div>
      </div>
    </ToolPanel>
  );
}

export default HtmlToExe;
