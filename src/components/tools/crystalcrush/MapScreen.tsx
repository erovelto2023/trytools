"use client";

import { useState } from "react";
import { ArrowLeft, Crown, Lock, Play, Star } from "lucide-react";
import {
  CAMPAIGN_LEVELS,
  EVENT_INFO,
  LEVELS_PER_WORLD,
  OBSTACLE_INFO,
  WORLDS,
  worldBackground,
} from "@/lib/crystalcrush/content";
import { buildCampaignLevel } from "@/lib/crystalcrush/levels";
import { countClearedLevels, countStars } from "@/lib/crystalcrush/progress";
import type { CrystalCrushProgress } from "@/lib/crystalcrush/types";
import { fmt, levelGoalText, levelLimitText } from "./ui";

type Props = {
  progress: CrystalCrushProgress;
  world: number;
  onWorld: (world: number) => void;
  onPlay: (level: number) => void;
  onBack: () => void;
  onNotice: (text: string) => void;
};

export default function MapScreen({ progress, world, onWorld, onPlay, onBack, onNotice }: Props) {
  const safeWorld = Math.max(0, Math.min(WORLDS.length - 1, world));
  const def = WORLDS[safeWorld];
  const firstLevel = safeWorld * LEVELS_PER_WORLD + 1;
  const lastLevel = firstLevel + LEVELS_PER_WORLD - 1;
  const levels = Array.from({ length: LEVELS_PER_WORLD }, (_, i) => firstLevel + i);
  const [pickedLevel, setPickedLevel] = useState<number | null>(null);

  let worldStars = 0;
  for (let level = firstLevel; level <= lastLevel; level += 1) {
    worldStars += progress.levels[String(level)]?.stars ?? 0;
  }
  const totalStars = countStars(progress);
  const cleared = countClearedLevels(progress);
  const nextLevel = Math.min(CAMPAIGN_LEVELS, Math.max(1, progress.unlocked));
  const picked = Math.max(firstLevel, Math.min(lastLevel, pickedLevel ?? nextLevel));
  const pickedDef = buildCampaignLevel(picked);
  const pickedRec = progress.levels[String(picked)];
  const pickedStars = pickedRec?.stars ?? 0;

  const pickWorld = (index: number) => {
    setPickedLevel(null);
    onWorld(index);
  };

  return (
    <div className="cc-screen">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" className="cc-icon-btn" onClick={onBack} aria-label="Back to menu">
            <ArrowLeft size={18} />
          </button>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-violet-300">Campaign</p>
            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">Crystal Network Map</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="cc-pill">
            <Star size={12} className="text-amber-300" fill="currentColor" /> {totalStars} / {CAMPAIGN_LEVELS * 3}
          </span>
          <span className="cc-pill">
            {cleared} / {CAMPAIGN_LEVELS} cleared
          </span>
          <button type="button" className="cc-btn cc-btn-primary cc-pulse" onClick={() => onPlay(nextLevel)}>
            <Play size={16} /> Level {nextLevel}
          </button>
        </div>
      </div>

      <div className="cc-scroll mt-4">
        {WORLDS.map((item) => {
          const first = item.index * LEVELS_PER_WORLD + 1;
          const locked = first > progress.unlocked;
          const active = item.index === safeWorld;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => pickWorld(item.index)}
              className={`flex shrink-0 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs font-bold transition ${
                active
                  ? "bg-white/10 text-white"
                  : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]"
              }`}
              style={active ? { borderColor: item.accent, boxShadow: `0 0 0 1px ${item.accent}55` } : undefined}
            >
              <span
                className="grid h-6 w-6 place-items-center rounded-lg text-[11px] font-extrabold text-slate-900"
                style={{ background: item.accent }}
              >
                {item.index + 1}
              </span>
              <span className="whitespace-nowrap">{item.name}</span>
              {locked ? <Lock size={12} className="text-slate-500" /> : null}
            </button>
          );
        })}
      </div>

      <div
        className="cc-panel mt-4 overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(120deg, ${def.bg2}e6 0%, ${def.bg}cc 60%, rgba(8, 10, 26, 0.92) 100%), url(${worldBackground(
            def.index
          )})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          borderColor: `${def.accent}55`,
        }}
      >
        <div className="flex flex-wrap items-end justify-between gap-3 p-4 sm:p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em]" style={{ color: def.accent }}>
              World {def.index + 1} · Levels {firstLevel}–{lastLevel}
            </p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">{def.name}</h2>
            <p className="mt-1 text-sm text-slate-200">{def.theme}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-200">
              {def.obstacles.map((kind) => (
                <span key={kind} className="cc-pill">
                  {OBSTACLE_INFO[kind].name}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className="cc-pill">
              <Star size={12} className="text-amber-300" fill="currentColor" /> {worldStars} / {LEVELS_PER_WORLD * 3} in
              this world
            </span>
            <p className="flex items-center gap-2 text-xs text-slate-200">
              <Crown size={14} className="text-rose-300" />
              Boss: <strong className="text-white">{def.boss.name}</strong>
            </p>
            <p className="max-w-[260px] text-[11px] text-slate-300 sm:text-right">{def.boss.mechanic}</p>
          </div>
        </div>

        <div
          className="flex flex-col gap-3 border-t border-white/10 bg-black/30 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4"
          aria-live="polite"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: def.accent }}>
              Level {picked}
              {pickedDef.boss ? " · Boss fight" : ""} · {levelLimitText(pickedDef)}
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-white">Goal: {levelGoalText(pickedDef)}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-300">
              {pickedRec ? <span>Best score {fmt(pickedRec.best)}</span> : <span>Not cleared yet</span>}
              <span className="inline-flex items-center gap-0.5" aria-label={`${pickedStars} of 3 stars`}>
                {[0, 1, 2].map((i) => (
                  <Star
                    key={i}
                    size={10}
                    className={i < pickedStars ? "text-amber-300" : "text-slate-600"}
                    fill={i < pickedStars ? "currentColor" : "none"}
                  />
                ))}
              </span>
              {pickedDef.event ? <span>· {EVENT_INFO[pickedDef.event].name}</span> : null}
              {pickedDef.boss ? <span>· Boss: {pickedDef.boss.name}</span> : null}
            </p>
          </div>
          <button type="button" className="cc-btn cc-btn-primary shrink-0" onClick={() => onPlay(picked)}>
            <Play size={16} /> Play level {picked}
          </button>
        </div>

        <div className="grid grid-cols-5 gap-2 border-t border-white/10 bg-black/20 p-3 sm:gap-3 sm:p-4">
          {levels.map((level) => {
            const pos = ((level - 1) % LEVELS_PER_WORLD) + 1;
            const rec = progress.levels[String(level)];
            const stars = rec?.stars ?? 0;
            const locked = level > progress.unlocked;
            const isBoss = pos === LEVELS_PER_WORLD;
            const isNext = level === nextLevel;
            const isPicked = level === picked;
            return (
              <button
                key={level}
                type="button"
                onClick={() => {
                  if (locked) {
                    onNotice(`Clear level ${level - 1} to open this level.`);
                    return;
                  }
                  setPickedLevel(level);
                }}
                aria-label={`Level ${level}${locked ? ", locked" : ""}, ${stars} stars${isBoss ? ", boss level" : ""}`}
                aria-pressed={isPicked && !locked}
                className={`relative flex aspect-square flex-col items-center justify-center gap-0.5 rounded-2xl border text-sm font-extrabold transition sm:gap-1 ${
                  locked
                    ? "cursor-not-allowed border-white/5 bg-white/[0.02] text-slate-600"
                    : "cursor-pointer bg-white/[0.06] text-white hover:-translate-y-0.5 hover:bg-white/[0.12]"
                }`}
                style={
                  !locked
                    ? {
                        borderColor: isPicked ? def.accent : isBoss ? "#fb7185" : `${def.accent}66`,
                        boxShadow: isPicked
                          ? `0 0 0 2px ${def.accent}, 0 8px 20px -8px ${def.accent}`
                          : isNext
                            ? `0 0 0 2px ${def.accent}88`
                            : undefined,
                      }
                    : undefined
                }
              >
                {locked ? (
                  <Lock size={16} />
                ) : isBoss ? (
                  <Crown size={16} className="text-rose-300" />
                ) : null}
                <span className={locked ? "text-xs" : "text-base sm:text-lg"}>{level}</span>
                {!locked ? (
                  <span className="flex items-center gap-0.5">
                    {[0, 1, 2].map((i) => (
                      <Star
                        key={i}
                        size={10}
                        className={i < stars ? "text-amber-300" : "text-slate-600"}
                        fill={i < stars ? "currentColor" : "none"}
                      />
                    ))}
                  </span>
                ) : (
                  <span className="text-[9px] uppercase tracking-wider">{isBoss ? "Boss" : "Locked"}</span>
                )}
                {isBoss && !locked ? (
                  <span className="absolute -top-1.5 right-1 rounded-full bg-rose-500 px-1.5 text-[8px] font-black uppercase tracking-wider text-white">
                    Boss
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="cc-btn"
          onClick={() => pickWorld(safeWorld <= 0 ? WORLDS.length - 1 : safeWorld - 1)}
        >
          Previous world
        </button>
        <button
          type="button"
          className="cc-btn"
          onClick={() => pickWorld(safeWorld >= WORLDS.length - 1 ? 0 : safeWorld + 1)}
        >
          Next world
        </button>
        <button type="button" className="cc-btn" onClick={onBack}>
          Back to menu
        </button>
      </div>
    </div>
  );
}
