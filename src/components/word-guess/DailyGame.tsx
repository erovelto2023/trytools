"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, Loader2 } from "lucide-react";
import WordGame from "./WordGame";
import { copyText, shareGrid } from "@/lib/word-guess/share";
import { formatUtcDate, isRecentUtcDate, utcDateKey } from "@/lib/word-guess/date";
import { normalizeWord, removeLetter, toggleLetter } from "@/lib/word-guess/engine";
import { clearDailyState, readDailyState, writeDailyState } from "@/lib/word-guess/storage";
import { recordDailyFinished } from "@/lib/word-guess/streak";
import { formatResetCountdown, msToNextEasternDay, utcDayKey } from "@/lib/daily-date";
import { markDailyResult } from "@/lib/daily-status";
import type { DailyResponse, GameStatus, GuessRow } from "@/lib/word-guess/types";

const MAX_ATTEMPTS = 6;

type Round = DailyResponse & { guesses: string[] };

function freshRound(date: string): Round {
  return { date, maxAttempts: MAX_ATTEMPTS, status: "playing", rows: [], guesses: [] };
}

export default function DailyGame() {
  const [round, setRound] = useState<Round | null>(null);
  const [current, setCurrent] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [shareFallback, setShareFallback] = useState("");
  const [error, setError] = useState("");
  /* The finish time goes to the account record when the round ends. */
  const startedAt = useRef(Date.now());

  useEffect(() => {
    startedAt.current = Date.now();
    const today = utcDateKey();
    const saved = readDailyState();
    const usable =
      saved &&
      (saved.date === today || (isRecentUtcDate(saved.date) && saved.status === "playing"));

    if (saved && usable) {
      const restored: Round = {
        date: saved.date,
        maxAttempts: MAX_ATTEMPTS,
        status: saved.status,
        rows: Array.isArray(saved.rows) ? saved.rows : [],
        guesses: saved.guesses,
        ...(saved.answer ? { answer: saved.answer } : {}),
      };
      setRound(restored);
      if (restored.status !== "playing") {
        recordDailyFinished(restored.date);
        if (restored.date === today) markDailyResult("word-guess", { won: restored.status === "won" });
      }
      setMessage(
        restored.status === "playing"
          ? "Your round was restored."
          : restored.status === "won"
            ? `You guessed it in ${restored.rows.length} ${restored.rows.length === 1 ? "try" : "tries"}. Next word in ${formatResetCountdown(msToNextEasternDay())}.`
            : `No more tries. The answer is shown below. Next word in ${formatResetCountdown(msToNextEasternDay())}.`
      );
    } else {
      if (saved) clearDailyState();
      setRound(freshRound(today));
    }
  }, []);

  function persist(next: Round) {
    writeDailyState({
      ...next,
      savedAt: Date.now(),
    });
  }

  function startToday() {
    clearDailyState();
    setRound(freshRound(utcDateKey()));
    setCurrent("");
    setMessage("");
    setShareNote("");
    setShareFallback("");
    setError("");
  }

  async function submit() {
    if (!round || round.status !== "playing" || loading) return;
    if (current.length !== 5) {
      setMessage("Fill all five squares first.");
      return;
    }

    const guess = normalizeWord(current);
    const nextGuesses = [...round.guesses, guess];
    setLoading(true);
    setError("");
    setMessage("Checking your word…");

    try {
      const response = await fetch("/api/word-guess/daily", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          date: round.date,
          guesses: nextGuesses,
          elapsedMs: Date.now() - startedAt.current,
        }),
      });
      const data = (await response.json()) as
        | (DailyResponse & { message?: string; error?: string; today?: string })
        | { message?: string; error?: string };

      if (!response.ok) {
        if (response.status === 409) {
          startToday();
          setMessage("That puzzle closed. Today's puzzle is ready.");
          return;
        }
        setMessage(data.message ?? "That guess was not accepted. Try another word.");
        setCurrent("");
        return;
      }

      const result = data as DailyResponse;
      const correct = result.rows.at(-1)?.marks.filter((mark) => mark === "correct").length ?? 0;
      const present = result.rows.at(-1)?.marks.filter((mark) => mark === "present").length ?? 0;

      const next: Round = {
        date: result.date,
        maxAttempts: result.maxAttempts,
        status: result.status as GameStatus,
        rows: result.rows as GuessRow[],
        guesses: nextGuesses,
        ...(result.answer ? { answer: result.answer } : {}),
      };

      setRound(next);
      setCurrent("");
      setMessage(
        result.status === "won"
          ? `You got it in ${result.rows.length} ${result.rows.length === 1 ? "try" : "tries"}. Next word in ${formatResetCountdown(msToNextEasternDay())}.`
          : result.status === "lost"
            ? `No more tries. The answer is ${result.answer}. Next word in ${formatResetCountdown(msToNextEasternDay())}.`
            : `Not quite — ${correct} correct, ${present} present.`
      );
      persist(next);
      if (next.status !== "playing") {
        recordDailyFinished(next.date);
        if (next.date === utcDayKey()) markDailyResult("word-guess", { won: next.status === "won" });
      }
    } catch {
      setError("The puzzle service did not answer. Check your connection and try again.");
      setMessage("The guess was not sent.");
    } finally {
      setLoading(false);
    }
  }

  function addLetter(letter: string) {
    if (!round || round.status !== "playing" || loading) return;
    setCurrent((value) => toggleLetter(value, letter, 5));
    if (message) setMessage("");
  }

  function deleteLetter() {
    setCurrent((value) => removeLetter(value));
  }

  async function share() {
    if (!round) return;
    const text = shareGrid(formatUtcDate(round.date), round.rows, round.maxAttempts);
    const copied = await copyText(text);
    setShareNote(
      copied
        ? "Result copied. It shows your pattern and the date, not the answer."
        : "Copy failed. Copy the text below instead."
    );
    setShareFallback(copied ? "" : text);
  }

  if (!round) {
    return (
      <div className="flex min-h-80 items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <p className="inline-flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading today&apos;s puzzle…
        </p>
      </div>
    );
  }

  const today = utcDateKey();
  const stale = round.date !== today;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          One shared answer per Eastern date
        </span>
        <Link href="/word-guess/how-to-play" className="font-medium text-brand-600 hover:underline">
          How daily puzzles work
        </Link>
      </div>

      {stale && round.status === "playing" && (
        <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          This round started on {formatUtcDate(round.date)} (Eastern). Finish it even if your local date
          has changed.
        </p>
      )}

      <WordGame
        rows={round.rows}
        current={current}
        answer={round.answer}
        status={round.status}
        maxAttempts={round.maxAttempts}
        modeLabel="Daily puzzle"
        dateLabel={`Daily puzzle — ${formatUtcDate(round.date)}`}
        message={error || message}
        loading={loading}
        onLetter={addLetter}
        onDelete={deleteLetter}
        onSubmit={submit}
        onClear={() => setCurrent("")}
        onShare={round.status === "playing" ? undefined : share}
        shareNote={shareNote || "The shared grid never includes the answer."}
        shareFallback={shareFallback}
        resultExtra={
          <>
            {stale && (
              <button type="button" onClick={startToday} className="btn-secondary !py-2 text-[12.5px]">
                Play today&apos;s puzzle
              </button>
            )}
            <Link
              href="/word-guess/play/custom?sample=builtin-starter&practice=1"
              className="btn-secondary !py-2 text-[12.5px]"
            >
              Try practice
            </Link>
          </>
        }
      >
        {round.status === "playing" && round.rows.length === 0 && (
          <p className="mt-4 max-w-md text-center text-[11.5px] leading-5 text-slate-400">
            Type with your keyboard or tap the keys. Press Enter to send a word, Backspace to delete
            a letter.
          </p>
        )}
      </WordGame>
    </div>
  );
}
