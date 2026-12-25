"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Plus, RefreshCw, RotateCcw, X } from "lucide-react";
import {
  CopyButton,
  ErrorNote,
  Hint,
  Input,
  Segmented,
  Select,
  TextArea,
  Toggle,
  ToolPanel,
} from "./ui";
import {
  DICE_TYPES,
  LOTTERY_GAMES,
  WOULD_YOU_RATHER_QUESTIONS,
  createPersonalityQuestion,
  createTriviaQuestion,
  generateLotteryDraws,
  generateRandomNumbers,
  lotteryGameById,
  lotteryToText,
  numbersToText,
  optionLetter,
  parseNames,
  parseNumberSort,
  personalityQuizToText,
  pickDilemmas,
  pickName,
  playablePersonalityQuiz,
  playableQuestions,
  removeName,
  rollDice,
  rollText,
  scorePersonality,
  scoreQuiz,
  triviaQuizToText,
  wouldYouRatherText,
  type LotteryGame,
  type LotteryPick,
  type NumberSort,
  type PersonalityQuiz,
  type PersonalitySide,
  type PlayablePersonality,
  type PlayableQuestion,
  type RollResult,
  type TriviaQuestion,
} from "@/lib/fun-tools";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function num(value: string): number {
  return Number(value) || 0;
}

function RemoveButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* 71. Random Number Generator                                         */
/* ------------------------------------------------------------------ */

export function RandomNumberGenerator() {
  const [min, setMin] = useState("1");
  const [max, setMax] = useState("100");
  const [count, setCount] = useState("5");
  const [unique, setUnique] = useState(true);
  const [sort, setSort] = useState<NumberSort>("none");
  const [numbers, setNumbers] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  function generate() {
    const result = generateRandomNumbers({ min: num(min), max: num(max), count: num(count), unique, sort });
    setNumbers(result.numbers);
    setErrorMsg(result.error);
  }

  useEffect(() => {
    generate();
    // First numbers only, to avoid a server and browser mismatch on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input
          label="Lowest number"
          type="number"
          step={1}
          value={min}
          onChange={(event) => setMin(event.target.value)}
        />
        <Input
          label="Highest number"
          type="number"
          step={1}
          value={max}
          onChange={(event) => setMax(event.target.value)}
        />
        <Input
          label="How many numbers"
          type="number"
          min={1}
          max={1000}
          step={1}
          value={count}
          onChange={(event) => setCount(event.target.value)}
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Toggle label="Unique numbers (no repeats)" checked={unique} onChange={setUnique} />
        <Select
          label="Sort order"
          value={sort}
          onChange={(event) => setSort(parseNumberSort(event.target.value))}
          options={[
            { value: "none", label: "As generated" },
            { value: "asc", label: "Low to high" },
            { value: "desc", label: "High to low" },
          ]}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={generate}>
          <RefreshCw className="h-4 w-4" /> Generate numbers
        </button>
        <CopyButton value={numbersToText(numbers)} label="Copy numbers" />
      </div>

      {errorMsg ? (
        <div className="mt-4">
          <ErrorNote message={errorMsg} />
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-4">
          <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Your numbers</p>
          {numbers.length === 0 ? (
            <p className="mt-2 text-sm text-brand-700">Press Generate numbers to get started.</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {numbers.map((value, index) => (
                <span
                  key={`${value}-${index}`}
                  className="rounded-xl border border-brand-100 bg-white px-3 py-1.5 text-lg font-semibold text-brand-900 tabular-nums"
                >
                  {value}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-3">
        <Hint>
          Numbers are picked in your browser. With Unique numbers on, no number repeats in one set.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 72. Random Name Picker                                              */
/* ------------------------------------------------------------------ */

const DEFAULT_NAMES = "Ana\nBen\nChloë\nDiego\nEmma\nFarid\nGrace\nHugo";

export function RandomNamePicker() {
  const [text, setText] = useState(DEFAULT_NAMES);
  const [winner, setWinner] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [autoRemove, setAutoRemove] = useState(false);

  const names = useMemo(() => parseNames(text), [text]);

  function pick() {
    const name = pickName(names);
    if (name === null) return;
    setWinner(name);
    setHistory((current) => [name, ...current].slice(0, 5));
    if (autoRemove) setText(removeName(names, name).join("\n"));
  }

  function removeWinner() {
    if (!winner) return;
    setText(removeName(names, winner).join("\n"));
    setWinner("");
  }

  return (
    <ToolPanel>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <TextArea
            label="Names (one per line)"
            rows={9}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={"Ana\nBen\nChloë"}
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[12px] text-slate-500">
              {names.length} {names.length === 1 ? "name" : "names"}
            </span>
            {names.length === 0 && <span className="text-[12px] text-rose-600">Add at least one name.</span>}
          </div>
          <div className="mt-3">
            <Toggle
              label="Remove each winner from the list"
              checked={autoRemove}
              onChange={setAutoRemove}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-6 text-center">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">The winner</p>
            <p className="mt-2 min-h-[2.5rem] text-3xl font-semibold tracking-tight break-words text-brand-900">
              {winner || "—"}
            </p>
            {!winner && (
              <p className="mt-2 text-[12px] text-brand-700">
                {names.length > 0 ? "Press Pick a name to draw a winner." : "Add names first."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={pick} disabled={names.length === 0}>
              <RefreshCw className="h-4 w-4" /> {winner ? "Pick again" : "Pick a name"}
            </button>
            <button type="button" className="btn-secondary" onClick={removeWinner} disabled={!winner}>
              Remove winner from list
            </button>
          </div>

          <div>
            <p className="label !mb-1.5">Recent winners</p>
            {history.length === 0 ? (
              <p className="text-[12px] text-slate-400">Your last five picks show here.</p>
            ) : (
              <ol className="flex flex-wrap gap-2">
                {history.map((name, index) => (
                  <li
                    key={`${name}-${index}`}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium ${
                      index === 0 ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {name}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

      <Hint>Every name has the same chance. Duplicate lines are removed. Your list stays in this page.</Hint>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 73. Trivia Quiz Generator                                           */
/* ------------------------------------------------------------------ */

const DEFAULT_TRIVIA: TriviaQuestion[] = [
  {
    id: "q1",
    prompt: "Which planet is known as the Red Planet?",
    options: ["Mars", "Venus", "Jupiter", "Mercury"],
    correctIndex: 0,
  },
  {
    id: "q2",
    prompt: "How many continents are there on Earth?",
    options: ["5", "6", "7", "8"],
    correctIndex: 2,
  },
  {
    id: "q3",
    prompt: "Which is the largest ocean on Earth?",
    options: ["Atlantic", "Indian", "Arctic", "Pacific"],
    correctIndex: 3,
  },
];

export function TriviaQuizGenerator() {
  const [title, setTitle] = useState("Quick trivia quiz");
  const [questions, setQuestions] = useState<TriviaQuestion[]>(DEFAULT_TRIVIA);
  const [nextId, setNextId] = useState(4);
  const [mode, setMode] = useState<"edit" | "play" | "result">("edit");
  const [playSet, setPlaySet] = useState<PlayableQuestion[]>([]);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);

  const playable = useMemo(() => playableQuestions(questions), [questions]);
  const score = useMemo(() => scoreQuiz(playSet, answers), [playSet, answers]);

  function updateQuestion(id: string, patch: Partial<TriviaQuestion>) {
    setQuestions((current) => current.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }

  function updateOption(id: string, optionIndex: number, value: string) {
    setQuestions((current) =>
      current.map((q) =>
        q.id === id ? { ...q, options: q.options.map((o, i) => (i === optionIndex ? value : o)) } : q
      )
    );
  }

  function addQuestion() {
    const id = `q${nextId}`;
    setNextId((value) => value + 1);
    setQuestions((current) => [...current, createTriviaQuestion(id)]);
  }

  function startQuiz() {
    const ready = playableQuestions(questions);
    if (ready.length === 0) return;
    setPlaySet(ready);
    setAnswers(ready.map(() => null));
    setIndex(0);
    setChosen(null);
    setMode("play");
  }

  function choose(optionIndex: number) {
    if (chosen !== null) return;
    setChosen(optionIndex);
    setAnswers((current) => current.map((value, i) => (i === index ? optionIndex : value)));
  }

  function nextQuestion() {
    if (index + 1 >= playSet.length) {
      setMode("result");
      return;
    }
    setIndex(index + 1);
    setChosen(null);
  }

  function retry() {
    setAnswers(playSet.map(() => null));
    setIndex(0);
    setChosen(null);
    setMode("play");
  }

  /* ------------------------------ Play ------------------------------ */
  if (mode === "play" && playSet.length > 0) {
    const question = playSet[index]!;
    const total = playSet.length;
    const isLast = index + 1 >= total;
    const answered = chosen !== null;
    return (
      <ToolPanel>
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              Question {index + 1} of {total}
            </p>
            <button type="button" className="text-[12px] font-medium text-slate-500 hover:text-slate-800" onClick={() => setMode("edit")}>
              Back to editor
            </button>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${(index / total) * 100}%` }}
            />
          </div>

          <h2 className="mt-5 text-xl font-semibold tracking-tight text-slate-900">{question.prompt}</h2>

          <div className="mt-4 space-y-2">
            {question.options.map((option, optionIndex) => {
              const isChosen = chosen === optionIndex;
              const isCorrect = optionIndex === question.correctIndex;
              let style = "border-slate-200 bg-white text-slate-800 hover:border-brand-300 hover:bg-brand-50";
              if (answered) {
                if (isCorrect) style = "border-emerald-400 bg-emerald-50 text-emerald-800";
                else if (isChosen) style = "border-rose-300 bg-rose-50 text-rose-700";
                else style = "border-slate-200 bg-white text-slate-400";
              }
              return (
                <button
                  key={optionIndex}
                  type="button"
                  onClick={() => choose(optionIndex)}
                  disabled={answered}
                  aria-pressed={isChosen}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition disabled:cursor-default ${style}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[12px] font-semibold text-slate-600">
                    {optionLetter(optionIndex)}
                  </span>
                  <span className="min-w-0 flex-1 break-words">{option}</span>
                  {answered && isCorrect && <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
                  {answered && isChosen && !isCorrect && <X className="h-4 w-4 shrink-0 text-rose-500" />}
                </button>
              );
            })}
          </div>

          {answered && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              {chosen === question.correctIndex ? (
                <span className="font-semibold text-emerald-700">Correct!</span>
              ) : (
                <span>
                  Not quite. The correct answer is{" "}
                  <strong>{question.options[question.correctIndex]}</strong>.
                </span>
              )}
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <button type="button" className="btn-primary" onClick={nextQuestion} disabled={!answered}>
              {isLast ? "See my score" : "Next question"}
            </button>
          </div>
        </div>
      </ToolPanel>
    );
  }

  /* ----------------------------- Result ----------------------------- */
  if (mode === "result") {
    const message = score.percent >= 80 ? "Great job!" : score.percent >= 50 ? "Good work!" : "Keep practising!";
    return (
      <ToolPanel>
        <div className="mx-auto max-w-2xl">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-6 text-center">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Your score</p>
            <p className="mt-2 text-4xl font-semibold tracking-tight text-brand-900">
              {score.score} / {score.total}
            </p>
            <p className="mt-1 text-sm font-medium text-brand-700">
              {score.percent}% · {message}
            </p>
          </div>

          <ol className="mt-4 space-y-2">
            {score.results.map((row, rowIndex) => (
              <li
                key={rowIndex}
                className={`rounded-xl border px-3.5 py-3 text-sm ${
                  row.isCorrect ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"
                }`}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white ${
                      row.isCorrect ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  >
                    {row.isCorrect ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium break-words text-slate-800">
                      {rowIndex + 1}. {row.question}
                    </p>
                    <p className="mt-1 text-[12px] break-words text-slate-600">
                      Your answer: {row.chosenText}
                      {!row.isCorrect && (
                        <>
                          {" "}
                          · Correct answer: <strong>{row.correctText}</strong>
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={retry}>
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
            <button type="button" className="btn-secondary" onClick={() => setMode("edit")}>
              Edit quiz
            </button>
          </div>
        </div>
      </ToolPanel>
    );
  }

  /* ----------------------------- Editor ----------------------------- */
  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Input
          label="Quiz title"
          value={title}
          maxLength={140}
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <CopyButton value={triviaQuizToText(title, questions)} label="Copy quiz" />
          <button type="button" className="btn-primary" onClick={startQuiz} disabled={playable.length === 0}>
            Start quiz
          </button>
        </div>
      </div>

      <div className="mt-3">
        <Hint>
          Each question needs a prompt, at least two answers and one answer marked correct. Press the
          letter button beside an answer to mark it as correct.
        </Hint>
      </div>

      <div className="mt-5 space-y-4">
        {questions.map((question, qIndex) => (
          <div key={question.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-end gap-2">
              <span className="mb-3.5 w-5 shrink-0 text-right text-[12px] text-slate-400">{qIndex + 1}</span>
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Question ${qIndex + 1} prompt`}
                  placeholder="Type the question"
                  value={question.prompt}
                  maxLength={200}
                  onChange={(event) => updateQuestion(question.id, { prompt: event.target.value })}
                />
              </div>
              <RemoveButton
                label={`Remove question ${qIndex + 1}`}
                disabled={questions.length <= 1}
                onClick={() => setQuestions((current) => current.filter((q) => q.id !== question.id))}
              />
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {question.options.map((option, optionIndex) => {
                const letter = optionLetter(optionIndex);
                const isCorrect = question.correctIndex === optionIndex;
                return (
                  <div key={optionIndex} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQuestion(question.id, { correctIndex: optionIndex })}
                      aria-label={`Mark answer ${letter} as correct for question ${qIndex + 1}`}
                      aria-pressed={isCorrect}
                      title="Mark as correct answer"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-[13px] font-semibold transition ${
                        isCorrect
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-slate-200 bg-white text-slate-500 hover:border-emerald-300 hover:text-emerald-600"
                      }`}
                    >
                      {isCorrect ? <Check className="h-4 w-4" /> : letter}
                    </button>
                    <div className="min-w-0 flex-1">
                      <Input
                        aria-label={`Question ${qIndex + 1} answer ${letter}`}
                        placeholder={`Answer ${letter}`}
                        value={option}
                        maxLength={120}
                        onChange={(event) => updateOption(question.id, optionIndex, event.target.value)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            {question.correctIndex >= 0 && (
              <p className="mt-2 text-[11px] text-slate-500">
                Correct answer: {optionLetter(question.correctIndex)}
                {question.options[question.correctIndex]
                  ? ` — ${question.options[question.correctIndex]}`
                  : " (not filled in yet)"}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary" onClick={addQuestion} disabled={questions.length >= 30}>
          <Plus className="h-4 w-4" /> Add question
        </button>
        <span className="text-[12px] text-slate-500">
          {playable.length} of {questions.length} {questions.length === 1 ? "question is" : "questions are"} ready
          to play
        </span>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 74. Personality Quiz Creator                                        */
/* ------------------------------------------------------------------ */

const DEFAULT_PERSONALITY: PersonalityQuiz = {
  title: "Which weekend plan are you?",
  left: {
    name: "Cosy homebody",
    description: "You recharge at home with slow mornings, good food and a favourite show.",
  },
  right: {
    name: "Trail explorer",
    description: "You recharge outdoors and love a plan that gets you moving.",
  },
  questions: [
    { id: "p1", prompt: "Saturday morning", left: "Slow breakfast at home", right: "Up early for a hike" },
    { id: "p2", prompt: "Free afternoon", left: "Blanket, book and tea", right: "Somewhere new to explore" },
    { id: "p3", prompt: "Dinner plan", left: "Cook something familiar", right: "Try a new place in town" },
    { id: "p4", prompt: "Perfect evening", left: "Film on the sofa", right: "Sunset from a viewpoint" },
  ],
};

export function PersonalityQuizCreator() {
  const [quiz, setQuiz] = useState<PersonalityQuiz>(DEFAULT_PERSONALITY);
  const [nextId, setNextId] = useState(5);
  const [mode, setMode] = useState<"edit" | "play" | "result">("edit");
  const [playQuiz, setPlayQuiz] = useState<PlayablePersonality | null>(null);
  const [answers, setAnswers] = useState<PersonalitySide[]>([]);
  const [index, setIndex] = useState(0);

  const playable = useMemo(() => playablePersonalityQuiz(quiz), [quiz]);
  const result = useMemo(
    () => (playQuiz ? scorePersonality(playQuiz, answers) : null),
    [playQuiz, answers]
  );

  function updateSide(side: PersonalitySide, patch: Partial<{ name: string; description: string }>) {
    setQuiz((current) =>
      side === "left"
        ? { ...current, left: { ...current.left, ...patch } }
        : { ...current, right: { ...current.right, ...patch } }
    );
  }

  function updateQuestion(id: string, patch: Partial<{ prompt: string; left: string; right: string }>) {
    setQuiz((current) => ({
      ...current,
      questions: current.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));
  }

  function addQuestion() {
    const id = `p${nextId}`;
    setNextId((value) => value + 1);
    setQuiz((current) => ({ ...current, questions: [...current.questions, createPersonalityQuestion(id)] }));
  }

  function startQuiz() {
    const ready = playablePersonalityQuiz(quiz);
    if (ready.questions.length === 0) return;
    setPlayQuiz(ready);
    setAnswers([]);
    setIndex(0);
    setMode("play");
  }

  function answer(side: PersonalitySide) {
    if (!playQuiz) return;
    const next = [...answers, side];
    setAnswers(next);
    if (index + 1 >= playQuiz.questions.length) setMode("result");
    else setIndex(index + 1);
  }

  function retry() {
    if (!playQuiz) return;
    setAnswers([]);
    setIndex(0);
    setMode("play");
  }

  /* ------------------------------ Play ------------------------------ */
  if (mode === "play" && playQuiz && playQuiz.questions.length > 0) {
    const question = playQuiz.questions[index]!;
    const total = playQuiz.questions.length;
    return (
      <ToolPanel>
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              {playQuiz.title} · Question {index + 1} of {total}
            </p>
            <button
              type="button"
              className="text-[12px] font-medium text-slate-500 hover:text-slate-800"
              onClick={() => setMode("edit")}
            >
              Back to editor
            </button>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${(index / total) * 100}%` }}
            />
          </div>

          <h2 className="mt-5 text-xl font-semibold tracking-tight text-slate-900">{question.prompt}</h2>
          <p className="mt-1 text-[12px] text-slate-500">Pick the one that sounds more like you.</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => answer("left")}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-5 text-left text-sm font-semibold text-slate-800 transition hover:border-brand-300 hover:bg-brand-50"
            >
              {question.left}
            </button>
            <button
              type="button"
              onClick={() => answer("right")}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-5 text-left text-sm font-semibold text-slate-800 transition hover:border-brand-300 hover:bg-brand-50"
            >
              {question.right}
            </button>
          </div>
        </div>
      </ToolPanel>
    );
  }

  /* ----------------------------- Result ----------------------------- */
  if (mode === "result" && playQuiz && result) {
    const winnerCount = result.winner === "right" ? result.rightCount : result.leftCount;
    return (
      <ToolPanel>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">{playQuiz.title}</p>
          <p className="mt-1 text-sm text-brand-700">Your result</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight break-words text-brand-900">
            {result.resultName}
          </p>
          {result.resultDescription && (
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">{result.resultDescription}</p>
          )}
          <p className="mt-3 text-[12px] text-slate-500">
            You picked this side {winnerCount} of {result.total} {result.total === 1 ? "time" : "times"} (
            {result.percent}%). {result.leftCount} first choices and {result.rightCount} second choices.
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-primary" onClick={retry}>
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
            <button type="button" className="btn-secondary" onClick={() => setMode("edit")}>
              Edit quiz
            </button>
          </div>
        </div>
      </ToolPanel>
    );
  }

  /* ----------------------------- Editor ----------------------------- */
  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Input
          label="Quiz title"
          value={quiz.title}
          maxLength={140}
          onChange={(event) => setQuiz((current) => ({ ...current, title: event.target.value }))}
        />
        <div className="flex flex-wrap gap-2">
          <CopyButton value={personalityQuizToText(quiz)} label="Copy quiz" />
          <button
            type="button"
            className="btn-primary"
            onClick={startQuiz}
            disabled={playable.questions.length === 0}
          >
            Start quiz
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">First result</p>
          <div className="mt-2 space-y-2">
            <Input
              label="First result name"
              value={quiz.left.name}
              maxLength={60}
              placeholder="e.g. Cosy homebody"
              onChange={(event) => updateSide("left", { name: event.target.value })}
            />
            <TextArea
              label="First result description"
              rows={2}
              value={quiz.left.description}
              maxLength={300}
              placeholder="One or two lines about this type."
              onChange={(event) => updateSide("left", { description: event.target.value })}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Second result</p>
          <div className="mt-2 space-y-2">
            <Input
              label="Second result name"
              value={quiz.right.name}
              maxLength={60}
              placeholder="e.g. Trail explorer"
              onChange={(event) => updateSide("right", { name: event.target.value })}
            />
            <TextArea
              label="Second result description"
              rows={2}
              value={quiz.right.description}
              maxLength={300}
              placeholder="One or two lines about this type."
              onChange={(event) => updateSide("right", { description: event.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="mt-3">
        <Hint>
          Each question gives one point to the first or the second result, depending on the answer. A
          tie goes to the first result. Only questions with a prompt and both choices are used.
        </Hint>
      </div>

      <div className="mt-5 space-y-3">
        {quiz.questions.map((question, qIndex) => (
          <div key={question.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-end gap-2">
              <span className="mb-3.5 w-5 shrink-0 text-right text-[12px] text-slate-400">{qIndex + 1}</span>
              <div className="min-w-0 flex-1">
                <Input
                  aria-label={`Question ${qIndex + 1} prompt`}
                  placeholder="Question, e.g. Saturday morning"
                  value={question.prompt}
                  maxLength={160}
                  onChange={(event) => updateQuestion(question.id, { prompt: event.target.value })}
                />
              </div>
              <RemoveButton
                label={`Remove question ${qIndex + 1}`}
                disabled={quiz.questions.length <= 1}
                onClick={() =>
                  setQuiz((current) => ({
                    ...current,
                    questions: current.questions.filter((q) => q.id !== question.id),
                  }))
                }
              />
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <Input
                aria-label={`Question ${qIndex + 1} first choice`}
                placeholder="First choice"
                value={question.left}
                maxLength={120}
                onChange={(event) => updateQuestion(question.id, { left: event.target.value })}
              />
              <Input
                aria-label={`Question ${qIndex + 1} second choice`}
                placeholder="Second choice"
                value={question.right}
                maxLength={120}
                onChange={(event) => updateQuestion(question.id, { right: event.target.value })}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary" onClick={addQuestion} disabled={quiz.questions.length >= 30}>
          <Plus className="h-4 w-4" /> Add question
        </button>
        <span className="text-[12px] text-slate-500">
          {playable.questions.length} of {quiz.questions.length}{" "}
          {quiz.questions.length === 1 ? "question is" : "questions are"} ready to play
        </span>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 75. Would You Rather Generator                                      */
/* ------------------------------------------------------------------ */

export function WouldYouRatherGenerator() {
  const [count, setCount] = useState("1");
  const [picked, setPicked] = useState(() => [WOULD_YOU_RATHER_QUESTIONS[0]!]);

  function generate() {
    setPicked(pickDilemmas(num(count)));
  }

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-44">
          <Select
            label="How many questions"
            value={count}
            onChange={(event) => setCount(event.target.value)}
            options={[1, 3, 5, 10, 20].map((value) => ({
              value: String(value),
              label: `${value} ${value === 1 ? "question" : "questions"}`,
            }))}
          />
        </div>
        <button type="button" className="btn-primary" onClick={generate}>
          <RefreshCw className="h-4 w-4" /> Generate questions
        </button>
        <CopyButton value={wouldYouRatherText(picked)} label="Copy questions" />
      </div>

      {picked.length === 1 ? (
        <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-5">
          <p className="text-center text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
            Would you rather…
          </p>
          <div className="mx-auto mt-3 flex max-w-xl flex-col items-center gap-2">
            <div className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-4 text-center text-base font-semibold text-slate-800">
              <span className="first-letter:uppercase">{picked[0]!.a}</span>
            </div>
            <span className="rounded-full bg-slate-900 px-3 py-0.5 text-[11px] font-semibold text-white">OR</span>
            <div className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-4 text-center text-base font-semibold text-slate-800">
              <span className="first-letter:uppercase">{picked[0]!.b}</span>
            </div>
          </div>
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {picked.map((item, index) => (
            <li key={`${item.a}-${index}`} className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
                {index + 1} · Would you rather…
              </p>
              <div className="mt-2 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                <div className="flex-1 rounded-xl bg-brand-50 px-3 py-2.5 text-sm font-medium text-slate-800">
                  <span className="first-letter:uppercase">{item.a}</span>
                </div>
                <span className="self-center rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  OR
                </span>
                <div className="flex-1 rounded-xl bg-brand-50 px-3 py-2.5 text-sm font-medium text-slate-800">
                  <span className="first-letter:uppercase">{item.b}</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-3">
        <Hint>
          Questions are drawn at random from a bank of {WOULD_YOU_RATHER_QUESTIONS.length} dilemmas. Each set
          has different questions.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 76. Lottery Number Generator                                        */
/* ------------------------------------------------------------------ */

export function LotteryNumberGenerator() {
  const [gameId, setGameId] = useState("lotto649");
  const [lines, setLines] = useState("1");
  const [mainCount, setMainCount] = useState("6");
  const [mainMin, setMainMin] = useState("1");
  const [mainMax, setMainMax] = useState("45");
  const [bonusCount, setBonusCount] = useState("0");
  const [bonusMin, setBonusMin] = useState("1");
  const [bonusMax, setBonusMax] = useState("10");
  const [draws, setDraws] = useState<LotteryPick[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  function currentGame(): LotteryGame {
    if (gameId !== "custom") return lotteryGameById(gameId);
    return {
      id: "custom",
      name: "Custom",
      mainCount: num(mainCount),
      mainMin: num(mainMin),
      mainMax: num(mainMax),
      bonusCount: num(bonusCount),
      bonusMin: num(bonusMin),
      bonusMax: num(bonusMax),
    };
  }

  function generate() {
    const result = generateLotteryDraws(currentGame(), num(lines));
    setDraws(result.draws);
    setErrorMsg(result.error);
  }

  useEffect(() => {
    generate();
    // First line only, to avoid a server and browser mismatch on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ToolPanel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Game"
          value={gameId}
          onChange={(event) => setGameId(event.target.value)}
          options={LOTTERY_GAMES.map((game) => ({ value: game.id, label: game.name }))}
        />
        <Select
          label="Lines"
          value={lines}
          onChange={(event) => setLines(event.target.value)}
          options={[1, 2, 3, 5, 10].map((value) => ({
            value: String(value),
            label: `${value} ${value === 1 ? "line" : "lines"}`,
          }))}
        />
      </div>

      {gameId === "custom" && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-800">Custom ranges</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Input
              label="Main numbers"
              type="number"
              min={1}
              max={20}
              step={1}
              value={mainCount}
              onChange={(event) => setMainCount(event.target.value)}
            />
            <Input
              label="Main from"
              type="number"
              step={1}
              value={mainMin}
              onChange={(event) => setMainMin(event.target.value)}
            />
            <Input
              label="Main to"
              type="number"
              step={1}
              value={mainMax}
              onChange={(event) => setMainMax(event.target.value)}
            />
            <Input
              label="Bonus numbers"
              type="number"
              min={0}
              max={10}
              step={1}
              value={bonusCount}
              onChange={(event) => setBonusCount(event.target.value)}
            />
            <Input
              label="Bonus from"
              type="number"
              step={1}
              value={bonusMin}
              onChange={(event) => setBonusMin(event.target.value)}
            />
            <Input
              label="Bonus to"
              type="number"
              step={1}
              value={bonusMax}
              onChange={(event) => setBonusMax(event.target.value)}
            />
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={generate}>
          <RefreshCw className="h-4 w-4" /> Generate numbers
        </button>
        <CopyButton value={lotteryToText(draws)} label="Copy numbers" />
      </div>

      {errorMsg ? (
        <div className="mt-4">
          <ErrorNote message={errorMsg} />
        </div>
      ) : draws.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {draws.map((draw, index) => (
            <li
              key={index}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3"
            >
              {draws.length > 1 && (
                <span className="w-12 shrink-0 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Line {index + 1}
                </span>
              )}
              {draw.main.map((value) => (
                <span
                  key={value}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white tabular-nums"
                >
                  {value}
                </span>
              ))}
              {draw.bonus.length > 0 && (
                <>
                  <span className="px-1 text-slate-400">+</span>
                  {draw.bonus.map((value) => (
                    <span
                      key={`b-${value}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-amber-950 tabular-nums"
                    >
                      {value}
                    </span>
                  ))}
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-500">Press Generate numbers to draw a line.</p>
      )}

      <div className="mt-3">
        <Hint>
          For fun only. Every draw is random, and past results do not change the odds. Blue balls are the
          main numbers; gold balls are bonus numbers.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 77. Dice Roller                                                     */
/* ------------------------------------------------------------------ */

export function DiceRoller() {
  const [sides, setSides] = useState(6);
  const [count, setCount] = useState("1");
  const [modifier, setModifier] = useState("0");
  const [result, setResult] = useState<RollResult | null>(null);
  const [history, setHistory] = useState<RollResult[]>([]);

  function roll() {
    const rolled = rollDice(sides, num(count), num(modifier));
    setResult(rolled);
    setHistory((current) => [rolled, ...current].slice(0, 5));
  }

  return (
    <ToolPanel>
      <Segmented
        label="Dice type"
        value={String(sides)}
        onChange={(value) => setSides(Number(value))}
        options={DICE_TYPES.map((value) => ({ value: String(value), label: `d${value}` }))}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Input
          label="How many dice"
          type="number"
          min={1}
          max={50}
          step={1}
          value={count}
          onChange={(event) => setCount(event.target.value)}
        />
        <Input
          label="Modifier (add or subtract)"
          type="number"
          step={1}
          value={modifier}
          onChange={(event) => setModifier(event.target.value)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={roll}>
          <RefreshCw className="h-4 w-4" /> Roll dice
        </button>
        <CopyButton value={result ? rollText(result) : ""} label="Copy result" />
      </div>

      <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-5 text-center">
        <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
          {result ? `Total for ${result.count}d${result.sides}` : "Result"}
        </p>
        {result ? (
          <>
            <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-900 tabular-nums">{result.total}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {result.rolls.map((value, index) => (
                <span
                  key={index}
                  className={`flex h-9 min-w-9 items-center justify-center rounded-xl border px-2 text-sm font-semibold tabular-nums ${
                    value === result.sides
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : value === 1
                        ? "border-rose-200 bg-rose-50 text-rose-600"
                        : "border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {value}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[12px] text-brand-700">{rollText(result)}</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-brand-700">Press Roll dice to start.</p>
        )}
      </div>

      <div className="mt-4">
        <p className="label !mb-1.5">Recent rolls</p>
        {history.length === 0 ? (
          <p className="text-[12px] text-slate-400">Your last five rolls show here.</p>
        ) : (
          <ul className="space-y-1 text-[12px] text-slate-600">
            {history.map((item, index) => (
              <li key={index} className={index === 0 ? "font-semibold text-slate-800" : ""}>
                {rollText(item)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-3">
        <Hint>
          Each die is rolled in your browser. Green marks the highest face and red marks a 1.
        </Hint>
      </div>
    </ToolPanel>
  );
}
