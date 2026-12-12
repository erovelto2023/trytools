"use client";

import { useEffect, type ReactNode } from "react";
import { Check, Delete, RotateCcw, Share2 } from "lucide-react";
import {
  DEFAULT_WORD_LENGTH,
  keyboardStates,
  removeLetter,
  toggleLetter,
} from "@/lib/word-guess/engine";
import type { GameStatus, GuessRow, Mark } from "@/lib/word-guess/types";

const KEYBOARD_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

const markStyle: Record<Mark, string> = {
  correct: "border-[#16794a] bg-[#16794a] text-white",
  present: "border-[#f2c94c] bg-[#f2c94c] text-[#1f2937]",
  absent: "border-[#5b6675] bg-[#5b6675] text-white",
};

const markSymbol: Record<Mark, string> = {
  correct: "✓",
  present: "◆",
  absent: "·",
};

const markLabel: Record<Mark, string> = {
  correct: "correct",
  present: "present",
  absent: "absent",
};

function tileClass(mark: Mark | null, active: boolean): string {
  const base =
    "relative grid aspect-square place-items-center rounded-md border-2 font-bold uppercase transition-colors focus-visible:outline-none";
  if (mark) return `${base} ${markStyle[mark]}`;
  if (active) return `${base} border-slate-400 bg-white text-slate-900`;
  return `${base} border-slate-200 bg-white text-slate-900`;
}

export default function WordGame({
  rows,
  current,
  answer,
  status,
  maxAttempts,
  length = DEFAULT_WORD_LENGTH,
  modeLabel,
  dateLabel,
  message,
  loading = false,
  onLetter,
  onDelete,
  onSubmit,
  onClear,
  onPlayAgain,
  playAgainLabel = "Play again",
  onShare,
  shareLabel = "Share result",
  shareNote,
  shareFallback,
  resultExtra,
  children,
}: {
  rows: GuessRow[];
  current: string;
  answer?: string;
  status: GameStatus;
  maxAttempts: number;
  length?: number;
  modeLabel: string;
  dateLabel: string;
  message: string;
  loading?: boolean;
  onLetter: (letter: string) => void;
  onDelete: () => void;
  onSubmit: () => void;
  onClear?: () => void;
  onPlayAgain?: () => void;
  playAgainLabel?: string;
  onShare?: () => void;
  shareLabel?: string;
  shareNote?: string;
  shareFallback?: string;
  resultExtra?: ReactNode;
  children?: ReactNode;
}) {
  const keyboard = keyboardStates(rows);
  const complete = status !== "playing";
  const attemptsLeft = Math.max(0, maxAttempts - rows.length);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (status !== "playing" || loading) return;

      if (event.key === "Enter") {
        if (target?.tagName === "BUTTON") return;
        event.preventDefault();
        onSubmit();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        onDelete();
      } else if (/^[a-zA-Z]$/.test(event.key)) {
        event.preventDefault();
        onLetter(event.key.toUpperCase());
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onDelete, onLetter, onSubmit, status, loading]);

  const boardRows = Array.from({ length: maxAttempts }, (_, index) => rows[index] ?? null);
  const activeIndex = rows.length;

  return (
    <div className="flex w-full flex-col items-center">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
            {modeLabel}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            {dateLabel}
          </h1>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-slate-500">
            {complete ? "Round complete" : `${attemptsLeft} tries left`}
          </p>
          <p className="text-[11px] text-slate-400">
            {rows.length} of {maxAttempts} used
          </p>
          {status === "playing" && onClear && (
            <button
              type="button"
              onClick={onClear}
              disabled={!current || loading}
              className={`mt-1 text-[11px] font-medium ${
                current && !loading ? "text-brand-600 hover:underline" : "text-slate-400"
              }`}
            >
              Clear row
            </button>
          )}
        </div>
      </div>

      <div
        tabIndex={0}
        role="group"
        aria-label="Word guess board. Type letters, then press Enter."
        className="mt-5 w-full rounded-2xl border border-slate-200 bg-white/80 p-3 shadow-xs outline-none focus-visible:border-brand-400 focus-visible:ring-4 focus-visible:ring-brand-100 sm:p-5"
      >
        <div
          role="grid"
          aria-label={`${maxAttempts} rows of ${length} letters`}
          className="mx-auto grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))`, maxWidth: `${Math.min(length * 3.4, 34)}rem` }}
        >
          {boardRows.map((row, rowIndex) => {
            const isActive = rowIndex === activeIndex && status === "playing";
            const letters = row ? row.guess.split("") : isActive ? current.split("") : [];
            return (
              <div
                key={rowIndex}
                role="row"
                aria-rowindex={rowIndex + 1}
                aria-label={
                  row
                    ? `Row ${rowIndex + 1}: ${row.guess.split("").map((letter, i) => `${letter} ${markLabel[row.marks[i]]}`).join(", ")}`
                    : isActive
                      ? `Current guess: ${current || "empty"}`
                      : `Row ${rowIndex + 1}: empty`
                }
                className="col-span-full grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
              >
                {Array.from({ length }, (_, columnIndex) => {
                  const letter = letters[columnIndex] ?? "";
                  const mark = row?.marks[columnIndex] ?? null;
                  return (
                    <div
                      key={columnIndex}
                      role="gridcell"
                      className={`${tileClass(mark, isActive && Boolean(letter))} text-[clamp(0.72rem,3.4vw,1.45rem)]`}
                    >
                      <span aria-hidden="true">{letter}</span>
                      {mark && (
                        <span
                          aria-hidden="true"
                          className={`absolute top-0.5 right-1 text-[8px] leading-none opacity-80 ${
                            mark === "present" ? "text-[#1f2937]" : "text-white"
                          }`}
                        >
                          {markSymbol[mark]}
                        </span>
                      )}
                      <span className="sr-only">
                        {letter ? `${letter}, ${mark ? markLabel[mark] : "not checked"}` : "blank"}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className={`mt-3 min-h-5 text-center text-[13px] font-medium ${
          complete ? "sr-only" : message ? "text-slate-700" : "text-transparent"
        }`}
      >
        {message || " "}
      </p>

      {complete && (
        <div className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-center">
          <p className="text-sm font-semibold text-slate-900">
            {status === "won"
              ? `You guessed it in ${rows.length} ${rows.length === 1 ? "try" : "tries"}.`
              : "No more tries."}
          </p>
          {answer && (
            <p className="mt-1.5 text-[13px] text-slate-600">
              The answer was{" "}
              <span className="rounded-md bg-white px-2 py-0.5 font-bold tracking-wider text-slate-900 ring-1 ring-slate-200">
                {answer}
              </span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {onShare && (
              <button type="button" onClick={onShare} className="btn-primary !py-2 text-[12.5px]">
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> {shareLabel}
              </button>
            )}
            {onPlayAgain && (
              <button type="button" onClick={onPlayAgain} className="btn-secondary !py-2 text-[12.5px]">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {playAgainLabel}
              </button>
            )}
            {resultExtra}
          </div>
          {shareNote && <p className="mt-2 text-[11px] text-slate-500">{shareNote}</p>}
          {shareFallback && (
            <div className="mt-3 w-full text-left">
              <label htmlFor="word-guess-share" className="sr-only">
                Share text
              </label>
              <textarea
                id="word-guess-share"
                readOnly
                value={shareFallback}
                rows={5}
                onFocus={(event) => event.currentTarget.select()}
                className="field resize-y font-mono text-[11px] leading-5"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Automatic copy was blocked. Click the text, then press Ctrl+C or Command+C.
              </p>
            </div>
          )}
        </div>
      )}

      {status === "playing" && (
        <div className="mt-4 w-full max-w-xl select-none">
          {KEYBOARD_ROWS.map((row, rowIndex) => (
            <div key={row} className="mb-1.5 flex justify-center gap-1 sm:gap-1.5">
              {rowIndex === 2 && (
                <button
                  type="button"
                  onClick={onSubmit}
                  disabled={loading}
                  aria-label="Enter guess"
                  className="flex h-11 min-w-12 flex-1 items-center justify-center rounded-md bg-brand-600 px-2 text-white transition hover:bg-brand-700 focus-visible:ring-4 focus-visible:ring-brand-200 focus-visible:outline-none disabled:opacity-50 sm:max-w-16"
                >
                  {loading ? <span className="text-[10px]">…</span> : <Check className="h-4 w-4" aria-hidden="true" />}
                </button>
              )}
              {row.split("").map((letter) => {
                const mark = keyboard[letter];
                return (
                  <button
                    key={letter}
                    type="button"
                    onClick={() => onLetter(letter)}
                    disabled={loading}
                    aria-label={mark ? `Letter ${letter}, ${markLabel[mark]}` : `Letter ${letter}`}
                    className={`relative h-11 flex-1 rounded-md border text-[12px] font-semibold transition focus-visible:ring-4 focus-visible:ring-brand-200 focus-visible:outline-none disabled:opacity-50 sm:text-[13px] ${
                      mark
                        ? markStyle[mark]
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {letter}
                    {mark && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-0.5 right-1 text-[7px] leading-none opacity-80 ${
                          mark === "present" ? "text-[#1f2937]" : "text-white"
                        }`}
                      >
                        {markSymbol[mark]}
                      </span>
                    )}
                  </button>
                );
              })}
              {rowIndex === 2 && (
                <button
                  type="button"
                  onClick={onDelete}
                  disabled={loading}
                  aria-label="Delete last letter"
                  className="flex h-11 min-w-12 flex-1 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-brand-200 focus-visible:outline-none disabled:opacity-50 sm:max-w-16"
                >
                  <Delete className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="mt-4 max-w-lg text-center text-[11.5px] leading-5 text-slate-400">
        A green tile with ✓ is right letter, right place. A yellow tile with ◆ is in the word
        elsewhere. A gray tile with · is not in the word.
      </p>
      {children}
    </div>
  );
}

export { tileClass };
