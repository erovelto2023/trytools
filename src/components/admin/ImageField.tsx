"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Loader2, Upload, X } from "lucide-react";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/avif";
const ALLOWED = new Set(ACCEPT.split(","));
const MAX_BYTES = 6 * 1024 * 1024;

export default function ImageField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File | null | undefined) {
    if (!file) return;

    const type = file.type.toLowerCase() === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();
    if (!ALLOWED.has(type)) {
      setError("Use a PNG, JPEG, WebP, GIF or AVIF image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Images must be 6 MB or smaller.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/pages/images", { method: "POST", body });
      const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "Could not upload the image.");
        return;
      }
      onChange(data.url);
    } catch {
      setError("Network error while uploading.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      <span className="label">{label}</span>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void upload(event.dataTransfer.files?.[0]);
        }}
        className={`flex flex-wrap items-center gap-2 rounded-xl border p-2 transition ${
          dragging ? "border-brand-400 bg-brand-50/50" : "border-slate-200 bg-white"
        }`}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt=""
            className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
          />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
            <ImageIcon className="h-4 w-4" />
          </span>
        )}

        <input
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setError("");
          }}
          placeholder="Upload an image, or paste a URL"
          className="field min-w-0 flex-1"
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-[12px] font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {uploading ? "Uploading…" : "Upload"}
        </button>

        {value && (
          <button
            type="button"
            aria-label="Remove image"
            title="Remove image"
            onClick={() => onChange("")}
            className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(event) => void upload(event.target.files?.[0])}
        />
      </div>

      {error ? (
        <p className="mt-1.5 text-[11px] text-rose-600">{error}</p>
      ) : (
        hint && <p className="mt-1.5 text-[11px] text-slate-400">{hint}</p>
      )}
    </div>
  );
}
