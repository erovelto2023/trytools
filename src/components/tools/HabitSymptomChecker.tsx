"use client";

import { useState } from "react";
import { ArrowRight, Info, Lightbulb, Stethoscope } from "lucide-react";
import { groupLabel } from "@/lib/habits/habits";
import { SYMPTOMS, symptomById, symptomHabits, symptomSummary } from "@/lib/habits/symptoms";
import { CopyButton, Hint, Select, ToolPanel } from "./ui";

/**
 * Pick a symptom and see which everyday eating habits can play a part.
 * General information only: it never diagnoses.
 */
export function HabitSymptomChecker() {
  const [symptomId, setSymptomId] = useState("tiredness");
  const symptom = symptomById(symptomId) ?? SYMPTOMS[0];
  const rows = symptomHabits(symptom.id);
  const summary = symptomSummary(symptom.id);

  return (
    <div className="space-y-5">
      <ToolPanel>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <Select
              label="Pick a symptom"
              aria-label="Symptom"
              value={symptom.id}
              onChange={(event) => setSymptomId(event.target.value)}
              options={SYMPTOMS.map((item) => ({ value: item.id, label: item.label }))}
            />
          </div>
          <CopyButton value={summary} label="Copy this list" />
        </div>

        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12px] leading-5 text-amber-900"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            This is general information, not a medical diagnosis. A symptom can have many causes.{" "}
            <span className="font-semibold">
              See a doctor if a symptom is new, strong, or lasts more than a few weeks.
            </span>
          </p>
        </div>
      </ToolPanel>

      <ToolPanel>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Can bad eating habits play a part in {symptom.label.toLowerCase()}?
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {rows.length} everyday {rows.length === 1 ? "habit" : "habits"} can play a part. That does not mean the
              habit is the cause for you.
            </p>
          </div>
        </div>

        <ul className="mt-5 space-y-3">
          {rows.map(({ habit, note }) => (
            <li key={habit.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{habit.title}</h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                  {groupLabel(habit.group)}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] leading-6 text-slate-600">{note}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <p className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] leading-5 text-emerald-900">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">Fix: </span>
                    {habit.fix}
                  </span>
                </p>
                <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[12px] leading-5 text-slate-600">
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">First swap: </span>
                    {habit.swaps[0]}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-5">
          <Hint>
            Habits are one piece of the puzzle. Sleep, stress, medicine and health conditions can also play a part.
            Talk to a doctor or dietitian for advice about your own health.
          </Hint>
        </div>
      </ToolPanel>
    </div>
  );
}

export default HabitSymptomChecker;
