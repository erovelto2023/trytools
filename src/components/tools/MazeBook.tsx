"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { MAZE_DIFFICULTIES, type MazeDifficulty, type MazeKind } from "@/lib/maze/generate";
import {
  BOOK_COUNTS,
  BOOK_PAPER_VALUES,
  STYLE_LABELS,
  bookDifficultySummary,
  planBook,
  type BookAnswerLayout,
  type BookSettings,
} from "@/lib/maze/book-plan";
import { MAZE_SHAPES } from "@/lib/maze/shapes";
import {
  MAZE_PAPERS,
  MAZE_TEXTURE_LABELS,
  MAZE_TEXTURE_VALUES,
  type MazeFill,
  type MazePaper,
  type MazeTexture,
} from "@/lib/maze/render";
import { downloadMazeBookPdf } from "@/lib/maze/book";

const inputClass =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-700 outline-none focus:border-amber-400";

const STYLE_ORDER: MazeKind[] = ["square", "round", "hex", "pipe", "shape"];

export default function MazeBook() {
  const [title, setTitle] = useState("My Maze Book");
  const [author, setAuthor] = useState("");
  const [count, setCount] = useState(30);
  const [startDifficulty, setStartDifficulty] = useState<MazeDifficulty>("easy");
  const [endDifficulty, setEndDifficulty] = useState<MazeDifficulty>("hard");
  const [kinds, setKinds] = useState<MazeKind[]>(["square", "pipe"]);
  const [shapeId, setShapeId] = useState("star");
  const [paper, setPaper] = useState<MazePaper>("letter");
  const [fill, setFill] = useState<MazeFill>("square");
  const [texture, setTexture] = useState<MazeTexture>("solid");
  const [captions, setCaptions] = useState(true);
  const [leftPages, setLeftPages] = useState(true);
  const [answers, setAnswers] = useState(true);
  const [answersPerPage, setAnswersPerPage] = useState<BookAnswerLayout>(4);
  const [seed, setSeed] = useState(20260202);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState("");

  useEffect(() => {
    setSeed(Math.floor(Math.random() * 900000) + 100000);
  }, []);

  const settings: BookSettings = useMemo(
    () => ({
      title,
      author,
      count,
      startDifficulty,
      endDifficulty,
      kinds,
      shapeId,
      paper,
      fill,
      texture,
      captions,
      leftPages,
      answers,
      answersPerPage,
      seed,
    }),
    [
      title,
      author,
      count,
      startDifficulty,
      endDifficulty,
      kinds,
      shapeId,
      paper,
      fill,
      texture,
      captions,
      leftPages,
      answers,
      answersPerPage,
      seed,
    ]
  );

  const plan = useMemo(() => planBook(settings), [settings]);

  /* The Cover studio reads this plan, so its front cover uses the same mazes. */
  useEffect(() => {
    try {
      window.localStorage.setItem("maze-book-settings-v1", JSON.stringify(settings));
    } catch {
      /* A private window may block storage. The cover then starts fresh. */
    }
  }, [settings]);

  function toggleStyle(style: MazeKind) {
    setKinds((current) => {
      if (!current.includes(style)) return [...current, style];
      if (current.length === 1) return current;
      return current.filter((item) => item !== style);
    });
  }

  async function build() {
    setBusy(true);
    setError("");
    setProgress({ done: 0, total: plan.totalPages });
    try {
      await downloadMazeBookPdf(settings, (done, total) => setProgress({ done, total }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The book could not be built.");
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
            Author name (printed on the title page)
            <input
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              maxLength={50}
              placeholder="Optional"
              className={`${inputClass} mt-0.5`}
            />
          </label>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="text-[11px] font-medium text-slate-500">
            Mazes
            <select
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
              className={`${inputClass} mt-0.5`}
            >
              {BOOK_COUNTS.map((value) => (
                <option key={value} value={value}>
                  {value} mazes
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Start level
            <select
              value={startDifficulty}
              onChange={(event) => setStartDifficulty(event.target.value as MazeDifficulty)}
              className={`${inputClass} mt-0.5`}
            >
              {MAZE_DIFFICULTIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            End level
            <select
              value={endDifficulty}
              onChange={(event) => setEndDifficulty(event.target.value as MazeDifficulty)}
              className={`${inputClass} mt-0.5`}
            >
              {MAZE_DIFFICULTIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Trim size
            <select
              value={paper}
              onChange={(event) => setPaper(event.target.value as MazePaper)}
              className={`${inputClass} mt-0.5`}
            >
              {BOOK_PAPER_VALUES.map((value) => {
                const item = MAZE_PAPERS[value];
                return (
                  <option key={value} value={value}>
                    {item.label} ({item.detail})
                  </option>
                );
              })}
            </select>
          </label>
        </div>

        <div className="mt-3">
          <p className="text-[11px] font-medium text-slate-500">Maze styles</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {STYLE_ORDER.map((style) => {
              const active = kinds.includes(style);
              return (
                <button
                  key={style}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleStyle(style)}
                  className={`h-8 rounded-lg border px-3 text-[11px] font-medium ${
                    active
                      ? "border-amber-400 bg-amber-100 text-amber-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
                  }`}
                >
                  {STYLE_LABELS[style]}
                </button>
              );
            })}
          </div>
          {kinds.includes("shape") ? (
            <label className="mt-2 block max-w-64 text-[11px] font-medium text-slate-500">
              Shape outline
              <select
                value={shapeId}
                onChange={(event) => setShapeId(event.target.value)}
                className={`${inputClass} mt-0.5`}
              >
                {MAZE_SHAPES.map((shape) => (
                  <option key={shape.id} value={shape.id}>
                    {shape.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={captions}
              onChange={(event) => setCaptions(event.target.checked)}
              className="h-4 w-4 accent-amber-600"
            />
            Level and style under each maze
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={leftPages}
              onChange={(event) => setLeftPages(event.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Blank left page before each maze
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
            <input
              type="checkbox"
              checked={answers}
              onChange={(event) => setAnswers(event.target.checked)}
              className="h-4 w-4 accent-sky-600"
            />
            Answers at the back
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Answers per page
            <select
              value={answersPerPage}
              onChange={(event) => setAnswersPerPage(Number(event.target.value) as BookAnswerLayout)}
              disabled={!answers}
              className={`${inputClass} mt-0.5 w-24 disabled:opacity-50`}
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={4}>4</option>
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Square grid
            <select
              value={fill}
              onChange={(event) => setFill(event.target.value as MazeFill)}
              className={`${inputClass} mt-0.5 w-24`}
            >
              <option value="square">Square</option>
              <option value="diamond">Diamond</option>
            </select>
          </label>
          <label className="text-[11px] font-medium text-slate-500">
            Wall texture
            <select
              value={texture}
              onChange={(event) => setTexture(event.target.value as MazeTexture)}
              className={`${inputClass} mt-0.5 w-32`}
            >
              {MAZE_TEXTURE_VALUES.map((value) => (
                <option key={value} value={value}>
                  {MAZE_TEXTURE_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-secondary h-9"
            onClick={() => setSeed(Math.floor(Math.random() * 900000) + 100000)}
            disabled={busy}
          >
            <RefreshCw className="h-4 w-4" />
            New plan
          </button>
          <button
            type="button"
            className="btn-primary h-9"
            onClick={() => void build()}
            disabled={busy}
          >
            <Download className="h-4 w-4" />
            {busy ? "Building book…" : "Download book PDF"}
          </button>
          <p className="text-[10px] text-slate-400">
            {busy
              ? `Page ${progress.done} of ${progress.total}`
              : "Each page is a 300 DPI print image. A full book can take a minute."}
          </p>
        </div>

        {error ? (
          <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
            {error}
          </p>
        ) : null}
      </section>

      <section className="card p-3 sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-[0.1em] text-slate-500 uppercase">
            Page plan
          </p>
          <p className="text-[11px] text-slate-600">
            {plan.totalPages} pages · {count} mazes · {bookDifficultySummary(settings)} ·{" "}
            {MAZE_PAPERS[paper].label}
          </p>
        </div>
        <p className="mt-1 text-[10px] text-slate-400">
          A maze sits on a right-hand page. The answer key prints at the back, and a blank page
          keeps the count even. KDP asks for at least 24 pages.
        </p>
        {plan.totalPages < 24 ? (
          <p className="mt-1 text-[10px] font-medium text-amber-700">
            This book is under 24 pages. Choose more mazes to meet the KDP minimum.
          </p>
        ) : null}

        <div className="mt-2 grid max-h-64 grid-cols-2 gap-1 overflow-y-auto pr-1 sm:grid-cols-4">
          {plan.pages.map((page, index) => (
            <div
              key={`${page.type}-${index}`}
              className={`rounded-lg border px-2 py-1.5 ${
                page.type === "maze"
                  ? "border-amber-200 bg-amber-50"
                  : page.type === "answers"
                    ? "border-sky-200 bg-sky-50"
                    : "border-slate-200 bg-white"
              }`}
            >
              <p className="text-[9px] uppercase tracking-wide text-slate-400">Page {index + 1}</p>
              <p className="truncate text-[10px] font-medium text-slate-700">{page.label}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
