"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, FileText, Loader2, Merge, Scissors, Trash2, Upload } from "lucide-react";
import { moveItem } from "@/lib/imagePdf";
import { formatPageRanges, parsePageRanges } from "@/lib/pdfPages";
import { DownloadLink, ErrorNote, Hint, Input, Segmented, ToolPanel } from "./ui";
import { formatBytes } from "./ImageTools";

function isPdf(file: File) {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function describePdfError(name: string, caught: unknown): string {
  const message = (caught as Error)?.message ?? "";
  if (/encrypt|password/i.test(message)) return `${name} is locked with a password. Remove the password first.`;
  return `${name} is not a valid PDF file.`;
}

/** The bytes from pdf-lib are copied into a plain view the Blob type accepts. */
function pdfBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy], { type: "application/pdf" });
}

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function PdfDrop({
  label,
  hint,
  multiple,
  ariaLabel,
  onFiles,
}: {
  label: string;
  hint: string;
  multiple?: boolean;
  ariaLabel: string;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label
      className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onFiles([...event.dataTransfer.files]);
      }}
    >
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
        <Upload className="h-5 w-5" />
      </span>
      <span className="mt-3 text-sm font-semibold text-slate-800">{label}</span>
      <span className="mt-1 text-[12px] text-slate-500">{hint}</span>
      <input
        type="file"
        accept="application/pdf,.pdf"
        multiple={multiple}
        className="hidden"
        aria-label={ariaLabel}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          onFiles(files);
        }}
      />
    </label>
  );
}

type MergeItem = { id: string; file: File; pages: number };

function MergePdf() {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [result, setResult] = useState<{ url: string; size: number; pages: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const resultRef = useRef("");

  /* A new file or a new order makes the old PDF out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [items]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  async function addFiles(files: File[]) {
    if (!files.length) return;
    setError("");
    const { PDFDocument } = await import("pdf-lib");
    const next: MergeItem[] = [];
    const notes: string[] = [];

    for (const file of files) {
      if (!isPdf(file)) {
        notes.push(`${file.name} is not a PDF file.`);
        continue;
      }
      try {
        const doc = await PDFDocument.load(await file.arrayBuffer());
        next.push({ id: newId(), file, pages: doc.getPageCount() });
      } catch (caught) {
        notes.push(describePdfError(file.name, caught));
      }
    }

    if (next.length) setItems((previous) => [...previous, ...next]);
    if (notes.length) setError(notes.join(" "));
  }

  function moveFile(from: number, to: number) {
    setItems((previous) => moveItem(previous, from, to));
  }

  async function join() {
    if (!items.length || busy) return;
    setBusy(true);
    setError("");
    try {
      const { PDFDocument } = await import("pdf-lib");
      const out = await PDFDocument.create();
      let pages = 0;

      for (const item of items) {
        const source = await PDFDocument.load(await item.file.arrayBuffer());
        const copied = await out.copyPages(source, source.getPageIndices());
        copied.forEach((page) => out.addPage(page));
        pages += copied.length;
      }

      const blob = pdfBlob(await out.save());
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResult({ url, size: blob.size, pages });
    } catch (caught) {
      setError(`Could not join these files. ${(caught as Error).message || "Try again."}`);
    } finally {
      setBusy(false);
    }
  }

  const totalPages = items.reduce((sum, item) => sum + item.pages, 0);

  return (
    <>
      <PdfDrop
        multiple
        ariaLabel="Choose PDF files"
        label={items.length ? "Add more PDFs" : "Choose PDF files"}
        hint="Pick several at once or drop them here. Nothing is uploaded."
        onFiles={(files) => void addFiles(files)}
      />

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className="mt-5 flex items-center justify-between">
            <p className="text-[12px] font-semibold tracking-wider text-slate-500 uppercase">
              Files to join, in this order
            </p>
            <button
              type="button"
              onClick={() => setItems([])}
              className="text-[12px] font-medium text-slate-500 transition hover:text-rose-600"
            >
              Clear all
            </button>
          </div>

          <ol className="mt-2 grid gap-2" aria-label="Files to join">
            {items.map((item, index) => (
              <li
                key={item.id}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(index));
                  setDragFrom(index);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (dragFrom !== null && dragOver !== index) setDragOver(index);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const raw = event.dataTransfer.getData("text/plain");
                  const parsed = Number.parseInt(raw, 10);
                  const from = Number.isInteger(parsed) ? parsed : dragFrom;
                  if (from !== null) moveFile(from, index);
                  setDragFrom(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragFrom(null);
                  setDragOver(null);
                }}
                className={`flex cursor-grab items-center gap-3 rounded-xl border bg-white p-2 active:cursor-grabbing ${
                  dragOver === index ? "border-brand-400 ring-2 ring-brand-100" : "border-slate-200"
                } ${dragFrom === index ? "opacity-50" : ""}`}
              >
                <span className="w-5 text-center text-[11px] font-semibold text-slate-400">
                  {index + 1}
                </span>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-slate-800">{item.file.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {item.pages} {item.pages === 1 ? "page" : "pages"} · {formatBytes(item.file.size)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${item.file.name} up`}
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => moveFile(index, index - 1)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item.file.name} down`}
                    title="Move down"
                    disabled={index === items.length - 1}
                    onClick={() => moveFile(index, index + 1)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.file.name}`}
                    title="Remove"
                    onClick={() => setItems((previous) => previous.filter((_, place) => place !== index))}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <Hint>Files are joined in this order. Each page keeps its size.</Hint>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void join()} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Merge className="h-4 w-4" />}
              {busy ? "Joining files…" : "Join files"}
            </button>
            {result && (
              <>
                <DownloadLink href={result.url} filename="merged.pdf" label="Download PDF" />
                <span className="text-[12px] text-slate-500">
                  {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.size)}
                </span>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}

function SplitPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [rangeText, setRangeText] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const resultRef = useRef("");

  /* A new page pick makes the old PDF out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [selected, file]);

  useEffect(() => {
    return () => {
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  async function chooseFile(files: File[]) {
    const next = files[0];
    if (!next && !files.length) return;
    if (!next) return;
    setError("");
    setRangeError("");
    if (!isPdf(next)) {
      setError(`${next.name} is not a PDF file. Choose a file that ends in .pdf.`);
      return;
    }
    setLoading(true);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.load(await next.arrayBuffer());
      const count = doc.getPageCount();
      if (!count) {
        setError(`${next.name} has no pages.`);
        return;
      }
      const all = Array.from({ length: count }, (_, index) => index);
      setFile(next);
      setPageCount(count);
      setSelected(all);
      setRangeText(formatPageRanges(all));
    } catch (caught) {
      setError(describePdfError(next.name, caught));
    } finally {
      setLoading(false);
    }
  }

  function applySelection(next: number[]) {
    const sorted = [...new Set(next)].sort((a, b) => a - b);
    setSelected(sorted);
    setRangeText(formatPageRanges(sorted));
    setRangeError("");
  }

  function togglePage(index: number) {
    applySelection(selected.includes(index) ? selected.filter((page) => page !== index) : [...selected, index]);
  }

  function changeRange(text: string) {
    setRangeText(text);
    const parsed = parsePageRanges(text, pageCount);
    if (parsed === null) {
      setRangeError(`Use page numbers from 1 to ${pageCount}, like 1-3, 5.`);
      return;
    }
    setRangeError("");
    setSelected(parsed);
  }

  async function extract() {
    if (!file || !selected.length || busy) return;
    setBusy(true);
    setError("");
    try {
      const { PDFDocument } = await import("pdf-lib");
      const source = await PDFDocument.load(await file.arrayBuffer());
      const out = await PDFDocument.create();
      const copied = await out.copyPages(source, selected);
      copied.forEach((page) => out.addPage(page));
      const blob = pdfBlob(await out.save());
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResult({ url, size: blob.size });
    } catch (caught) {
      setError(`Could not make the PDF. ${(caught as Error).message || "Try again."}`);
    } finally {
      setBusy(false);
    }
  }

  const fileStem = file ? file.name.replace(/\.pdf$/i, "") : "split";

  return (
    <>
      <PdfDrop
        ariaLabel="Choose a PDF"
        label={file ? "Choose another PDF" : "Choose a PDF"}
        hint="Pick a file or drop it here. Pages can be ticked or typed as a range."
        onFiles={(files) => void chooseFile(files)}
      />

      {loading && (
        <p className="mt-4 flex items-center gap-2 text-[12px] text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Reading the file…
        </p>
      )}

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      {file && pageCount > 0 && (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-slate-800">{file.name}</p>
                <p className="text-[11px] text-slate-500">
                  {pageCount} {pageCount === 1 ? "page" : "pages"} · {formatBytes(file.size)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[12px]">
              <button
                type="button"
                onClick={() => applySelection(Array.from({ length: pageCount }, (_, index) => index))}
                className="font-medium text-slate-500 transition hover:text-brand-600"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => applySelection([])}
                className="font-medium text-slate-500 transition hover:text-rose-600"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="mt-4">
            <Input
              label="Pages to keep"
              aria-label="Pages to keep"
              value={rangeText}
              onChange={(event) => changeRange(event.target.value)}
              placeholder="1-3, 5"
              hint={`Use page numbers or ranges, from 1 to ${pageCount}. Example: 1-3, 5, 8-10.`}
            />
            {rangeError && (
              <div className="mt-2">
                <ErrorNote message={rangeError} />
              </div>
            )}
          </div>

          <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-2" aria-label="Page picker">
            {Array.from({ length: pageCount }, (_, index) => {
              const on = selected.includes(index);
              return (
                <label
                  key={index}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center text-[12px] transition ${
                    on
                      ? "border-brand-300 bg-brand-50 text-brand-800"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => togglePage(index)}
                    className="accent-brand-600"
                    aria-label={`Page ${index + 1}`}
                  />
                  <span className="font-medium">Page {index + 1}</span>
                </label>
              );
            })}
          </div>

          <Hint>The chosen pages go into one new PDF, in page order.</Hint>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void extract()}
              disabled={busy || selected.length === 0}
              className="btn-primary"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
              {busy ? "Making the file…" : "Extract pages"}
            </button>
            {result && (
              <>
                <DownloadLink
                  href={result.url}
                  filename={`${fileStem}-pages.pdf`}
                  label="Download PDF"
                />
                <span className="text-[12px] text-slate-500">
                  {selected.length} of {pageCount} {pageCount === 1 ? "page" : "pages"} ·{" "}
                  {formatBytes(result.size)}
                </span>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}

export function PdfMergeSplit() {
  const [mode, setMode] = useState<"merge" | "split">("merge");

  return (
    <ToolPanel>
      <div className="mb-5">
        <Segmented
          options={[
            { value: "merge", label: "Join files" },
            { value: "split", label: "Pull out pages" },
          ]}
          value={mode}
          onChange={(value) => setMode(value as "merge" | "split")}
        />
      </div>
      {mode === "merge" ? <MergePdf /> : <SplitPdf />}
    </ToolPanel>
  );
}

export default PdfMergeSplit;
