"use client";

import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, ListChecks, Loader2, Star } from "lucide-react";
import {
  ENGAGEMENT_LABELS,
  questionAnswered,
  type EngagementAnswer,
  type EngagementKind,
  type EngagementResults,
  type PublicEngagement,
  type PublicQuestion,
  type QuestionResult,
} from "@/lib/engagement";

type Grade = { score: number; total: number; correct: Record<string, number> };
type Stored = { grade: Grade | null };

const kindIcon: Record<EngagementKind, typeof Star> = {
  poll: BarChart3,
  rating: Star,
  survey: ListChecks,
  quiz: CheckCircle2,
};

const submitLabel: Record<EngagementKind, string> = {
  poll: "Vote",
  rating: "Send rating",
  survey: "Send answers",
  quiz: "Check my score",
};

const storageKey = (id: string) => `tt-engagement:${id}`;

function resultFor(results: EngagementResults, questionId: string): QuestionResult | undefined {
  return results.questions.find((item) => item.questionId === questionId);
}

/** Polls, ratings, surveys and quizzes for the end of a post. */
export default function EngagementWidget({
  postSlug,
  engagements,
  preview = false,
}: {
  postSlug: string;
  engagements: PublicEngagement[];
  preview?: boolean;
}) {
  if (engagements.length === 0) return null;

  return (
    <section aria-label="Polls and feedback" className="mt-10 space-y-4">
      {engagements.map((engagement) => (
        <EngagementCard
          key={engagement.id}
          postSlug={postSlug}
          engagement={engagement}
          preview={preview}
        />
      ))}
    </section>
  );
}

function EngagementCard({
  postSlug,
  engagement,
  preview,
}: {
  postSlug: string;
  engagement: PublicEngagement;
  preview: boolean;
}) {
  const [values, setValues] = useState<Record<string, number | number[] | string>>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<EngagementResults | null>(null);
  const [grade, setGrade] = useState<Grade | null>(null);
  const Icon = kindIcon[engagement.kind];

  useEffect(() => {
    if (preview) return;
    let stored: Stored | null = null;
    try {
      const raw = window.localStorage.getItem(storageKey(engagement.id));
      if (raw) stored = JSON.parse(raw) as Stored;
    } catch {
      stored = null;
    }
    if (!stored) return;

    let alive = true;
    fetch(
      `/api/blog/engagement?slug=${encodeURIComponent(postSlug)}&id=${encodeURIComponent(
        engagement.id
      )}`
    )
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { results?: EngagementResults } | null) => {
        if (!alive || !data?.results) return;
        setResults(data.results);
        setGrade(stored?.grade ?? null);
        setDone(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [engagement.id, postSlug, preview]);

  function setValue(question: PublicQuestion, value: number | number[] | string) {
    setValues((current) => ({ ...current, [question.id]: value }));
    setError("");
  }

  function toggleMultiple(question: PublicQuestion, index: number) {
    const current = Array.isArray(values[question.id]) ? (values[question.id] as number[]) : [];
    const next = current.includes(index)
      ? current.filter((item) => item !== index)
      : [...current, index].sort((a, b) => a - b);
    setValue(question, next);
  }

  async function submit() {
    if (preview || sending) return;
    if (engagement.questions.some((question) => !questionAnswered(question, values[question.id]))) {
      setError("Answer every question before you send.");
      return;
    }

    const answers: EngagementAnswer[] = engagement.questions.map((question) => ({
      questionId: question.id,
      value:
        question.type === "multiple"
          ? ((values[question.id] as number[]) ?? [])
          : question.type === "text"
            ? String(values[question.id] ?? "").trim()
            : Number(values[question.id]),
    }));

    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/blog/engagement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postSlug, engagementId: engagement.id, answers }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        results?: EngagementResults;
        grade?: Grade | null;
      };
      if (!response.ok || !data.results) {
        setError(data.error ?? "Could not send your answer. Please try again.");
        return;
      }
      setResults(data.results);
      setGrade(data.grade ?? null);
      setDone(true);
      try {
        window.localStorage.setItem(
          storageKey(engagement.id),
          JSON.stringify({ grade: data.grade ?? null } as Stored)
        );
      } catch {
        // The answer is saved on the server. Storage may be off in this browser.
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-100 ring-inset">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {ENGAGEMENT_LABELS[engagement.kind]}
        </span>
        <h2 className="mt-2 text-lg font-semibold tracking-tight text-slate-900">
          {engagement.title}
        </h2>
        {engagement.intro && (
          <p className="mt-1 text-[13px] leading-6 text-slate-500">{engagement.intro}</p>
        )}
      </div>

      <div className="px-5 py-5 sm:px-6">
        {done && results ? (
          <div>
            {grade && engagement.kind === "quiz" && (
              <div className="mb-4 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-[13px] font-semibold text-brand-700">
                You got {grade.score} of {grade.total} right.
              </div>
            )}
            <ResultsView engagement={engagement} results={results} />
            <p className="mt-4 text-[11px] text-slate-400">
              {results.total === 1 ? "1 answer so far." : `${results.total} answers so far.`}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {engagement.questions.map((question, index) => (
              <fieldset key={question.id}>
                <legend className="text-[13.5px] font-medium text-slate-800">
                  {engagement.questions.length > 1 ? `${index + 1}. ` : ""}
                  {question.prompt}
                </legend>

                {question.type === "single" && (
                  <div className="mt-2 space-y-1.5">
                    {question.options.map((option, optionIndex) => {
                      const checked = values[question.id] === optionIndex;
                      return (
                        <label
                          key={optionIndex}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] transition ${
                            checked
                              ? "border-brand-300 bg-brand-50/60 text-slate-900 ring-1 ring-brand-200"
                              : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`${engagement.id}-${question.id}`}
                            checked={checked}
                            onChange={() => setValue(question, optionIndex)}
                            className="h-4 w-4 accent-brand-600"
                          />
                          {option}
                        </label>
                      );
                    })}
                  </div>
                )}

                {question.type === "multiple" && (
                  <div className="mt-2 space-y-1.5">
                    {question.options.map((option, optionIndex) => {
                      const picked =
                        Array.isArray(values[question.id]) &&
                        (values[question.id] as number[]).includes(optionIndex);
                      return (
                        <label
                          key={optionIndex}
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] transition ${
                            picked
                              ? "border-brand-300 bg-brand-50/60 text-slate-900 ring-1 ring-brand-200"
                              : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={picked}
                            onChange={() => toggleMultiple(question, optionIndex)}
                            className="h-4 w-4 accent-brand-600"
                          />
                          {option}
                        </label>
                      );
                    })}
                  </div>
                )}

                {question.type === "scale" && (
                  <div className="mt-2">
                    <div className="flex flex-wrap gap-2">
                      {[1, 2, 3, 4, 5].map((number) => {
                        const checked = values[question.id] === number;
                        return (
                          <button
                            key={number}
                            type="button"
                            aria-pressed={checked}
                            aria-label={`${number} out of 5`}
                            onClick={() => setValue(question, number)}
                            className={`grid h-10 w-10 place-items-center rounded-xl border text-[13px] font-semibold transition ${
                              checked
                                ? "border-brand-500 bg-brand-600 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700"
                            }`}
                          >
                            {number}
                          </button>
                        );
                      })}
                    </div>
                    {(question.minLabel || question.maxLabel) && (
                      <div className="mt-1.5 flex justify-between gap-3 text-[11px] text-slate-400">
                        <span>{question.minLabel || "1"}</span>
                        <span>{question.maxLabel || "5"}</span>
                      </div>
                    )}
                  </div>
                )}

                {question.type === "text" && (
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={typeof values[question.id] === "string" ? (values[question.id] as string) : ""}
                    onChange={(event) => setValue(question, event.target.value)}
                    placeholder="Write your answer…"
                    aria-label={question.prompt}
                    className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-[13px] leading-6 text-slate-800 outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
                  />
                )}
              </fieldset>
            ))}

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] text-rose-700"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={submit}
                disabled={sending || preview}
                className="btn-primary"
              >
                {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {sending ? "Sending…" : preview ? "Answers are off in preview" : submitLabel[engagement.kind]}
              </button>
              {preview && (
                <p className="text-[11px] text-slate-400">Readers can answer this on the live post.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function ResultsView({
  engagement,
  results,
}: {
  engagement: PublicEngagement;
  results: EngagementResults;
}) {
  if (results.total === 0) {
    return <p className="text-[13px] text-slate-500">No answers yet. Be the first.</p>;
  }

  return (
    <div className="space-y-5">
      <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Results</p>
      {engagement.kind === "quiz" && typeof results.averageScore === "number" && (
        <p className="text-[13px] font-medium text-slate-700">
          Average score: {results.averageScore} out of {engagement.questions.length}
        </p>
      )}
      {engagement.questions.map((question) => {
        const result = resultFor(results, question.id);
        if (!result) return null;

        if (question.type === "text") {
          return (
            <div key={question.id}>
              <p className="text-[13px] font-medium text-slate-800">{question.prompt}</p>
              <p className="mt-1 text-[12.5px] text-slate-500">
                {(result.textCount ?? 0) === 1
                  ? "1 written answer"
                  : `${result.textCount ?? 0} written answers`}
              </p>
            </div>
          );
        }

        if (question.type === "scale") {
          const counts = result.counts ?? [0, 0, 0, 0, 0];
          return (
            <div key={question.id}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[13px] font-medium text-slate-800">{question.prompt}</p>
                {typeof result.average === "number" && (
                  <p className="text-[12px] font-semibold text-brand-700">
                    Average {result.average} / 5
                  </p>
                )}
              </div>
              <ResultBars
                labels={["5", "4", "3", "2", "1"]}
                counts={[counts[4] ?? 0, counts[3] ?? 0, counts[2] ?? 0, counts[1] ?? 0, counts[0] ?? 0]}
                total={result.answered}
              />
              {(question.minLabel || question.maxLabel) && (
                <div className="mt-1 flex justify-between text-[10.5px] text-slate-400">
                  <span>1 · {question.minLabel || "Low"}</span>
                  <span>5 · {question.maxLabel || "High"}</span>
                </div>
              )}
            </div>
          );
        }

        const counts = result.counts ?? question.options.map(() => 0);
        return (
          <div key={question.id}>
            <p className="text-[13px] font-medium text-slate-800">{question.prompt}</p>
            <ResultBars labels={question.options} counts={counts} total={result.answered} />
          </div>
        );
      })}
    </div>
  );
}

function ResultBars({
  labels,
  counts,
  total,
}: {
  labels: string[];
  counts: number[];
  total: number;
}) {
  return (
    <ul className="mt-2 space-y-2">
      {labels.map((label, index) => {
        const count = counts[index] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <li key={`${label}-${index}`}>
            <div className="flex items-center justify-between gap-3 text-[12.5px]">
              <span className="text-slate-700">{label}</span>
              <span className="shrink-0 text-slate-500">
                {count} · {pct}%
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
