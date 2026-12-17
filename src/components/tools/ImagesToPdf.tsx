"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, FileImage, Loader2, Trash2, Upload } from "lucide-react";
import {
  IMAGE_PDF_PAGES,
  PT_PER_MM,
  fitImageOnPage,
  imagePdfPageSize,
  moveItem,
  type ImagePdfPageId,
} from "@/lib/imagePdf";
import { DownloadLink, ErrorNote, Hint, Input, Select, ToolPanel } from "./ui";
import { formatBytes } from "./ImageTools";

type Item = {
  id: string;
  file: File;
  /** Object URL of the picture, for the row preview. */
  url: string;
  width: number;
  height: number;
};

const ACCEPTED = ["image/jpeg", "image/png"];

function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read this image."));
    };
    image.src = url;
  });
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read one of the images."));
    reader.readAsDataURL(file);
  });
}

export function ImagesToPdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [pageId, setPageId] = useState<ImagePdfPageId>("a4-portrait");
  const [margin, setMargin] = useState(0);
  const [result, setResult] = useState<{ url: string; size: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const resultRef = useRef("");
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = items;

  /* A new page or a new setting makes the old PDF out of date. */
  useEffect(() => {
    if (!resultRef.current) return;
    URL.revokeObjectURL(resultRef.current);
    resultRef.current = "";
    setResult(null);
  }, [items, pageId, margin]);

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    };
  }, []);

  async function addFiles(files: File[]) {
    if (!files.length) return;
    setError("");
    const next: Item[] = [];
    const skipped: string[] = [];

    for (const file of files) {
      if (!ACCEPTED.includes(file.type)) {
        skipped.push(file.name);
        continue;
      }
      try {
        const { width, height } = await readImageSize(file);
        if (!width || !height) throw new Error("empty");
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          url: URL.createObjectURL(file),
          width,
          height,
        });
      } catch {
        skipped.push(file.name);
      }
    }

    if (next.length) setItems((previous) => [...previous, ...next]);
    if (skipped.length) {
      setError(`Only JPG and PNG files work here. Skipped: ${skipped.join(", ")}.`);
    }
  }

  function removeItem(index: number) {
    const target = items[index];
    if (target) URL.revokeObjectURL(target.url);
    setItems((previous) => previous.filter((_, position) => position !== index));
  }

  function movePage(from: number, to: number) {
    setItems((previous) => moveItem(previous, from, to));
  }

  async function combine() {
    if (!items.length || busy) return;
    setBusy(true);
    setError("");
    try {
      const { jsPDF } = await import("jspdf");
      const marginPt = Math.max(0, Math.min(40, margin || 0)) * PT_PER_MM;
      let doc: InstanceType<typeof jsPDF> | null = null;

      for (const item of items) {
        const size = imagePdfPageSize(pageId, item.width, item.height);
        const orientation: "landscape" | "portrait" = size.width >= size.height ? "landscape" : "portrait";
        const format: [number, number] = [size.width, size.height];
        if (!doc) {
          doc = new jsPDF({ unit: "pt", format, orientation, compress: true });
        } else {
          doc.addPage(format, orientation);
        }

        const dataUrl = await readDataUrl(item.file);
        const place = fitImageOnPage(size.width, size.height, item.width, item.height, marginPt);
        doc.addImage(
          dataUrl,
          item.file.type === "image/png" ? "PNG" : "JPEG",
          place.x,
          place.y,
          place.w,
          place.h,
          undefined,
          "FAST"
        );
      }

      if (!doc) return;
      const blob = doc.output("blob");
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResult({ url, size: blob.size });
    } catch (caught) {
      setError((caught as Error).message || "Could not make the PDF. Try fewer or smaller images.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolPanel>
      <label
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void addFiles([...event.dataTransfer.files]);
        }}
      >
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          <Upload className="h-5 w-5" />
        </span>
        <span className="mt-3 text-sm font-semibold text-slate-800">
          {items.length ? "Add more images" : "Choose JPG or PNG images"}
        </span>
        <span className="mt-1 text-[12px] text-slate-500">
          Pick several at once or drop them here. Nothing is uploaded.
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,.jpg,.jpeg,.png"
          multiple
          className="hidden"
          aria-label="Choose images"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            void addFiles(files);
          }}
        />
      </label>

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className="mt-5 flex items-center justify-between">
            <p className="text-[12px] font-semibold tracking-wider text-slate-500 uppercase">
              Pages in the PDF
            </p>
            <button
              type="button"
              onClick={() => {
                items.forEach((item) => URL.revokeObjectURL(item.url));
                setItems([]);
              }}
              className="text-[12px] font-medium text-slate-500 transition hover:text-rose-600"
            >
              Clear all
            </button>
          </div>

          <ol className="mt-2 grid gap-2" aria-label="Pages in the PDF">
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
                  /* Read the start place from the drag itself: the state may not
                     have updated yet when the drop lands. */
                  const raw = event.dataTransfer.getData("text/plain");
                  const parsed = Number.parseInt(raw, 10);
                  const from = Number.isInteger(parsed) ? parsed : dragFrom;
                  if (from !== null) movePage(from, index);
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
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt=""
                  className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-slate-800">{item.file.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {item.width} × {item.height} px · {formatBytes(item.file.size)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${item.file.name} up`}
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => movePage(index, index - 1)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item.file.name} down`}
                    title="Move down"
                    disabled={index === items.length - 1}
                    onClick={() => movePage(index, index + 1)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-brand-300 hover:text-brand-600 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.file.name}`}
                    title="Remove"
                    onClick={() => removeItem(index)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_170px]">
            <Select
              label="Page size"
              value={pageId}
              onChange={(event) => setPageId(event.target.value as ImagePdfPageId)}
              options={IMAGE_PDF_PAGES.map((page) => ({ value: page.id, label: page.label }))}
            />
            <Input
              label="Margin (mm)"
              type="number"
              min={0}
              max={40}
              value={margin}
              onChange={(event) => setMargin(Math.max(0, Number(event.target.value) || 0))}
            />
          </div>
          <Hint>
            Each picture is centred on its own page and keeps its shape. Transparent PNG areas print
            white.
          </Hint>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void combine()} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileImage className="h-4 w-4" />}
              {busy ? "Making the file…" : "Combine images"}
            </button>
            {result && (
              <>
                <DownloadLink href={result.url} filename="images-to-pdf.pdf" label="Download PDF" />
                <span className="text-[12px] text-slate-500">
                  {items.length} {items.length === 1 ? "page" : "pages"} · {formatBytes(result.size)}
                </span>
              </>
            )}
          </div>
        </>
      )}
    </ToolPanel>
  );
}

export default ImagesToPdf;
