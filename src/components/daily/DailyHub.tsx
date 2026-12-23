"use client";

import Link from "next/link";
import { ArrowRight, Check, Flame, Sparkles } from "lucide-react";
import type { DailyChallenge } from "@/lib/daily-challenges";
import { currentDailyStreak, dailyProgress, dayRecord } from "@/lib/daily-status";
import DailyReminder from "./DailyReminder";
import ResetCountdown from "./ResetCountdown";
import { useDailyStatus } from "./useDailyStatus";

/** Today's status for all 10 daily challenges, with rules and links. */
export default function DailyHub({ day, items }: { day: string; items: DailyChallenge[] }) {
  const { store } = useDailyStatus();
  const ids = items.map((item) => item.id);
  const progress = store ? dailyProgress(store, day, ids) : null;
  const streak = store ? currentDailyStreak(store, day) : 0;
  const record = store ? dayRecord(store, day) : null;

  return (
    <div>
      {progress && (
        <div className="card flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
            <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            {progress.done} of {progress.total} done today
          </span>
          <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-600">
            <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
            {streak === 0 ? "No daily streak yet" : `${streak}-day daily streak`}
          </span>
          {progress.allDone && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[12px] font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Full sweep badge!
            </span>
          )}
          <ResetCountdown className="text-[12px] text-slate-500" />
          <span className="ml-auto">
            <DailyReminder tone="light" />
          </span>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map((item, index) => {
          const entry = record?.done.includes(item.id) ?? false;
          const won = record?.won.includes(item.id) ?? false;
          const score = record?.scores[item.id];
          return (
            <section key={item.id} className="card flex flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Daily challenge{index === 0 ? " · Today's pick" : ""}
                  </p>
                  <h3 className="mt-1 text-base font-semibold tracking-tight text-slate-900">
                    {item.game}
                  </h3>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    entry
                      ? won
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                      : "bg-slate-50 text-slate-400 ring-1 ring-slate-200"
                  }`}
                >
                  {entry ? (won ? "Won today" : "Played today") : "Not played yet"}
                </span>
              </div>
              <p className="mt-1.5 flex-1 text-[12.5px] leading-5 text-slate-500">{item.blurb}</p>
              <p className="mt-2 text-[11.5px] text-slate-400">
                {item.rule}
                {score !== undefined ? ` · Best today: ${score.toLocaleString("en-US")}` : ""}
              </p>
              <Link
                href={item.href}
                className="mt-3 inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-brand-600 hover:underline"
              >
                {entry ? "Play again" : "Play today's challenge"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </section>
          );
        })}
      </div>
    </div>
  );
}
