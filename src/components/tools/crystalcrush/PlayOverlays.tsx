"use client";

import { useState } from "react";
import { ArrowLeft, Check, Copy, Flame, Play, RotateCcw, Sparkles, Star } from "lucide-react";
import { BOOSTERS, CAMPAIGN_LEVELS, COLLECTION, CRYSTALS } from "@/lib/crystalcrush/content";
import type { LevelDef, ProgressUpdate } from "@/lib/crystalcrush/types";
import { BOOSTER_ICONS, fmt } from "./ui";

export type ResultInfo = {
  kind: "campaign" | "endless" | "daily";
  won: boolean;
  def: LevelDef;
  score: number;
  stars: number;
  update: ProgressUpdate;
  clearedDepth: number;
  timedOut: boolean;
  collected: Record<number, number>;
};

type PauseProps = {
  modeTitle: string;
  endless: boolean;
  onResume: () => void;
  onRestart: () => void;
  onLeave: () => void;
};

export function PauseOverlay({ modeTitle, endless, onResume, onRestart, onLeave }: PauseProps) {
  return (
    <div className="cc-overlay" role="dialog" aria-modal="true" aria-label="Game paused">
      <div className="cc-result cc-pop">
        <p className="text-[10px] font-black uppercase tracking-[0.24em] text-violet-300">Paused</p>
        <h2 className="mt-1 text-2xl font-black text-white">{modeTitle}</h2>
        <p className="mx-auto mt-2 max-w-[300px] text-xs leading-relaxed text-slate-300">
          Swap two adjacent crystals. Match three or more. Tap a booster when you need help. With a keyboard, use the
          arrow keys and Enter. Press Escape or P to pause.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" className="cc-btn cc-btn-primary" onClick={onResume}>
            <Play size={16} /> Resume
          </button>
          <div className="flex gap-2">
            <button type="button" className="cc-btn flex-1" onClick={onRestart}>
              <RotateCcw size={15} /> {endless ? "Restart depth" : "Restart"}
            </button>
            <button type="button" className="cc-btn flex-1" onClick={onLeave}>
              <ArrowLeft size={15} /> Leave
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

type ResultProps = {
  result: ResultInfo;
  dateKey: string;
  onNextLevel: () => void;
  onReplay: () => void;
  onRetry: () => void;
  onExit: () => void;
  onNextDepth: () => void;
  onNewRun: () => void;
};

export function ResultOverlay({
  result: r,
  dateKey,
  onNextLevel,
  onReplay,
  onRetry,
  onExit,
  onNextDepth,
  onNewRun,
}: ResultProps) {
  const [copied, setCopied] = useState(false);
  const u = r.update;
  const isEndless = r.kind === "endless";
  const isDaily = r.kind === "daily";
  const kicker =
    r.kind === "campaign"
      ? `Level ${String(r.def.number).padStart(3, "0")} · ${r.def.worldName}`
      : isEndless
        ? `Infinite Crush · Depth ${r.def.number}`
        : `Daily Challenge · ${dateKey}`;
  const headline = r.won
    ? r.kind === "campaign"
      ? r.def.boss
        ? "BOSS DEFEATED"
        : "LEVEL CLEAR"
      : isEndless
        ? `DEPTH ${r.def.number} CLEAR`
        : "DAILY COMPLETE"
    : r.kind === "campaign"
      ? r.timedOut
        ? "TIME'S UP"
        : "OUT OF MOVES"
      : isEndless
        ? "RUN OVER"
        : r.timedOut
          ? "TIME'S UP"
          : "DAILY RUN ENDED";
  const rewards = BOOSTERS.filter((b) => (u.rewards[b.id] ?? 0) > 0).map((b) => ({
    id: b.id,
    name: b.name,
    count: u.rewards[b.id] ?? 0,
  }));
  const discoveries = u.discovered
    .map((id) => COLLECTION.find((entry) => entry.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  const evolvedNames = u.evolvedNow.map((id) => {
    const crystal = CRYSTALS.find((c) => c.id === id);
    return crystal ? crystal.evolvedName : id;
  });

  const copyResult = () => {
    const where =
      r.kind === "campaign"
        ? `Level ${r.def.number}`
        : isEndless
          ? `Infinite Crush depth ${r.def.number}`
          : `Daily Challenge ${dateKey}`;
    const text = `Crystal Crush 2030 — ${where}: ${r.won ? "cleared" : "not cleared"}, score ${fmt(r.score)}${
      r.won ? `, ${r.stars} of 3 stars` : ""
    }.`;
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {
        /* Clipboard may be blocked. Nothing to do. */
      });
  };

  return (
    <div className="cc-overlay" role="dialog" aria-modal="true" aria-label="Result">
      <div className="cc-result cc-pop">
        <p className="text-[10px] font-black uppercase tracking-[0.22em] text-violet-300">{kicker}</p>
        <h2 className="mt-1 text-2xl font-black leading-tight text-white sm:text-3xl">{headline}</h2>
        {r.won ? (
          <div className="mt-3 flex items-end justify-center gap-2">
            {[0, 1, 2].map((i) => (
              <Star
                key={i}
                size={i === 1 ? 42 : 32}
                className={`cc-star-in ${i < r.stars ? "text-amber-300" : "text-slate-600"}`}
                style={{ animationDelay: `${0.15 + i * 0.18}s` }}
                fill={i < r.stars ? "currentColor" : "none"}
              />
            ))}
          </div>
        ) : (
          <p className="mx-auto mt-2 max-w-[290px] text-xs leading-relaxed text-slate-300">
            {r.def.mode === "campaign"
              ? "No worries. Look for special crystals and bigger combos. You can try again."
              : r.def.mode === "endless"
                ? "Your run is saved. Start a new run and go deeper."
                : "Come back tomorrow for a new daily puzzle."}
          </p>
        )}

        <p className="mt-3 text-3xl font-black tabular-nums text-white">{fmt(r.score)}</p>
        <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-slate-400">Final score</p>

        <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[11px]">
          {isEndless && r.won ? <span className="cc-pill">Depth {r.def.number} cleared</span> : null}
          {isEndless && !r.won ? <span className="cc-pill">Depths cleared {r.clearedDepth}</span> : null}
          {isEndless ? <span className="cc-pill">Best depth {u.progress.bestEndless}</span> : null}
          {isEndless ? <span className="cc-pill">Best score {fmt(u.progress.bestEndlessScore)}</span> : null}
          {isDaily ? <span className="cc-pill">Best today {fmt(u.progress.dailyBest[dateKey] ?? 0)}</span> : null}
          {isDaily ? (
            <span className="cc-pill">
              <Flame size={11} className="text-orange-300" /> {u.progress.dailyStreak} day streak
            </span>
          ) : null}
          {u.newBest ? <span className="cc-pill !border-amber-300/50 !text-amber-200">New best!</span> : null}
          {r.won || u.xpGained > 0 ? <span className="cc-pill">+{u.xpGained} XP</span> : null}
          {u.keeperLevelAfter > u.keeperLevelBefore ? (
            <span className="cc-pill !border-violet-300/60 !text-violet-100">
              Keeper level {u.keeperLevelAfter}!
            </span>
          ) : null}
        </div>

        {rewards.length > 0 ? (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {rewards.map((reward) => {
              const Icon = BOOSTER_ICONS[reward.id];
              return (
                <span key={reward.id} className="cc-pill !border-emerald-400/40 !text-emerald-100">
                  <Icon size={12} /> {reward.name} ×{reward.count}
                </span>
              );
            })}
          </div>
        ) : null}

        {discoveries.length > 0 ? (
          <p className="mt-2 text-[11px] text-slate-300">
            <Sparkles size={11} className="mr-1 inline text-amber-300" />
            New in your collection: {discoveries.slice(0, 5).join(", ")}
            {discoveries.length > 5 ? ` +${discoveries.length - 5} more` : ""}
          </p>
        ) : null}
        {evolvedNames.length > 0 ? (
          <p className="mt-1 text-[11px] font-bold text-violet-200">
            Crystal evolved: {evolvedNames.join(", ")}!
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-2">
          {r.kind === "campaign" && r.won ? (
            <>
              {r.def.number < CAMPAIGN_LEVELS ? (
                <button type="button" className="cc-btn cc-btn-primary" onClick={onNextLevel}>
                  <Play size={16} /> Next level
                </button>
              ) : (
                <p className="text-xs font-bold text-amber-200">
                  You cleared all {CAMPAIGN_LEVELS} levels. You are a true Crystal Legend!
                </p>
              )}
              <div className="flex gap-2">
                <button type="button" className="cc-btn flex-1" onClick={onReplay}>
                  <RotateCcw size={15} /> Replay
                </button>
                <button type="button" className="cc-btn flex-1" onClick={onExit}>
                  Map
                </button>
              </div>
            </>
          ) : null}

          {r.kind === "campaign" && !r.won ? (
            <div className="flex gap-2">
              <button type="button" className="cc-btn cc-btn-primary flex-1" onClick={onRetry}>
                <RotateCcw size={15} /> Retry
              </button>
              <button type="button" className="cc-btn flex-1" onClick={onExit}>
                Map
              </button>
            </div>
          ) : null}

          {isEndless && r.won ? (
            <>
              <button type="button" className="cc-btn cc-btn-primary" onClick={onNextDepth}>
                <Play size={16} /> Next depth
              </button>
              <button type="button" className="cc-btn" onClick={onExit}>
                End run
              </button>
            </>
          ) : null}

          {isEndless && !r.won ? (
            <div className="flex flex-col gap-2">
              <button type="button" className="cc-btn cc-btn-primary" onClick={onNewRun}>
                <Play size={16} /> New run
              </button>
              <button type="button" className="cc-btn" onClick={onExit}>
                Back to menu
              </button>
            </div>
          ) : null}

          {isDaily ? (
            <div className="flex gap-2">
              <button type="button" className="cc-btn cc-btn-primary flex-1" onClick={onRetry}>
                <RotateCcw size={15} /> Try again
              </button>
              <button type="button" className="cc-btn flex-1" onClick={onExit}>
                Menu
              </button>
            </div>
          ) : null}

          <button type="button" className="cc-btn !py-2 !text-xs" onClick={copyResult}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied!" : "Copy result"}
          </button>
        </div>
      </div>
    </div>
  );
}
