"use client";

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Loader2, Upload } from "lucide-react";
import { CopyButton, DownloadLink, ErrorNote, Hint, Input, TextArea, ToolPanel } from "./ui";

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

async function loadBitmap(file: File) {
  if ("createImageBitmap" in window) {
    return createImageBitmap(file);
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function outputType(file: File) {
  return file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
}

function outputExtension(file: File) {
  return file.type === "image/jpeg" ? "jpg" : "webp";
}

export function ImageCompressor() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [originalSize, setOriginalSize] = useState(0);
  const [quality, setQuality] = useState(75);
  const [maxWidth, setMaxWidth] = useState(1920);
  const [result, setResult] = useState<{ url: string; size: number; width: number; height: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const resultUrl = useRef("");

  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setOriginalSize(file.size);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      setBusy(true);
      setError("");
      try {
        const bitmap = await loadBitmap(file);
        const width = "width" in bitmap ? bitmap.width : 0;
        const height = "height" in bitmap ? bitmap.height : 0;
        if (!width || !height) throw new Error("Could not read this image.");

        const scale = Math.min(1, maxWidth / width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is not available in this browser.");
        context.drawImage(bitmap as CanvasImageSource, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, outputType(file), quality / 100)
        );
        if (!blob) throw new Error("Compression failed. Try another image.");

        if (cancelled) return;
        if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
        const url = URL.createObjectURL(blob);
        resultUrl.current = url;
        setResult({ url, size: blob.size, width: canvas.width, height: canvas.height });
      } catch (caught) {
        if (!cancelled) setError((caught as Error).message || "Something went wrong while compressing.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file, quality, maxWidth]);

  useEffect(() => {
    return () => {
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    };
  }, []);

  const saving = result && originalSize ? Math.max(0, Math.round((1 - result.size / originalSize) * 100)) : 0;

  return (
    <ToolPanel>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center transition hover:border-brand-300 hover:bg-brand-50/40">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          <Upload className="h-5 w-5" />
        </span>
        <span className="mt-3 text-sm font-semibold text-slate-800">Choose an image</span>
        <span className="mt-1 text-[12px] text-slate-500">JPG, PNG or WebP — processed locally, never uploaded</span>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            setResult(null);
            setFile(event.target.files?.[0] ?? null);
          }}
        />
      </label>

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      {file && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Quality — {quality}%</label>
              <input
                type="range"
                min={20}
                max={95}
                value={quality}
                onChange={(event) => setQuality(Number(event.target.value))}
                className="mt-2 w-full accent-brand-600"
              />
            </div>
            <Input
              label="Max width (px)"
              type="number"
              min={100}
              max={8000}
              value={maxWidth}
              onChange={(event) => setMaxWidth(Number(event.target.value) || 1920)}
            />
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                <span>Original</span>
                <span>{formatBytes(originalSize)}</span>
              </div>
              {preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Original preview" className="h-48 w-full object-contain" />
              )}
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                <span>Compressed</span>
                <span>{result ? formatBytes(result.size) : "…"}</span>
              </div>
              <div className="relative grid h-48 place-items-center">
                {busy && <Loader2 className="h-6 w-6 animate-spin text-brand-500" />}
                {result && !busy && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={result.url} alt="Compressed preview" className="h-full w-full object-contain" />
                )}
              </div>
            </div>
          </div>

          {result && (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-[13px] text-slate-600">
                <span className="font-semibold text-emerald-600">{saving}% smaller</span> ·{" "}
                {result.width}×{result.height}px
              </p>
              <DownloadLink
                href={result.url}
                filename={`compressed-${file.name.replace(/\.[^.]+$/, "")}.${outputExtension(file)}`}
                label="Download image"
              />
            </div>
          )}

          {file.type === "image/png" && (
            <Hint>PNG images are exported as WebP so transparency is preserved at a much smaller size.</Hint>
          )}
        </>
      )}
    </ToolPanel>
  );
}

export function ImageResizer() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [lockAspect, setLockAspect] = useState(true);
  const [result, setResult] = useState<{ url: string; width: number; height: number; size: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function resize() {
    if (!file) return;
    setError("");
    try {
      const bitmap = await loadBitmap(file);
      const sourceWidth = "width" in bitmap ? bitmap.width : natural.width;
      const sourceHeight = "height" in bitmap ? bitmap.height : natural.height;

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is not available in this browser.");
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap as CanvasImageSource, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, outputType(file), 0.92)
      );
      if (!blob) throw new Error("Could not resize this image.");
      setResult({ url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height, size: blob.size });
    } catch (caught) {
      setError((caught as Error).message || "Resizing failed.");
    }
  }

  return (
    <ToolPanel>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          <ImageIcon className="h-5 w-5" />
        </span>
        <span className="mt-3 text-sm font-semibold text-slate-800">Choose an image to resize</span>
        <span className="mt-1 text-[12px] text-slate-500">Stays on your device</span>
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            setResult(null);
            setFile(event.target.files?.[0] ?? null);
          }}
        />
      </label>

      {file && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Input
              label="Width (px)"
              type="number"
              min={1}
              value={width}
              onChange={(event) => {
                const next = Number(event.target.value) || 0;
                setWidth(next);
                if (lockAspect && natural.width) {
                  setHeight(Math.round((next * natural.height) / natural.width));
                }
              }}
            />
            <Input
              label="Height (px)"
              type="number"
              min={1}
              value={height}
              onChange={(event) => {
                const next = Number(event.target.value) || 0;
                setHeight(next);
                if (lockAspect && natural.height) {
                  setWidth(Math.round((next * natural.width) / natural.height));
                }
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => setLockAspect(!lockAspect)}
            className={`mt-3 rounded-full border px-3 py-1.5 text-[12px] font-medium ${
              lockAspect ? "border-brand-200 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-500"
            }`}
          >
            {lockAspect ? "Aspect ratio locked" : "Aspect ratio unlocked"}
          </button>

          {preview && (
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Preview"
                className="mx-auto max-h-64 w-auto object-contain"
                onLoad={(event) => {
                  const image = event.currentTarget;
                  setNatural({ width: image.naturalWidth, height: image.naturalHeight });
                  setWidth(image.naturalWidth);
                  setHeight(image.naturalHeight);
                }}
              />
            </div>
          )}

          {error && (
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={resize} className="btn-primary">
              Resize image
            </button>
            {result && (
              <DownloadLink
                href={result.url}
                filename={`resized-${file.name.replace(/\.[^.]+$/, "")}.${outputExtension(file)}`}
              />
            )}
            {result && (
              <span className="text-[12px] text-slate-500">
                {result.width}×{result.height}px · {formatBytes(result.size)}
              </span>
            )}
          </div>
        </>
      )}
    </ToolPanel>
  );
}

export function ImageToBase64() {
  const [dataUrl, setDataUrl] = useState("");
  const [name, setName] = useState("");
  const [size, setSize] = useState(0);
  const [error, setError] = useState("");

  function handleFile(file: File | null) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError("Please choose an image under 4 MB — large data URLs are impractical to paste.");
      return;
    }
    setError("");
    setName(file.name);
    setSize(file.size);
    const reader = new FileReader();
    reader.onload = () => setDataUrl(String(reader.result));
    reader.readAsDataURL(file);
  }

  return (
    <ToolPanel>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          <Upload className="h-5 w-5" />
        </span>
        <span className="mt-3 text-sm font-semibold text-slate-800">Choose an image</span>
        <span className="mt-1 text-[12px] text-slate-500">Icons and logos up to 4 MB work best</span>
        <input type="file" accept="image/*" className="hidden" onChange={(event) => handleFile(event.target.files?.[0] ?? null)} />
      </label>

      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      {dataUrl && (
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] text-slate-500">
              {name} · {formatBytes(size)}
            </p>
            <CopyButton value={dataUrl} label="Copy data URL" />
          </div>
          <TextArea className="mt-2" rows={9} mono readOnly value={dataUrl} />
          <Hint>Use this inside CSS as background-image: url(&quot;…&quot;).</Hint>
        </div>
      )}
    </ToolPanel>
  );
}

export { formatBytes };
