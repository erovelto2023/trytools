"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import {
  MAZE_PAPERS,
  MAZE_TEXTURE_LABELS,
  MAZE_TEXTURE_VALUES,
  type MazeFill,
  type MazePaper,
  type MazeTexture,
} from "@/lib/maze/render";
import { planBook, type BookPlan, type BookSettings } from "@/lib/maze/book-plan";

/** The plan the Maze book tab saved, so the cover can use its first maze. */
function readBookPlan(): { settings: BookSettings; plan: BookPlan } | null {
  try {
    const raw = window.localStorage.getItem("maze-book-settings-v1");
    if (!raw) return null;
    const settings = JSON.parse(raw) as BookSettings;
    if (!settings || typeof settings.seed !== "number" || !Array.isArray(settings.kinds)) {
      return null;
    }
    return { settings, plan: planBook(settings) };
  } catch {
    return null;
  }
}
import {
  COVER_PAPERS,
  COVER_THEMES,
  KDP_TRIMS,
  coverSpec,
  drawCover,
  downloadCoverPdf,
  type CoverPaper,
  type CoverSettings,
  type CoverTheme,
} from "@/lib/maze/cover";

const inputClass =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-700 outline-none focus:border-amber-400";

const COVER_FILLS: { value: MazeFill; label: string }[] = [
  { value: "square", label: "Square" },
  { value: "diamond", label: "Diamond" },
];

export default function MazeCover() {
  const [title, setTitle] = useState("My Maze Book");
  const [subtitle, setSubtitle] = useState("Mazes with answers");
  const [author, setAuthor] = useState("");
  const [blurb, setBlurb] = useState(
    "Play, pause and find your way. Each page has one clear route from start to finish, and the answers sit at the back. A quiet break for a busy day."
  );
  const [trim, setTrim] = useState<MazePaper>("6x9");
  const [pages, setPages] = useState(70);
  const [paper, setPaper] = useState<CoverPaper>("white");
  const [theme, setTheme] = useState<CoverTheme>("cream");
  const [fill, setFill] = useState<MazeFill>("square");
  const [texture, setTexture] = useState<MazeTexture>("solid");
  const [seed] = useState(20260303);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [book, setBook] = useState<{ settings: BookSettings; plan: BookPlan } | null>(null);
  const [useBookMaze, setUseBookMaze] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const saved = readBookPlan();
    if (!saved) return;
    setBook(saved);
    setUseBookMaze(true);
    setTitle(saved.settings.title || "My Maze Book");
    setAuthor(saved.settings.author);
    setPages(saved.plan.totalPages);
    setFill(saved.settings.fill === "diamond" ? "diamond" : "square");
    setTexture(saved.settings.texture ?? "solid");
    if (KDP_TRIMS.includes(saved.settings.paper)) setTrim(saved.settings.paper);
  }, []);

  const settings: CoverSettings = useMemo(
    () => ({
      title,
      subtitle,
      author,
      blurb,
      trim,
      pages,
      paper,
      theme,
      fill,
      texture,
      seed,
      maze: useBookMaze && book ? book.plan.mazes[0]?.maze : undefined,
    }),
    [
      title,
      subtitle,
      author,
      blurb,
      trim,
      pages,
      paper,
      theme,
      fill,
      texture,
      seed,
      useBookMaze,
      book,
    ]
  );
  const spec = useMemo(() => coverSpec(settings), [settings]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawCover(canvas, settings, 100);
  }, [settings]);

  async function save() {
    setBusy(true);
    setError("");
    try {
      await downloadCoverPdf(settings);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cover could not be built.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="card p-3 sm:p-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-[11px] font-medium text-slate-500">
            Book title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={70}
              className={`${inputClass} mt-0.5`}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Small line above the title
            <input
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              maxLength={46}
              className={`${inputClass} mt-0.5`}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Author name
            <input
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              maxLength={50}
              className={`${inputClass} mt-0.5`}
              placeholder="Your name"
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Trim size
            <select
              value={trim}
              onChange={(event) => setTrim(event.target.value as MazePaper)}
              className={`${inputClass} mt-0.5`}
            >
              {KDP_TRIMS.map((value) => (
                <option key={value} value={value}>
                  {MAZE_PAPERS[value].label} ({MAZE_PAPERS[value].detail})
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Interior pages (even number)
            <input
              type="number"
              min={24}
              max={828}
              step={2}
              value={pages}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isFinite(next)) setPages(Math.floor(next));
              }}
              className={`${inputClass} mt-0.5`}
            />
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Paper (sets the spine width)
            <select
              value={paper}
              onChange={(event) => setPaper(event.target.value as CoverPaper)}
              className={`${inputClass} mt-0.5`}
            >
              {Object.values(COVER_PAPERS).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Maze grid on the cover
            <select
              value={fill}
              onChange={(event) => setFill(event.target.value as MazeFill)}
              className={`${inputClass} mt-0.5`}
            >
              {COVER_FILLS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Wall texture on the cover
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
          <div>
            <p className="text-[11px] font-medium text-slate-500">Cover colours</p>
            <div className="mt-0.5 flex gap-1">
              {Object.values(COVER_THEMES).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={theme === item.value}
                  onClick={() => setTheme(item.value as CoverTheme)}
                  className={`h-9 rounded-lg border px-3 text-[11px] font-medium ${
                    theme === item.value
                      ? "border-amber-400 bg-amber-100 text-amber-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <label className="text-[11px] font-medium text-slate-500 sm:col-span-2">
            Back-cover text
            <textarea
              value={blurb}
              onChange={(event) => setBlurb(event.target.value)}
              rows={4}
              maxLength={900}
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12px] text-slate-700 outline-none focus:border-amber-400"
            />
          </label>
        </div>

        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          {book ? (
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={useBookMaze}
                  onChange={(event) => setUseBookMaze(event.target.checked)}
                  className="h-4 w-4 accent-amber-600"
                />
                Front maze: maze 1 from the book plan
              </label>
              <span className="text-[10px] text-slate-500">
                {book.settings.count} mazes · {MAZE_PAPERS[book.settings.paper].label} · seed{" "}
                {book.settings.seed}
              </span>
              {!useBookMaze ? (
                <span className="text-[10px] text-amber-700">A new maze is on the cover.</span>
              ) : null}
            </div>
          ) : (
            <p className="text-[10px] text-slate-400">
              No book plan saved yet. Open Maze book, set the plan, then return here. The first
              maze of the plan goes on the cover.
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3">
          <div className="text-[11px] text-slate-600">
            <p className="font-semibold text-slate-700">
              Cover {spec.width.toFixed(2)} x {spec.height.toFixed(2)} in
            </p>
            <p className="text-[10px] text-slate-500">
              Spine {spec.spine.toFixed(2)} in · {spec.pages} pages · 0.125 in bleed on all sides
            </p>
          </div>
          <p className="max-w-xs text-[10px] text-slate-400">
            {spec.spineText
              ? "The title and the author go on the spine."
              : "KDP prints spine text only from 80 pages. This cover has a plain spine."}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className="btn-primary h-9" onClick={() => void save()} disabled={busy}>
              <Download className="h-4 w-4" />
              {busy ? "Building PDF..." : "Download cover PDF"}
            </button>
          </div>
        </div>

        {error ? (
          <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
            {error}
          </p>
        ) : null}
      </section>

      <section className="card p-3 sm:p-4">
        <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
          Cover preview (back · spine · front)
        </p>
        <div className="mt-3 rounded-xl bg-slate-100 p-3 sm:p-6">
          <div className="mx-auto w-full max-w-[860px] overflow-hidden bg-white shadow-xl ring-1 ring-slate-200">
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`Cover for ${title || "the book"}: ${spec.width.toFixed(2)} by ${spec.height.toFixed(2)} inches with a ${spec.spine.toFixed(2)} inch spine.`}
              className="block h-auto w-full"
            />
          </div>
        </div>
        <p className="mt-2 text-[10px] text-slate-400">
          One page, sized to the trim and the page count. The white box on the back is for the ISBN
          barcode that KDP adds.
        </p>
      </section>
    </div>
  );
}
