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
import { clearPlans, downloadPlan, duplicatePlan, loadPlans, readPlans } from "@/lib/moon/storage";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { SetupForm } from "./moon/SetupForm";
import { PlanView } from "./moon/PlanView";
import { SavedPlans } from "./moon/SavedPlans";

type View = "setup" | "plan" | "saved";

export default function MoonRitualPlanner() {
  const {
    store: saved,
    setStore: setSaved,
    signedIn,
    loading,
    loadFailed,
    reload,
    status,
    error,
    clearRemote,
  } = useAccountSave<RitualPlan[]>({
    slug: "moon-ritual-planner",
    empty: [],
    parse: readPlans,
    hasData: (plans) => plans.length > 0,
    legacyLoad: loadPlans,
    clearLegacy: clearPlans,
  });
  const [input, setInput] = useState<PlanInput>(DEFAULT_INPUT);
  const [plan, setPlan] = useState<RitualPlan | null>(null);
  const [view, setView] = useState<View>("setup");
  const [currentPhase, setCurrentPhase] = useState<PhaseId | null>(null);
  const [phaseError, setPhaseError] = useState(false);
  const [notice, setNotice] = useState("");
  const pickedPhase = useRef(false);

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
    if (!signedIn) {
      setNotice("Sign in to save. Nothing has been saved yet.");
      return;
    }
    setSaved((previous) => {
      const index = previous.findIndex((item) => item.id === plan.id);
      if (index === -1) return [plan, ...previous];
      return previous.map((item) => (item.id === plan.id ? plan : item));
    });
    setNotice("Saved to your account.");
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
    if (!signedIn) {
      setNotice("Sign in to save. Nothing has been saved yet.");
      return;
    }
    setSaved((previous) => [duplicatePlan(next), ...previous]);
    setNotice("A copy is saved to your account.");
  }

  function deleteSaved(next: RitualPlan) {
    if (!window.confirm(`Delete “${next.title}”? This cannot be undone.`)) return;
    setSaved((previous) => previous.filter((item) => item.id !== next.id));
  }

  function clearAll() {
    if (!signedIn) {
      setNotice("Sign in to save. Nothing has been saved yet.");
      return;
    }
    if (!window.confirm("Delete every saved plan and journal in your account? This cannot be undone."))
      return;
    setSaved([]);
    void clearRemote();
    setNotice("All saved data is deleted.");
  }

  if (loading) {
    return (
      <div>
        <AccountSaveBar
          slug="moon-ritual-planner"
          toolName="Moon Ritual Planner"
          status={status}
          error={error}
        />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Moon Ritual Planner" error={error} onRetry={reload} />;
  }

  return (
    <div>
      <AccountSaveBar
        slug="moon-ritual-planner"
        toolName="Moon Ritual Planner"
        status={status}
        error={error}
      />
      <header className="card p-5 sm:p-7 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Reflection · saved to your account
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
              your own. Your plan and journal are saved to your account. Sign in before you save;
              nothing is stored while you are a guest.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setView("saved")}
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
