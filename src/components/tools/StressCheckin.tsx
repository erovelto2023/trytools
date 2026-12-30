"use client";

import { useMemo, useState } from "react";
import { Check, Gauge, Info, RotateCcw, Trash2 } from "lucide-react";
import {
  STRESS_MAX,
  STRESS_OPTIONS,
  STRESS_QUESTIONS,
  stressBand,
} from "@/lib/wellness/stress";
import { Hint, ToolPanel } from "./ui";
import { dateLabel, newId, todayKey, useLocalValue } from "./wellness-shared";

type SavedCheckin = {
  id: string;
  date: string;
  score: number;
  band: string;
};

type StressStore = {
  answers: Record<string, number>;
  history: SavedCheckin[];
};

const STORAGE_KEY = "trytools-stress-checkin";
const EMPTY: StressStore = { answers: {}, history: [] };

function parseStore(raw: string | null): StressStore | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StressStore> | null;
    if (!value || typeof value !== "object") return null;
    const answers: Record<string, number> = {};
    if (value.answers && typeof value.answers === "object") {
      const source = value.answers as Record<string, unknown>;
      for (const question of STRESS_QUESTIONS) {
        const answer = source[question.id];
        if (typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer <= 3) {
          answers[question.id] = answer;
        }
      }
    }
    const history: SavedCheckin[] = [];
    if (Array.isArray(value.history)) {
      for (const item of value.history) {
        if (
          item &&
          typeof item === "object" &&
          typeof item.id === "string" &&
          typeof item.date === "string" &&
          typeof item.score === "number" &&
          typeof item.band === "string"
        ) {
          history.push({
            id: item.id,
            date: item.date,
            score: Math.min(STRESS_MAX, Math.max(0, Math.round(item.score))),
            band: item.band,
          });
        }
      }
    }
    return { answers, history };
  } catch {
    return null;
  }
}

export default function StressCheckin() {
  const [store, setStore] = useLocalValue<StressStore>(STORAGE_KEY, EMPTY, parseStore);
  const [saved, setSaved] = useState(false);

  const answered = useMemo(
    () => STRESS_QUESTIONS.filter((question) => typeof store.answers[question.id] === "number").length,
    [store.answers]
  );
  const complete = answered === STRESS_QUESTIONS.length;
  const score = useMemo(
    () =>
      complete
        ? STRESS_QUESTIONS.reduce((sum, question) => sum + (store.answers[question.id] ?? 0), 0)
        : 0,
    [complete, store.answers]
  );
  const band = complete ? stressBand(score) : null;

  function setAnswer(questionId: string, value: number) {
    setStore((current) => ({ ...current, answers: { ...current.answers, [questionId]: value } }));
    setSaved(false);
  }

  function saveCheckin() {
    if (!band || !complete) return;
    const entry: SavedCheckin = {
      id: newId(),
      date: todayKey(),
      score,
      band: band.label,
    };
    setStore((current) => ({ ...current, history: [entry, ...current.history] }));
    setSaved(true);
  }

  function resetAnswers() {
    if (!window.confirm("Clear your answers for this check-in?")) return;
    setStore((current) => ({ ...current, answers: {} }));
    setSaved(false);
  }

  function removeHistory(id: string) {
    setStore((current) => ({
      ...current,
      history: current.history.filter((entry) => entry.id !== id),
    }));
  }

  function clearHistory() {
    if (!window.confirm("Delete all saved check-ins? This cannot be undone.")) return;
    setStore((current) => ({ ...current, history: [] }));
  }

  async function downloadHistory() {
    if (store.history.length === 0) return;
    const { downloadTextPdf } = await import("@/lib/print/textPdf");
    await downloadTextPdf(
      [
        { kind: "title", text: "Stress & burnout check-ins" },
        {
          kind: "meta",
          text: `${store.history.length} saved ${store.history.length === 1 ? "check-in" : "check-ins"} · scores out of ${STRESS_MAX}`,
        },
        {
          kind: "list",
          items: store.history.map(
            (entry) => `${dateLabel(entry.date, true)} — ${entry.score} / ${STRESS_MAX} · ${entry.band} strain`
          ),
        },
        {
          kind: "footer",
          text: "A self-reflection aid, not a diagnosis or medical advice. If stress feels too heavy, talk to a doctor, counselor or someone you trust.",
        },
      ],
      "stress-checkins.pdf",
      "Stress and burnout check-ins"
    );
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
          <Gauge className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Stress &amp; Burnout Check-in
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Answer nine short questions about the last two weeks to see how much strain you carry,
            with a few small steps that may help.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Over the last two weeks…
        </h3>
        <p className="text-[12px] font-medium text-slate-500 tabular-nums">
          {answered} of {STRESS_QUESTIONS.length} answered
        </p>
      </div>

      <ol className="mt-3 space-y-3">
        {STRESS_QUESTIONS.map((question, index) => (
          <li key={question.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-amber-50 text-[11px] font-semibold text-amber-700">
                {index + 1}
              </span>
              <p className="text-[13px] leading-6 font-medium text-slate-800">{question.text}</p>
            </div>
            <div
              className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
              role="group"
              aria-label={question.text}
            >
              {STRESS_OPTIONS.map((option) => {
                const active = store.answers[question.id] === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAnswer(question.id, option.value)}
                    className={`rounded-xl px-2.5 py-2 text-[12px] font-medium transition ${
                      active
                        ? "bg-amber-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-5" aria-live="polite">
        {band ? (
          <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-amber-700 uppercase">
                  Your check-in result
                </p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                  {band.label} strain
                </p>
              </div>
              <p className="text-3xl font-semibold tracking-tight text-amber-700 tabular-nums">
                {score}
                <span className="text-base font-medium text-slate-500"> / {STRESS_MAX}</span>
              </p>
            </div>
            <p className="mt-2 text-[13px] leading-6 text-slate-700">{band.summary}</p>
            <ul className="mt-3 space-y-1.5">
              {band.steps.map((step) => (
                <li
                  key={step}
                  className="flex items-start gap-2 text-[12.5px] leading-5 text-slate-700"
                >
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className="btn-primary" onClick={saveCheckin}>
                <Check className="h-4 w-4" aria-hidden="true" />
                {saved ? "Saved to history" : "Save check-in"}
              </button>
              <button
                type="button"
                className="btn-ghost !py-2 text-[12px]"
                onClick={resetAnswers}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset answers
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[13px] leading-6 text-slate-500">
              Answer all {STRESS_QUESTIONS.length} questions to see your score and a few next steps.
              Your answers save in this browser as you go.
            </p>
          </div>
        )}
      </div>

      <section className="mt-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Saved check-ins
          </h3>
          {store.history.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="text-[12px] font-semibold text-amber-700 hover:underline"
                onClick={() => void downloadHistory()}
              >
                Download history PDF
              </button>
              <button
                type="button"
                className="btn-ghost !py-1.5 text-[12px]"
                onClick={clearHistory}
              >
                Clear history
              </button>
            </div>
          )}
        </div>
        {store.history.length === 0 ? (
          <p className="mt-2 text-[13px] text-slate-500">
            No saved check-ins yet. Finish the questions and save one to see how things change over
            time.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {store.history.map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900">
                    {dateLabel(entry.date, true)}
                  </p>
                  <p className="mt-0.5 text-[12px] text-slate-500">
                    {entry.band} strain · {entry.score} / {STRESS_MAX}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeHistory(entry.id)}
                  aria-label={`Delete check-in from ${dateLabel(entry.date, true)}`}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          This check-in is a self-reflection aid. It is not a diagnosis or medical advice. If stress
          feels too heavy, or you have thoughts of harming yourself, contact your local emergency
          services or a crisis line right away.
        </span>
      </div>
      <div className="mt-2">
        <Hint>Your answers and history stay on this device only and are never sent to a server.</Hint>
      </div>
    </ToolPanel>
  );
}
