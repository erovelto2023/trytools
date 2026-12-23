"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  Shuffle,
  Sparkles,
} from "lucide-react";
import type { DailyChallenge } from "@/lib/daily-challenges";
import { utcDayKey } from "@/lib/daily-date";
import { currentDailyStreak, dailyProgress, dayRecord } from "@/lib/daily-status";
import DailyReminder from "./DailyReminder";
import ResetCountdown from "./ResetCountdown";
import { useDailyStatus } from "./useDailyStatus";

/** How long each slide stays before the carousel moves on by itself. */
const AUTO_SCROLL_MS = 4500;
/** After a click, tap or swipe, wait this long before the carousel moves again. */
const HOLD_AFTER_TOUCH_MS = 9000;

/**
 * The daily challenges as a row of big picture cards that scrolls sideways.
 * One card on a phone and two on a wider screen. The arrows wrap around.
 * The carousel moves to the next slide by itself, and stops while it has
 * focus, while the pointer is on it, while paused, or when the player asks
 * for less motion. Above the cards it shows today's progress, the streak,
 * the time to the next reset, a reminder button and a random unplayed card.
 */
export default function DailyChallengeCarousel({ items }: { items: DailyChallenge[] }) {
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef({ step: 1, maxIndex: 0 });
  const holdRef = useRef(0);
  const goToRef = useRef<(index: number) => void>(() => {});
  const [active, setActive] = useState(0);
  const [lastIndex, setLastIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [today, setToday] = useState("");
  const [spoken, setSpoken] = useState("");
  const { store } = useDailyStatus();

  useEffect(() => {
    setToday(utcDayKey());
  }, []);

  const ids = items.map((item) => item.id);
  const progress = store && today ? dailyProgress(store, today, ids) : null;
  const streak = store && today ? currentDailyStreak(store, today) : 0;
  const record = store && today ? dayRecord(store, today) : null;
  const unplayed = items.filter((item) => !record?.done.includes(item.id));

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const first = track.children[0] as HTMLElement | undefined;
    const second = track.children[1] as HTMLElement | undefined;
    const step =
      first && second
        ? Math.max(1, second.offsetLeft - first.offsetLeft)
        : Math.max(1, track.clientWidth);
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    const maxIndex = Math.min(items.length - 1, Math.round(max / step));
    layoutRef.current = { step, maxIndex };
    setLastIndex(maxIndex);
    setActive(Math.min(maxIndex, Math.max(0, Math.round(track.scrollLeft / step))));
  }, [items.length]);

  useEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure]);

  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const { step, maxIndex } = layoutRef.current;
    setActive(Math.min(maxIndex, Math.max(0, Math.round(track.scrollLeft / step))));
  };

  const announce = (index: number) => {
    const { maxIndex } = layoutRef.current;
    const count = maxIndex + 1;
    const target = ((index % count) + count) % count;
    setSpoken(`Slide ${target + 1} of ${count}: ${items[target]?.game ?? ""}`);
  };

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const { step, maxIndex } = layoutRef.current;
    const count = maxIndex + 1;
    const target = ((index % count) + count) % count;
    track.scrollTo({ left: target * step, behavior: "smooth" });
    setActive(target);
  };
  goToRef.current = goTo;

  /* A manual move waits a little before the carousel moves by itself again. */
  const nudge = (index: number) => {
    holdRef.current = Date.now() + HOLD_AFTER_TOUCH_MS;
    announce(index);
    goTo(index);
  };

  const goRandomUnplayed = () => {
    if (unplayed.length === 0) return;
    const pick = unplayed[Math.floor(Math.random() * unplayed.length)];
    router.push(pick.href);
  };

  /* Moves to the next slide on a timer, then waits for the slide to change. */
  useEffect(() => {
    if (!playing || hovered || focused || reduceMotion || lastIndex < 1) return;
    let timer = 0;
    const tick = () => {
      if (document.hidden || Date.now() < holdRef.current) {
        timer = window.setTimeout(tick, Math.max(600, holdRef.current - Date.now()));
        return;
      }
      goToRef.current(active + 1);
    };
    timer = window.setTimeout(tick, AUTO_SCROLL_MS);
    return () => window.clearTimeout(timer);
  }, [active, lastIndex, playing, hovered, focused, reduceMotion]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Daily challenges"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onPointerDown={() => {
        holdRef.current = Date.now() + HOLD_AFTER_TOUCH_MS;
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        const target = event.target as HTMLElement | null;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
        event.preventDefault();
        nudge(active + (event.key === "ArrowRight" ? 1 : -1));
      }}
    >
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-slate-300">
        {progress && today && (
          <>
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              {progress.done} of {progress.total} done today
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-amber-300" aria-hidden="true" />
              {streak === 0 ? "No daily streak yet" : `${streak}-day daily streak`}
            </span>
            {progress.allDone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-1 text-[11.5px] font-bold text-slate-950">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Full sweep badge!
              </span>
            )}
          </>
        )}
        <ResetCountdown className="text-slate-400" />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <DailyReminder />
          {progress &&
            (unplayed.length > 0 ? (
              <button
                type="button"
                onClick={goRandomUnplayed}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-[12px] font-medium text-slate-200 transition hover:border-white/35 hover:bg-white/10"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                Random unplayed
              </button>
            ) : (
              <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-[12px] font-semibold text-emerald-300">
                All {progress.total} done today
              </span>
            ))}
        </span>
      </div>

      <div
        ref={trackRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, index) => {
          const done = record?.done.includes(item.id) ?? false;
          const won = record?.won.includes(item.id) ?? false;
          const score = record?.scores[item.id];
          return (
            <Link
              key={item.id}
              href={item.href}
              className="group flex shrink-0 snap-start basis-[88%] flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.045] transition hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.08] sm:basis-[calc(50%-0.625rem)]"
            >
              <div className="relative aspect-[16/9] overflow-hidden bg-slate-950">
                <img
                  src={item.image}
                  alt=""
                  width={1112}
                  height={600}
                  sizes="(max-width: 640px) 88vw, (max-width: 1280px) 50vw, 620px"
                  loading={index < 2 ? "eager" : "lazy"}
                  decoding="async"
                  className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.04]"
                />
                {done && (
                  <span
                    className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[10.5px] font-semibold tracking-wider uppercase ring-1 backdrop-blur-sm ${
                      won
                        ? "bg-emerald-300 text-slate-950 ring-emerald-100/60"
                        : "bg-slate-950/75 text-white ring-white/25"
                    }`}
                  >
                    {won ? "Won today" : "Played today"}
                  </span>
                )}
                <span className="absolute top-3 right-3 rounded-full bg-slate-950/70 px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-white uppercase ring-1 ring-white/20 backdrop-blur-sm">
                  Daily
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase">
                  <span className="text-sky-300">Daily challenge</span>
                  {index === 0 && (
                    <span className="rounded-full bg-amber-300/90 px-2 py-0.5 text-[10px] font-semibold tracking-normal text-slate-950 normal-case">
                      Today&apos;s pick
                    </span>
                  )}
                  <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-medium tracking-normal text-white/70 normal-case">
                    {item.rule}
                  </span>
                </div>
                <h3 className="mt-1.5 text-2xl leading-tight font-semibold tracking-tight text-white">
                  {item.game}
                </h3>
                <p className="mt-2 flex-1 text-[13.5px] leading-6 text-slate-300">{item.blurb}</p>
                {score !== undefined && (
                  <p className="mt-2 text-[12px] font-medium text-sky-200">
                    Best today: {score.toLocaleString("en-US")}
                  </p>
                )}
                <span className="mt-5 inline-flex items-center gap-1.5 self-start rounded-xl bg-[#f8fafc] px-4 py-2.5 text-[13px] font-semibold text-[#0b1324] transition group-hover:bg-white">
                  Play today&apos;s challenge
                  <ArrowRight
                    className="h-4 w-4 transition group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <p className="sr-only" aria-live="polite">
        {spoken}
      </p>

      <div className="mt-5 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {Array.from({ length: lastIndex + 1 }, (_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => nudge(index)}
              aria-label={`Go to slide ${index + 1} of ${lastIndex + 1}`}
              aria-current={index === active ? "true" : undefined}
              className={`h-2 rounded-full transition-all ${
                index === active ? "w-6 bg-sky-300" : "w-2 bg-white/20 hover:bg-white/40"
              }`}
            />
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            aria-label={
              playing ? "Pause the daily challenge carousel" : "Play the daily challenge carousel"
            }
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-white/35 hover:bg-white/15"
          >
            {playing ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => nudge(active - 1)}
            aria-label="Previous daily challenge"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-white/35 hover:bg-white/15"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => nudge(active + 1)}
            aria-label="Next daily challenge"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition hover:border-white/35 hover:bg-white/15"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
