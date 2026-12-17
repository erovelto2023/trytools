"use client";

import { useState } from "react";
import { HeartPulse } from "lucide-react";
import {
  PREGNANCY_ITEMS,
  PREGNANCY_STAGES,
  pregnancyResult,
  type PregnancyResult,
  type PregnancyTrimester,
} from "@/lib/habits/audiences";
import { CopyButton, Hint, Select, ToolPanel } from "./ui";

const DISCLAIMER =
  "This tool gives general information only, not medical advice. Always talk to your midwife or doctor about what is right for you. If you cannot keep food or drink down, contact your doctor or midwife.";

export function HabitPregnancy() {
  const [trimester, setTrimester] = useState<PregnancyTrimester>("1");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<PregnancyResult | null>(null);

  const stage = PREGNANCY_STAGES.find((item) => item.id === trimester) ?? PREGNANCY_STAGES[0];

  function chooseTrimester(value: string) {
    setTrimester(value as PregnancyTrimester);
    setResult(null);
  }

  function toggle(id: string) {
    setChecked((previous) => ({ ...previous, [id]: !previous[id] }));
    setResult(null);
  }

  function showTips() {
    const ids = PREGNANCY_ITEMS.filter((item) => checked[item.id]).map((item) => item.id);
    setResult(pregnancyResult(trimester, ids));
  }

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <HeartPulse className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Pregnancy Eating Habits Checker
          </h2>
          <p className="mt-0.5 text-[12.5px] leading-5 text-slate-500">
            Tick the habits that sound like your week. Each one comes with a gentle tip.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-[220px_1fr] sm:items-end">
        <Select
          label="Stage of pregnancy"
          aria-label="Stage of pregnancy"
          value={trimester}
          onChange={(event) => chooseTrimester(event.target.value)}
          options={PREGNANCY_STAGES.map((item) => ({ value: item.id, label: item.label }))}
        />
        <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[12px] leading-5 text-slate-600">
          {stage.note}
        </p>
      </div>

      <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {PREGNANCY_ITEMS.map((item) => (
          <li key={item.id}>
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                checked[item.id]
                  ? "border-brand-300 bg-brand-50/60 text-slate-900"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              }`}
            >
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                aria-label={item.text}
                checked={Boolean(checked[item.id])}
                onChange={() => toggle(item.id)}
              />
              <span>{item.text}</span>
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={showTips}>
          See my tips
        </button>
        <Hint>Tick all that apply. You can change your answers at any time.</Hint>
      </div>

      {result && (
        <div
          className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
          aria-label="Pregnancy tips"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                {stage.label}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{result.summary}</p>
            </div>
            <CopyButton value={result.text} label="Copy tips" />
          </div>

          {result.items.length === 0 ? (
            <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[12.5px] leading-5 text-emerald-800">
              Nothing ticked. Keep eating regular meals, drinking water and resting when you can.
            </p>
          ) : (
            <>
              <ul className="mt-3 space-y-2.5">
                {result.items.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-xl border px-3.5 py-3 ${
                      item.caution
                        ? "border-amber-200 bg-amber-50/60"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <p className="text-sm font-medium text-slate-900">{item.text}</p>
                    <p className="mt-1.5 text-[12.5px] leading-5 text-slate-600">{item.tip}</p>
                  </li>
                ))}
              </ul>
              {result.items.some((item) => item.caution) && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-5 text-amber-900">
                  If you cannot keep food or drink down, contact your doctor or midwife.
                </p>
              )}
            </>
          )}

          <p className="mt-3 text-[12px] leading-5 text-slate-500">
            Most of pregnancy needs only a little extra food. Eat well rather than eating more.
          </p>
        </div>
      )}

      <div className="mt-4">
        <Hint>{DISCLAIMER}</Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitPregnancy;
