"use client";

import { utcDayKey } from "@/lib/daily-date";
import {
  bestDailyStreak,
  currentDailyStreak,
  fullSweepDays,
  recentDayKeys,
} from "@/lib/daily-status";
import { useDailyStatus } from "./useDailyStatus";

/** The last 14 Eastern days of daily challenge results, plus streaks and sweeps. */
export default function DailyHistory({ ids }: { ids: string[] }) {
  const { store } = useDailyStatus();

  if (!store) {
    return (
      <div className="card p-5 text-[12.5px] text-slate-400">Loading your daily history…</div>
    );
  }

  const today = utcDayKey();
  const days = recentDayKeys(today, 14);
  const streak = currentDailyStreak(store, today);
  const best = bestDailyStreak(store);
  const sweeps = fullSweepDays(store, ids);
  const total = ids.length;

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-slate-600">
        <span className="font-semibold text-slate-800">Last 14 Eastern days</span>
        <span>{streak === 0 ? "No daily streak yet" : `${streak}-day current streak`}</span>
        <span>Best streak: {best} {best === 1 ? "day" : "days"}</span>
        <span>
          Full sweeps: {sweeps} {sweeps === 1 ? "day" : "days"}
        </span>
      </div>

      <ol className="mt-4 grid grid-cols-7 gap-1.5 sm:grid-cols-14" aria-label="Daily history for the last 14 Eastern days">
        {days.map((day) => {
          const record = store.days[day];
          const done = record ? ids.filter((id) => record.done.includes(id)).length : 0;
          const sweep = total > 0 && done === total;
          const tone = sweep
            ? "bg-emerald-600 text-white ring-emerald-600"
            : done > 0
              ? "bg-emerald-100 text-emerald-800 ring-emerald-200"
              : "bg-slate-50 text-slate-400 ring-slate-200";
          const dayLabel = day === today ? "Today" : day.slice(5).replace("-", "/");
          return (
            <li
              key={day}
              title={`${day} (Eastern): ${done} of ${total} done${sweep ? " · Full sweep" : ""}`}
              className={`flex aspect-square items-center justify-center rounded-lg text-[11px] font-semibold ring-1 ${tone} ${
                day === today ? "outline-2 outline-offset-2 outline-brand-400" : ""
              }`}
            >
              {sweep ? "10" : done > 0 ? done : dayLabel}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[11.5px] text-slate-400">
        A number in a box is how many daily challenges you finished that Eastern day. Dark green boxes
        are full sweeps of all {total}. Only this browser keeps this history.
      </p>
    </div>
  );
}
