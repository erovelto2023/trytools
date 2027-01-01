"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Trophy, RefreshCw, CheckCircle2, XCircle, ChevronRight } from "lucide-react";

interface Term {
  slug: string;
  term: string;
  shortDefinition: string;
  category?: string;
  contentLevel?: string;
}

interface Question {
  term: Term;
  choices: string[];
  correctIndex: number;
}

function buildQuiz(terms: Term[], count = 10): Question[] {
  const pool = [...terms].sort(() => Math.random() - 0.5).slice(0, Math.min(count * 3, terms.length));
  const questions: Question[] = [];

  for (const term of pool.slice(0, count)) {
    const distractors = pool
      .filter((item) => item.slug !== term.slug && item.shortDefinition)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((item) => item.shortDefinition);

    if (distractors.length < 3) continue;
    const correctIndex = Math.floor(Math.random() * 4);
    const choices = [...distractors];
    choices.splice(correctIndex, 0, term.shortDefinition);
    questions.push({ term, choices, correctIndex });
  }

  return questions;
}

export default function GlossaryQuizClient({ terms }: { terms: Term[] }) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [difficulty, setDifficulty] = useState("all");

  const startQuiz = useCallback(() => {
    const filtered = difficulty === "all" ? terms : terms.filter((term) => term.contentLevel === difficulty);
    const built = buildQuiz(filtered.filter((term) => term.shortDefinition));
    setQuestions(built);
    setCurrent(0);
    setSelected(null);
    setScore(0);
    setDone(false);
    setAnswers([]);
  }, [terms, difficulty]);

  useEffect(() => {
    startQuiz();
  }, [startQuiz]);

  const handleSelect = (index: number) => {
    if (selected !== null) return;
    setSelected(index);
    const correct = index === questions[current].correctIndex;
    if (correct) setScore((value) => value + 1);
    setAnswers((list) => [...list, correct]);
  };

  const next = () => {
    if (current + 1 >= questions.length) {
      setDone(true);
    } else {
      setCurrent((value) => value + 1);
      setSelected(null);
    }
  };

  if (terms.length < 4) {
    return (
      <div className="card p-8 text-center text-sm text-slate-500">
        The glossary needs at least 4 terms with definitions to build a quiz. Add more terms in the
        admin glossary page.
      </div>
    );
  }

  if (!questions.length) {
    return (
      <div className="card p-8 text-center text-sm text-slate-500">
        Not enough terms with definitions for this level. Pick another level or add more terms.
      </div>
    );
  }

  if (done) {
    return (
      <div className="card p-8 text-center">
        <Trophy className="mx-auto h-10 w-10 text-amber-400" aria-hidden="true" />
        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Quiz complete</h2>
        <p className="mt-1 text-sm text-slate-600">
          You scored <strong className="text-brand-700">{score}</strong> out of{" "}
          <strong>{questions.length}</strong>.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {answers.map((correct, index) => (
            <span
              key={index}
              className={`grid h-9 w-9 place-items-center rounded-full ${
                correct ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-500"
              }`}
            >
              {correct ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button onClick={startQuiz} className="btn-primary">
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
          <Link href="/glossary" className="btn-secondary">
            Browse the glossary
          </Link>
        </div>
      </div>
    );
  }

  const question = questions[current];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={difficulty}
            onChange={(event) => setDifficulty(event.target.value)}
            aria-label="Quiz level"
            className="field !w-auto !py-2 text-[13px]"
          >
            <option value="all">All levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <button
            onClick={startQuiz}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-700"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> New quiz
          </button>
        </div>
        <span className="text-xs font-semibold text-slate-500">
          {current + 1} / {questions.length}
        </span>
      </div>

      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-brand-500 transition-all duration-500"
          style={{ width: `${(current / questions.length) * 100}%` }}
        />
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> Score: {score}
      </p>

      <div className="card mt-3 p-6">
        <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
          What does this mean?
        </p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
          {question.term.term}
        </h2>
        {question.term.category && (
          <span className="chip mt-2">{question.term.category}</span>
        )}
      </div>

      <div className="mt-4 space-y-2.5">
        {question.choices.map((choice, index) => {
          let style =
            "border-slate-200 bg-white text-slate-700 hover:border-brand-400 hover:bg-brand-50/50";
          if (selected !== null) {
            if (index === question.correctIndex) {
              style = "border-emerald-500 bg-emerald-50 text-emerald-800";
            } else if (index === selected) {
              style = "border-rose-400 bg-rose-50 text-rose-700";
            } else {
              style = "border-slate-100 bg-white text-slate-400 opacity-70";
            }
          }
          return (
            <button
              key={index}
              onClick={() => handleSelect(index)}
              className={`w-full rounded-2xl border-2 p-4 text-left text-sm font-medium transition ${style}`}
            >
              <span className="mr-2 font-bold text-slate-400">
                {String.fromCharCode(65 + index)}.
              </span>
              {choice}
            </button>
          );
        })}
      </div>

      {selected !== null && (
        <div className="mt-5 text-center">
          {selected === question.correctIndex ? (
            <p className="text-base font-semibold text-emerald-600">Correct!</p>
          ) : (
            <p className="text-base font-semibold text-rose-500">
              Not quite. The correct answer is highlighted above.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/glossary/${question.term.slug}`}
              className="text-xs text-slate-500 underline hover:text-brand-700"
            >
              Read the full definition
            </Link>
            <button onClick={next} className="btn-primary !py-2 text-[13px]">
              {current + 1 >= questions.length ? "See results" : "Next"}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
