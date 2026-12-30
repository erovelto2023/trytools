"use client";

import { useEffect, useRef, useState } from "react";
import { Info, Pause, Play, RotateCcw, Wind } from "lucide-react";
import { Hint, Segmented, ToolPanel, Toggle } from "./ui";

type Mode = "timer" | "breath";

type BreathPhase = {
  label: string;
  seconds: number;
  /** Circle scale at the start and end of the phase. */
  from: number;
  to: number;
};

type BreathPattern = {
  id: string;
  name: string;
  summary: string;
  phases: BreathPhase[];
};

const PATTERNS: BreathPattern[] = [
  {
    id: "box",
    name: "Box breathing",
    summary: "4 in · 4 hold · 4 out · 4 hold",
    phases: [
      { label: "Breathe in", seconds: 4, from: 0.62, to: 1 },
      { label: "Hold", seconds: 4, from: 1, to: 1 },
      { label: "Breathe out", seconds: 4, from: 1, to: 0.62 },
      { label: "Hold", seconds: 4, from: 0.62, to: 0.62 },
    ],
  },
  {
    id: "478",
    name: "4-7-8 breathing",
    summary: "4 in · 7 hold · 8 out",
    phases: [
      { label: "Breathe in", seconds: 4, from: 0.62, to: 1 },
      { label: "Hold", seconds: 7, from: 1, to: 1 },
      { label: "Breathe out", seconds: 8, from: 1, to: 0.62 },
    ],
  },
  {
    id: "calm",
    name: "Calm breathing",
    summary: "4 in · 6 out",
    phases: [
      { label: "Breathe in", seconds: 4, from: 0.62, to: 1 },
      { label: "Breathe out", seconds: 6, from: 1, to: 0.62 },
    ],
  },
  {
    id: "even",
    name: "Even breathing",
    summary: "5 in · 5 out",
    phases: [
      { label: "Breathe in", seconds: 5, from: 0.62, to: 1 },
      { label: "Breathe out", seconds: 5, from: 1, to: 0.62 },
    ],
  },
];

const TIMER_MINUTES = [3, 5, 10, 15, 20, 30];
const BREATH_MINUTES = [1, 3, 5];
const RING_RADIUS = 88;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** A soft, low bell made with the Web Audio API. No sound file is loaded. */
function playBell() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.26, now + 0.03);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    master.connect(ctx.destination);
    const tones: [number, number][] = [
      [528, 1],
      [792, 0.4],
      [1056, 0.18],
    ];
    for (const [freq, gain] of tones) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 3.5);
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 3800);
  } catch {
    // Sound is an extra. The timer works without it.
  }
}

function clockText(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function cycleMs(pattern: BreathPattern): number {
  return pattern.phases.reduce((sum, phase) => sum + phase.seconds * 1000, 0);
}

/** Where we are in the breath cycle: phase, seconds left and circle scale. */
function breathFrame(pattern: BreathPattern, elapsedMs: number) {
  const cycle = cycleMs(pattern);
  const pos = elapsedMs % cycle;
  let start = 0;
  for (const phase of pattern.phases) {
    const length = phase.seconds * 1000;
    if (pos < start + length) {
      const progress = (pos - start) / length;
      return {
        label: phase.label,
        secondsLeft: Math.max(1, Math.ceil((start + length - pos) / 1000)),
        scale: phase.from + (phase.to - phase.from) * progress,
      };
    }
    start += length;
  }
  return { label: "Breathe", secondsLeft: 0, scale: 0.62 };
}

export default function MeditationTimer() {
  const [mode, setMode] = useState<Mode>("timer");
  const [soundOn, setSoundOn] = useState(true);

  // Meditation timer
  const [minutes, setMinutes] = useState(10);
  const [timerLeft, setTimerLeft] = useState(10 * 60 * 1000);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDone, setTimerDone] = useState(false);
  const timerEnd = useRef<number | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      const end = timerEnd.current;
      if (end === null) return;
      const left = Math.max(0, end - Date.now());
      setTimerLeft(left);
      if (left <= 0) {
        timerEnd.current = null;
        setTimerRunning(false);
        setTimerDone(true);
        if (soundOn) playBell();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [timerRunning, soundOn]);

  function chooseMinutes(next: number) {
    setMinutes(next);
    setTimerRunning(false);
    timerEnd.current = null;
    setTimerLeft(next * 60 * 1000);
    setTimerDone(false);
  }

  function startTimer() {
    const startFrom = timerLeft > 0 ? timerLeft : minutes * 60 * 1000;
    setTimerLeft(startFrom);
    setTimerDone(false);
    timerEnd.current = Date.now() + startFrom;
    setTimerRunning(true);
    if (soundOn) playBell();
  }

  function pauseTimer() {
    if (timerEnd.current !== null) {
      setTimerLeft(Math.max(0, timerEnd.current - Date.now()));
      timerEnd.current = null;
    }
    setTimerRunning(false);
  }

  function resetTimer() {
    setTimerRunning(false);
    timerEnd.current = null;
    setTimerLeft(minutes * 60 * 1000);
    setTimerDone(false);
  }

  // Breath pacer
  const [patternId, setPatternId] = useState("box");
  const [breathMinutes, setBreathMinutes] = useState(3);
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathLeft, setBreathLeft] = useState(3 * 60 * 1000);
  const [breathElapsed, setBreathElapsed] = useState(0);
  const [breathDone, setBreathDone] = useState(false);
  const breathEnd = useRef<number | null>(null);

  const pattern = PATTERNS.find((item) => item.id === patternId) ?? PATTERNS[0];
  const breathTotal = breathMinutes * 60 * 1000;
  const cycle = cycleMs(pattern);

  useEffect(() => {
    if (!breathRunning) return;
    const id = window.setInterval(() => {
      const end = breathEnd.current;
      if (end === null) return;
      const left = Math.max(0, end - Date.now());
      setBreathLeft(left);
      setBreathElapsed(breathTotal - left);
      if (left <= 0) {
        breathEnd.current = null;
        setBreathRunning(false);
        setBreathDone(true);
        setBreathElapsed(breathTotal);
        if (soundOn) playBell();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [breathRunning, breathTotal, soundOn]);

  function startBreath() {
    const startFrom = breathLeft > 0 ? breathLeft : breathTotal;
    setBreathLeft(startFrom);
    setBreathDone(false);
    if (breathLeft <= 0) setBreathElapsed(0);
    breathEnd.current = Date.now() + startFrom;
    setBreathRunning(true);
    if (soundOn) playBell();
  }

  function pauseBreath() {
    if (breathEnd.current !== null) {
      const left = Math.max(0, breathEnd.current - Date.now());
      setBreathLeft(left);
      setBreathElapsed(breathTotal - left);
      breathEnd.current = null;
    }
    setBreathRunning(false);
  }

  function resetBreath() {
    setBreathRunning(false);
    breathEnd.current = null;
    setBreathLeft(breathTotal);
    setBreathElapsed(0);
    setBreathDone(false);
  }

  function chooseBreathMinutes(next: number) {
    setBreathMinutes(next);
    setBreathRunning(false);
    breathEnd.current = null;
    setBreathLeft(next * 60 * 1000);
    setBreathElapsed(0);
    setBreathDone(false);
  }

  function choosePattern(id: string) {
    setPatternId(id);
    setBreathRunning(false);
    breathEnd.current = null;
    setBreathLeft(breathTotal);
    setBreathElapsed(0);
    setBreathDone(false);
  }

  const timerProgress = 1 - timerLeft / (minutes * 60 * 1000);
  const breathFrameNow = breathFrame(pattern, breathElapsed);
  const roundsDone = Math.floor(breathElapsed / cycle);

  return (
    <ToolPanel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
          <Wind className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Meditation Timer &amp; Breath Pacer
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Sit for a set time or follow a simple breathing rhythm. A soft bell marks the start and
            the end.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Mode"
          value={mode}
          onChange={(value) => setMode(value as Mode)}
          options={[
            { value: "timer", label: "Meditation timer" },
            { value: "breath", label: "Breath pacer" },
          ]}
        />
        <div className="w-44">
          <Toggle label="Bell sound" checked={soundOn} onChange={setSoundOn} />
        </div>
      </div>

      {mode === "timer" && (
        <div className="mt-6">
          <p className="label">Session length</p>
          <div className="flex flex-wrap gap-2">
            {TIMER_MINUTES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => chooseMinutes(value)}
                aria-pressed={minutes === value}
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                  minutes === value
                    ? "bg-violet-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {value} min
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-8">
            <div className="relative h-56 w-56 shrink-0">
              <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="100" cy="100" r={RING_RADIUS} fill="none" className="stroke-slate-200" strokeWidth="10" />
                <circle
                  cx="100"
                  cy="100"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#7c3aed"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={RING_LENGTH}
                  strokeDashoffset={RING_LENGTH * (1 - Math.min(1, Math.max(0, timerProgress)))}
                  className="transition-[stroke-dashoffset] duration-200 ease-linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {clockText(timerLeft)}
                </span>
                <span className="mt-1 text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                  {timerRunning ? "Meditating" : timerDone ? "Complete" : "Ready"}
                </span>
              </div>
            </div>

            <div className="flex-1">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={timerRunning ? pauseTimer : startTimer}
                >
                  {timerRunning ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  {timerRunning ? "Pause" : timerDone || timerLeft < minutes * 60 * 1000 ? "Continue" : "Start"}
                </button>
                <button type="button" className="btn-secondary" onClick={resetTimer}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset
                </button>
              </div>
              <p className="mt-3 text-[13px] leading-6 text-slate-600" role="status">
                {timerDone
                  ? "Session complete. Take one slow breath before you move on."
                  : timerRunning
                    ? `${clockText(timerLeft)} left. Let your thoughts pass and return to your breath.`
                    : `A ${minutes}-minute silent sit. Press start when you are ready.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {mode === "breath" && (
        <div className="mt-6">
          <p className="label">Breathing pattern</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {PATTERNS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => choosePattern(item.id)}
                aria-pressed={pattern.id === item.id}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                  pattern.id === item.id
                    ? "border-violet-300 bg-violet-50 ring-2 ring-violet-100"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <span className="block text-[13px] font-semibold text-slate-900">{item.name}</span>
                <span className="mt-0.5 block text-[12px] text-slate-500">{item.summary}</span>
              </button>
            ))}
          </div>

          <p className="label mt-4">Session length</p>
          <div className="flex flex-wrap gap-2">
            {BREATH_MINUTES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => chooseBreathMinutes(value)}
                aria-pressed={breathMinutes === value}
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                  breathMinutes === value
                    ? "bg-violet-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {value} min
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-col items-center gap-5 sm:flex-row sm:gap-8">
            <div className="grid h-56 w-56 shrink-0 place-items-center">
              <div
                className="grid h-48 w-48 place-items-center rounded-full bg-linear-to-br from-violet-400 via-fuchsia-400 to-sky-400 shadow-lg shadow-violet-500/20"
                style={{
                  transform: `scale(${breathRunning ? breathFrameNow.scale : breathDone ? 0.62 : 0.8})`,
                  transition: `transform ${breathRunning ? "110ms" : "400ms"} linear`,
                }}
                aria-hidden="true"
              >
                <span className="text-3xl font-semibold text-white tabular-nums drop-shadow-sm">
                  {breathRunning ? breathFrameNow.secondsLeft : clockText(breathLeft)}
                </span>
              </div>
            </div>

            <div className="flex-1">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={breathRunning ? pauseBreath : startBreath}
                >
                  {breathRunning ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  {breathRunning ? "Pause" : breathDone || breathLeft < breathTotal ? "Continue" : "Start"}
                </button>
                <button type="button" className="btn-secondary" onClick={resetBreath}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset
                </button>
              </div>
              <p className="mt-3 text-[13px] leading-6 text-slate-600" role="status">
                {breathDone
                  ? `Session complete. You finished ${roundsDone} rounds.`
                  : breathRunning
                    ? `${breathFrameNow.label}… follow the circle. ${clockText(breathLeft)} left.`
                    : `${pattern.name} for ${breathMinutes} ${breathMinutes === 1 ? "minute" : "minutes"}. Breathe through your nose if you can.`}
              </p>
              {breathElapsed > 0 && (
                <p className="mt-1 text-[12px] text-slate-500">
                  {roundsDone} {roundsDone === 1 ? "round" : "rounds"} done · {clockText(breathLeft)} left
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Sit somewhere safe and comfortable. If you feel dizzy or short of breath, return to your
          normal breathing. This is a relaxation aid, not medical advice.
        </span>
      </div>
      <div className="mt-2">
        <Hint>
          The timer runs in this tab. Keep the tab open while you sit. No sound files are loaded.
        </Hint>
      </div>
    </ToolPanel>
  );
}
