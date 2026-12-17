"use client";

import { useState } from "react";
import { ListChecks } from "lucide-react";
import {
  AGE_GROUPS,
  KID_CONCERNS,
  LEVEL_OPTIONS,
  kidResult,
  type AgeGroupId,
  type KidResult,
  type Level,
} from "@/lib/habits/audiences";
import { CopyButton, Hint, Segmented, Select, ToolPanel } from "./ui";

const DISCLAIMER =
  "This checklist gives general information for parents, not medical advice. Talk to your pediatrician if you are worried about your child's eating, growth or weight.";

function blankAnswers(): Record<string, Level> {
  const answers: Record<string, Level> = {};
  for (const concern of KID_CONCERNS) answers[concern.id] = "no";
  return answers;
}

export function HabitAges() {
  const [group, setGroup] = useState<AgeGroupId>("school");
  const [answers, setAnswers] = useState<Record<string, Level>>(blankAnswers);
  const [result, setResult] = useState<KidResult | null>(null);

  const age = AGE_GROUPS.find((item) => item.id === group) ?? AGE_GROUPS[0];

  function chooseGroup(value: string) {
    setGroup(value as AgeGroupId);
    setResult(null);
  }

  function answer(id: string, value: string) {
    setAnswers((previous) => ({ ...previous, [id]: value as Level }));
    setResult(null);
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <ListChecks className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Kids&apos; Eating Habits Checklist
          </h2>
          <p className="mt-0.5 text-[12.5px] leading-5 text-slate-500">
            Pick your child&apos;s age group and mark the habits you see. You get a short tip for
            each one.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-[220px_1fr] sm:items-end">
        <Select
          label="Age group"
          aria-label="Age group"
          value={group}
          onChange={(event) => chooseGroup(event.target.value)}
          options={AGE_GROUPS.map((item) => ({ value: item.id, label: item.label }))}
        />
        <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12px] leading-5 text-slate-600">
          {age.note}
        </p>
      </div>

      <ul className="mt-5 space-y-2.5">
        {KID_CONCERNS.map((concern) => (
          <li
            key={concern.id}
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
          >
            <span className="text-sm text-slate-700">{concern.text}</span>
            <div role="group" aria-label={concern.text}>
              <Segmented
                options={LEVEL_OPTIONS}
                value={answers[concern.id] ?? "no"}
                onChange={(value) => answer(concern.id, value)}
              />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={() => setResult(kidResult(group, answers))}>
          See tips
        </button>
        <Hint>Pick the answer that fits most days, not just today.</Hint>
      </div>

      {result && (
        <div
          className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
          aria-label="Checklist tips"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                {age.label}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{result.summary}</p>
            </div>
            <CopyButton value={result.text} label="Copy tips" />
          </div>

          {result.flagged.length === 0 ? (
            <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[12.5px] leading-5 text-emerald-800">
              No concerns flagged. Keep going with the good habits: regular meals, water and
              vegetables on the plate.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {result.flagged.map(({ concern, level }) => (
                <li
                  key={concern.id}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-900">{concern.text}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        level === "often"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {level === "often" ? "Yes, often" : "Sometimes"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-5 text-slate-600">{concern.tip}</p>
                  {level === "often" && (
                    <p className="mt-1.5 text-[12.5px] leading-5 text-slate-700">{concern.often}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-4">
        <Hint>{DISCLAIMER}</Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitAges;
