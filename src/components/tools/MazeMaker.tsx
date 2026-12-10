"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Image as ImageIcon, RefreshCw, Shuffle } from "lucide-react";
import {
  MAZE_DIFFICULTIES,
  generateMaze,
  mazeRouteLength,
  mazeSizeLabel,
  randomSeed,
  type MazeDifficulty,
  type MazeKind,
} from "@/lib/maze/generate";
import {
  MAZE_SHAPES,
  type MazeShape,
  type ShapePart,
  type ShapeSource,
} from "@/lib/maze/shapes";

function ShapePartSvg({ part, fill }: { part: ShapePart; fill: string }) {
  if (part.kind === "poly") {
    return (
      <polygon points={part.points.map(([x, y]) => `${x},${y}`).join(" ")} fill={fill} />
    );
  }
  return <ellipse cx={part.cx} cy={part.cy} rx={part.rx} ry={part.ry} fill={fill} />;
}

/** The parts as one filled silhouette, with any holes cut out. */
function ShapeSilhouette({ shape, className }: { shape: MazeShape; className?: string }) {
  const maskId = `maze-shape-${shape.id}`;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <mask id={maskId}>
          <rect width="100" height="100" fill="black" />
          {shape.parts.map((part, index) => (
            <ShapePartSvg key={`part-${index}`} part={part} fill="white" />
          ))}
          {shape.holes?.map((part, index) => (
            <ShapePartSvg key={`hole-${index}`} part={part} fill="black" />
          ))}
        </mask>
      </defs>
      <rect width="100" height="100" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
}
import { downloadMazePdf, downloadMazePng } from "@/lib/maze/export";
import { buildSubjectMask } from "@/lib/maze/image";
import MazeBook from "./MazeBook";
import MazeCover from "./MazeCover";
import {
  MAZE_PAPERS,
  MAZE_RENDER_LABELS,
  MAZE_RENDER_VALUES,
  MAZE_TEXTURE_LABELS,
  MAZE_TEXTURE_VALUES,
  drawMazePage,
  type MazeFill,
  type MazePageSettings,
  type MazePaper,
  type MazeRender,
  type MazeTexture,
} from "@/lib/maze/render";

const PAPER_OPTIONS = Object.values(MAZE_PAPERS);

/** Quick wall colours. Any other colour is available from the picker. */
const WALL_COLORS = [
  { value: "#111827", label: "Ink" },
  { value: "#ffffff", label: "White" },
  { value: "#fff4d6", label: "Cream" },
  { value: "#b45309", label: "Gold" },
  { value: "#15803d", label: "Green" },
  { value: "#1d4ed8", label: "Blue" },
  { value: "#be123c", label: "Rose" },
];

const TITLES = [
  "Find the Way",
  "The Long Path",
  "Twisty Trails",
  "Secret Route",
  "Turn by Turn",
  "Lost and Found",
  "Path Finder",
  "The Quiet Maze",
];

const DEFAULT_INSTRUCTIONS =
  "Start at S. Follow the open paths to E. Do not cross a wall. Draw your route in pencil so you can rub out a wrong turn.";

const inputClass =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-700 outline-none focus:border-amber-400";

export default function MazeMaker() {
  const [mode, setMode] = useState<"single" | "book" | "cover">("single");
  const [kind, setKind] = useState<MazeKind>("square");
  const [shapeId, setShapeId] = useState("star");
  const [customShape, setCustomShape] = useState<ShapeSource | null>(null);
  const [difficulty, setDifficulty] = useState<MazeDifficulty>("medium");
  /* A fixed first seed keeps the server and the browser in step. The random
     maze arrives just after the page loads. */
  const [seed, setSeed] = useState(20260101);
  const [paper, setPaper] = useState<MazePaper>("letter");
  const [title, setTitle] = useState("Find the Way");
  const [subtitle, setSubtitle] = useState("A printable maze with one clear route.");
  const [instructions, setInstructions] = useState(DEFAULT_INSTRUCTIONS);
  const [showMarkers, setShowMarkers] = useState(true);
  const [answerKey, setAnswerKey] = useState(true);
  const [showAnswer, setShowAnswer] = useState(false);
  const [fill, setFill] = useState<MazeFill>("square");
  const [texture, setTexture] = useState<MazeTexture>("solid");
  const [wallRender, setWallRender] = useState<MazeRender>("flat");
  const [art, setArt] = useState<{ image: ImageBitmap; name: string } | null>(null);
  const [picture, setPicture] = useState<{ bitmap: ImageBitmap; name: string } | null>(null);
  const [pictureStrength, setPictureStrength] = useState(50);
  const [pictureArea, setPictureArea] = useState(0);
  const [artOpacity, setArtOpacity] = useState(90);
  const [wallColor, setWallColor] = useState("#111827");
  const [wallThickness, setWallThickness] = useState(100);
  const [borderThickness, setBorderThickness] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setSeed(randomSeed());
  }, []);

  const shapeSource: ShapeSource = useMemo(
    () =>
      customShape ?? {
        id: shapeId,
        label: MAZE_SHAPES.find((shape) => shape.id === shapeId)?.label ?? "Shape",
      },
    [customShape, shapeId]
  );
  const maze = useMemo(
    () => generateMaze(kind, difficulty, seed, shapeSource),
    [kind, difficulty, seed, shapeSource]
  );
  const settings: MazePageSettings = useMemo(
    () => ({
      paper,
      title,
      subtitle,
      instructions,
      showMarkers,
      fill,
      texture,
      render: wallRender,
      wallColor,
      wallScale: wallThickness / 100,
      borderScale: borderThickness / 100,
      art: art
        ? { image: art.image, opacity: artOpacity / 100, crop: customShape?.crop }
        : undefined,
    }),
    [
      paper,
      title,
      subtitle,
      instructions,
      showMarkers,
      fill,
      texture,
      wallRender,
      art,
      artOpacity,
      customShape,
      wallColor,
      wallThickness,
      borderThickness,
    ]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawMazePage(canvas, maze, settings, { solution: showAnswer }, 150);
  }, [maze, settings, showAnswer, mode]);

  const size = mazeSizeLabel(maze);
  const route = mazeRouteLength(maze);
  const shapeLabel = maze.kind === "shape" ? maze.shapeLabel : kind;

  function newMaze() {
    setSeed(randomSeed());
    setError("");
  }

  function surprise() {
    const kinds: MazeKind[] = ["square", "round", "hex", "pipe", "shape"];
    const nextKind = kinds[Math.floor(Math.random() * kinds.length)]!;
    setKind(nextKind);
    if (nextKind === "shape") {
      setCustomShape(null);
      setShapeId(MAZE_SHAPES[Math.floor(Math.random() * MAZE_SHAPES.length)]!.id);
    }
    setDifficulty(
      MAZE_DIFFICULTIES[Math.floor(Math.random() * MAZE_DIFFICULTIES.length)]!.value
    );
    setSeed(randomSeed());
    setTitle(TITLES[Math.floor(Math.random() * TITLES.length)]!);
    setError("");
  }

  /** Read a picture, find its silhouette, and note the part of the picture it fills. */
  function maskFromBitmap(bitmap: ImageBitmap, strength: number) {
    const size = 96;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");

    const read = () => context.getImageData(0, 0, size, size).data;
    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, value));

    /* Squeeze the whole picture into the square, so the subject is found wherever
       it sits. The stretch only shapes the mask; the page never shows it. */
    context.clearRect(0, 0, size, size);
    context.drawImage(bitmap, 0, 0, size, size);
    let pixels = read();

    let transparent = false;
    for (let index = 3; index < pixels.length; index += 4) {
      if (pixels[index]! < 250) {
        transparent = true;
        break;
      }
    }

    if (transparent) {
      /* A cut-out is fitted inside the square, so its whole shape stays in frame. */
      const scale = Math.min(size / bitmap.width, size / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const x = Math.round((size - width) / 2);
      const y = Math.round((size - height) / 2);
      context.clearRect(0, 0, size, size);
      context.drawImage(bitmap, x, y, width, height);
      pixels = read();
      const result = buildSubjectMask(pixels, size, strength, true);
      const left = clamp((result.crop.x * size - x) / width, 0, 1);
      const top = clamp((result.crop.y * size - y) / height, 0, 1);
      return {
        mask: result.mask,
        area: result.area,
        crop: {
          x: left,
          y: top,
          w: Math.min(1 - left, (result.crop.w * size) / width),
          h: Math.min(1 - top, (result.crop.h * size) / height),
        },
      };
    }

    const result = buildSubjectMask(pixels, size, strength, false);
    const subject = result.subject;
    if (!subject) {
      return { mask: result.mask, area: result.area, crop: { x: 0, y: 0, w: 1, h: 1 } };
    }

    /* A square crop that holds all of the subject and stays inside the picture. */
    const subjectWidth = subject.w * bitmap.width;
    const subjectHeight = subject.h * bitmap.height;
    const side = Math.min(
      Math.min(bitmap.width, bitmap.height),
      Math.max(subjectWidth, subjectHeight) * 1.08
    );
    const left = clamp(subject.x * bitmap.width + subjectWidth / 2 - side / 2, 0, bitmap.width - side);
    const top = clamp(subject.y * bitmap.height + subjectHeight / 2 - side / 2, 0, bitmap.height - side);
    const crop = {
      x: left / bitmap.width,
      y: top / bitmap.height,
      w: side / bitmap.width,
      h: side / bitmap.height,
    };

    /* Read the mask inside the crop, so it sits on the picture on the page. */
    const mask = Array.from({ length: size }, (_, row) =>
      Array.from({ length: size }, (_, col) => {
        const y = Math.min(size - 1, Math.floor((crop.y + ((row + 0.5) / size) * crop.h) * size));
        const x = Math.min(size - 1, Math.floor((crop.x + ((col + 0.5) / size) * crop.w) * size));
        return result.plain[y]![x] === true;
      })
    );

    return { mask, area: result.area, crop };
  }

  function pictureName(file: File): string {
    return file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Picture";
  }

  async function uploadShape(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      setArt(null);
      setPicture({ bitmap, name: pictureName(file) });
    } catch {
      setError("That image could not be read. Try a PNG or JPEG file.");
    }
  }

  /** Keep the picture on the page and cut the maze from its subject. */
  async function uploadArt(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      setArt({ image: bitmap, name: pictureName(file) });
      /* White walls show on most pictures. The user can change them. */
      setWallColor("#ffffff");
      setPicture({ bitmap, name: pictureName(file) });
    } catch {
      setError("That picture could not be read. Try a PNG or JPEG file.");
    }
  }

  /* Find the silhouette again when the picture or the cut strength changes. */
  useEffect(() => {
    if (!picture) return;
    try {
      const { mask, area, crop } = maskFromBitmap(picture.bitmap, pictureStrength);
      if (mask.flat().filter(Boolean).length < 60) {
        setError("That picture has no clear subject. Use a picture where the subject fills more of the frame.");
        return;
      }
      setCustomShape({ id: "custom", label: picture.name, mask, crop });
      setKind("shape");
      setPictureArea(area);
      setError("");
    } catch {
      setError("That picture could not be read. Try a PNG or JPEG file.");
    }
  }, [picture, pictureStrength]);

  async function savePdf() {
    setBusy(true);
    setError("");
    try {
      await downloadMazePdf(maze, { ...settings, seed, answerKey });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The PDF could not be built.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            { value: "single" as const, label: "Single maze" },
            { value: "book" as const, label: "Maze book" },
            { value: "cover" as const, label: "Cover studio" },
          ]
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={mode === item.value}
            onClick={() => setMode(item.value)}
            className={`h-8 rounded-lg px-3 text-[12px] font-medium ${
              mode === item.value
                ? "bg-amber-100 text-amber-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {mode === "book" ? (
        <MazeBook />
      ) : mode === "cover" ? (
        <MazeCover />
      ) : (
        <>
      <section className="card p-3 sm:p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Maze style</p>
            <div className="mt-0.5 flex gap-1">
              {(
                [
                  { value: "square" as const, label: "Square" },
                  { value: "round" as const, label: "Round" },
                  { value: "hex" as const, label: "Hex" },
                  { value: "pipe" as const, label: "Pipe" },
                  { value: "shape" as const, label: "Shape" },
                ]
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={kind === item.value}
                  onClick={() => setKind(item.value)}
                  className={`h-9 rounded-lg border px-3 text-[12px] font-medium ${
                    kind === item.value
                      ? "border-amber-400 bg-amber-100 text-amber-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <label className="text-[11px] font-medium text-slate-500">
            Page size
            <select
              value={paper}
              onChange={(event) => setPaper(event.target.value as MazePaper)}
              className={`${inputClass} mt-0.5 block min-w-36`}
            >
              {PAPER_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label} ({item.detail})
                </option>
              ))}
            </select>
          </label>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" className="btn-secondary h-9" onClick={newMaze}>
              <RefreshCw className="h-4 w-4" />
              New maze
            </button>
            <button type="button" className="btn-secondary h-9" onClick={surprise}>
              <Shuffle className="h-4 w-4" />
              Surprise me
            </button>
          </div>
        </div>

        {kind !== "pipe" ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-slate-500">Wall colour</span>
            {WALL_COLORS.map((item) => (
              <button
                key={item.value}
                type="button"
                title={item.label}
                aria-label={`${item.label} walls`}
                aria-pressed={wallColor.toLowerCase() === item.value}
                onClick={() => setWallColor(item.value)}
                style={{ backgroundColor: item.value }}
                className={`h-6 w-6 rounded-full border ${
                  wallColor.toLowerCase() === item.value
                    ? "border-amber-500 ring-2 ring-amber-200"
                    : "border-slate-300"
                }`}
              />
            ))}
            <label className="ml-1 flex items-center gap-1 text-[10px] text-slate-500">
              Any colour
              <input
                type="color"
                value={wallColor}
                onChange={(event) => setWallColor(event.target.value)}
                aria-label="Any wall colour"
                className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
              />
            </label>
          </div>
        ) : null}

        {kind === "square" ? (
          <>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[11px] font-medium text-slate-500">Grid</span>
            {(
              [
                { value: "square" as const, label: "Square" },
                { value: "diamond" as const, label: "Diamond" },
              ]
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={fill === item.value}
                onClick={() => setFill(item.value)}
                className={`h-7 rounded-lg border px-2.5 text-[11px] font-medium ${
                  fill === item.value
                    ? "border-amber-400 bg-amber-100 text-amber-900"
                    : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-[11px] font-medium text-slate-500">
              Wall texture
              <select
                value={texture}
                onChange={(event) => setTexture(event.target.value as MazeTexture)}
                className={`${inputClass} mt-0.5`}
              >
                {MAZE_TEXTURE_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {MAZE_TEXTURE_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-medium text-slate-500">
              Wall style
              <select
                value={wallRender}
                onChange={(event) => {
                  const next = event.target.value as MazeRender;
                  setWallRender(next);
                  /* A glow needs a bright wall. Dark ink would not show it. */
                  if (next === "neon" && wallColor === "#111827") setWallColor("#22d3ee");
                }}
                className={`${inputClass} mt-0.5`}
              >
                {MAZE_RENDER_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {MAZE_RENDER_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {wallRender === "blueprint" || wallRender === "chalk" ? (
            <p className="mt-1 text-[10px] text-amber-700">
              This style uses white walls on a dark page.
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
              Wall thickness
              <input
                type="range"
                min={50}
                max={250}
                step={10}
                value={wallThickness}
                onChange={(event) => setWallThickness(Number(event.target.value))}
                className="h-1 w-24 accent-amber-600"
              />
              <span className="w-9 text-[10px] text-slate-400">{wallThickness}%</span>
            </label>
            <label className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
              Border thickness
              <input
                type="range"
                min={50}
                max={200}
                step={10}
                value={borderThickness}
                onChange={(event) => setBorderThickness(Number(event.target.value))}
                className="h-1 w-24 accent-amber-600"
              />
              <span className="w-9 text-[10px] text-slate-400">{borderThickness}%</span>
            </label>
          </div>
          </>
        ) : null}

        {kind === "shape" ? (
          <div className="mt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-slate-500">
                Shape <span className="text-slate-400">({MAZE_SHAPES.length} outlines)</span>
              </p>
              <label className="cursor-pointer text-[11px] font-medium text-amber-700 hover:text-amber-800">
                Upload a picture
                <input type="file" accept="image/*" className="hidden" onChange={uploadShape} />
              </label>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {MAZE_SHAPES.map((shape) => {
                const active = !customShape && shapeId === shape.id;
                return (
                  <button
                    key={shape.id}
                    type="button"
                    title={shape.label}
                    aria-label={shape.label}
                    aria-pressed={active}
                    onClick={() => {
                      setShapeId(shape.id);
                      setCustomShape(null);
                    }}
                    className={`flex h-11 w-11 items-center justify-center rounded-lg border ${
                      active
                        ? "border-amber-400 bg-amber-100 text-amber-900"
                        : "border-slate-200 bg-white text-slate-500 hover:border-amber-300"
                    }`}
                  >
                    <ShapeSilhouette shape={shape} className="h-8 w-8" />
                  </button>
                );
              })}
            </div>
            {customShape ? (
              <div className="mt-1 space-y-1">
                <p className="text-[10px] text-slate-500">
                  Your shape:{" "}
                  <span className="font-medium text-slate-700">{customShape.label}</span>{" "}
                  <button
                    type="button"
                    className="text-amber-700 underline"
                    onClick={() => {
                      setCustomShape(null);
                      setPicture(null);
                    }}
                  >
                    Remove
                  </button>
                </p>
                {picture ? (
                  <>
                    <label className="flex flex-wrap items-center gap-2 text-[10px] font-medium text-slate-500">
                      Shape cut strength
                      <input
                        type="range"
                        min={20}
                        max={80}
                        step={5}
                        value={pictureStrength}
                        onChange={(event) => setPictureStrength(Number(event.target.value))}
                        className="h-1 w-28 accent-amber-600"
                      />
                      <span className="w-6 text-slate-400">{pictureStrength}</span>
                    </label>
                    <p className="text-[10px] text-slate-400">
                      Subject found: {Math.round(pictureArea * 100)}% of the picture. Raise the
                      strength if a light part of the subject is missing.
                    </p>
                  </>
                ) : null}
              </div>
            ) : (
              <p className="mt-1 text-[10px] text-slate-400">
                Pick an outline, or upload a picture: a photo, a drawing, or a cut-out with no
                background.
              </p>
            )}
          </div>
        ) : null}

        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer text-[11px] font-semibold text-amber-700 hover:text-amber-800">
              {art ? "Replace the picture" : "Picture maze: upload a picture"}
              <input type="file" accept="image/*" className="hidden" onChange={uploadArt} />
            </label>
            {art ? (
              <>
                <span className="max-w-44 truncate text-[11px] text-slate-600">{art.name}</span>
                <label className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
                  Picture strength
                  <input
                    type="range"
                    min={30}
                    max={100}
                    step={5}
                    value={artOpacity}
                    onChange={(event) => setArtOpacity(Number(event.target.value))}
                    className="h-1 w-24 accent-amber-600"
                  />
                </label>
                <button
                  type="button"
                  className="text-[11px] text-rose-600 underline"
                  onClick={() => setArt(null)}
                >
                  Remove
                </button>
              </>
            ) : (
              <p className="text-[10px] text-slate-400">
                The maze follows the subject, and the picture stays on the page. A dark subject on a
                light background works best.
              </p>
            )}
          </div>
        </div>

        <div className="mt-3">
          <p className="text-[11px] font-medium text-slate-500">Difficulty</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {MAZE_DIFFICULTIES.map((item) => (
              <button
                key={item.value}
                type="button"
                title={item.detail}
                aria-pressed={difficulty === item.value}
                onClick={() => setDifficulty(item.value)}
                className={`h-8 rounded-lg border px-3 text-[11px] font-medium ${
                  difficulty === item.value
                    ? "border-amber-400 bg-amber-100 text-amber-900"
                    : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            {MAZE_DIFFICULTIES.find((item) => item.value === difficulty)?.detail}
          </p>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="text-[11px] font-medium text-slate-500">
            Puzzle title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={60}
              className={`${inputClass} mt-0.5`}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Subtitle
            <input
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              maxLength={90}
              className={`${inputClass} mt-0.5`}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500 sm:col-span-2">
            Print instructions
            <textarea
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              rows={2}
              maxLength={200}
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12px] text-slate-700 outline-none focus:border-amber-400"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={showMarkers}
              onChange={(event) => setShowMarkers(event.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Start and finish marks
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={answerKey}
              onChange={(event) => setAnswerKey(event.target.checked)}
              className="h-4 w-4 accent-sky-600"
            />
            Add an answer key page to the PDF
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Seed
            <input
              type="number"
              min={1}
              step={1}
              value={seed}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isFinite(next) && next > 0) setSeed(Math.floor(next));
              }}
              className={`${inputClass} mt-0.5 w-28`}
            />
          </label>
          <p className="pb-1 text-[10px] text-slate-400">The same seed draws the same maze.</p>
        </div>
      </section>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
          {error}
        </p>
      ) : null}

      <section className="card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
            Print preview
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={showAnswer}
                onChange={(event) => setShowAnswer(event.target.checked)}
                className="h-4 w-4 accent-sky-600"
              />
              Show the route
            </label>
            <button
              type="button"
              className="btn-secondary h-9"
              onClick={() => downloadMazePng(maze, { ...settings, seed, answerKey }, showAnswer)}
            >
              <ImageIcon className="h-4 w-4" />
              PNG
            </button>
            <button
              type="button"
              className="btn-primary h-9"
              onClick={() => void savePdf()}
              disabled={busy}
            >
              <Download className="h-4 w-4" />
              {busy ? "Building PDF..." : "Download PDF"}
            </button>
          </div>
        </div>

        <div className="mt-3 rounded-xl bg-slate-100 p-3 sm:p-6">
          <div className="mx-auto w-full max-w-[620px] overflow-hidden bg-white shadow-xl ring-1 ring-slate-200">
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`${title || "Maze"}: a ${shapeLabel} maze with a route from start to finish.`}
              className="block h-auto w-full"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {[
            { label: "Grid", value: size },
            { label: "Route", value: `${route} cells` },
            { label: "Dead ends", value: String(maze.deadEnds) },
            { label: "Page", value: MAZE_PAPERS[paper].label },
          ].map((item) => (
            <div key={item.label} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
              <p className="text-[9px] uppercase tracking-wide text-slate-400">{item.label}</p>
              <p className="text-[11px] font-semibold text-slate-700">{item.value}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-center text-[10px] text-slate-400">
          Every maze has one route from S to E, and every branch can be walked. The PNG is 300 DPI
          for a listing picture or a thumbnail.
        </p>
      </section>
        </>
      )}
    </div>
  );
}
