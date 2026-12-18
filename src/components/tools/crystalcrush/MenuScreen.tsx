"use client";

import {
  BookOpen,
  CalendarDays,
  Flame,
  Infinity as InfinityIcon,
  Music,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  CAMPAIGN_LEVELS,
  COLLECTION,
  CRYSTALS,
  EVENTS,
  worldBackground,
} from "@/lib/crystalcrush/content";
import type { CrystalCrushProgress } from "@/lib/crystalcrush/types";
import type { CcSettings } from "./SettingsScreen";
import { fmt } from "./ui";

export type ResumeInfo = {
  kind: "campaign" | "endless" | "daily";
  title: string;
  detail: string;
};

type Props = {
  progress: CrystalCrushProgress;
  settings: CcSettings;
  today: string;
  keeperLevel: number;
  keeperTitle: string;
  keeperCurrent: number;
  keeperNext: number;
  keeperProgress: number;
  totalStars: number;
  clearedLevels: number;
  discoveredCount: number;
  nextCampaignLevel: number;
  resume: ResumeInfo | null;
  onOpenCampaignMap: () => void;
  onOpenScreen: (screen: "collection" | "settings") => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onStartEndless: () => void;
  onStartDaily: () => void;
  onResume: () => void;
  onDiscardResume: () => void;
};

export default function MenuScreen({
  progress,
  settings,
  today,
  keeperLevel,
  keeperTitle,
  keeperCurrent,
  keeperNext,
  keeperProgress,
  totalStars,
  clearedLevels,
  discoveredCount,
  nextCampaignLevel,
  resume,
  onOpenCampaignMap,
  onOpenScreen,
  onToggleSound,
  onToggleMusic,
  onStartEndless,
  onStartDaily,
  onResume,
  onDiscardResume,
}: Props) {
  return (
    <div
      className="cc-screen"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(9, 7, 28, 0.72), rgba(5, 7, 15, 0.9)), url(${worldBackground(0)})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {CRYSTALS.map((crystal, i) => (
          <span
            key={crystal.id}
            className="cc-float absolute opacity-25"
            style={{
              left: `${[6, 88, 14, 82, 26, 72][i]}%`,
              top: `${[16, 12, 74, 68, 46, 24][i]}%`,
              animationDelay: `${i * 0.9}s`,
              filter: `drop-shadow(0 0 18px ${crystal.hex})`,
            }}
          >
            <span
              className="block h-9 w-9 sm:h-14 sm:w-14"
              style={{
                background: `linear-gradient(140deg, #ffffffcc, ${crystal.hex} 45%, ${crystal.hex})`,
                clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
              }}
            />
          </span>
        ))}
      </div>

      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className="cc-pill">
            <Sparkles size={12} className="text-amber-300" /> Match-3 adventure
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="cc-icon-btn"
              aria-label={settings.sound ? "Turn sound off" : "Turn sound on"}
              onClick={onToggleSound}
            >
              {settings.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <button
              type="button"
              className="cc-icon-btn"
              aria-label={settings.music ? "Turn music off" : "Turn music on"}
              onClick={onToggleMusic}
              style={settings.music ? { borderColor: "#a78bfa", color: "#c4b5fd" } : undefined}
            >
              <Music size={18} />
            </button>
          </div>
        </div>

        <header className="mt-6 text-center sm:mt-8">
          <h1 className="cc-title text-[clamp(2.7rem,11vw,5.4rem)]">
            CRYSTAL
            <br />
            CRUSH <span className="align-top text-[0.42em] tracking-[0.12em] text-white/90">2030</span>
          </h1>
          <p className="mt-4 text-sm font-black tracking-[0.34em] text-amber-200 sm:text-base">
            MATCH. EXPLODE. EVOLVE.
          </p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
            The Void has broken the crystal network. Travel through 10 worlds as a Crystal Keeper. Restore the
            light, one match at a time.
          </p>
        </header>

        {resume ? (
          <section className="cc-panel mt-5 flex flex-col gap-3 border-amber-300/40 !bg-slate-950/80 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400/20 text-amber-200">
                <RotateCcw size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">Saved run</p>
                <p className="text-sm font-extrabold text-white">{resume.title}</p>
                <p className="text-xs text-slate-300">{resume.detail}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="cc-btn cc-btn-primary" onClick={onResume}>
                <Play size={16} /> Resume
              </button>
              <button type="button" className="cc-btn" onClick={onDiscardResume}>
                Discard
              </button>
            </div>
          </section>
        ) : null}

        <section className="cc-panel mt-6 flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
          <div className="flex items-center gap-3">
            <div
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-black text-slate-900"
              style={{ background: "linear-gradient(135deg, #ffe08a, #ff7ab6 55%, #b28cff)" }}
            >
              {keeperLevel}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300">Crystal Keeper</p>
              <p className="text-sm font-extrabold text-white">
                {keeperTitle} <span className="text-slate-400">· Level {keeperLevel}</span>
              </p>
              <div className="mt-1.5 h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(3, Math.round(keeperProgress * 100))}%`,
                    background: "linear-gradient(90deg, #7c5cff, #ff7ab6)",
                  }}
                />
              </div>
              <p className="mt-1 text-[10px] text-slate-400">
                {keeperCurrent} / {keeperNext} XP to level {keeperLevel + 1}
              </p>
            </div>
          </div>
          <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
            <span className="cc-pill">
              <Star size={12} className="text-amber-300" fill="currentColor" /> {totalStars} stars
            </span>
            <span className="cc-pill">
              <Trophy size={12} className="text-emerald-300" /> {clearedLevels}/{CAMPAIGN_LEVELS} cleared
            </span>
            <span className="cc-pill">
              <Flame size={12} className="text-orange-300" /> {progress.dailyStreak} day streak
            </span>
            <span className="cc-pill">
              <BookOpen size={12} className="text-sky-300" /> {discoveredCount}/{COLLECTION.length} crystals
            </span>
          </div>
        </section>

        <section className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onOpenCampaignMap}
            className="cc-btn cc-btn-primary cc-pulse group col-span-1 flex-col items-stretch gap-1 !rounded-3xl !p-5 text-left sm:col-span-2 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-black/20">
                <Play size={24} />
              </span>
              <span>
                <span className="block text-lg font-black tracking-wide">PLAY CAMPAIGN</span>
                <span className="block text-xs font-semibold text-white/80">
                  250 levels · 10 worlds · 10 boss fights
                </span>
              </span>
            </span>
            <span className="cc-pill !border-white/25 !bg-black/20 !text-xs !text-white">
              {clearedLevels > 0 ? `Continue · Level ${nextCampaignLevel}` : "Start your journey"}
            </span>
          </button>

          <button
            type="button"
            onClick={onStartEndless}
            className="cc-panel flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:bg-white/[0.07]"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-500/25 text-violet-200">
              <InfinityIcon size={24} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-white">INFINITE CRUSH</span>
              <span className="mt-0.5 block text-xs text-slate-300">
                Endless random puzzles. Keep your score and crystals from depth to depth.
              </span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                <span className="cc-pill">Best depth {progress.bestEndless}</span>
                <span className="cc-pill">Best score {fmt(progress.bestEndlessScore)}</span>
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onStartDaily}
            className="cc-panel flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:bg-white/[0.07]"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-500/25 text-sky-200">
              <CalendarDays size={24} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-white">DAILY CHALLENGE</span>
              <span className="mt-0.5 block text-xs text-slate-300">
                One shared puzzle for every Keeper. Play today, keep your streak alive.
              </span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                <span className="cc-pill">{today || "Today"}</span>
                <span className="cc-pill">Best today {today ? fmt(progress.dailyBest[today] ?? 0) : "—"}</span>
                <span className="cc-pill">
                  <Flame size={11} className="text-orange-300" />
                  {progress.dailyStreak} day streak
                </span>
                {today && progress.lastDaily === today ? (
                  <span className="cc-pill !border-emerald-400/40 !text-emerald-200">Played today</span>
                ) : null}
              </span>
            </span>
          </button>
        </section>

        <section className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button type="button" className="cc-btn" onClick={() => onOpenScreen("collection")}>
            <BookOpen size={16} /> Crystal Collection
          </button>
          <button type="button" className="cc-btn" onClick={() => onOpenScreen("settings")}>
            <SettingsIcon size={16} /> Settings
          </button>
        </section>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-center text-[11px] text-slate-400">
          {EVENTS.slice(0, 4).map((event) => (
            <span key={event.id} className="cc-pill !text-[10px] !font-semibold">
              {event.name}
            </span>
          ))}
          <span>+ more events on the board</span>
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-500">Progress saves on this device. No account needed.</p>
      </div>
    </div>
  );
}
