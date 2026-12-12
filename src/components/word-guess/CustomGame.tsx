"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Play, Plus } from "lucide-react";
import WordGame from "./WordGame";
import { BUILTIN_LISTS, builtinList } from "@/lib/word-guess/sample-lists";
import { listLengths } from "@/lib/word-guess/parse";
import {
  normalizeWord,
  removeLetter,
  scoreGuess,
  toggleLetter,
  DEFAULT_ATTEMPTS,
  MAX_ATTEMPTS,
  MIN_ATTEMPTS,
} from "@/lib/word-guess/engine";
import {
  clearCustomRound,
  randomWord,
  readCustomRound,
  readLists,
  StorageUnavailableError,
  writeCustomRound,
} from "@/lib/word-guess/storage";
import type { GameStatus, GuessRow, WordList } from "@/lib/word-guess/types";

type Round = {
  answer: string;
  rows: GuessRow[];
  status: GameStatus;
};

export default function CustomGame({
  listId,
  sampleId,
  practice = false,
}: {
  listId?: string;
  sampleId?: string;
  practice?: boolean;
}) {
  const [saved, setSaved] = useState<WordList[]>([]);
  const [list, setList] = useState<WordList | null>(null);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState("");
  const [wordLength, setWordLength] = useState(5);
  const [attempts, setAttempts] = useState(DEFAULT_ATTEMPTS);
  const [round, setRound] = useState<Round | null>(null);
  const [current, setCurrent] = useState("");
  const [message, setMessage] = useState("");
  const [setupError, setSetupError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const lists = await readLists().catch((error) => {
          if (error instanceof StorageUnavailableError) setStorageError(error.message);
          return [] as WordList[];
        });
        if (cancelled) return;
        setSaved(lists.filter((item) => !item.archived));

        const wanted = sampleId
          ? builtinList(sampleId) ?? null
          : listId
            ? builtinList(listId) ?? lists.find((item) => item.id === listId) ?? null
            : null;

        if (wanted) {
          setList(wanted);
          const savedRound = readCustomRound();
          const lengthOk = listLengths(wanted.words).includes(savedRound?.length ?? -1);
          if (savedRound && savedRound.listId === wanted.id && lengthOk && wanted.words.includes(savedRound.answer)) {
            setWordLength(savedRound.length);
            setAttempts(savedRound.attempts);
            setRound({ answer: savedRound.answer, rows: savedRound.rows, status: savedRound.status });
            setMessage(
              savedRound.status === "playing"
                ? "Your custom round was restored."
                : savedRound.status === "won"
                  ? `You guessed it in ${savedRound.rows.length} ${savedRound.rows.length === 1 ? "try" : "tries"}.`
                  : `No more tries. The answer is ${savedRound.answer}.`
            );
          }
        } else if (listId) {
          setSetupError("That list was not found. Choose another list below.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [listId, sampleId]);

  const lengths = useMemo(() => listLengths(list?.words ?? []), [list]);
  const words = useMemo(
    () => (list ? list.words.filter((word) => word.length === wordLength) : []),
    [list, wordLength]
  );
  const wordSet = useMemo(() => new Set(words), [words]);

  useEffect(() => {
    if (list && lengths.length > 0 && !lengths.includes(wordLength)) {
      setWordLength(lengths.includes(5) ? 5 : lengths[0]);
    }
  }, [list, lengths, wordLength]);

  function choose(next: WordList) {
    clearCustomRound();
    setList(next);
    setRound(null);
    setCurrent("");
    setMessage("");
    setSetupError("");
    const nextLengths = listLengths(next.words);
    setWordLength(nextLengths.includes(5) ? 5 : (nextLengths[0] ?? 5));
  }

  function startRound() {
    if (!list) return;
    if (words.length === 0) {
      setSetupError("This list has no words at this length. Choose another length.");
      return;
    }
    const answer = randomWord(words);
    const nextRound: Round = { answer, rows: [], status: "playing" };
    setRound(nextRound);
    setCurrent("");
    writeCustomRound({
      listId: list.id,
      length: wordLength,
      attempts,
      answer,
      guesses: [],
      rows: [],
      status: "playing",
    });
    setMessage(
      words.length === 1
        ? "Only one word is in this list, so the answer may be easy to guess."
        : ""
    );
    setSetupError("");
  }

  function submit() {
    if (!round || round.status !== "playing") return;
    if (current.length !== wordLength) {
      setMessage(`Fill all ${wordLength} squares first.`);
      return;
    }
    const guess = normalizeWord(current);
    if (!wordSet.has(guess)) {
      setMessage(`Use a word from “${list?.title ?? "your list"}” at this length.`);
      return;
    }

    const marks = scoreGuess(round.answer, guess);
    const rows = [...round.rows, { guess, marks }];
    const won = guess === round.answer;
    const lost = !won && rows.length >= attempts;
    const nextRound: Round = { ...round, rows, status: won ? "won" : lost ? "lost" : "playing" };
    setRound(nextRound);
    setCurrent("");
    if (list) {
      writeCustomRound({
        listId: list.id,
        length: wordLength,
        attempts,
        answer: round.answer,
        guesses: rows.map((row) => row.guess),
        rows,
        status: nextRound.status,
      });
    }
    setMessage(
      won
        ? `You got it in ${rows.length} ${rows.length === 1 ? "try" : "tries"}.`
        : lost
          ? `No more tries. The answer is ${round.answer}.`
          : `Not quite — ${marks.filter((mark) => mark === "correct").length} correct, ${
              marks.filter((mark) => mark === "present").length
            } present.`
    );
  }

  function playAgain() {
    if (!words.length) return;
    let answer = randomWord(words);
    if (words.length > 1 && answer === round?.answer) {
      answer = words[(words.indexOf(answer) + 1) % words.length];
    }
    setRound({ answer, rows: [], status: "playing" });
    setCurrent("");
    setMessage("");
    if (list) {
      writeCustomRound({
        listId: list.id,
        length: wordLength,
        attempts,
        answer,
        guesses: [],
        rows: [],
        status: "playing",
      });
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <p className="inline-flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading lists…
        </p>
      </div>
    );
  }

  if (round && list) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <button
          type="button"
          onClick={() => {
            clearCustomRound();
            setRound(null);
            setMessage("");
            setCurrent("");
          }}
          className="mb-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Choose another list
        </button>
        <WordGame
          rows={round.rows}
          current={current}
          answer={round.answer}
          status={round.status}
          maxAttempts={attempts}
          length={wordLength}
          modeLabel={practice ? "Practice round" : "Custom round"}
          dateLabel={list.title}
          message={message}
          onLetter={(letter) =>
            setCurrent((value) => toggleLetter(value, letter, wordLength))
          }
          onDelete={() => setCurrent((value) => removeLetter(value))}
          onSubmit={submit}
          onPlayAgain={round.status === "playing" ? undefined : playAgain}
          playAgainLabel="New word"
          resultExtra={
            <>
              <Link
                href={`/word-guess/play/custom${list.builtin ? `?sample=${list.id}` : `?list=${list.id}`}`}
                onClick={() => clearCustomRound()}
                className="btn-secondary !py-2 text-[12.5px]"
              >
                Set up again
              </Link>
              {!list.builtin && (
                <Link
                  href={`/word-guess/lists/new?id=${list.id}`}
                  className="btn-secondary !py-2 text-[12.5px]"
                >
                  Edit list
                </Link>
              )}
            </>
          }
        >
          <p className="mt-4 max-w-md text-center text-[11.5px] leading-5 text-slate-400">
            Answers and guesses both come from this list. Nothing leaves your browser.
          </p>
        </WordGame>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
        {practice ? "Practice" : "Custom round"}
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
        Play with a word list
      </h1>
      <p className="mt-2 max-w-xl text-[13.5px] leading-6 text-slate-600">
        Choose a saved list or a built-in list, then pick one word length and a number of tries.
        Answers and guesses come from the same list. Lists stay on this device.
      </p>

      {storageError && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
          {storageError} Built-in lists still work, but saved lists cannot open.
        </p>
      )}

      {list ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                {list.builtin ? "Built-in list" : "My list"}
              </p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">{list.title}</h2>
              <p className="mt-1 text-[12.5px] text-slate-500">
                {list.words.length} words · {lengths.join(", ")} letters
              </p>
            </div>
            <button
              type="button"
                              onClick={() => {
                clearCustomRound();
                setList(null);
                setSetupError("");
              }}
              className="text-[12px] font-medium text-brand-600 hover:underline"
            >
              Change list
            </button>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Word length</span>
              <select
                value={wordLength}
                onChange={(event) => setWordLength(Number(event.target.value))}
                className="field"
              >
                {lengths.map((length) => (
                  <option key={length} value={length}>
                    {length} letters
                  </option>
                ))}
              </select>
              <span className="mt-1.5 block text-[11px] text-slate-500">
                {words.length} {words.length === 1 ? "word" : "words"} at this length
              </span>
            </label>

            <label className="block">
              <span className="label">Tries</span>
              <select
                value={attempts}
                onChange={(event) => setAttempts(Number(event.target.value))}
                className="field"
              >
                {Array.from({ length: MAX_ATTEMPTS - MIN_ATTEMPTS + 1 }, (_, index) => MIN_ATTEMPTS + index).map(
                  (value) => (
                    <option key={value} value={value}>
                      {value} tries
                    </option>
                  )
                )}
              </select>
            </label>
          </div>

          {words.length === 1 && (
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
              This length has one word, so the answer is predictable. Play for practice or choose
              another length.
            </p>
          )}
          {words.length === 0 && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
              No words match this length. Choose another length or edit the list.
            </p>
          )}
          {setupError && (
            <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
              {setupError}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={startRound}
              disabled={words.length === 0}
              className="btn-primary"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {practice ? "Start practice" : "Start round"}
            </button>
            <Link href="/word-guess/lists/new" className="btn-secondary">
              Create another list
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {setupError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
              {setupError}
            </p>
          )}

          <div>
            <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Built-in lists
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {BUILTIN_LISTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => choose(item)}
                  className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
                >
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-[12px] leading-5 text-slate-500">{item.description}</p>
                  <p className="mt-2 text-[11px] font-medium text-brand-600">
                    {item.words.length} words · {listLengths(item.words).join(", ")} letters
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                My lists
              </h2>
              <Link href="/word-guess/lists/new" className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New list
              </Link>
            </div>
            {saved.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center">
                <p className="text-sm font-medium text-slate-700">No saved lists yet.</p>
                <p className="mt-1 text-[12px] text-slate-500">
                  Paste words or import a text or CSV file. It stays in this browser.
                </p>
                <Link href="/word-guess/lists/new" className="btn-primary mt-3 !py-2 text-[12.5px]">
                  Create a list
                </Link>
              </div>
            ) : (
              <div className="mt-3 grid gap-2">
                {saved.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => choose(item)}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <span>
                      <span className="block text-sm font-medium text-slate-900">{item.title}</span>
                      <span className="block text-[11.5px] text-slate-500">
                        {item.words.length} words · {listLengths(item.words).join(", ")} letters
                      </span>
                    </span>
                    <span className="text-[11.5px] font-semibold text-brand-600">Play</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <p className="mt-6 text-[11.5px] leading-5 text-slate-400">
        A custom round does not change your daily result.{" "}
        <Link href="/word-guess/privacy" className="font-medium text-brand-600 hover:underline">
          How your lists are stored
        </Link>
        .
      </p>
    </div>
  );
}
