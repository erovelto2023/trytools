"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Blocks,
  ChevronLeft,
  ChevronRight,
  Dices,
  Gamepad2,
  Gem,
  Ghost,
  Rocket,
  Spade,
  SpellCheck,
  Waypoints,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { DailyChallenge, DailyChallengeIcon } from "@/lib/daily-challenges";

const ICONS: Record<DailyChallengeIcon, { Icon: LucideIcon; tone: string }> = {
  word: { Icon: SpellCheck, tone: "bg-sky-100 text-sky-700" },
  dice: { Icon: Dices, tone: "bg-violet-100 text-violet-700" },
  cards: { Icon: Spade, tone: "bg-emerald-100 text-emerald-700" },
  maze: { Icon: Waypoints, tone: "bg-amber-100 text-amber-700" },
  space: { Icon: Rocket, tone: "bg-indigo-100 text-indigo-700" },
  neon: { Icon: Ghost, tone: "bg-cyan-100 text-cyan-700" },
  pinball: { Icon: Gamepad2, tone: "bg-rose-100 text-rose-700" },
  bricks: { Icon: Blocks, tone: "bg-orange-100 text-orange-700" },
  gem: { Icon: Gem, tone: "bg-fuchsia-100 text-fuchsia-700" },
  sky: { Icon: Zap, tone: "bg-teal-100 text-teal-700" },
};

/**
 * A row of daily challenge cards that scrolls sideways. One card on a phone,
 * two on a tablet and three on a wide screen. The arrows wrap around.
 */
export default function DailyChallengeCarousel({ items }: { items: DailyChallenge[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef({ step: 1, maxIndex: 0 });
  const [active, setActive] = useState(0);
  const [lastIndex, setLastIndex] = useState(0);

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

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const { step, maxIndex } = layoutRef.current;
    const count = maxIndex + 1;
    const target = ((index % count) + count) % count;
    track.scrollTo({ left: target * step, behavior: "smooth" });
    setActive(target);
  };

  return (
    <div role="region" aria-roledescription="carousel" aria-label="Daily challenges">
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const { Icon, tone } = ICONS[item.icon];

          return (
            <Link
              key={item.id}
              href={item.href}
              className="group flex shrink-0 snap-start basis-[86%] flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5 sm:basis-[calc(50%-0.5rem)] lg:basis-[calc(33.333%-0.667rem)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-slate-500 uppercase">
                  Daily
                </span>
              </div>
              <p className="mt-4 text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
                {item.game}
              </p>
              <h3 className="mt-1 text-[17px] font-semibold tracking-tight text-slate-900">
                {item.name}
              </h3>
              <p className="mt-2 flex-1 text-[13px] leading-6 text-slate-500">{item.blurb}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-700">
                Play today
                <ArrowRight
                  className="h-4 w-4 transition group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {Array.from({ length: lastIndex + 1 }, (_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Go to slide ${index + 1} of ${lastIndex + 1}`}
              aria-current={index === active ? "true" : undefined}
              className={`h-2 rounded-full transition-all ${
                index === active ? "w-5 bg-brand-600" : "w-2 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => goTo(active - 1)}
            aria-label="Previous daily challenge"
            className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-brand-200 hover:text-brand-700"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => goTo(active + 1)}
            aria-label="Next daily challenge"
            className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-brand-200 hover:text-brand-700"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
