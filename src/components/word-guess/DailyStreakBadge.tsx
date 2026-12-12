"use client";

import { useEffect, useState } from "react";
import { Check, Flame } from "lucide-react";
import { utcDateKey } from "@/lib/word-guess/date";
import { DAILY_KEY } from "@/lib/word-guess/storage";
import {
  readDailyProgress,
  recordDailyFinished,
  type DailyProgress,
} from "@/lib/word-guess/streak";

/** A round finished before streaks existed still counts for today. */
function syncSavedRound(today: string): void {
  try {
    const raw = window.localStorage.getItem(DAILY_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as { date?: string; status?: string };
    if (saved?.date === today && (saved.status === "won" || saved.status === "lost")) {
      recordDailyFinished(today);
    }
  } catch {
    /* A saved round that cannot be read does not block the badge. */
  }
}

/** The "played today" mark and the day streak, kept in this browser. */
export default function DailyStreakBadge() {
  const [progress, setProgress] = useState<DailyProgress | null>(null);

  useEffect(() => {
    const today = utcDateKey();
    syncSavedRound(today);
    setProgress(readDailyProgress(today));
  }, []);

  return (
    <div className="mt-4 flex min-h-7 flex-wrap items-center gap-2 text-[12px]">
      {progress?.playedToday && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 font-medium text-emerald-200">
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Played today
        </span>
      )}

      {progress && !progress.playedToday && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ffffff26] px-2.5 py-1 text-slate-300">
          Today&apos;s puzzle is waiting
        </span>
      )}

      {progress && progress.streak > 0 && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-1 font-medium text-amber-200">
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
          {progress.streak}-day streak
        </span>
      )}
    </div>
  );
}
