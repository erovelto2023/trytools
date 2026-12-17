"use client";

import { useState } from "react";
import { Dumbbell } from "lucide-react";
import {
  ATHLETE_GOALS,
  ATHLETE_HABITS,
  SESSION_TIMES,
  athleteResult,
  type AthleteGoal,
  type AthleteResult,
  type SessionTime,
} from "@/lib/habits/audiences";
import { CopyButton, Hint, Select, ToolPanel } from "./ui";

const DISCLAIMER =
  "This tool gives general information only, not medical advice. Talk to a doctor or sports dietitian for a plan that fits you.";

const DAY_OPTIONS = Array.from({ length: 8 }, (_, day) => ({
  value: String(day),
  label: day === 1 ? "1 day" : `${day} days`,
}));

export function HabitAthletes() {
  const [days, setDays] = useState("4");
  const [goal, setGoal] = useState<AthleteGoal>("energy");
  const [time, setTime] = useState<SessionTime>("afternoon");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<AthleteResult | null>(null);

  function changeDays(value: string) {
    setDays(value);
    setResult(null);
  }

  function changeGoal(value: string) {
    setGoal(value as AthleteGoal);
    setResult(null);
  }

  function changeTime(value: string) {
    setTime(value as SessionTime);
    setResult(null);
  }

  function toggle(id: string) {
    setChecked((previous) => ({ ...previous, [id]: !previous[id] }));
    setResult(null);
  }

  function showPlan() {
    const ids = ATHLETE_HABITS.filter((item) => checked[item.id]).map((item) => item.id);
    setResult(athleteResult(Number(days), goal, time, ids));
  }

  const goalLabel = ATHLETE_GOALS.find((item) => item.value === goal)?.label ?? "";

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Dumbbell className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Athletes&apos; Eating Habits Check
          </h2>
          <p className="mt-0.5 text-[12.5px] leading-5 text-slate-500">
            Tell us about your training, tick the habits that sound like you, and get a simple
            fuelling plan.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Select
          label="Training days a week"
          aria-label="Training days a week"
          value={days}
          onChange={(event) => changeDays(event.target.value)}
          options={DAY_OPTIONS}
        />
        <Select
          label="Goal"
          aria-label="Goal"
          value={goal}
          onChange={(event) => changeGoal(event.target.value)}
          options={ATHLETE_GOALS.map((item) => ({ value: item.value, label: item.label }))}
        />
        <Select
          label="Session time"
          aria-label="Session time"
          value={time}
          onChange={(event) => changeTime(event.target.value)}
          options={SESSION_TIMES.map((item) => ({ value: item.value, label: item.label }))}
        />
      </div>

      <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {ATHLETE_HABITS.map((item) => (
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
        <button type="button" className="btn-primary" onClick={showPlan}>
          See my plan
        </button>
        <Hint>Tick every habit that happens most weeks.</Hint>
      </div>

      {result && (
        <div
          className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
          aria-label="Fuelling plan"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                {goalLabel} · {days} training {Number(days) === 1 ? "day" : "days"} a week
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {result.items.length === 0
                  ? "No habits ticked. Keep up the good routine."
                  : `${result.items.length} ${result.items.length === 1 ? "habit" : "habits"} to work on`}
              </p>
            </div>
            <CopyButton value={result.text} label="Copy my plan" />
          </div>

          {result.items.length > 0 && (
            <ul className="mt-3 space-y-2.5">
              {result.items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-3"
                >
                  <p className="text-sm font-medium text-slate-900">{item.text}</p>
                  <p className="mt-1.5 text-[12.5px] leading-5 text-slate-600">{item.tip}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Before training
              </p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {result.before.map((snack) => (
                  <li
                    key={snack}
                    className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] text-brand-700"
                  >
                    {snack}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                After training
              </p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {result.after.map((snack) => (
                  <li
                    key={snack}
                    className="rounded-full bg-emerald-50 px-2.5 py-1 text-[12px] text-emerald-700"
                  >
                    {snack}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <p className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[12.5px] leading-5 text-slate-700">
              <span className="font-medium text-slate-900">Goal tip: </span>
              {result.goalTip}
            </p>
            <p className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[12.5px] leading-5 text-slate-700">
              <span className="font-medium text-slate-900">Session timing: </span>
              {result.sessionNote}
            </p>
            <p className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[12.5px] leading-5 text-slate-700">
              {result.dayNote}
            </p>
          </div>
        </div>
      )}

      <div className="mt-4">
        <Hint>{DISCLAIMER}</Hint>
      </div>
    </ToolPanel>
  );
}

export default HabitAthletes;
