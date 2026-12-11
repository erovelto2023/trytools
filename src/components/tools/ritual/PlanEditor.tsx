"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  Copy,
  Download,
  FilePlus2,
  Flame,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Wind,
} from "lucide-react";
import { downloadPlanPdf, printPlan } from "@/lib/ritual/print";
import {
  REFLECTION_PROMPTS,
  THEMES,
  budgetLabel,
  newStep,
  planExplanation,
  setupSummary,
  themeLabel,
  totalMinutes,
  type Plan,
  type Step,
  type StepStatus,
  type ThemeId,
} from "@/lib/ritual/model";

export type AdjustKind =
  | "shorter"
  | "fewer"
  | "no-supplies"
  | "seated"
  | "quieter"
  | "fragrance-free"
  | "no-flame";

export function PlanEditor({
  plan,
  savedLabel,
  onPatch,
  onBack,
  onSave,
  onDuplicate,
  onTemplate,
  onDelete,
  onAdjust,
}: {
  plan: Plan;
  savedLabel: string;
  onPatch: (patch: Partial<Plan>) => void;
  onBack: () => void;
  onSave: () => void;
  onDuplicate: () => void;
  onTemplate: () => void;
  onDelete: () => void;
  onAdjust: (kind: AdjustKind) => void;
}) {
  const [notice, setNotice] = useState("");
  const total = totalMinutes(plan.steps);
  const over = total > plan.setup.minutes;
  const done = plan.steps.filter((step) => step.status === "done").length;

  function patchStep(id: string, patch: Partial<Step>) {
    onPatch({ steps: plan.steps.map((step) => (step.id === id ? { ...step, ...patch } : step)) });
  }

  function moveStep(id: string, direction: -1 | 1) {
    const index = plan.steps.findIndex((step) => step.id === id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= plan.steps.length) return;
    const steps = [...plan.steps];
    [steps[index], steps[next]] = [steps[next], steps[index]];
    onPatch({ steps });
  }

  function setStatus(step: Step, status: StepStatus) {
    patchStep(step.id, { status: step.status === status ? "todo" : status });
  }

  function adjust(kind: AdjustKind) {
    const changed = plan.steps.some((step) => step.status !== "todo");
    if (changed && !window.confirm("This rebuilds the steps and clears the done and skipped marks. Continue?")) {
      return;
    }
    onAdjust(kind);
    setNotice("Steps rebuilt for these preferences. You can edit them again.");
  }

  const adjustments: { kind: AdjustKind; label: string }[] = [
    { kind: "shorter", label: "Shorter" },
    { kind: "fewer", label: "Fewer steps" },
    { kind: "no-supplies", label: "No supplies" },
    { kind: "seated", label: "Seated" },
    { kind: "quieter", label: "Quieter" },
    { kind: "fragrance-free", label: "Fragrance-free" },
    { kind: "no-flame", label: "No flame" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="btn-ghost h-8 px-2 text-xs">
          <ChevronLeft className="h-3.5 w-3.5" /> Plans
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span aria-live="polite" className="text-[11.5px] text-slate-400">
            {savedLabel}
          </span>
          <button type="button" onClick={onSave} className="btn-primary h-8 px-3 text-[11.5px]">
            Save plan
          </button>
          <button type="button" onClick={onDuplicate} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <button type="button" onClick={onTemplate} className="btn-secondary h-8 px-2.5 text-[11.5px]">
            <FilePlus2 className="h-3.5 w-3.5" /> Save as template
          </button>
          <button
            type="button"
            onClick={() => printPlan(plan)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={() => void downloadPlanPdf(plan)}
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Download className="h-3.5 w-3.5" /> Save PDF
          </button>
          <button type="button" onClick={onDelete} className="btn-ghost h-8 px-2 text-[11.5px] text-rose-700">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>

      <section className="card mt-3 p-5">
        <label className="block">
          <span className="sr-only">Plan title</span>
          <input
            value={plan.title}
            onChange={(event) => onPatch({ title: event.target.value.slice(0, 200) })}
            placeholder="My practice"
            className="w-full border-0 bg-transparent p-0 text-xl font-semibold tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none"
          />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">Theme</span>
            <select
              value={plan.themeId}
              onChange={(event) => onPatch({ themeId: event.target.value as ThemeId })}
              className="field mt-1 h-9 w-full text-[12px]"
            >
              {THEMES.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
              Intention (optional)
            </span>
            <input
              value={plan.intention}
              onChange={(event) => onPatch({ intention: event.target.value.slice(0, 2000) })}
              placeholder="One short sentence, in your own words"
              className="field mt-1 h-9 w-full text-[12px]"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="chip">{themeLabel(plan.themeId)}</span>
          <span className="chip">{plan.setup.minutes} min budget</span>
          <span className="chip">{budgetLabel(plan.setup)}</span>
          <span className="chip">{setupSummary(plan.setup).includes("no supplies") ? "No supplies" : "Supplies optional"}</span>
        </div>

        <p className="mt-2 text-[11.5px] leading-5 text-slate-500">{planExplanation(plan.themeId, plan.setup)}</p>
      </section>

      <section className="card mt-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[12.5px] font-semibold text-slate-800">Adjust in one click</h2>
          <p className="text-[11px] text-slate-500">
            {total} min planned · {done} of {plan.steps.length} done
          </p>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {adjustments.map((item) => (
            <button
              key={item.kind}
              type="button"
              onClick={() => adjust(item.kind)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11.5px] text-slate-600 transition hover:border-slate-300"
            >
              {item.label}
            </button>
          ))}
        </div>
        {notice ? (
          <p role="status" className="mt-2 text-[11px] text-slate-500">
            {notice}
          </p>
        ) : null}
      </section>

      <section className="card mt-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[12.5px] font-semibold text-slate-800">Steps</h2>
          <button
            type="button"
            onClick={() =>
              onPatch({ steps: [...plan.steps, newStep({ title: "My step", minutes: 1 })] })
            }
            className="btn-secondary h-8 px-2.5 text-[11.5px]"
          >
            <Plus className="h-3.5 w-3.5" /> Add step
          </button>
        </div>
        <p className={`mt-1 text-[11px] ${over ? "text-amber-800" : "text-slate-500"}`}>
          Estimated total: {total} minutes. Budget: {plan.setup.minutes} minutes.{" "}
          {over ? "This is longer than your budget. You can remove a step or change the minutes." : ""}
        </p>

        {plan.steps.map((step, index) => (
          <div key={step.id} className="mt-3 rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                {index + 1}
              </span>
              <input
                value={step.title}
                onChange={(event) => patchStep(step.id, { title: event.target.value.slice(0, 200) })}
                aria-label={`Step ${index + 1} title`}
                placeholder="Step title"
                className="field h-8 min-w-0 flex-1 text-[12px] font-medium"
              />
              <label className="flex items-center gap-1 text-[10.5px] text-slate-500">
                <span className="sr-only">Minutes</span>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={step.minutes}
                  onChange={(event) =>
                    patchStep(step.id, {
                      minutes: Math.min(120, Math.max(0, Math.round(Number(event.target.value) || 0))),
                    })
                  }
                  aria-label={`Step ${index + 1} minutes`}
                  className="field h-8 w-16 text-[11.5px]"
                />
                min
              </label>
              <button
                type="button"
                onClick={() => moveStep(step.id, -1)}
                disabled={index === 0}
                aria-label={`Move step ${index + 1} up`}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => moveStep(step.id, 1)}
                disabled={index === plan.steps.length - 1}
                aria-label={`Move step ${index + 1} down`}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onPatch({ steps: plan.steps.filter((item) => item.id !== step.id) })}
                aria-label={`Remove step ${index + 1}`}
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <textarea
              value={step.text}
              onChange={(event) => patchStep(step.id, { text: event.target.value.slice(0, 8000) })}
              rows={3}
              aria-label={`Step ${index + 1} instruction`}
              placeholder="Plain-language instruction. Only what you want to do."
              className="field mt-2 w-full"
            />
            <input
              value={step.why}
              onChange={(event) => patchStep(step.id, { why: event.target.value.slice(0, 1000) })}
              aria-label={`Step ${index + 1} reason`}
              placeholder="Why this step (optional)"
              className="field mt-2 h-8 w-full text-[11.5px]"
            />

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "done", label: "Done", icon: Check },
                  { id: "skipped", label: "Skipped", icon: null },
                  { id: "changed", label: "Changed", icon: null },
                ] as { id: StepStatus; label: string; icon: typeof Check | null }[]
              ).map((option) => {
                const active = step.status === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatus(step, option.id)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition ${
                      active
                        ? "border-brand-300 bg-brand-50 text-brand-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {option.icon ? <option.icon className="h-3 w-3" /> : null}
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {plan.steps.length === 0 ? (
          <p className="mt-3 text-[11.5px] text-slate-400">
            No steps. Add one, or rebuild the plan from a quick adjustment above.
          </p>
        ) : null}
      </section>

      <section className="card mt-3 p-4">
        <h2 className="text-[12.5px] font-semibold text-slate-800">Reflection (optional)</h2>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">{REFLECTION_PROMPTS.join(" ")}</p>
        <textarea
          value={plan.reflection}
          onChange={(event) => onPatch({ reflection: event.target.value.slice(0, 200_000) })}
          rows={4}
          placeholder="Write only what you want saved."
          className="field mt-2 w-full"
        />
      </section>

      <p className="mt-3 flex flex-wrap items-center gap-1 text-[11px] leading-5 text-slate-400">
        <Wind className="h-3 w-3" /> These are optional, editable suggestions. You do not need supplies or a
        particular belief.
        <Flame className="ml-2 h-3 w-3" /> No open flame is needed. Nothing here asks you to burn, ingest or
        apply a substance.
        <Sparkles className="ml-2 h-3 w-3" /> No outcome is promised.
      </p>
    </div>
  );
}

