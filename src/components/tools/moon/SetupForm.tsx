"use client";

import { Moon, Wand2 } from "lucide-react";
import {
  DEFAULT_INPUT,
  INTENTION_THEMES,
  PHASE_META,
  TIME_CHOICES,
  type ExperienceId,
  type MovementId,
  type PhaseId,
  type PlanInput,
  type SensoryId,
  type SettingId,
  type SuppliesId,
} from "@/lib/moon/ritual";
import { Choice, ChoiceGroup } from "./Choice";

const PHASE_SHORT: Record<PhaseId, string> = {
  new: "Begin, or make space",
  waxing: "Build momentum",
  full: "Reflect and notice",
  waning: "Release and rest",
  none: "Plan without a phase",
};

const TIME_DETAIL: Record<number, string> = {
  5: "2–3 short steps",
  10: "3–4 steps, one reflection",
  20: "4–6 steps, with a quiet pause",
  30: "5–7 steps, with room to write",
};

export function SetupForm({
  input,
  onChange,
  currentPhase,
  phaseError,
  onGenerate,
}: {
  input: PlanInput;
  onChange: (patch: Partial<PlanInput>) => void;
  currentPhase: PhaseId | null;
  phaseError: boolean;
  onGenerate: () => void;
}) {
  const intention = input.intention;
  const phaseValue: PhaseId = input.phase;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onGenerate();
      }}
      className="card p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Create a plan</h2>
          <p className="mt-1.5 max-w-lg text-[13px] leading-6 text-slate-500">
            Choose a phase, an intention and the time you have. Moon-phase meanings vary, so use
            the suggestions as a starting point, or make the plan your own.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset">
          <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Saved to your account
        </span>
      </div>

      <div className="mt-6 space-y-6">
        <ChoiceGroup
          legend="Moon phase"
          hint={
            currentPhase
              ? `Current phase: ${PHASE_META[currentPhase].label}. It is calculated from the date, not your location. You can change it.`
              : phaseError
                ? "Phase data is not available now. Choose a phase, or plan without one."
                : "Looking up the current phase…"
          }
        >
          {(["new", "waxing", "full", "waning", "none"] as PhaseId[]).map((phase) => (
            <Choice
              key={phase}
              checked={phaseValue === phase}
              onSelect={() => onChange({ phase })}
              title={PHASE_META[phase].label}
              detail={PHASE_SHORT[phase]}
              badge={currentPhase === phase ? "Current" : undefined}
            />
          ))}
        </ChoiceGroup>

        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Intention <span className="font-normal normal-case text-slate-400">(optional)</span>
          </p>
          <p className="mt-1 text-[11.5px] leading-5 text-slate-400">
            Your intention is private and never sent to TryTools.
          </p>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {INTENTION_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                aria-pressed={input.themeId === theme.id}
                onClick={() =>
                  onChange(
                    input.themeId === theme.id
                      ? { themeId: "", intention: "" }
                      : { themeId: theme.id, intention: input.intention || theme.example }
                  )
                }
                className={`rounded-full border px-3 py-1.5 text-[12px] transition ${
                  input.themeId === theme.id
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {theme.label}
              </button>
            ))}
          </div>

          <label className="mt-3 block">
            <span className="sr-only">Your intention</span>
            <input
              value={intention}
              onChange={(event) => onChange({ intention: event.target.value.slice(0, 160) })}
              maxLength={160}
              placeholder="Or write a short intention, for example: make space for rest"
              className="field w-full"
              autoComplete="off"
            />
          </label>
          <p className="mt-1 text-right text-[11px] text-slate-400">{intention.length}/160</p>
        </div>

        <ChoiceGroup legend="Time" hint="The plan fits the time you choose.">
          {TIME_CHOICES.map((minutes) => (
            <Choice
              key={minutes}
              checked={input.minutes === minutes}
              onSelect={() => onChange({ minutes })}
              title={`${minutes} minutes`}
              detail={TIME_DETAIL[minutes]}
            />
          ))}
        </ChoiceGroup>

        <details className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <summary className="cursor-pointer list-none text-[13px] font-semibold text-slate-700">
            Preferences <span className="font-normal text-slate-400">(optional)</span>
          </summary>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Experience
              </span>
              <select
                value={input.experience}
                onChange={(event) => onChange({ experience: event.target.value as ExperienceId })}
                className="field mt-1.5 w-full"
              >
                <option value="new">New to ritual</option>
                <option value="some">Some experience</option>
                <option value="custom">I will customize everything</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Movement
              </span>
              <select
                value={input.movement}
                onChange={(event) => onChange({ movement: event.target.value as MovementId })}
                className="field mt-1.5 w-full"
              >
                <option value="seated">Seated-friendly</option>
                <option value="either">No preference</option>
                <option value="standing">Standing is fine</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Setting
              </span>
              <select
                value={input.setting}
                onChange={(event) => onChange({ setting: event.target.value as SettingId })}
                className="field mt-1.5 w-full"
              >
                <option value="either">Either</option>
                <option value="indoor">Indoors</option>
                <option value="outdoor">Outdoors</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Sensory preference
              </span>
              <select
                value={input.sensory}
                onChange={(event) => onChange({ sensory: event.target.value as SensoryId })}
                className="field mt-1.5 w-full"
              >
                <option value="none">No preference</option>
                <option value="lowlight">Low light</option>
                <option value="lowsound">Low sound</option>
                <option value="scentfree">Scent-free</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Supplies
              </span>
              <select
                value={input.supplies}
                onChange={(event) => onChange({ supplies: event.target.value as SuppliesId })}
                className="field mt-1.5 w-full"
              >
                <option value="none">No supplies</option>
                <option value="paper">Paper and pen</option>
                <option value="candle">A candle</option>
                <option value="items">Personal items</option>
                <option value="own">Choose my own</option>
              </select>
            </label>

            <label className="flex items-center gap-2 self-end pb-2 text-[13px] text-slate-700">
              <input
                type="checkbox"
                checked={input.flameFree}
                onChange={(event) => onChange({ flameFree: event.target.checked })}
                className="h-4 w-4 accent-brand-600"
              />
              Keep the plan flame-free
            </label>
          </div>
        </details>
      </div>

      {input.supplies === "candle" && !input.flameFree && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-[12px] leading-5 text-amber-800">
          A candle is never left alone. An LED candle works the same way for this plan, and needs no
          flame.
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary">
          <Wand2 className="h-4 w-4" /> Create a plan
        </button>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_INPUT, phase: input.phase })}
          className="btn-ghost text-[13px]"
        >
          Reset choices
        </button>
        <p className="text-[12px] text-slate-400">Sign in to save this plan to your account.</p>
      </div>
    </form>
  );
}
