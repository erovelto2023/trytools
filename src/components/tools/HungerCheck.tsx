"use client";

import { useState } from "react";
import {
  Brain,
  Clock,
  Droplets,
  RotateCcw,
  Save,
  Trash2,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useAccountSave } from "@/lib/use-account-save";
import { AccountLoadError, AccountSaveBar } from "./AccountSaveBar";
import { Hint, Segmented, ToolPanel } from "./ui";

export type CheckAnswer = "yes" | "no" | "not-sure";
export type VerdictId = "hunger" | "thirst" | "habit" | "unsure";

export type CheckQuestion = { id: string; text: string };

export const CHECK_QUESTIONS: CheckQuestion[] = [
  { id: "recent", text: "I ate a meal or snack in the last 3–4 hours." },
  { id: "empty", text: "My stomach feels empty or is rumbling." },
  { id: "plain", text: "I could eat a plain food like bread or an apple right now." },
  { id: "mood", text: "I am eating because of stress, boredom or tiredness." },
  { id: "water", text: "I have not had water in the last hour." },
];

export const ANSWER_OPTIONS: { value: CheckAnswer; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "not-sure", label: "Not sure" },
  { value: "no", label: "No" },
];

export type Verdict = {
  id: VerdictId;
  title: string;
  summary: string;
  steps: string[];
};

export const VERDICTS: Record<VerdictId, Verdict> = {
  hunger: {
    id: "hunger",
    title: "Likely hunger",
    summary: "Your body is showing real hunger signs.",
    steps: [
      "Eat a balanced meal or snack with protein and fibre.",
      "Sit down and eat slowly, without a screen.",
      "Drink water with your food.",
    ],
  },
  thirst: {
    id: "thirst",
    title: "Maybe thirst",
    summary: "You have not had water for a while, and the hunger signs are weak.",
    steps: [
      "Drink a glass of water and wait 10 minutes.",
      "Check in again after the water.",
      "If you still feel hungry, eat a small snack.",
    ],
  },
  habit: {
    id: "habit",
    title: "Likely habit or emotion",
    summary: "Your stomach is not asking for food, but stress or boredom is.",
    steps: [
      "Wait 10 minutes before you eat.",
      "Do something else first: walk, stretch or call a friend.",
      "Drink a glass of water.",
    ],
  },
  unsure: {
    id: "unsure",
    title: "Hard to tell",
    summary: "Your answers point in more than one direction.",
    steps: [
      "Drink a glass of water and wait 10 minutes.",
      "Think about when you last ate a meal.",
      "Check in again in 10 minutes.",
    ],
  },
};

/** Turn the five answers into a simple verdict. */
export function hungerVerdict(answers: Record<string, CheckAnswer>): VerdictId {
  const empty = answers.empty === "yes";
  const plain = answers.plain === "yes";
  const mood = answers.mood === "yes";
  const noWater = answers.water === "yes";

  if ((empty || plain) && !mood) return "hunger";
  if (noWater && !empty && !plain) return "thirst";
  if (mood && !empty && !plain) return "habit";
  return "unsure";
}

export type CheckLogEntry = { time: string; verdict: VerdictId };

export const HUNGER_LOG_KEY = "trytools-hunger-check-v1";

const VERDICT_IDS: VerdictId[] = ["hunger", "thirst", "habit", "unsure"];

/** Read check-ins saved in the account. Bad or old data is ignored. */
export function parseHungerEntries(value: unknown): CheckLogEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: CheckLogEntry[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { time, verdict } = item as { time?: unknown; verdict?: unknown };
    if (typeof time !== "string" || typeof verdict !== "string") continue;
    if (!VERDICT_IDS.includes(verdict as VerdictId)) continue;
    entries.push({ time, verdict: verdict as VerdictId });
  }
  return entries.slice(0, 8);
}

/** Read the saved check-ins. Bad or old data is ignored. */
export function parseHungerLog(raw: string | null): CheckLogEntry[] {
  if (!raw) return [];
  try {
    return parseHungerEntries(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

function readLegacyHunger(): CheckLogEntry[] {
  try {
    return parseHungerLog(localStorage.getItem(HUNGER_LOG_KEY));
  } catch {
    return [];
  }
}

function clearLegacyHunger() {
  try {
    localStorage.removeItem(HUNGER_LOG_KEY);
  } catch {
    // Nothing else to do.
  }
}

const VERDICT_STYLE: Record<VerdictId, { box: string; badge: string; icon: LucideIcon }> = {
  hunger: { box: "border-emerald-200 bg-emerald-50 text-emerald-900", badge: "bg-emerald-100 text-emerald-800", icon: Utensils },
  thirst: { box: "border-sky-200 bg-sky-50 text-sky-900", badge: "bg-sky-100 text-sky-800", icon: Droplets },
  habit: { box: "border-violet-200 bg-violet-50 text-violet-900", badge: "bg-violet-100 text-violet-800", icon: Brain },
  unsure: { box: "border-slate-200 bg-slate-50 text-slate-800", badge: "bg-slate-200 text-slate-700", icon: Clock },
};

function freshAnswers(): Record<string, CheckAnswer> {
  const next: Record<string, CheckAnswer> = {};
  for (const question of CHECK_QUESTIONS) next[question.id] = "not-sure";
  return next;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** A five-question check-in that tells real hunger from a habit or a craving. */
export function HungerCheck() {
  const {
    store: log,
    setStore: setLog,
    signedIn,
    loading,
    loadFailed,
    reload,
    status,
    error: saveError,
    clearRemote,
  } = useAccountSave<CheckLogEntry[]>({
    slug: "hunger-check",
    empty: [],
    parse: parseHungerEntries,
    hasData: (entries) => entries.length > 0,
    legacyLoad: readLegacyHunger,
    clearLegacy: clearLegacyHunger,
  });
  const [answers, setAnswers] = useState<Record<string, CheckAnswer>>(freshAnswers);
  const [verdictId, setVerdictId] = useState<VerdictId | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const verdict = verdictId ? VERDICTS[verdictId] : null;

  function answer(id: string, value: CheckAnswer) {
    setAnswers((current) => ({ ...current, [id]: value }));
    setVerdictId(null);
    setSaved(false);
    setSaveMessage("");
  }

  function checkIn() {
    setVerdictId(hungerVerdict(answers));
    setSaved(false);
    setSaveMessage("");
  }

  function checkAgain() {
    setAnswers(freshAnswers());
    setVerdictId(null);
    setSaved(false);
    setSaveMessage("");
  }

  function saveCheckIn() {
    if (!verdictId) return;
    if (!signedIn) {
      setSaved(false);
      setSaveMessage("Sign in to save check-ins to your account.");
      return;
    }
    const next = [{ time: new Date().toISOString(), verdict: verdictId }, ...log].slice(0, 8);
    setLog(next);
    setSaved(true);
    setSaveMessage("");
  }

  function clearLog() {
    setLog([]);
    setSaved(false);
    setSaveMessage("");
    if (signedIn) void clearRemote();
  }

  if (loading) {
    return (
      <div>
        <AccountSaveBar
          slug="hunger-check"
          toolName="Habit or Hunger? Check-in"
          status={status}
          error={saveError}
        />
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-500">Loading your saved data…</p>
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return <AccountLoadError toolName="Habit or Hunger? Check-in" error={saveError} onRetry={reload} />;
  }

  return (
    <div className="space-y-5">
      <AccountSaveBar
        slug="hunger-check"
        toolName="Habit or Hunger? Check-in"
        status={status}
        error={saveError}
      />
      <ToolPanel>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
            <Utensils className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">Habit or Hunger? Check-in</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Answer five quick questions before you eat. It takes about 20 seconds.
            </p>
          </div>
        </div>

        <ol className="mt-5 space-y-3">
          {CHECK_QUESTIONS.map((question, index) => (
            <li
              key={question.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3"
            >
              <p className="flex min-w-0 flex-1 basis-64 items-start gap-2.5 text-[13px] leading-6 text-slate-700">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-500">
                  {index + 1}
                </span>
                <span>{question.text}</span>
              </p>
              <div role="group" aria-label={`Question ${index + 1}: ${question.text}`}>
                <Segmented
                  options={ANSWER_OPTIONS}
                  value={answers[question.id]}
                  onChange={(value) => answer(question.id, value as CheckAnswer)}
                />
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" onClick={checkIn}>
            <Clock className="h-4 w-4" aria-hidden="true" />
            Check in
          </button>
          <button type="button" className="btn-secondary" onClick={checkAgain}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Check again
          </button>
        </div>

        <div aria-live="polite" className="mt-5">
          {verdict && verdictId && (
            <div className={`rounded-xl border p-4 sm:p-5 ${VERDICT_STYLE[verdictId].box}`}>
              <div className="flex items-start gap-3">
                {(() => {
                  const Icon = VERDICT_STYLE[verdictId].icon;
                  return <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />;
                })()}
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tracking-wide uppercase opacity-70">Your check-in</p>
                  <h3 className="mt-0.5 text-lg font-semibold tracking-tight">{verdict.title}</h3>
                  <p className="mt-1 text-sm leading-6">{verdict.summary}</p>
                  <p className="mt-3 text-[12px] font-semibold tracking-wide uppercase opacity-70">Next steps</p>
                  <ul className="mt-1.5 space-y-1.5">
                    {verdict.steps.map((step, index) => (
                      <li key={step} className="flex items-start gap-2 text-[13px] leading-6">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" className="btn-secondary !bg-white" onClick={saveCheckIn}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save this check-in
                </button>
                {saved ? (
                  <span role="status" className="text-[12px] font-medium opacity-80">
                    Saved to your check-ins.
                  </span>
                ) : saveMessage ? (
                  <span role="status" className="text-[12px] font-medium opacity-80">
                    {saveMessage}
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4">
          <Hint>
            This check-in gives general information, not medical advice. If you often feel out of control around food,
            talk to a doctor.
          </Hint>
        </div>
      </ToolPanel>

      <ToolPanel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">Recent check-ins</h2>
            <p className="mt-1 text-sm text-slate-600">Your last eight saved check-ins are kept in your account.</p>
          </div>
          {log.length > 0 && (
            <button type="button" className="btn-secondary" onClick={clearLog}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Clear log
            </button>
          )}
        </div>

        {log.length === 0 ? (
          <div className="mt-4">
            <Hint>No saved check-ins yet. Check in and press Save this check-in to keep it.</Hint>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {log.map((entry, index) => {
              const style = VERDICT_STYLE[entry.verdict];
              return (
                <li
                  key={`${entry.time}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                >
                  <span className="text-[12px] text-slate-500">{formatTime(entry.time)}</span>
                  <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${style.badge}`}>
                    {VERDICTS[entry.verdict].title}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </ToolPanel>
    </div>
  );
}

export default HungerCheck;
