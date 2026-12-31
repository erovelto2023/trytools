"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { announceBadges } from "@/lib/badges-client";

/** Seven day dots and the Join / Mark today buttons for one weekly challenge. */
export default function ChallengeProgress({
  challengeId,
  goal,
  joined: initialJoined,
  days: initialDays,
  todayKey,
  weekDays,
}: {
  challengeId: string;
  goal: number;
  joined: boolean;
  days: string[];
  todayKey: string;
  weekDays: string[];
}) {
  const [joined, setJoined] = useState(initialJoined);
  const [days, setDays] = useState<string[]>(initialDays);
  const [busy, setBusy] = useState<"join" | "mark" | "">("");
  const [error, setError] = useState("");

  const doneCount = days.length;
  const markedToday = days.includes(todayKey);
  const reached = doneCount >= goal;

  async function act(action: "join" | "mark") {
    if (busy) return;
    setBusy(action);
    setError("");
    try {
      const response = await fetch(`/api/community/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        days?: string[];
        newBadges?: unknown;
      };
      if (!response.ok || !Array.isArray(data.days)) {
        setError(data.error ?? "Could not save your week. Please try again.");
        return;
      }
      setDays(data.days);
      setJoined(true);
      announceBadges(data.newBadges);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      {joined ? (
        <>
          <ol className="flex flex-wrap items-end gap-1.5" aria-label="Your days this week">
            {weekDays.map((day) => {
              const done = days.includes(day);
              const isToday = day === todayKey;
              const upcoming = day > todayKey;
              const look = done
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : isToday
                  ? "border-brand-200 bg-brand-50 text-brand-700"
                  : upcoming
                    ? "border-slate-200 bg-white text-slate-400"
                    : "border-slate-200 bg-white text-slate-500";
              const letter = new Date(`${day}T00:00:00.000Z`).toLocaleDateString("en-US", {
                weekday: "narrow",
                timeZone: "UTC",
              });
              return (
                <li
                  key={day}
                  aria-label={`${day}${done ? ", done" : isToday ? ", today" : ""}`}
                  className={`flex w-11 flex-col items-center gap-1 rounded-xl border px-1 py-1.5 text-[10px] font-semibold ${look}`}
                >
                  <span className="uppercase">{letter}</span>
                  <span className="text-[11px] font-semibold">{Number(day.slice(8, 10))}</span>
                  {done ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 rounded-full border ${
                        isToday ? "border-brand-300" : "border-slate-300"
                      }`}
                    />
                  )}
                </li>
              );
            })}
          </ol>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-slate-700">
                Done {doneCount} of {goal} days
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-500">
                {reached
                  ? "Goal reached. Well done!"
                  : markedToday
                    ? "Today is marked. Come back tomorrow for the next day."
                    : "Use the tool, then mark today done."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void act("mark")}
              disabled={busy !== "" || markedToday}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition disabled:cursor-default ${
                markedToday
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "btn-primary"
              } ${busy === "mark" ? "opacity-60" : ""}`}
            >
              {busy === "mark" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : markedToday ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : null}
              {markedToday ? "Done today" : "Mark today done"}
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-slate-600">
            Join in to see your week. Your days stay private; only a finished week shows on the
            list.
          </p>
          <button
            type="button"
            onClick={() => void act("join")}
            disabled={busy !== ""}
            className={`btn-primary h-9 px-3 text-xs ${busy === "join" ? "opacity-60" : ""}`}
          >
            {busy === "join" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Join this week
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-[12px] text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
