"use client";

import { useState } from "react";
import { ClipboardCheck, RotateCcw } from "lucide-react";
import {
  MAX_SCORE,
  QUIZ_CHOICES,
  QUIZ_ITEMS,
  bandFor,
  choiceLabel,
  defaultAnswers,
  groupScores,
  quizSummary,
  scoreQuiz,
  topHabits,
} from "@/lib/habits/quiz";
import { CopyButton, Hint, Segmented, ToolPanel } from "./ui";

const CHOICE_OPTIONS = QUIZ_CHOICES.map((choice) => ({
  value: String(choice.value),
  label: choice.label,
}));

export function HabitQuiz() {
  const [answers, setAnswers] = useState<number[]>(() => defaultAnswers());
  const [result, setResult] = useState<number[] | null>(null);

  const score = result ? scoreQuiz(result) : 0;
  const band = result ? bandFor(score) : null;
  const top = result ? topHabits(result) : [];
  const groups = result ? groupScores(result) : [];

  function setChoice(index: number, value: number) {
    setAnswers((previous) => previous.map((answer, position) => (position === index ? value : answer)));
    setResult(null);
  }

  function retake() {
    setAnswers(defaultAnswers());
    setResult(null);
  }

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">
            How often do these sound like you?
          </h2>
          <p className="mt-1 text-[12.5px] text-slate-500">
            Pick the closest answer for a normal week. Then press See my result.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          {QUIZ_ITEMS.length} questions
        </span>
      </div>

      <ol className="mt-4 grid gap-2">
        {QUIZ_ITEMS.map((item, index) => (
          <li
            key={item.habitId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 text-[10.5px] font-semibold text-slate-500">
                {index + 1}
              </span>
              <p className="text-[13px] font-medium text-slate-800">{item.statement}</p>
            </div>
            <Segmented
              options={CHOICE_OPTIONS}
              value={String(answers[index] ?? 1)}
              onChange={(value) => setChoice(index, Number(value))}
            />
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={() => setResult([...answers])}>
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          See my result
        </button>
      </div>

      {result && band && (
        <div
          className="mt-5 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 sm:p-5"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
                Your result
              </p>
              <p className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{band.title}</p>
              <p className="mt-1 max-w-xl text-[12.5px] leading-5 text-slate-600">{band.summary}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-medium text-slate-500">Score</p>
              <p className="text-2xl font-semibold tracking-tight text-slate-900">
                {score}
                <span className="text-[13px] font-medium text-slate-500"> / {MAX_SCORE}</span>
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Change these first
              </h3>
              {top.length === 0 ? (
                <p className="mt-2 text-[12.5px] text-slate-600">
                  No habit scored above Never. Your habits look steady.
                </p>
              ) : (
                <ul className="mt-2.5 grid gap-3">
                  {top.map((row) => (
                    <li key={row.habit.id} className="border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-slate-900">{row.habit.title}</p>
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800">
                          {choiceLabel(row.score)}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] leading-5 text-slate-600">{row.habit.why}</p>
                      <p className="mt-1 text-[12px] leading-5 text-slate-800">
                        <span className="font-semibold">Fix: </span>
                        {row.habit.fix}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-5 text-slate-600">
                        <span className="font-medium text-slate-700">First swap: </span>
                        {row.habit.swaps[0]}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Groups to watch
              </h3>
              <ul className="mt-2.5 grid gap-2.5">
                {groups.map((row) => (
                  <li key={row.group}>
                    <div className="flex items-center justify-between gap-3 text-[12px]">
                      <span className="font-medium text-slate-700">{row.label}</span>
                      <span className="shrink-0 text-slate-500">{row.average} / 3</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-500"
                        style={{ width: `${Math.max(2, (row.average / 3) * 100)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <CopyButton value={quizSummary(result)} label="Copy my result" />
            <button type="button" className="btn-secondary" onClick={retake}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake quiz
            </button>
          </div>
        </div>
      )}

      <div className="mt-4">
        <Hint>This quiz gives general information, not medical advice.</Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitQuiz;
