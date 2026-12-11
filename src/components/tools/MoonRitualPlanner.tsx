"use client";

import { useEffect, useRef, useState } from "react";
import { BookMarked, ChevronLeft, Moon } from "lucide-react";
import {
  DEFAULT_INPUT,
  PHASE_META,
  buildPlan,
  planToText,
  rebuildPlan,
  type PhaseId,
  type PlanInput,
  type RitualPlan,
} from "@/lib/moon/ritual";
import { clearPlans, downloadPlan, duplicatePlan, loadPlans, removePlan, savePlan } from "@/lib/moon/storage";
import { SetupForm } from "./moon/SetupForm";
import { PlanView } from "./moon/PlanView";
import { SavedPlans } from "./moon/SavedPlans";

type View = "setup" | "plan" | "saved";

export default function MoonRitualPlanner() {
  const [input, setInput] = useState<PlanInput>(DEFAULT_INPUT);
  const [plan, setPlan] = useState<RitualPlan | null>(null);
  const [view, setView] = useState<View>("setup");
  const [saved, setSaved] = useState<RitualPlan[]>([]);
  const [currentPhase, setCurrentPhase] = useState<PhaseId | null>(null);
  const [phaseError, setPhaseError] = useState(false);
  const [notice, setNotice] = useState("");
  const pickedPhase = useRef(false);

  useEffect(() => {
    setSaved(loadPlans());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/moon/phase", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("no data"))))
      .then((data: { phase?: PhaseId }) => {
        if (!active || !data.phase) return;
        setCurrentPhase(data.phase);
        if (!pickedPhase.current) {
          setInput((previous) => ({ ...previous, phase: data.phase as PhaseId }));
        }
      })
      .catch(() => {
        if (active) setPhaseError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  function changeInput(patch: Partial<PlanInput>) {
    if (patch.phase) pickedPhase.current = true;
    setInput((previous) => ({ ...previous, ...patch }));
  }

  function generate() {
    setPlan(buildPlan(input));
    setNotice("");
    setView("plan");
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function persist() {
    if (!plan) return;
    setSaved(savePlan(plan));
    setNotice("Saved privately on this device.");
  }

  function easier(kind: "shorter" | "supplies" | "flame" | "seated") {
    if (!plan) return;
    const next: PlanInput = { ...plan.input };
    if (kind === "shorter") {
      next.minutes = plan.input.minutes > 20 ? 20 : plan.input.minutes > 10 ? 10 : 5;
    }
    if (kind === "supplies") next.supplies = "none";
    if (kind === "flame") next.flameFree = true;
    if (kind === "seated") next.movement = "seated";

    const rebuilt = rebuildPlan(plan, next);
    setPlan(rebuilt);
    setInput(next);
    setNotice(
      kind === "shorter" && plan.input.minutes === 5
        ? "This is already the shortest plan."
        : "Checklist rebuilt with easier steps."
    );
  }

  function openSaved(next: RitualPlan) {
    setPlan(next);
    setInput(next.input);
    pickedPhase.current = true;
    setNotice("");
    setView("plan");
  }

  function duplicate(next: RitualPlan) {
    setSaved(savePlan(duplicatePlan(next)));
    setNotice("A copy is saved.");
  }

  function deleteSaved(next: RitualPlan) {
    if (!window.confirm(`Delete “${next.title}”? This cannot be undone.`)) return;
    setSaved(removePlan(next.id));
  }

  function clearAll() {
    if (!window.confirm("Delete every saved plan and journal on this device? This cannot be undone."))
      return;
    setSaved(clearPlans());
    setNotice("All saved data is deleted.");
  }

  return (
    <div>
      <header className="card p-5 sm:p-7 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Reflection · browser-only planner
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Make a moon ritual that fits your life.
            </h1>
            <p className="mt-2 text-[13.5px] leading-6 text-slate-600">
              Choose an intention, a moon phase, and the time you have. Get an editable ritual
              checklist and a private place to reflect afterward.
            </p>
            <p className="mt-2 text-[12px] leading-5 text-slate-500">
              Moon-phase meanings vary. Use the suggestions as a starting point, or make the plan
              your own. Your plan and journal stay in this browser, and no account is required.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setSaved(loadPlans());
              setView("saved");
            }}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <BookMarked className="h-3.5 w-3.5" /> Saved plans
            {saved.length > 0 && (
              <span className="ml-1 rounded-full bg-brand-50 px-1.5 text-[10px] font-semibold text-brand-700">
                {saved.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <div className="mt-5">
        {view === "setup" && (
          <SetupForm
            input={input}
            onChange={changeInput}
            currentPhase={currentPhase}
            phaseError={phaseError}
            onGenerate={generate}
          />
        )}

        {view === "plan" && plan && (
          <PlanView
            plan={plan}
            notice={notice}
            onChange={setPlan}
            onSave={persist}
            onExport={() => {
              downloadPlan(plan, planToText(plan));
              setNotice("Text file downloaded.");
            }}
            onEasier={easier}
            onBack={() => {
              setView("setup");
              setNotice("");
            }}
          />
        )}

        {view === "saved" && (
          <div>
            <button
              type="button"
              onClick={() => setView(plan ? "plan" : "setup")}
              className="btn-ghost h-8 px-2 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </button>
            <div className="mt-3">
              <SavedPlans
                plans={saved}
                onOpen={openSaved}
                onDuplicate={duplicate}
                onDelete={deleteSaved}
                onExport={(next) => downloadPlan(next, planToText(next))}
                onClear={clearAll}
                onNew={() => {
                  setPlan(null);
                  setInput({ ...DEFAULT_INPUT, phase: currentPhase ?? "none" });
                  pickedPhase.current = false;
                  setView("setup");
                }}
              />
            </div>
          </div>
        )}
      </div>

      {view !== "saved" && (
        <p className="mt-4 text-[11.5px] leading-5 text-slate-400 print:hidden">
          A plan is a suggestion, not a promise. Nothing here claims to change an outcome or replace
          medical, legal or financial help.{" "}
          {plan && `Phase: ${PHASE_META[plan.phase].label}.`}
        </p>
      )}
    </div>
  );
}
