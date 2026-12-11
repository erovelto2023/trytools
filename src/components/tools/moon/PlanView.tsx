"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  Download,
  Flame,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
  Wand2,
} from "lucide-react";
import { downloadPlanPdf } from "@/lib/moon/pdf";
import {
  PHASE_META,
  doneCount,
  totalMinutes,
  type PlanStep,
  type RitualPlan,
} from "@/lib/moon/ritual";

const JOURNAL_PROMPTS = [
  "What did you notice during the ritual?",
  "What felt meaningful, neutral, or not useful?",
  "What would you change next time?",
  "Is there one small, practical action you want to take afterward?",
];

export function PlanView({
  plan,
  notice,
  onChange,
  onSave,
  onExport,
  onEasier,
  onBack,
}: {
  plan: RitualPlan;
  notice: string;
  onChange: (plan: RitualPlan) => void;
  onSave: () => void;
  onExport: () => void;
  onEasier: (kind: "shorter" | "supplies" | "flame" | "seated") => void;
  onBack: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ title: string; instruction: string; minutes: number }>({
    title: "",
    instruction: "",
    minutes: 2,
  });

  const done = doneCount(plan);
  const active = plan.steps.filter((step) => !step.skipped).length;

  function patchStep(id: string, patch: Partial<PlanStep>) {
    onChange({
      ...plan,
      steps: plan.steps.map((step) => (step.id === id ? { ...step, ...patch } : step)),
    });
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...plan.steps];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...plan, steps: next });
  }

  function remove(id: string) {
    onChange({ ...plan, steps: plan.steps.filter((step) => step.id !== id) });
  }

  function addStep() {
    const step: PlanStep = {
      id: crypto.randomUUID(),
      title: "New step",
      instruction: "",
      minutes: 2,
      done: false,
      skipped: false,
    };
    onChange({ ...plan, steps: [...plan.steps, step] });
    setEditing(step.id);
    setDraft({ title: step.title, instruction: step.instruction, minutes: step.minutes });
  }

  function startEdit(step: PlanStep) {
    setEditing(step.id);
    setDraft({ title: step.title, instruction: step.instruction, minutes: step.minutes });
  }

  function commitEdit(id: string) {
    patchStep(id, {
      title: draft.title.trim() || "Untitled step",
      instruction: draft.instruction.trim(),
      minutes: Math.max(1, Math.min(30, Number(draft.minutes) || 1)),
    });
    setEditing(null);
  }

  return (
    <div>
      <button type="button" onClick={onBack} className="btn-ghost h-8 px-2 text-xs print:hidden">
        <ChevronLeft className="h-3.5 w-3.5" /> New plan
      </button>

      <section className="card mt-3 p-5 sm:p-7 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <label className="block">
              <span className="sr-only">Plan title</span>
              <input
                value={plan.title}
                onChange={(event) => onChange({ ...plan, title: event.target.value.slice(0, 100) })}
                className="w-full border-0 bg-transparent p-0 text-xl font-semibold tracking-tight text-slate-900 focus:outline-none"
              />
            </label>
            <p className="mt-1 text-[12.5px] text-slate-500">
              {PHASE_META[plan.phase].label} · {totalMinutes(plan)} min planned ·{" "}
              {done}/{active} done
            </p>
          </div>
          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
            Intention: {plan.intention}
          </span>
        </div>

        <p className="mt-3 text-[12.5px] leading-6 text-slate-500">
          <span className="font-medium text-slate-700">On the phase:</span> {plan.phaseNote}
        </p>

        {plan.input.supplies === "candle" && !plan.input.flameFree && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[12px] leading-5 text-amber-800">
            <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Never leave a candle alone. An LED
            candle works the same way here.
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-1.5 print:hidden">
          {(
            [
              ["shorter", "Make it shorter"],
              ["supplies", "No supplies"],
              ["flame", "Flame-free"],
              ["seated", "Seated-friendly"],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              onClick={() => onEasier(kind)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <ol className="mt-4 space-y-2 print:hidden">
        {plan.steps.map((step, index) => (
          <li
            key={step.id}
            className={`card p-4 ${step.skipped ? "opacity-60" : ""} ${step.done ? "border-emerald-200 bg-emerald-50/40" : ""}`}
          >
            {editing === step.id ? (
              <div className="space-y-2">
                <label className="block">
                  <span className="sr-only">Step title</span>
                  <input
                    value={draft.title}
                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                    className="field w-full"
                    maxLength={80}
                  />
                </label>
                <label className="block">
                  <span className="sr-only">Step instruction</span>
                  <textarea
                    value={draft.instruction}
                    onChange={(event) => setDraft({ ...draft, instruction: event.target.value })}
                    rows={3}
                    className="field w-full"
                    maxLength={400}
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-[12px] text-slate-600">
                    Minutes
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={draft.minutes}
                      onChange={(event) => setDraft({ ...draft, minutes: Number(event.target.value) })}
                      className="field h-9 w-20"
                    />
                  </label>
                  <button type="button" onClick={() => commitEdit(step.id)} className="btn-primary h-9 px-3 text-xs">
                    <Check className="h-3.5 w-3.5" /> Save step
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="btn-ghost h-9 px-3 text-xs">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={step.done}
                  onChange={(event) => patchStep(step.id, { done: event.target.checked })}
                  aria-label={`Mark “${step.title}” as done`}
                  className="mt-1 h-5 w-5 accent-brand-600"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <p className={`text-[14px] font-semibold text-slate-900 ${step.done ? "line-through decoration-slate-400" : ""}`}>
                      {index + 1}. {step.title}
                    </p>
                    <span className="text-[11px] text-slate-400">{step.minutes} min</span>
                    {step.skipped && (
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        Skipped
                      </span>
                    )}
                  </div>
                  {step.instruction && (
                    <p className="mt-1 text-[13px] leading-6 text-slate-600">{step.instruction}</p>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-center gap-0.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move “${step.title}” up`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === plan.steps.length - 1}
                    aria-label={`Move “${step.title}” down`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex shrink-0 flex-col gap-0.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => startEdit(step)}
                    aria-label={`Edit “${step.title}”`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => patchStep(step.id, { skipped: !step.skipped })}
                    aria-label={step.skipped ? `Include “${step.title}” again` : `Skip “${step.title}”`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(step.id)}
                    aria-label={`Delete “${step.title}”`}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-3 flex flex-wrap gap-2 print:hidden">
        <button type="button" onClick={addStep} className="btn-secondary h-9 px-3 text-xs">
          <Plus className="h-3.5 w-3.5" /> Add a step
        </button>
      </div>

      <section className="card mt-6 p-5 sm:p-7 print:hidden">
        <h2 className="text-base font-semibold text-slate-900">Afterward</h2>
        <p className="mt-1 text-[12.5px] leading-6 text-slate-500">
          A journal entry is optional. It is saved only when you press the button, and it stays on
          this device.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {JOURNAL_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              aria-pressed={plan.journalPrompt === prompt}
              onClick={() =>
                onChange({ ...plan, journalPrompt: plan.journalPrompt === prompt ? "" : prompt })
              }
              className={`rounded-full border px-3 py-1.5 text-[11.5px] transition ${
                plan.journalPrompt === prompt
                  ? "border-brand-300 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {prompt}
            </button>
          ))}
        </div>

        <label className="mt-3 block">
          <span className="sr-only">Journal entry</span>
          <textarea
            value={plan.journal}
            onChange={(event) => onChange({ ...plan, journal: event.target.value.slice(0, 4000) })}
            rows={5}
            maxLength={4000}
            placeholder={plan.journalPrompt || "Write what you noticed, or leave this empty."}
            className="field w-full"
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={onSave} className="btn-primary h-9 px-3 text-xs">
            <Save className="h-3.5 w-3.5" /> Save privately on this device
          </button>
          {plan.journal && (
            <button
              type="button"
              onClick={() => onChange({ ...plan, journal: "" })}
              className="btn-ghost h-9 px-3 text-xs text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete entry
            </button>
          )}
          {notice && (
            <p aria-live="polite" className="text-[12px] text-emerald-700">
              {notice}
            </p>
          )}
        </div>
      </section>

      <div className="mt-5 flex flex-wrap gap-2 print:hidden">
        <button type="button" onClick={onSave} className="btn-secondary h-9 px-3 text-xs">
          <Save className="h-3.5 w-3.5" /> Save plan
        </button>
        <button type="button" onClick={() => window.print()} className="btn-secondary h-9 px-3 text-xs">
          <Printer className="h-3.5 w-3.5" /> Print
        </button>
        <button
          type="button"
          onClick={() => void downloadPlanPdf(plan)}
          className="btn-secondary h-9 px-3 text-xs"
        >
          <Download className="h-3.5 w-3.5" /> Save as PDF
        </button>
        <button type="button" onClick={onExport} className="btn-secondary h-9 px-3 text-xs">
          <Download className="h-3.5 w-3.5" /> Export as text
        </button>
      </div>

      {/* Print view: the plan without the controls. */}
      <style>{`@media print { header, footer { display: none !important; } }`}</style>
      <section className="hidden print:block">
        <h1 className="text-xl font-semibold">{plan.title}</h1>
        <p className="mt-1 text-sm">
          {PHASE_META[plan.phase].label} · {totalMinutes(plan)} minutes · Intention: {plan.intention}
        </p>
        <p className="mt-2 text-sm">{plan.phaseNote}</p>
        <ol className="mt-4 space-y-3">
          {plan.steps.map((step, index) => (
            <li key={step.id}>
              <p className="font-semibold">
                {index + 1}. {step.title} ({step.minutes} min){step.skipped ? " — skipped" : ""}
              </p>
              <p className="text-sm">{step.instruction}</p>
            </li>
          ))}
        </ol>
        {plan.journal && (
          <>
            <h2 className="mt-6 font-semibold">Journal</h2>
            <p className="text-sm whitespace-pre-wrap">{plan.journal}</p>
          </>
        )}
        <p className="mt-6 text-xs">
          Moon-phase meanings vary. This plan is a suggestion you can change. Your plan and journal
          stay in your browser.
        </p>
      </section>

    </div>
  );
}
