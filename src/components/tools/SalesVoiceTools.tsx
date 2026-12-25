"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Download, Printer, RotateCcw } from "lucide-react";
import {
  DEFAULT_PLAN,
  PLAN_MINUTE_OPTIONS,
  PLAN_STAGES,
  VOICE_QUESTIONS,
  blankPlan,
  buildAgendaText,
  buildConversationPlanMarkdown,
  buildConversationPlanPrintHtml,
  buyerAdaptTips,
  formatClock,
  planFileName,
  planLines,
  sanitizeMinutes,
  sanitizePlan,
  scoreVoiceCheck,
  stageTimeBudget,
  voiceResultText,
  type ConversationPlan,
  type VoiceRoleId,
} from "@/lib/sales-tools";
import { CopyButton, Hint, Input, Select, SplitLayout, Stat, TextArea, ToolPanel } from "./ui";
import { BriefNote, SALES_PLAN_KEY, printDocument, useSavedBrief } from "./sales-shared";

const sectionTitle = "text-[11px] font-semibold tracking-wider text-slate-500 uppercase";

/** Starts a browser download for a Blob without leaving the page. */
function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ------------------------------------------------------------------ */
/* Sales Voice Check                                                   */
/* ------------------------------------------------------------------ */

const VOICE_CHART_CELLS: { role: VoiceRoleId; name: string; axis: string }[] = [
  { role: "supporter", name: "Supporter", axis: "High empathy · Low assertiveness" },
  { role: "partner", name: "Partner", axis: "High empathy · High assertiveness" },
  { role: "observer", name: "Observer", axis: "Low empathy · Low assertiveness" },
  { role: "driver", name: "Driver", axis: "Low empathy · High assertiveness" },
];

export function SalesVoiceCheck() {
  const brief = useSavedBrief();
  const total = VOICE_QUESTIONS.length;
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => VOICE_QUESTIONS.map(() => null));
  const [showResult, setShowResult] = useState(false);
  const result = useMemo(() => scoreVoiceCheck(answers), [answers]);

  const question = VOICE_QUESTIONS[step];
  const answered = answers.filter((value) => value !== null).length;
  const progress = Math.round((answered / total) * 100);
  const selected = answers[step];

  function choose(index: number) {
    setAnswers((prev) => {
      const next = [...prev];
      next[step] = index;
      return next;
    });
    if (step < total - 1) setStep(step + 1);
    else setShowResult(true);
  }

  function restart() {
    setAnswers(VOICE_QUESTIONS.map(() => null));
    setStep(0);
    setShowResult(false);
  }

  function downloadResult() {
    if (!result) return;
    saveBlob(new Blob([voiceResultText(result)], { type: "text/markdown;charset=utf-8" }), "sales-voice-result.md");
  }

  if (showResult && result) {
    return (
      <ToolPanel>
        <div className="grid gap-5">
          <div>
            <p className={sectionTitle}>Your result</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Your selling style: {result.roleName}
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{result.tagline}</p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div>
              <div
                role="img"
                aria-label={`Four selling styles. You are the ${result.roleName}: empathy ${result.empathy} of 100, assertiveness ${result.assertiveness} of 100.`}
                className="grid grid-cols-2 gap-2"
              >
                {VOICE_CHART_CELLS.map((cell) => {
                  const active = cell.role === result.role;
                  return (
                    <div
                      key={cell.role}
                      className={`rounded-xl border p-3.5 ${
                        active
                          ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50/60 text-slate-600"
                      }`}
                    >
                      <p className="text-sm font-semibold">{cell.name}</p>
                      <p className={`mt-1 text-[11px] leading-4 ${active ? "text-white/80" : "text-slate-500"}`}>
                        {cell.axis}
                      </p>
                      {active && (
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                          <Check className="h-3 w-3" /> You
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] leading-5 text-slate-500">
                The top row is higher empathy. The right column is higher assertiveness.
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Stat label="Empathy" value={result.empathy} />
                <Stat label="Assertiveness" value={result.assertiveness} />
                <Stat label="Balance" value={result.balance} />
              </div>
            </div>

            <div className="grid content-start gap-4">
              <p className="text-sm leading-6 text-slate-700">{result.summary}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <h3 className={sectionTitle}>What you do well</h3>
                  <ul className="mt-2 grid gap-1.5">
                    {result.strengths.map((item) => (
                      <li key={item} className="flex gap-2 text-[12.5px] leading-5 text-slate-700">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <h3 className={sectionTitle}>What to watch</h3>
                  <ul className="mt-2 grid gap-1.5">
                    {result.watch.map((item) => (
                      <li key={item} className="flex gap-2 text-[12.5px] leading-5 text-slate-700">
                        <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <h3 className={sectionTitle}>Three practices for your next calls</h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12.5px] leading-5 text-slate-700">
                  {result.practices.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ol>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className={sectionTitle}>When you meet another style</h3>
                <ul className="mt-2 grid gap-2">
                  {buyerAdaptTips(result.role).map((item) => (
                    <li key={item.role} className="text-[12.5px] leading-5 text-slate-700">
                      <span className="font-semibold text-slate-800">{item.name}:</span> {item.tip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {brief && <BriefNote brief={brief} />}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={downloadResult} className="btn-primary">
              <Download className="h-4 w-4" /> Download .md
            </button>
            <CopyButton value={voiceResultText(result)} label="Copy my result" />
            <button type="button" onClick={restart} className="btn-secondary">
              <RotateCcw className="h-4 w-4" /> Retake the check
            </button>
          </div>
          <Hint>This is a self-reflection guide, not a clinical test or a hiring decision.</Hint>
        </div>
      </ToolPanel>
    );
  }

  return (
    <ToolPanel>
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <p className={sectionTitle}>
            Question {step + 1} of {total}
          </p>
          <p className="text-[11px] text-slate-500">{answered} answered</p>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-label="Check progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
        </div>

        <h2 className="text-lg font-semibold tracking-tight text-slate-900">{question.scenario}</h2>

        <div className="grid gap-2" role="group" aria-label="Choose the reply closest to what you would do">
          {question.options.map((option, index) => (
            <button
              key={option.text}
              type="button"
              aria-pressed={selected === index}
              onClick={() => choose(index)}
              className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm leading-6 transition ${
                selected === index
                  ? "border-brand-500 bg-brand-50 text-slate-900"
                  : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50/60"
              }`}
            >
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-600">
                {String.fromCharCode(65 + index)}
              </span>
              <span>{option.text}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStep((value) => Math.max(0, value - 1))}
            disabled={step === 0}
            className="btn-secondary"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          {answered === total && (
            <button type="button" onClick={() => setShowResult(true)} className="btn-primary">
              See my result <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
        <Hint>Pick the answer closest to what you would really do. There are 16 short scenarios and no time limit.</Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Sales Conversation Planner                                          */
/* ------------------------------------------------------------------ */

/** A fresh copy of the sample plan, so edits never touch DEFAULT_PLAN. */
function samplePlan(): ConversationPlan {
  return { ...DEFAULT_PLAN, fields: { ...DEFAULT_PLAN.fields } };
}

export function SalesConversationPlanner() {
  const [plan, setPlan] = useState<ConversationPlan>(samplePlan);
  const brief = useSavedBrief();
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerStage, setTimerStage] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(() => stageTimeBudget(DEFAULT_PLAN.minutes).launch * 60);

  const clean = useMemo(() => sanitizePlan(plan), [plan]);
  const markdown = useMemo(() => buildConversationPlanMarkdown(plan), [plan]);
  const agenda = useMemo(() => buildAgendaText(plan), [plan]);
  const budget = useMemo(() => stageTimeBudget(plan.minutes), [plan.minutes]);
  const minuteOptions = PLAN_MINUTE_OPTIONS.map((minutes) => ({ value: String(minutes), label: `${minutes} minutes` }));
  const timerDone = timerStage === PLAN_STAGES.length - 1 && timerSeconds === 0;

  /* Save the plan so Meeting Mirror can compare it with a review. */
  useEffect(() => {
    try {
      localStorage.setItem(SALES_PLAN_KEY, JSON.stringify(clean));
    } catch {
      // Saving the plan is optional.
    }
  }, [clean]);

  useEffect(() => {
    setTimerRunning(false);
    setTimerStage(0);
    setTimerSeconds(stageTimeBudget(plan.minutes).launch * 60);
  }, [plan.minutes]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!timerRunning || timerSeconds > 0) return;
    const nextIndex = timerStage + 1;
    if (nextIndex < PLAN_STAGES.length) {
      setTimerStage(nextIndex);
      setTimerSeconds(budget[PLAN_STAGES[nextIndex].id] * 60);
    } else {
      setTimerRunning(false);
    }
  }, [timerRunning, timerSeconds, timerStage, budget]);

  function resetTimer() {
    setTimerRunning(false);
    setTimerStage(0);
    setTimerSeconds(budget.launch * 60);
  }

  function applyBrief() {
    if (!brief) return;
    setPlan((prev) => ({
      ...prev,
      customer: brief.customer.slice(0, 120),
      theirFocus: (brief.businessGoals.split("\n")[0] ?? "").trim().slice(0, 200),
    }));
  }

  function setBasics(key: "customer" | "meetingGoal" | "theirFocus", value: string) {
    setPlan((prev) => ({ ...prev, [key]: value }));
  }

  function setField(key: string, value: string) {
    setPlan((prev) => ({ ...prev, fields: { ...prev.fields, [key]: value } }));
  }

  function loadSample() {
    setPlan(samplePlan());
  }

  function clearPlan() {
    setPlan(blankPlan());
  }

  function downloadPlan() {
    saveBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), planFileName(plan));
  }

  return (
    <ToolPanel>
      <SplitLayout
        left={
          <div className="grid gap-4">
            <BriefNote brief={brief} />
            <section
              aria-label="Call timer"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
            >
              <div>
                <p className={sectionTitle}>Call timer</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-800">
                  {timerDone
                    ? "All stages done"
                    : `${timerStage + 1}. ${PLAN_STAGES[timerStage].title} · ${formatClock(timerSeconds)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((value) => !value)}
                  disabled={timerDone}
                  className="btn-primary !px-3 !py-1.5 text-[12px]"
                >
                  {timerRunning ? "Pause" : "Start"}
                </button>
                <button type="button" onClick={resetTimer} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                  Reset
                </button>
              </div>
            </section>
            <section className="grid gap-3 rounded-xl border border-slate-200 p-4">
              <div>
                <h2 className={sectionTitle}>The meeting</h2>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">
                  Who you are meeting, what you want to agree, and how long you have. The stage timings adjust to the
                  length you pick.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Customer or company"
                  value={plan.customer}
                  maxLength={120}
                  placeholder="Name, company"
                  onChange={(event) => setBasics("customer", event.target.value)}
                />
                <Select
                  label="Meeting length"
                  options={minuteOptions}
                  value={String(plan.minutes)}
                  onChange={(event) => setPlan((prev) => ({ ...prev, minutes: sanitizeMinutes(event.target.value) }))}
                />
              </div>
              <Input
                label="Meeting goal"
                value={plan.meetingGoal}
                maxLength={200}
                placeholder="What you want to agree by the end"
                onChange={(event) => setBasics("meetingGoal", event.target.value)}
              />
              <Input
                label="What matters to them"
                value={plan.theirFocus}
                maxLength={200}
                placeholder="Their goal or pressure point, in a few words"
                onChange={(event) => setBasics("theirFocus", event.target.value)}
              />
            </section>

            {PLAN_STAGES.map((stage, index) => (
              <section key={stage.id} className="grid gap-3 rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className={sectionTitle}>
                      {index + 1}. {stage.title}
                    </h2>
                    <p className="mt-1 text-[12px] leading-5 text-slate-500">{stage.aim}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700">
                    about {budget[stage.id]} min
                  </span>
                </div>
                {stage.fields.map((field) =>
                  field.multiline ? (
                    <TextArea
                      key={field.key}
                      label={field.label}
                      rows={field.rows ?? 3}
                      maxLength={field.max}
                      value={plan.fields[field.key] ?? ""}
                      placeholder={field.placeholder}
                      onChange={(event) => setField(field.key, event.target.value)}
                    />
                  ) : (
                    <Input
                      key={field.key}
                      label={field.label}
                      maxLength={field.max}
                      value={plan.fields[field.key] ?? ""}
                      placeholder={field.placeholder}
                      onChange={(event) => setField(field.key, event.target.value)}
                    />
                  )
                )}
              </section>
            ))}

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={downloadPlan} className="btn-primary">
                <Download className="h-4 w-4" /> Download .md
              </button>
              <CopyButton value={markdown} label="Copy Markdown" />
              <CopyButton value={agenda} label="Copy agenda" />
              <button
                type="button"
                onClick={() => printDocument(buildConversationPlanPrintHtml(plan))}
                className="btn-secondary"
              >
                <Printer className="h-4 w-4" /> Print plan
              </button>
              {brief && (
                <button type="button" onClick={applyBrief} className="btn-secondary">
                  Use customer brief
                </button>
              )}
              <button type="button" onClick={loadSample} className="btn-secondary">
                Load sample
              </button>
              <button type="button" onClick={clearPlan} className="btn-secondary">
                Clear plan
              </button>
            </div>
            <Hint>Nothing is uploaded. The plan is saved in this browser for Meeting Mirror.</Hint>
          </div>
        }
        right={
          <div className="lg:sticky lg:top-6">
            <p className="label">Preview</p>
            <div className="rounded-xl border border-slate-200 bg-white p-5" aria-label="Conversation plan preview">
              <p className={sectionTitle}>Conversation plan</p>
              <h2 className="mt-1 text-lg leading-6 font-semibold tracking-tight text-slate-900">
                {clean.meetingGoal || "Your meeting goal"}
              </h2>
              <p className="mt-1 text-[12px] leading-5 text-slate-500">
                {clean.customer || "New customer"}
                {clean.theirFocus ? ` · ${clean.theirFocus}` : ""} · {clean.minutes} min
              </p>
              <div className="mt-4 grid gap-4">
                {PLAN_STAGES.map((stage, index) => (
                  <section key={stage.id}>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                      <h3 className="text-sm font-semibold text-slate-800">
                        {index + 1}. {stage.title}
                      </h3>
                      <span className="text-[11px] text-slate-500">about {budget[stage.id]} min</span>
                    </div>
                    <div className="mt-2 grid gap-2">
                      {stage.fields.map((field) => {
                        const items = planLines(clean.fields[field.key] ?? "");
                        return (
                          <div key={field.key}>
                            <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                              {field.label}
                            </p>
                            {items.length > 0 ? (
                              items.length > 1 ? (
                                <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[12.5px] leading-5 text-slate-700">
                                  {items.map((item, itemIndex) => (
                                    <li key={`${field.key}-${itemIndex}`}>{item}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-0.5 text-[12.5px] leading-5 text-slate-700">{items[0]}</p>
                              )
                            ) : (
                              <p className="mt-0.5 text-[12px] text-slate-400">Not filled in yet.</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
            <div className="mt-2">
              <Hint>Change any line to match your own voice. The timings are a guide, not a script.</Hint>
            </div>
          </div>
        }
      />
    </ToolPanel>
  );
}
