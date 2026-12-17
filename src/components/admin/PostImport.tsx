"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { ErrorNote } from "@/components/tools/ui";
import {
  IMPORT_BATCH_SIZE,
  IMPORT_MAX_FILE_BYTES,
  parsePostFile,
  type ParsedPost,
  type SkippedPostFile,
} from "@/lib/post-import";

type ImportItem = {
  key: string;
  path: string;
  text: string;
  post: ParsedPost;
};

type CreatedPost = { id: string; slug: string; title: string };

function isTextFile(name: string): boolean {
  return /\.(txt|md|markdown)$/i.test(name);
}

/** Reads files from a drop, including folders dropped from the file manager. */
async function filesFromDrop(dataTransfer: DataTransfer): Promise<File[]> {
  const items = Array.from(dataTransfer.items ?? []);
  const roots = items
    .map((item) =>
      typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null
    )
    .filter((entry): entry is FileSystemEntry => Boolean(entry));
  if (roots.length === 0) return Array.from(dataTransfer.files ?? []);

  const out: File[] = [];
  async function walk(entry: FileSystemEntry, depth: number) {
    if (depth > 8 || entry.name.startsWith(".")) return;
    if (entry.isFile) {
      const file = await new Promise<File | null>((resolve) => {
        (entry as FileSystemFileEntry).file(resolve, () => resolve(null));
      });
      if (file && isTextFile(file.name)) out.push(file);
      return;
    }
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve) => {
          reader.readEntries(resolve, () => resolve([]));
        });
        if (batch.length === 0) break;
        for (const child of batch) await walk(child, depth + 1);
      }
    }
  }
  for (const root of roots) await walk(root, 0);
  out.sort((a, b) =>
    (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name)
  );
  return out;
}

/** Upload .txt or .md files, check the result, then create blog posts. */
export default function PostImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<ImportItem[]>([]);
  const [skipped, setSkipped] = useState<SkippedPostFile[]>([]);
  const [dropped, setDropped] = useState<Set<string>>(new Set());
  const [published, setPublished] = useState(false);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedPost[] | null>(null);
  const [dragOver, setDragOver] = useState(false);

  function resetInputs() {
    if (inputRef.current) inputRef.current.value = "";
    if (folderRef.current) folderRef.current.value = "";
  }

  async function handleFiles(fileList: FileList | File[] | null) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((file) => isTextFile(file.name));
    if (files.length === 0) {
      setError("No .txt or .md files were found.");
      resetInputs();
      return;
    }
    setError("");
    setReading(true);
    try {
      const nextItems: ImportItem[] = [];
      const localSkipped: SkippedPostFile[] = [];
      const baseKey = `${Date.now()}-${items.length}`;
      for (const [index, file] of files.entries()) {
        if (file.size > IMPORT_MAX_FILE_BYTES) {
          localSkipped.push({
            name: file.name,
            reason: `The file is larger than ${Math.round(IMPORT_MAX_FILE_BYTES / 1000)} KB.`,
          });
          continue;
        }
        const text = await file.text();
        const result = parsePostFile({ name: file.name, text });
        if (result.skipped) {
          localSkipped.push(result.skipped);
          continue;
        }
        if (result.post) {
          nextItems.push({
            key: `${baseKey}-${index}`,
            path: file.webkitRelativePath || file.name,
            text,
            post: result.post,
          });
        }
      }
      setItems((list) => [...list, ...nextItems]);
      setSkipped((list) => [...list, ...localSkipped]);
    } catch {
      setError("Could not read one of the files. Please try again.");
    } finally {
      setReading(false);
      resetInputs();
    }
  }

  function removeItem(key: string) {
    setItems((list) => list.filter((item) => item.key !== key));
    setDropped((set) => {
      const next = new Set(set);
      next.delete(key);
      return next;
    });
  }

  function toggleDropped(key: string) {
    setDropped((set) => {
      const next = new Set(set);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const chosen = items.filter((item) => !dropped.has(item.key));
  const allChosen = items.length > 0 && chosen.length === items.length;

  async function runImport() {
    if (chosen.length === 0 || importing) return;
    setImporting(true);
    setError("");
    const createdAll: CreatedPost[] = [];
    let failure = "";
    try {
      // Send big folders to the server in small batches.
      for (let start = 0; start < chosen.length; start += IMPORT_BATCH_SIZE) {
        const batch = chosen.slice(start, start + IMPORT_BATCH_SIZE);
        const response = await fetch("/api/admin/posts/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            files: batch.map((item) => ({ name: item.post.name, text: item.text })),
            published,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          created?: CreatedPost[];
          skipped?: SkippedPostFile[];
        };
        if (!response.ok || !Array.isArray(data.created)) {
          failure = data.error ?? "Could not import the files. Please try again.";
          if (Array.isArray(data.skipped) && data.skipped.length > 0) {
            setSkipped((list) => [...list, ...(data.skipped ?? [])]);
          }
          break;
        }
        createdAll.push(...data.created);
        if (Array.isArray(data.skipped) && data.skipped.length > 0) {
          setSkipped((list) => [...list, ...(data.skipped ?? [])]);
        }
      }
    } catch {
      failure = "Network error. Please try again.";
    } finally {
      setImporting(false);
    }
    if (failure) {
      setSkipped((list) => [...list, { name: "Import", reason: failure }]);
    }
    if (createdAll.length > 0) setCreated(createdAll);
    else if (failure) setError(failure);
  }

  function resetAll() {
    setItems([]);
    setSkipped([]);
    setDropped(new Set());
    setCreated(null);
    setError("");
    setPublished(false);
  }

  if (created) {
    return (
      <div className="card p-6">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
          {created.length} {created.length === 1 ? "post" : "posts"} created
        </h2>
        <p className="mt-1 text-[13px] leading-6 text-slate-500">
          {published
            ? "The posts are live now. Open one to add a cover image, tools or a layout."
            : "The posts are drafts. Open each one to check it, then publish when it is ready."}
        </p>
        <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {created.map((post) => (
            <li key={post.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-slate-900">{post.title}</p>
                <p className="truncate text-[11px] text-slate-400">/blog/{post.slug}</p>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  href={`/admin/blog/${post.id}`}
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  Edit
                </Link>
                {published && (
                  <Link
                    href={`/blog/${post.slug}`}
                    target="_blank"
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-brand-700 hover:bg-brand-50"
                  >
                    View
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
        {skipped.length > 0 && <SkippedList skipped={skipped} />}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/admin/blog" className="btn-primary">
            Go to blog posts
          </Link>
          <button type="button" onClick={resetAll} className="btn-secondary">
            Import more files
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={async (event) => {
          event.preventDefault();
          setDragOver(false);
          const dropped = await filesFromDrop(event.dataTransfer);
          await handleFiles(dropped);
        }}
        className={`rounded-3xl border-2 border-dashed p-8 text-center transition ${
          dragOver ? "border-brand-400 bg-brand-50/60" : "border-slate-300 bg-slate-50/50"
        }`}
      >
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          {reading ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-5 w-5" aria-hidden="true" />
          )}
        </span>
        <h2 className="mt-3 text-base font-semibold tracking-tight text-slate-900">
          Drop text files or a folder here
        </h2>
        <p className="mx-auto mt-1 max-w-md text-[13px] leading-6 text-slate-500">
          Use .txt or .md files. Pick a folder to add every text file inside it, including files in
          subfolders. Each file can be up to {Math.round(IMPORT_MAX_FILE_BYTES / 1000)} KB.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <input
            ref={inputRef}
            id="post-import-files"
            type="file"
            multiple
            accept=".txt,.md,.markdown,text/plain,text/markdown"
            onChange={(event) => handleFiles(event.target.files)}
            className="sr-only"
          />
          <label htmlFor="post-import-files" className="btn-primary cursor-pointer">
            <FileText className="h-4 w-4" aria-hidden="true" /> Choose files
          </label>
          <input
            ref={(element) => {
              folderRef.current = element;
              // Non-standard attributes that turn this input into a folder picker.
              if (element) {
                element.setAttribute("webkitdirectory", "");
                element.setAttribute("directory", "");
              }
            }}
            id="post-import-folder"
            type="file"
            multiple
            onChange={(event) => handleFiles(event.target.files)}
            className="sr-only"
          />
          <label htmlFor="post-import-folder" className="btn-secondary cursor-pointer">
            <FolderOpen className="h-4 w-4" aria-hidden="true" /> Choose folder
          </label>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-[12px] leading-6 text-slate-500">
        <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          How each file becomes a post
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>The title comes from the first line that starts with #, or from the file name.</li>
          <li>The slug comes from the title. The same slug gets -2, -3 and so on.</li>
          <li>The excerpt comes from the first lines of text.</li>
          <li>
            Optional: start a file with a small header for title, slug, excerpt, tags and author.
            Example:
            <code className="mt-1 block rounded-lg bg-slate-50 p-2 font-mono text-[11px] whitespace-pre-wrap text-slate-600">{`---\ntitle: My guide\ntags: images, tools\n---`}</code>
          </li>
          <li>Posts start as drafts unless you pick “Publish at once”.</li>
        </ul>
      </div>

      {error && <ErrorNote message={error} />}

      {skipped.length > 0 && <SkippedList skipped={skipped} />}

      {items.length > 0 && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
            <div>
              <p className="text-[13px] font-semibold text-slate-900">
                {items.length} {items.length === 1 ? "file" : "files"} ready
              </p>
              <p className="text-[11px] text-slate-500">
                {chosen.length} selected to import. Remove any file you do not want.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDropped(allChosen ? new Set(items.map((item) => item.key)) : new Set())}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              {allChosen ? "Select none" : "Select all"}
            </button>
          </div>

          <ul className="divide-y divide-slate-100">
            {items.map((item) => {
              const off = dropped.has(item.key);
              return (
                <li
                  key={item.key}
                  className={`flex items-start gap-3 px-4 py-3 ${off ? "opacity-45" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={!off}
                    onChange={() => toggleDropped(item.key)}
                    aria-label={`Import ${item.post.name}`}
                    className="mt-1 h-4 w-4 accent-brand-600"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] text-slate-400">{item.path}</p>
                    <p className="mt-0.5 truncate text-[13.5px] font-medium text-slate-900">
                      {item.post.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      /blog/{item.post.slug} · {item.post.words} words
                      {item.post.tags.length > 0 && ` · ${item.post.tags.join(", ")}`}
                    </p>
                    {item.post.excerpt && (
                      <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-slate-500">
                        {item.post.excerpt}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.key)}
                    aria-label={`Remove ${item.post.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-slate-700">
              <input
                type="checkbox"
                checked={published}
                onChange={(event) => setPublished(event.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              Publish at once (leave off to save as drafts)
            </label>
            <button
              type="button"
              onClick={runImport}
              disabled={importing || chosen.length === 0}
              className="btn-primary"
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              {importing
                ? "Importing…"
                : `Import ${chosen.length} ${chosen.length === 1 ? "post" : "posts"}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SkippedList({ skipped }: { skipped: SkippedPostFile[] }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-900">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Skipped files
      </p>
      <ul className="mt-2 space-y-1 text-[12px] leading-5 text-amber-900">
        {skipped.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <span className="font-medium">{item.name}</span>: {item.reason}
          </li>
        ))}
      </ul>
    </div>
  );
}
