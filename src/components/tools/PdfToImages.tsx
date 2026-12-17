"use client";

import { useEffect, useRef, useState } from "react";
import { FileImage, FileText, Loader2, Upload } from "lucide-react";
import {
  PDF_DPI_OPTIONS,
  pageImageName,
  pdfPagePixels,
  type PdfDpi,
  type PdfImageFormat,
} from "@/lib/pdfImage";
import { DownloadLink, ErrorNote, Hint, Select, ToolPanel } from "./ui";
import { formatBytes } from "./ImageTools";

type PageResult = {
  page: number;
  name: string;
  url: string;
  width: number;
  height: number;
  size: number;
  blob: Blob;
};

function isPdf(file: File) {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function describePdfError(caught: unknown): string {
  const error = caught as { name?: string; message?: string };
  const text = `${error?.name ?? ""} ${error?.message ?? ""}`;
  if (/password/i.test(text)) {
    return "This PDF is locked with a password. Remove the password first, then try again.";
  }
  if (/invalid pdf|missing pdf|no pdf|structure|format/i.test(text)) {
    return "This file is not a valid PDF.";
  }
  return error?.message ? `Could not read this PDF: ${error.message}` : "Could not read this PDF.";
}

/** pdf.js runs its work in a worker file served from the site root. */
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}

export function PdfToImages() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [format, setFormat] = useState<PdfImageFormat>("png");
  const [dpi, setDpi] = useState<PdfDpi>(150);
  const [quality, setQuality] = useState(90);
  const [results, setResults] = useState<PageResult[]>([]);
  const [zipUrl, setZipUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState("");

  const runRef = useRef(0);
  const resultsRef = useRef<PageResult[]>([]);
  resultsRef.current = results;
  const zipRef = useRef("");

  function releaseResults() {
    resultsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    resultsRef.current = [];
    if (zipRef.current) {
      URL.revokeObjectURL(zipRef.current);
      zipRef.current = "";
    }
    setResults([]);
    setZipUrl("");
  }

  /* A new file or a new setting makes the old images out of date. */
  useEffect(() => {
    if (!resultsRef.current.length && !zipRef.current) return;
    resultsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    resultsRef.current = [];
    if (zipRef.current) {
      URL.revokeObjectURL(zipRef.current);
      zipRef.current = "";
    }
    setResults([]);
    setZipUrl("");
  }, [file, format, dpi, quality]);

  useEffect(() => {
    return () => {
      runRef.current += 1;
      resultsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
      if (zipRef.current) URL.revokeObjectURL(zipRef.current);
    };
  }, []);

  async function chooseFile(files: File[]) {
    const next = files[0];
    if (!next && !files.length) return;
    if (!next) return;
    setError("");
    if (!isPdf(next)) {
      setError(`${next.name} is not a PDF file. Choose a file that ends in .pdf.`);
      return;
    }
    setLoading(true);
    try {
      const pdfjs = await loadPdfjs();
      const task = pdfjs.getDocument({ data: await next.arrayBuffer() });
      const doc = await task.promise;
      const count = doc.numPages;
      await task.destroy();
      if (!count) {
        setError("This PDF has no pages.");
        return;
      }
      setFile(next);
      setPageCount(count);
      setProgress({ done: 0, total: 0 });
    } catch (caught) {
      setError(describePdfError(caught));
    } finally {
      setLoading(false);
    }
  }

  async function convert() {
    if (!file || busy) return;
    const stem = file.name.replace(/\.pdf$/i, "") || "document";
    const run = runRef.current + 1;
    runRef.current = run;
    releaseResults();
    setError("");
    setBusy(true);
    setProgress({ done: 0, total: pageCount });

    try {
      const pdfjs = await loadPdfjs();
      const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
      const doc = await task.promise;
      const total = doc.numPages;
      setProgress({ done: 0, total });

      for (let number = 1; number <= total; number += 1) {
        if (runRef.current !== run) break;
        const page = await doc.getPage(number);
        const base = page.getViewport({ scale: 1 });
        const pixels = pdfPagePixels(base.width, base.height, dpi);
        const viewport = page.getViewport({ scale: dpi / 72 });

        const canvas = document.createElement("canvas");
        canvas.width = pixels.width;
        canvas.height = pixels.height;
        await page.render({ canvas, viewport }).promise;

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(
            resolve,
            format === "png" ? "image/png" : "image/jpeg",
            format === "png" ? undefined : quality / 100
          )
        );
        if (!blob) throw new Error(`Could not save page ${number}.`);

        const item: PageResult = {
          page: number,
          name: pageImageName(stem, number, total, format),
          url: URL.createObjectURL(blob),
          width: pixels.width,
          height: pixels.height,
          size: blob.size,
          blob,
        };
        if (runRef.current !== run) {
          URL.revokeObjectURL(item.url);
          break;
        }
        resultsRef.current = [...resultsRef.current, item];
        setResults(resultsRef.current);
        setProgress({ done: number, total });
        page.cleanup();
      }

      await task.destroy();
    } catch (caught) {
      if (runRef.current === run) setError(describePdfError(caught));
    } finally {
      if (runRef.current === run) setBusy(false);
    }
  }

  async function downloadZip() {
    if (!results.length || zipBusy) return;
    setZipBusy(true);
    setError("");
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      results.forEach((item) => zip.file(item.name, item.blob));
      const blob = await zip.generateAsync({ type: "blob" });
      if (zipRef.current) URL.revokeObjectURL(zipRef.current);
      zipRef.current = URL.createObjectURL(blob);
      setZipUrl(zipRef.current);
    } catch {
      setError("Could not make the ZIP file. Try again.");
    } finally {
      setZipBusy(false);
    }
  }

  const stem = file ? file.name.replace(/\.pdf$/i, "") || "document" : "document";
  const zipName = `${stem}-images.zip`;

  return (
    <ToolPanel>
      <label
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void chooseFile([...event.dataTransfer.files]);
        }}
      >
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          <Upload className="h-5 w-5" />
        </span>
        <span className="mt-3 text-sm font-semibold text-slate-800">
          {file ? "Choose another PDF" : "Choose a PDF"}
        </span>
        <span className="mt-1 text-[12px] text-slate-500">
          Pick a PDF or drop it here. Nothing is uploaded.
        </span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          aria-label="Choose a PDF"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            void chooseFile(files);
          }}
        />
      </label>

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
            <button
              type="button"
              onClick={() => {
                runRef.current += 1;
                setFile(null);
                setPageCount(0);
                setProgress({ done: 0, total: 0 });
                setBusy(false);
              }}
              className="text-[12px] font-medium text-slate-500 transition hover:text-rose-600"
            >
              Remove file
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Select
              label="Image format"
              value={format}
              onChange={(event) => setFormat(event.target.value as PdfImageFormat)}
              options={[
                { value: "png", label: "PNG — sharp text, larger files" },
                { value: "jpg", label: "JPG — smaller files" },
              ]}
            />
            <Select
              label="Resolution"
              value={String(dpi)}
              onChange={(event) => setDpi(Number(event.target.value) as PdfDpi)}
              options={PDF_DPI_OPTIONS.map((item) => ({ value: String(item.id), label: item.label }))}
            />
          </div>

          {format === "jpg" && (
            <div className="mt-4">
              <label className="label" htmlFor="pdf-jpg-quality">
                JPG quality — {quality}%
              </label>
              <input
                id="pdf-jpg-quality"
                type="range"
                min={50}
                max={100}
                value={quality}
                onChange={(event) => setQuality(Number(event.target.value))}
                className="mt-2 w-full accent-brand-600"
              />
            </div>
          )}

          <Hint>
            Each page becomes its own image. 300 dpi takes more time and memory on long files.
          </Hint>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void convert()} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileImage className="h-4 w-4" />}
              {busy
                ? progress.total
                  ? `Saving page ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…`
                  : "Starting…"
                : "Convert pages"}
            </button>
            {results.length > 0 && (
              <>
                <button type="button" onClick={() => void downloadZip()} disabled={zipBusy} className="btn-secondary">
                  {zipBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {zipBusy ? "Making the ZIP…" : "Download all (.zip)"}
                </button>
                {zipUrl && <DownloadLink href={zipUrl} filename={zipName} label="Download ZIP" />}
              </>
            )}
          </div>

          {results.length > 0 && (
            <>
              <div className="mt-5 flex items-center justify-between">
                <p className="text-[12px] font-semibold tracking-wider text-slate-500 uppercase">
                  Images · {results.length} of {pageCount}
                </p>
              </div>
              <ol className="mt-2 grid gap-2" aria-label="Page images">
                {results.map((item) => (
                  <li
                    key={item.page}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={`Page ${item.page}`}
                      className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 bg-white object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-slate-800">
                        Page {item.page}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.width} × {item.height} px · {formatBytes(item.size)}
                      </p>
                    </div>
                    <a
                      href={item.url}
                      download={item.name}
                      className="btn-secondary shrink-0 !px-2.5 !py-1.5 text-[11.5px]"
                    >
                      Download
                    </a>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </ToolPanel>
  );
}

export default PdfToImages;
