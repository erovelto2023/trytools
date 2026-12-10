"use client";

/**
 * A canvas where a person builds their own connect-the-dots puzzle.
 *
 * The canvas draws in layers, back to front:
 *   1. grid and faint photo guide
 *   2. the traced outline (a snapping guide)
 *   3. the joined line of your dots
 *   4. stickers, such as eyes
 *   5. dots and their numbers
 *
 * The designer only writes to the puzzle file when the person does something,
 * never from an effect, so the studio cannot update in a loop.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Loader2, MousePointerClick, Redo2, Trash2, Undo2, Wand2 } from "lucide-react";
import { planDots, UPLOAD_SHAPE_ID, type Point } from "@/lib/wordlab/dots";
import { decodeTrace, encodeTrace, traceImage } from "@/lib/wordlab/trace";
import {
  STICKERS,
  encodeDotDesign,
  parseDotDesign,
  stickerShapes,
  type DotDesign,
  type StickerKind,
} from "@/lib/wordlab/stickers";
import type { LabShape, LabTone } from "@/lib/wordlab/types";
import { Select } from "../ui";

const TONES: Record<LabTone, string> = {
  ink: "#0f172a",
  soft: "#94a3b8",
  light: "#e2e8f0",
  accent: "#6366f1",
  white: "#ffffff",
  none: "none",
};

const STICKER_SIZES = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

const stickerSize = (choice: string) => (choice === "small" ? 7 : choice === "large" ? 16 : 11);

/** A small copy of the picture, so it fits in the puzzle file. */
async function smallPhoto(file: File): Promise<string> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.65);
  } catch {
    return URL.createObjectURL(file);
  }
}

/** Puts traced points into the square 0–100 box, keeping the picture's shape. */
function fitPoints(points: Point[]): Point[] {
  if (!points.length) return [];
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const size = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = 76 / size;
  const offX = 12 + (76 - (maxX - minX) * scale) / 2;
  const offY = 12 + (76 - (maxY - minY) * scale) / 2;
  return points.map(([x, y]) => [offX + (x - minX) * scale, offY + (y - minY) * scale] as Point);
}

function ShapeView({ shape, opacity = 1 }: { shape: LabShape; opacity?: number }) {
  const tone = (value: LabTone | undefined) => (value ? TONES[value] : "none");
  if (shape.kind === "rect") {
    return (
      <rect
        x={shape.x}
        y={shape.y}
        width={shape.w}
        height={shape.h}
        rx={shape.rx ?? 0}
        fill={tone(shape.fill)}
        stroke={tone(shape.stroke)}
        strokeWidth={shape.width ?? 1}
        opacity={opacity}
      />
    );
  }
  if (shape.kind === "circle") {
    return (
      <circle
        cx={shape.cx}
        cy={shape.cy}
        r={shape.r}
        fill={tone(shape.fill)}
        stroke={tone(shape.stroke)}
        strokeWidth={shape.width ?? 1}
        opacity={opacity}
      />
    );
  }
  if (shape.kind === "line") {
    return (
      <line
        x1={shape.x1}
        y1={shape.y1}
        x2={shape.x2}
        y2={shape.y2}
        stroke={tone(shape.stroke ?? "ink")}
        strokeWidth={shape.width ?? 1}
        strokeLinecap="round"
        opacity={opacity}
      />
    );
  }
  if (shape.kind === "polygon") {
    return (
      <polygon
        points={shape.points.map(([x, y]) => `${x},${y}`).join(" ")}
        fill={tone(shape.fill)}
        stroke={tone(shape.stroke)}
        strokeWidth={shape.width ?? 1}
        opacity={opacity}
      />
    );
  }
  return (
    <text
      x={shape.x}
      y={shape.y}
      fontSize={shape.size ?? 4}
      fontWeight={shape.bold ? 700 : 400}
      fill={tone(shape.tone ?? "ink")}
      textAnchor={shape.align === "center" ? "middle" : shape.align === "right" ? "end" : "start"}
      dominantBaseline="middle"
      opacity={opacity}
    >
      {shape.text}
    </text>
  );
}

type Pick = { type: "dot" | "sticker"; index: number } | null;
type Snapshot = { dots: Point[]; stickers: DotDesign["stickers"] };

export default function DotDesigner({
  value,
  count,
  trace,
  onChange,
  onTrace,
  onClearTrace,
}: {
  value: string;
  count: number;
  trace: string;
  onChange: (value: string) => void;
  onTrace: (trace: string) => void;
  onClearTrace: () => void;
}) {
  const [dots, setDots] = useState<Point[]>(() => parseDotDesign(value).dots);
  const [stickers, setStickers] = useState<DotDesign["stickers"]>(() => parseDotDesign(value).stickers);
  const [opacity, setOpacity] = useState(() => parseDotDesign(value).opacity);
  const [picked, setPicked] = useState<Pick>(null);
  const [mode, setMode] = useState<StickerKind | "dots">("dots");
  const [size, setSize] = useState("medium");
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const [photo, setPhoto] = useState(() => parseDotDesign(value).photo ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sensitivity, setSensitivity] = useState("1.7");
  const dragging = useRef<Pick>(null);
  const moved = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const surface = useRef<SVGSVGElement>(null);

  const outline = useMemo(() => fitPoints(decodeTrace(trace)?.points ?? []), [trace]);

  /** The design as one string. An empty photo is left out. */
  const encode = useCallback(
    (nextDots: Point[], nextStickers: DotDesign["stickers"], nextPhoto: string, nextOpacity: number) =>
      encodeDotDesign({
        dots: nextDots,
        stickers: nextStickers,
        opacity: nextOpacity,
        ...(nextPhoto ? { photo: nextPhoto } : {}),
      }),
    []
  );

  // A draft, a saved puzzle or the undo history can change the stored design.
  // The guide picture comes with the design, so a loaded puzzle shows its own
  // picture, not the last one uploaded. This only reads; it never writes back.
  useEffect(() => {
    const next = parseDotDesign(value);
    const nextPhoto = next.photo ?? "";
    if (value === encode(dots, stickers, photo, opacity)) return;
    setDots(next.dots);
    setStickers(next.stickers);
    setOpacity(next.opacity);
    setPhoto(nextPhoto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  /** Saves the canvas to the puzzle file. Called from actions, not from effects. */
  const save = useCallback(
    (nextDots: Point[], nextStickers: DotDesign["stickers"], nextOpacity = opacity, nextPhoto = photo) => {
      setDots(nextDots);
      setStickers(nextStickers);
      setOpacity(nextOpacity);
      setPhoto(nextPhoto);
      onChange(encode(nextDots, nextStickers, nextPhoto, nextOpacity));
    },
    [onChange, opacity, photo, encode]
  );

  const remember = () => {
    setHistory((current) => [...current.slice(-24), { dots, stickers }]);
    setFuture([]);
  };

  const snap = (point: Point): Point => {
    let best: Point | null = null;
    let bestDistance = 3.5;
    for (const target of outline) {
      const distance = Math.hypot(target[0] - point[0], target[1] - point[1]);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = target;
      }
    }
    return best ?? point;
  };

  /** The point in the path that a new dot should join, so the order stays right. */
  const insertAt = (point: Point) => {
    if (dots.length < 3) return dots.length;
    let best = dots.length;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < dots.length; index += 1) {
      const [ax, ay] = dots[index];
      const [bx, by] = dots[(index + 1) % dots.length];
      const dx = bx - ax;
      const dy = by - ay;
      const lengthSquared = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((point[0] - ax) * dx + (point[1] - ay) * dy) / lengthSquared));
      const distance = Math.hypot(point[0] - (ax + t * dx), point[1] - (ay + t * dy));
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index + 1;
      }
    }
    return best;
  };

  const toCanvas = (event: React.PointerEvent): Point => {
    const rect = surface.current?.getBoundingClientRect();
    if (!rect) return [50, 50];
    return [
      Math.min(98, Math.max(2, ((event.clientX - rect.left) / rect.width) * 100)),
      Math.min(98, Math.max(2, ((event.clientY - rect.top) / rect.height) * 100)),
    ];
  };

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    // Show the picture on the canvas at once. If the outline fails, the person
    // can still place dots by hand on top of the guide.
    setPhoto(URL.createObjectURL(file));
    let kept = "";
    try {
      kept = await smallPhoto(file);
    } catch {
      // The guide falls back to the picture itself.
    }
    try {
      const result = await traceImage(file, { sensitivity: Number(sensitivity) });
      onTrace(encodeTrace(result));
      // A new picture gets dots straight away, unless the canvas already has some.
      if (!dots.length) placeDots(result.points, kept);
      else save(dots, stickers, opacity, kept);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That picture could not be traced.");
    } finally {
      setBusy(false);
    }
  }

  function placeDots(custom: Point[] | undefined, keptPhoto = photo) {
    const layout = planDots({
      picture: UPLOAD_SHAPE_ID,
      count: Math.max(10, Math.min(150, Math.round(count) || 20)),
      sequence: "numbers",
      dotSize: "auto",
      numberSize: "auto",
      startMarker: false,
      custom,
    });
    remember();
    save(layout.points.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as Point), stickers, opacity, keptPhoto);
    setPicked(null);
    setError("");
  }

  function autoDots() {
    if (!outline.length) {
      setError("Add a picture first, or click the grid to place dots by hand.");
      return;
    }
    placeDots(decodeTrace(trace)?.points);
  }

  function onPointerDown(event: React.PointerEvent) {
    const point = toCanvas(event);
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Some browsers refuse capture for a synthetic or stale pointer.
    }

    let nearestDot = -1;
    let nearestDistance = 4;
    dots.forEach(([x, y], index) => {
      const distance = Math.hypot(x - point[0], y - point[1]);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestDot = index;
      }
    });
    moved.current = false;
    if (nearestDot >= 0) {
      setPicked({ type: "dot", index: nearestDot });
      remember();
      dragging.current = { type: "dot", index: nearestDot };
      return;
    }

    for (let index = stickers.length - 1; index >= 0; index -= 1) {
      const sticker = stickers[index];
      if (Math.hypot(sticker.x - point[0], sticker.y - point[1]) < sticker.size / 2) {
        setPicked({ type: "sticker", index });
        remember();
        dragging.current = { type: "sticker", index };
        return;
      }
    }

    remember();
    if (mode === "dots") {
      const next = [...dots];
      const at = insertAt(snap(point));
      next.splice(at, 0, snap(point));
      save(next, stickers);
      setPicked({ type: "dot", index: at });
      dragging.current = { type: "dot", index: at };
      return;
    }

    const next = [...stickers, { kind: mode, x: point[0], y: point[1], size: stickerSize(size) }];
    save(dots, next);
    setPicked({ type: "sticker", index: next.length - 1 });
  }

  function onPointerMove(event: React.PointerEvent) {
    const active = dragging.current;
    if (!active) return;
    moved.current = true;
    const point = toCanvas(event);
    if (active.type === "dot") {
      const next = snap(point);
      setDots((current) => current.map((dot, index) => (index === active.index ? next : dot)));
    } else {
      setStickers((current) =>
        current.map((sticker, index) => (index === active.index ? { ...sticker, x: point[0], y: point[1] } : sticker))
      );
    }
  }

  function onPointerUp() {
    const active = dragging.current;
    dragging.current = null;
    // Write once at the end of a drag, not on every pointer move. A plain click
    // already saved its new dot or sticker, so it must not write again.
    if (!active || !moved.current) return;
    moved.current = false;
    onChange(encode(dots, stickers, photo, opacity));
  }

  function removePicked() {
    if (!picked) return;
    remember();
    if (picked.type === "dot") save(dots.filter((_, index) => index !== picked.index), stickers);
    else save(dots, stickers.filter((_, index) => index !== picked.index));
    setPicked(null);
  }

  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    setFuture((current) => [...current, { dots, stickers }]);
    setHistory((current) => current.slice(0, -1));
    save(previous.dots, previous.stickers);
    setPicked(null);
  }

  function redo() {
    const next = future[future.length - 1];
    if (!next) return;
    setHistory((current) => [...current, { dots, stickers }]);
    setFuture((current) => current.slice(0, -1));
    save(next.dots, next.stickers);
    setPicked(null);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <button type="button" onClick={() => fileInput.current?.click()} className="btn-secondary" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {photo ? "Change picture" : "Add a picture"}
        </button>
        <button type="button" onClick={autoDots} className="btn-secondary">
          <Wand2 className="h-4 w-4" /> Auto dots
        </button>
        <button type="button" onClick={undo} className="btn-secondary" disabled={!history.length} aria-label="Undo">
          <Undo2 className="h-4 w-4" />
        </button>
        <button type="button" onClick={redo} className="btn-secondary" disabled={!future.length} aria-label="Redo">
          <Redo2 className="h-4 w-4" />
        </button>
        <button type="button" onClick={removePicked} className="btn-secondary" disabled={!picked}>
          <Trash2 className="h-4 w-4" /> Delete
        </button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_180px]">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2">
          <svg
            ref={surface}
            viewBox="0 0 100 100"
            className="w-full touch-none select-none rounded-xl bg-white shadow-inner"
            style={{ aspectRatio: "1 / 1" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <defs>
              <pattern id="designer-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#eef2f7" strokeWidth="0.4" />
              </pattern>
            </defs>

            {/* Layer 1: grid and the faint photo guide. */}
            <g>
              <rect x="0" y="0" width="100" height="100" fill="url(#designer-grid)" />
              {photo ? (
                <image href={photo} x="12" y="12" width="76" height="76" preserveAspectRatio="xMidYMid meet" opacity={opacity / 100} />
              ) : null}
            </g>

            {/* Layer 2: the traced outline, used as a snapping guide. */}
            <g>
              {outline.length ? (
                <polygon
                  points={outline.map(([x, y]) => `${x},${y}`).join(" ")}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="0.4"
                  strokeDasharray="1.5 1.5"
                />
              ) : null}
            </g>

            {/* Layer 3: the joined line, so the picture shows while you work. */}
            <g>
              {dots.length >= 3 ? (
                <polygon
                  points={dots.map(([x, y]) => `${x},${y}`).join(" ")}
                  fill="#6366f1"
                  fillOpacity="0.06"
                  stroke="#6366f1"
                  strokeWidth="0.45"
                  strokeLinejoin="round"
                />
              ) : dots.length === 2 ? (
                <line x1={dots[0][0]} y1={dots[0][1]} x2={dots[1][0]} y2={dots[1][1]} stroke="#6366f1" strokeWidth="0.45" />
              ) : null}
            </g>

            {/* Layer 4: stickers. */}
            <g>
              {stickers.flatMap((sticker, index) =>
                stickerShapes(sticker.kind, sticker.x, sticker.y, sticker.size).map((shape, shapeIndex) => (
                  <ShapeView
                    key={`sticker-${index}-${shapeIndex}`}
                    shape={shape}
                    opacity={picked?.type === "sticker" && picked.index === index ? 0.55 : 1}
                  />
                ))
              )}
            </g>

            {/* Layer 5: dots and numbers. */}
            <g>
              {dots.map(([x, y], index) => (
                <g key={`dot-${index}`}>
                  <circle
                    cx={x}
                    cy={y}
                    r={picked?.type === "dot" && picked.index === index ? 2.2 : 1.7}
                    fill={picked?.type === "dot" && picked.index === index ? "#6366f1" : "#ffffff"}
                    stroke="#0f172a"
                    strokeWidth="0.5"
                  />
                  <text x={x} y={y - 3} fontSize="2.6" fill="#64748b" textAnchor="middle">
                    {index + 1}
                  </text>
                </g>
              ))}
            </g>
          </svg>
        </div>

        <div className="space-y-2">
          <Select
            label="What to add"
            value={mode}
            onChange={(event) => setMode(event.target.value as StickerKind | "dots")}
            options={[{ value: "dots", label: "Dots" }, ...STICKERS.map((item) => ({ value: item.kind, label: item.label }))]}
          />
          <Select label="Sticker size" value={size} onChange={(event) => setSize(event.target.value)} options={STICKER_SIZES} />
          <div>
            <label className="block text-[12px] font-medium text-slate-600" htmlFor="guide-opacity">
              Picture guide: {opacity}%
            </label>
            <input
              id="guide-opacity"
              type="range"
              min={0}
              max={100}
              step={5}
              value={opacity}
              onChange={(event) => {
                setOpacity(Number(event.target.value));
                setOpacity(Number(event.target.value));
                onChange(encode(dots, stickers, photo, Number(event.target.value)));
              }}
              className="mt-1 w-full accent-indigo-600"
            />
          </div>
          <button
            type="button"
            className="btn-secondary w-full justify-center"
            onClick={() => {
              remember();
              save([], stickers);
              setPicked(null);
            }}
          >
            Clear dots
          </button>
          <button
            type="button"
            className="btn-secondary w-full justify-center"
            onClick={() => {
              remember();
              save(dots, []);
              setPicked(null);
            }}
          >
            Clear stickers
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <MousePointerClick className="h-3.5 w-3.5" /> Click to add a dot, drag to move a dot.
        </span>
        <span>{dots.length} dots</span>
        <span>{stickers.length} stickers</span>
        {dots.length >= 3 ? <span>Your dots replace the dot count.</span> : null}
      </div>

      <div className="mt-2">
        <Select
          label="Shape detection"
          value={sensitivity}
          onChange={(event) => setSensitivity(event.target.value)}
          options={[
            { value: "1.7", label: "Standard (trims a soft shadow)" },
            { value: "1", label: "Keep more detail" },
          ]}
        />
      </div>

      {error ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">{error}</p> : null}
      {photo || outline.length ? (
        <button
          type="button"
          className="mt-2 text-[12px] text-slate-500 underline"
          onClick={() => {
            // Remove the picture from this design as well as from the canvas.
            save(dots, stickers, opacity, "");
            onClearTrace();
          }}
        >
          Remove the picture
        </button>
      ) : null}
    </div>
  );
}
