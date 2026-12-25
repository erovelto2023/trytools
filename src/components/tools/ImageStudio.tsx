"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { CopyButton, DownloadLink, ErrorNote, Hint, Input, Segmented, Select, TextArea, Toggle, ToolPanel } from "./ui";
import {
  FAVICON_SIZES,
  PROFILE_SIZES,
  buildIco,
  contrastText,
  cornerColor,
  initialsFromName,
  removeBackgroundPixels,
  rgbToHex,
} from "@/lib/image-studio";

const CHECKERBOARD =
  "conic-gradient(#e2e8f0 90deg, #ffffff 90deg 180deg, #e2e8f0 180deg 270deg, #ffffff 270deg)";

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "image";
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read this image."));
    image.src = src;
  });
}

async function readUpload(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

type IconShape = "circle" | "rounded" | "square";

function traceRounded(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function traceShape(context: CanvasRenderingContext2D, size: number, shape: IconShape) {
  if (shape === "circle") {
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.closePath();
  } else if (shape === "rounded") {
    traceRounded(context, 0, 0, size, size, size * 0.22);
  } else {
    context.beginPath();
    context.rect(0, 0, size, size);
  }
}

function UploadCard({
  label,
  detail,
  onFile,
}: {
  label: string;
  detail: string;
  onFile: (file: File | null) => void;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
        <Upload className="h-5 w-5" />
      </span>
      <span className="mt-3 text-sm font-semibold text-slate-800">{label}</span>
      <span className="mt-1 text-[12px] text-slate-500">{detail}</span>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const next = event.target.files?.[0] ?? null;
          event.currentTarget.value = "";
          onFile(next);
        }}
      />
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Background Remover                                                  */
/* ------------------------------------------------------------------ */

export function BackgroundRemover() {
  const [file, setFile] = useState<File | null>(null);
  const [tolerance, setTolerance] = useState(15);
  const [softEdges, setSoftEdges] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sampled, setSampled] = useState("");
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState<{ url: string; size: number; width: number; height: number } | null>(null);
  const resultUrl = useRef("");

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setBusy(true);
      setError("");
      try {
        const image = await readUpload(file);
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        if (!width || !height) throw new Error("Could not read this image.");
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is not available in this browser.");
        context.drawImage(image, 0, 0);
        const imageData = context.getImageData(0, 0, width, height);
        const background = cornerColor(imageData.data, width, height);
        removeBackgroundPixels(imageData.data, width, height, { tolerance, background, softEdges });
        context.putImageData(imageData, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!blob) throw new Error("Could not build the cut-out image.");
        if (cancelled) return;
        if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
        const url = URL.createObjectURL(blob);
        resultUrl.current = url;
        setResult({ url, size: blob.size, width, height });
        setSampled(rgbToHex(background));
      } catch (caught) {
        if (!cancelled) setError((caught as Error).message || "Background removal failed.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file, tolerance, softEdges]);

  useEffect(() => {
    return () => {
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    };
  }, []);

  return (
    <ToolPanel>
      <UploadCard
        label="Choose an image"
        detail="JPG, PNG or WebP — processed on your device"
        onFile={(next) => {
          setResult(null);
          setSampled("");
          setFile(next);
        }}
      />

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      {file && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Tolerance — {tolerance}%</label>
              <input
                type="range"
                min={0}
                max={100}
                value={tolerance}
                onChange={(event) => setTolerance(Number(event.target.value))}
                className="mt-2 w-full accent-brand-600"
              />
              <Hint>Start low and move up until the background clears. High values can remove parts of the photo.</Hint>
            </div>
            <div className="flex items-end">
              <div className="w-full">
                <Toggle label="Soften the cut edge" checked={softEdges} onChange={setSoftEdges} />
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                <span>Original</span>
                <span>{formatBytes(file.size)}</span>
              </div>
              <div className="grid h-48 place-items-center">
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Original preview" className="h-full w-full object-contain" />
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                <span>Cut-out PNG</span>
                <span>{result ? formatBytes(result.size) : "…"}</span>
              </div>
              <div className="grid h-48 place-items-center" style={{ backgroundImage: CHECKERBOARD, backgroundSize: "16px 16px" }}>
                {busy && <Loader2 className="h-6 w-6 animate-spin text-brand-500" />}
                {result && !busy && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={result.url} alt="Cut-out preview" className="h-full w-full object-contain" />
                )}
              </div>
            </div>
          </div>

          {result && (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-[13px] text-slate-600">
                {result.width}×{result.height}px · background color read from the corners:{" "}
                <span className="font-mono">{sampled}</span>
              </p>
              <DownloadLink href={result.url} filename={`${baseName(file.name)}-no-background.png`} label="Download PNG" />
            </div>
          )}

          <div className="mt-3">
            <Hint>
              The remover clears pixels that touch the border and match the corner color. It works best on a plain or
              nearly plain background. Photos with busy backgrounds may keep parts of the background.
            </Hint>
          </div>
        </>
      )}
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Image Format Converter                                              */
/* ------------------------------------------------------------------ */

const OUTPUT_FORMATS = [
  { value: "image/png", label: "PNG (keeps transparency)", ext: "png" },
  { value: "image/jpeg", label: "JPG (smaller files)", ext: "jpg" },
  { value: "image/webp", label: "WebP (small and sharp)", ext: "webp" },
];

function formatLabel(type: string) {
  const part = (type || "").split("/")[1] ?? "";
  if (!part) return "image";
  if (part === "jpeg") return "JPG";
  if (part === "svg+xml") return "SVG";
  return part.toUpperCase();
}

function extensionFor(type: string) {
  const part = (type || "").split("/")[1] ?? "png";
  if (part === "jpeg") return "jpg";
  if (part === "svg+xml") return "svg";
  return part;
}

export function ImageFormatConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState("image/webp");
  const [quality, setQuality] = useState(90);
  const [background, setBackground] = useState("#ffffff");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState<{ url: string; size: number; width: number; height: number; type: string } | null>(
    null
  );
  const resultUrl = useRef("");

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setBusy(true);
      setError("");
      try {
        const image = await readUpload(file);
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        if (!width || !height) throw new Error("Could not read this image.");
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is not available in this browser.");
        if (format === "image/jpeg") {
          context.fillStyle = background;
          context.fillRect(0, 0, width, height);
        }
        context.drawImage(image, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, format, format === "image/png" ? undefined : quality / 100)
        );
        if (!blob) throw new Error("Could not convert this image.");
        if (cancelled) return;
        if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
        const url = URL.createObjectURL(blob);
        resultUrl.current = url;
        setResult({ url, size: blob.size, width, height, type: blob.type || format });
      } catch (caught) {
        if (!cancelled) setError((caught as Error).message || "Conversion failed.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file, format, quality, background]);

  useEffect(() => {
    return () => {
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    };
  }, []);

  return (
    <ToolPanel>
      <UploadCard
        label="Choose an image to convert"
        detail="JPG, PNG, WebP, GIF, BMP, AVIF or SVG — stays on your device"
        onFile={(next) => {
          setResult(null);
          setFile(next);
        }}
      />

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      {file && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Select
              label="Convert to"
              value={format}
              onChange={(event) => setFormat(event.target.value)}
              options={OUTPUT_FORMATS.map((item) => ({ value: item.value, label: item.label }))}
            />
            {format !== "image/png" ? (
              <div>
                <label className="label">Quality — {quality}%</label>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  className="mt-2 w-full accent-brand-600"
                />
              </div>
            ) : (
              <div className="flex items-end pb-2 text-[12px] text-slate-500">PNG uses lossless compression.</div>
            )}
            {format === "image/jpeg" ? (
              <div>
                <label className="label">Fill color for transparency</label>
                <input
                  type="color"
                  value={background}
                  onChange={(event) => setBackground(event.target.value)}
                  className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                  aria-label="JPG background color"
                />
              </div>
            ) : (
              <div className="flex items-end pb-2 text-[12px] text-slate-500">
                Transparency is kept for PNG and WebP.
              </div>
            )}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                <span>Original · {formatLabel(file.type)}</span>
                <span>{formatBytes(file.size)}</span>
              </div>
              <div className="grid h-48 place-items-center" style={{ backgroundImage: CHECKERBOARD, backgroundSize: "16px 16px" }}>
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Original preview" className="h-full w-full object-contain" />
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
                <span>Converted · {result ? formatLabel(result.type) : formatLabel(format)}</span>
                <span>{result ? formatBytes(result.size) : "…"}</span>
              </div>
              <div className="grid h-48 place-items-center" style={{ backgroundImage: CHECKERBOARD, backgroundSize: "16px 16px" }}>
                {busy && <Loader2 className="h-6 w-6 animate-spin text-brand-500" />}
                {result && !busy && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={result.url} alt="Converted preview" className="h-full w-full object-contain" />
                )}
              </div>
            </div>
          </div>

          {result && (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 px-4 py-3">
              <p className="text-[13px] text-slate-600">
                {result.width}×{result.height}px · {formatLabel(result.type)} · {formatBytes(result.size)}
                {result.size < file.size && (
                  <span className="font-semibold text-emerald-600">
                    {" "}
                    · {Math.round((1 - result.size / file.size) * 100)}% smaller
                  </span>
                )}
              </p>
              <DownloadLink
                href={result.url}
                filename={`${baseName(file.name)}.${extensionFor(result.type)}`}
                label={`Download ${formatLabel(result.type)}`}
              />
            </div>
          )}
        </>
      )}
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Profile Picture Generator                                           */
/* ------------------------------------------------------------------ */

export function ProfilePictureGenerator() {
  const [mode, setMode] = useState<"initials" | "photo">("initials");
  const [name, setName] = useState("Alex Morgan");
  const [background, setBackground] = useState("#4f46e5");
  const [shape, setShape] = useState<IconShape>("circle");
  const [size, setSize] = useState("512");
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState("");
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState("");

  async function handleFile(next: File | null) {
    if (!next) return;
    setError("");
    try {
      const image = await readUpload(next);
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("Could not read this image.");
      setPhoto(image);
      setFileName(next.name);
      setMode("photo");
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    } catch (caught) {
      setError((caught as Error).message || "Could not open this image.");
    }
  }

  useEffect(() => {
    const pixels = Number(size) || 512;
    const canvas = document.createElement("canvas");
    canvas.width = pixels;
    canvas.height = pixels;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, pixels, pixels);
    context.save();
    traceShape(context, pixels, shape);
    context.clip();
    context.fillStyle = background;
    context.fillRect(0, 0, pixels, pixels);
    if (mode === "photo" && photo) {
      const scale = Math.max(pixels / photo.naturalWidth, pixels / photo.naturalHeight) * Math.max(1, zoom);
      const drawWidth = photo.naturalWidth * scale;
      const drawHeight = photo.naturalHeight * scale;
      const dx = (pixels - drawWidth) / 2 + (offsetX / 100) * (pixels / 2);
      const dy = (pixels - drawHeight) / 2 + (offsetY / 100) * (pixels / 2);
      context.drawImage(photo, dx, dy, drawWidth, drawHeight);
    } else {
      const initials = initialsFromName(name) || "AB";
      context.fillStyle = contrastText(background);
      context.font = `700 ${Math.round(pixels * (initials.length > 1 ? 0.36 : 0.44))}px Arial, Helvetica, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(initials, pixels / 2, pixels / 2 + pixels * 0.02);
    }
    context.restore();
    setDataUrl(canvas.toDataURL("image/png"));
  }, [mode, name, background, shape, size, zoom, offsetX, offsetY, photo]);

  const pixels = Number(size) || 512;

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Segmented
            label="Source"
            value={mode}
            onChange={(value) => setMode(value as "initials" | "photo")}
            options={[
              { value: "initials", label: "Initials" },
              { value: "photo", label: "Photo" },
            ]}
          />

          {mode === "photo" && (
            <>
              <UploadCard
                label={photo ? "Choose another photo" : "Choose a photo"}
                detail={photo ? `${fileName} — stays on your device` : "JPG, PNG or WebP — stays on your device"}
                onFile={handleFile}
              />
              {photo && (
                <>
                  <div>
                    <label className="label">Zoom — {zoom.toFixed(2)}×</label>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={zoom}
                      onChange={(event) => setZoom(Number(event.target.value))}
                      className="mt-2 w-full accent-brand-600"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="label">Move left or right</label>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={offsetX}
                        onChange={(event) => setOffsetX(Number(event.target.value))}
                        className="mt-2 w-full accent-brand-600"
                      />
                    </div>
                    <div>
                      <label className="label">Move up or down</label>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={offsetY}
                        onChange={(event) => setOffsetY(Number(event.target.value))}
                        className="mt-2 w-full accent-brand-600"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setZoom(1);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                  >
                    Center photo
                  </button>
                </>
              )}
              {!photo && <Hint>Choose a photo to fill the frame. The preview shows the background color until then.</Hint>}
            </>
          )}

          {mode === "initials" && (
            <Input
              label="Name or initials"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Alex Morgan"
              hint="Uses the first letters of the first two words."
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Background color</label>
              <input
                type="color"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                aria-label="Profile picture background color"
              />
            </div>
            <Select
              label="Export size"
              value={size}
              onChange={(event) => setSize(event.target.value)}
              options={PROFILE_SIZES.map((value) => ({ value: String(value), label: `${value} × ${value} px` }))}
            />
          </div>

          <div>
            <label className="label">Shape</label>
            <div className="mt-2">
              <Segmented
                label="Shape"
                value={shape}
                onChange={(value) => setShape(value as IconShape)}
                options={[
                  { value: "circle", label: "Circle" },
                  { value: "rounded", label: "Rounded" },
                  { value: "square", label: "Square" },
                ]}
              />
            </div>
          </div>

          <Hint>Text color on initials picks black or white for the best contrast. The file downloads as a transparent PNG.</Hint>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            {dataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={dataUrl}
                alt="Profile picture preview"
                className="h-56 w-56 object-contain drop-shadow-sm"
                style={{ backgroundImage: CHECKERBOARD, backgroundSize: "16px 16px" }}
              />
            ) : (
              <div className="grid h-56 w-56 place-items-center text-[12px] text-slate-400">Preview</div>
            )}
          </div>

          {error && <ErrorNote message={error} />}

          {dataUrl && (
            <div className="flex flex-wrap items-center gap-3">
              <DownloadLink href={dataUrl} filename={`profile-picture-${pixels}.png`} label="Download PNG" />
              <span className="text-[12px] text-slate-500">
                {pixels} × {pixels} px
              </span>
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Favicon Generator                                                   */
/* ------------------------------------------------------------------ */

const FAVICON_LINKS = [
  '<link rel="icon" href="/favicon.ico" sizes="any" />',
  '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />',
  '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />',
  '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
].join("\n");

export function FaviconGenerator() {
  const [mode, setMode] = useState<"initials" | "image">("initials");
  const [name, setName] = useState("T");
  const [background, setBackground] = useState("#0f172a");
  const [shape, setShape] = useState<IconShape>("rounded");
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState("");
  const [icons, setIcons] = useState<{ size: number; dataUrl: string }[]>([]);
  const [icoUrl, setIcoUrl] = useState("");
  const [error, setError] = useState("");
  const icoUrlRef = useRef("");

  async function handleFile(next: File | null) {
    if (!next) return;
    setError("");
    try {
      const image = await readUpload(next);
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("Could not read this image.");
      setPhoto(image);
      setFileName(next.name);
      setMode("image");
    } catch (caught) {
      setError((caught as Error).message || "Could not open this image.");
    }
  }

  useEffect(() => {
    if (mode === "image" && !photo) return;
    try {
      const generated: { size: number; dataUrl: string }[] = [];
      const icoEntries: { size: number; png: Uint8Array }[] = [];
      for (const pixels of FAVICON_SIZES) {
        const canvas = document.createElement("canvas");
        canvas.width = pixels;
        canvas.height = pixels;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is not available in this browser.");
        context.clearRect(0, 0, pixels, pixels);
        context.save();
        traceShape(context, pixels, shape);
        context.clip();
        context.fillStyle = background;
        context.fillRect(0, 0, pixels, pixels);
        if (mode === "image" && photo) {
          const scale = Math.max(pixels / photo.naturalWidth, pixels / photo.naturalHeight);
          const drawWidth = photo.naturalWidth * scale;
          const drawHeight = photo.naturalHeight * scale;
          context.drawImage(photo, (pixels - drawWidth) / 2, (pixels - drawHeight) / 2, drawWidth, drawHeight);
        } else {
          const text = (initialsFromName(name) || "T").slice(0, 2);
          context.fillStyle = contrastText(background);
          context.font = `700 ${Math.round(pixels * (text.length > 1 ? 0.42 : 0.56))}px Arial, Helvetica, sans-serif`;
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.fillText(text, pixels / 2, pixels / 2 + pixels * 0.03);
        }
        context.restore();
        const dataUrl = canvas.toDataURL("image/png");
        generated.push({ size: pixels, dataUrl });
        if (pixels === 16 || pixels === 32 || pixels === 48) {
          icoEntries.push({ size: pixels, png: dataUrlToBytes(dataUrl) });
        }
      }
      setIcons(generated);
      setError("");
      const ico = buildIco(icoEntries);
      if (icoUrlRef.current) URL.revokeObjectURL(icoUrlRef.current);
      const url = URL.createObjectURL(new Blob([ico.buffer as ArrayBuffer], { type: "image/x-icon" }));
      icoUrlRef.current = url;
      setIcoUrl(url);
    } catch (caught) {
      setError((caught as Error).message || "Could not build the icons.");
    }
  }, [mode, name, background, shape, photo]);

  useEffect(() => {
    return () => {
      if (icoUrlRef.current) URL.revokeObjectURL(icoUrlRef.current);
    };
  }, []);

  const iconFor = (size: number) => icons.find((icon) => icon.size === size)?.dataUrl ?? "";

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Segmented
            label="Source"
            value={mode}
            onChange={(value) => setMode(value as "initials" | "image")}
            options={[
              { value: "initials", label: "Letter or initials" },
              { value: "image", label: "Upload image" },
            ]}
          />

          {mode === "image" && (
            <>
              <UploadCard
                label={photo ? "Choose another image" : "Choose an image for the icon"}
                detail={photo ? `${fileName} — square images work best` : "JPG, PNG, WebP or SVG — square images work best"}
                onFile={handleFile}
              />
              {!photo && <Hint>Choose an image, or switch back to a letter or initials.</Hint>}
            </>
          )}

          {mode === "initials" && (
            <Input
              label="Letter or initials"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={2}
              placeholder="T"
              hint="One or two characters work best at small sizes."
            />
          )}

          <div>
            <label className="label">Background color</label>
            <input
              type="color"
              value={background}
              onChange={(event) => setBackground(event.target.value)}
              className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
              aria-label="Favicon background color"
            />
          </div>

          <div>
            <label className="label">Shape</label>
            <div className="mt-2">
              <Segmented
                label="Shape"
                value={shape}
                onChange={(value) => setShape(value as IconShape)}
                options={[
                  { value: "rounded", label: "Rounded" },
                  { value: "circle", label: "Circle" },
                  { value: "square", label: "Square" },
                ]}
              />
            </div>
          </div>

          <Hint>
            The browser tab uses 16 and 32 px. Phones use 180 px for the home screen. The favicon.ico file holds 16, 32
            and 48 px versions.
          </Hint>
        </div>

        <div className="space-y-4">
          {error && <ErrorNote message={error} />}

          {icons.length > 0 && (
            <>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Preview at each size</p>
                <div className="mt-3 flex flex-wrap items-end gap-4">
                  {icons.map((icon) => (
                    <div key={icon.size} className="text-center">
                      <div
                        className="inline-grid place-items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
                        style={{ width: icon.size > 72 ? 80 : icon.size + 16, height: icon.size > 72 ? 80 : icon.size + 16 }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={icon.dataUrl}
                          alt={`Favicon ${icon.size} pixels`}
                          style={{ width: icon.size > 72 ? 72 : icon.size, height: icon.size > 72 ? 72 : icon.size }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">{icon.size}px</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {icoUrl && <DownloadLink href={icoUrl} filename="favicon.ico" label="Download favicon.ico" />}
                {iconFor(180) && (
                  <DownloadLink href={iconFor(180)} filename="apple-touch-icon.png" label="apple-touch-icon.png" />
                )}
                {iconFor(32) && <DownloadLink href={iconFor(32)} filename="favicon-32x32.png" label="favicon-32x32.png" />}
                {iconFor(16) && <DownloadLink href={iconFor(16)} filename="favicon-16x16.png" label="favicon-16x16.png" />}
                {iconFor(192) && <DownloadLink href={iconFor(192)} filename="icon-192.png" label="icon-192.png" />}
                {iconFor(512) && <DownloadLink href={iconFor(512)} filename="icon-512.png" label="icon-512.png" />}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="label">HTML link tags for your site</label>
                  <CopyButton value={FAVICON_LINKS} label="Copy tags" />
                </div>
                <TextArea className="mt-1" rows={4} mono readOnly value={FAVICON_LINKS} />
                <Hint>Put the downloaded files in the public folder of your site, then paste these tags in the head.</Hint>
              </div>
            </>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}
