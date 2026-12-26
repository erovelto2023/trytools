"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Image as ImageIcon, Loader2, Plus, Upload, X } from "lucide-react";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/avif";
const ALLOWED = new Set(ACCEPT.split(","));
const MAX_BYTES = 6 * 1024 * 1024;

/** Gallery / preview image list with upload, URL add, drag-and-drop and button reordering. */
export default function ImageListEditor({
  label,
  hint,
  images,
  onChange,
  max = 12,
}: {
  label: string;
  hint?: string;
  images: string[];
  onChange: (next: string[]) => void;
  max?: number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [error, setError] = useState("");

  function move(from: number, to: number) {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  async function uploadFiles(files: FileList | null) {
    if (!files || !files.length) return;
    setError("");
    setUploading(true);
    const next = [...images];
    for (const file of Array.from(files)) {
      if (next.length >= max) {
        setError(`You can add up to ${max} images.`);
        break;
      }
      const type = file.type.toLowerCase() === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();
      if (!ALLOWED.has(type)) {
        setError(`"${file.name}" is not a supported image. Use PNG, JPEG, WebP, GIF or AVIF.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" is larger than 6 MB.`);
        continue;
      }
      try {
        const body = new FormData();
        body.append("file", file);
        const response = await fetch("/api/admin/pages/images", { method: "POST", body });
        const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!response.ok || !data.url) {
          setError(data.error || `Could not upload "${file.name}".`);
          continue;
        }
        next.push(data.url);
      } catch {
        setError("Network error while uploading.");
      }
    }
    onChange(next);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  function addUrl() {
    const clean = url.trim();
    if (!clean) return;
    if (!/^(\/|https?:\/\/)/i.test(clean)) {
      setError("Enter a full image URL (https://…) or a site path (/api/…).");
      return;
    }
    if (images.includes(clean)) {
      setError("That image is already in the list.");
      return;
    }
    if (images.length >= max) {
      setError(`You can add up to ${max} images.`);
      return;
    }
    setError("");
    onChange([...images, clean]);
    setUrl("");
  }

  return (
    <div>
      <span className="label">{label}</span>
      <div
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files")) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          if (event.dataTransfer.files?.length) {
            event.preventDefault();
            setDragging(false);
            void uploadFiles(event.dataTransfer.files);
          }
        }}
        className={`rounded-2xl border border-dashed p-3 transition ${dragging ? "border-brand-400 bg-brand-50/50" : "border-slate-300"}`}
      >
        {images.length > 0 ? (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {images.map((src, index) => (
              <li
                key={`${src}-${index}`}
                draggable
                onDragStart={(event) => {
                  setDragIndex(index);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(index));
                }}
                onDragOver={(event) => {
                  if (dragIndex !== null) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (dragIndex === null) return;
                  event.preventDefault();
                  event.stopPropagation();
                  move(dragIndex, index);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`group relative overflow-hidden rounded-xl border bg-white ${dragIndex === index ? "border-brand-400 opacity-60" : "border-slate-200"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Image ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
                <span className="absolute top-1.5 left-1.5 grid h-5 w-5 cursor-grab place-items-center rounded-md bg-slate-900/70 text-white" title="Drag to reorder">
                  <GripVertical className="h-3 w-3" />
                </span>
                {index === 0 && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-semibold text-white">First</span>}
                <div className="absolute top-1.5 right-1.5 flex gap-1">
                  <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0} aria-label="Move image earlier" className="grid h-6 w-6 place-items-center rounded-md bg-white/90 text-slate-700 shadow disabled:opacity-40">
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button type="button" onClick={() => move(index, index + 1)} disabled={index === images.length - 1} aria-label="Move image later" className="grid h-6 w-6 place-items-center rounded-md bg-white/90 text-slate-700 shadow disabled:opacity-40">
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button type="button" onClick={() => onChange(images.filter((_, i) => i !== index))} aria-label="Remove image" className="grid h-6 w-6 place-items-center rounded-md bg-white/90 text-rose-600 shadow">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center justify-center gap-2 py-4 text-[12px] text-slate-500">
            <ImageIcon className="h-4 w-4" /> No images yet. Drop images here or use the buttons below.
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-[12px] font-medium text-white transition hover:bg-slate-800 disabled:opacity-60">
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {uploading ? "Uploading…" : "Upload images"}
          </button>
          <div className="flex min-w-0 flex-1 basis-52 items-center gap-1.5">
            <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="…or paste an image URL" className="field !py-2 min-w-0 flex-1 text-[12px]" aria-label={`${label} image URL`} />
            <button type="button" onClick={addUrl} disabled={!url.trim()} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <input ref={fileRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={(event) => void uploadFiles(event.target.files)} />
        </div>
      </div>
      {error ? <p className="mt-1.5 text-[11px] text-rose-500">{error}</p> : hint ? <p className="mt-1.5 text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  );
}
