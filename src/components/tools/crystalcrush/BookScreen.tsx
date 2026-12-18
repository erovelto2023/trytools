"use client";

import { useState } from "react";
import { ArrowLeft, Check, Lock, Sparkles } from "lucide-react";
import {
  COLLECTION,
  CRYSTALS,
  EVOLVE_AT,
  RARITY_COLOR,
  RELICS,
  SPECIALS,
  crystalDef,
  type CollectionEntry,
  type CollectionKind,
} from "@/lib/crystalcrush/content";
import { countDiscovered, isCollected } from "@/lib/crystalcrush/progress";
import type { CrystalCrushProgress } from "@/lib/crystalcrush/types";

type Props = {
  progress: CrystalCrushProgress;
  onBack: () => void;
};

type Filter = "all" | CollectionKind;

const SHAPES: Record<"special" | "relic", string> = {
  special: "polygon(50% 0%, 66% 18%, 98% 34%, 84% 68%, 50% 100%, 16% 68%, 2% 34%, 34% 18%)",
  relic: "polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)",
};

const CLIPS: Record<string, string | undefined> = {
  rhombus: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
  circle: undefined,
  hex: "polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)",
  triangle: "polygon(50% 4%, 96% 92%, 4% 92%)",
  square: "polygon(14% 4%, 96% 14%, 86% 96%, 4% 86%)",
  star: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
};

function clipFor(entry: CollectionEntry): string | undefined {
  if (entry.color !== undefined) return CLIPS[crystalDef(entry.color).shape];
  if (entry.kind === "special") return SHAPES.special;
  return SHAPES.relic;
}

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "standard", label: "Standard" },
  { id: "special", label: "Special" },
  { id: "evolved", label: "Evolved" },
  { id: "relic", label: "Relics" },
];

const KIND_LABEL: Record<CollectionKind, string> = {
  standard: "Standard crystal",
  evolved: "Evolved crystal",
  special: "Special crystal",
  relic: "Rare relic",
};

export default function BookScreen({ progress, onBack }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const entries = COLLECTION.filter((entry) => filter === "all" || entry.kind === filter);
  const ownedCount = countDiscovered(progress);

  return (
    <div className="cc-screen">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" className="cc-icon-btn" onClick={onBack} aria-label="Back to menu">
            <ArrowLeft size={18} />
          </button>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-violet-300">Crystal Collection</p>
            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">Keeper&apos;s Crystal Book</h1>
          </div>
        </div>
        <span className="cc-pill">
          <Sparkles size={12} className="text-violet-300" /> {ownedCount} / {COLLECTION.length} discovered
        </span>
      </div>

      <div className="cc-scroll mt-4">
        {FILTERS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              filter === tab.id
                ? "border-violet-400/70 bg-violet-500/25 text-white"
                : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry) => {
          const owned = isCollected(entry, progress);
          const count = progress.collection[entry.id] ?? 0;
          const rarity = RARITY_COLOR[entry.rarity];
          const clip = clipFor(entry);
          const evolvedColor = entry.kind === "evolved" ? crystalDef(entry.color ?? 0) : null;
          return (
            <article
              key={entry.id}
              className="cc-panel flex gap-3 p-3.5"
              style={{ borderColor: owned ? `${rarity}66` : undefined, opacity: owned ? 1 : 0.82 }}
            >
              <div
                className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl"
                style={{
                  background: owned
                    ? `radial-gradient(circle at 35% 30%, ${entry.hex}cc, ${entry.hex}33 70%, transparent 100%)`
                    : "rgba(148, 163, 255, 0.08)",
                  boxShadow: owned ? `0 0 18px -4px ${entry.hex}` : undefined,
                }}
              >
                {owned ? (
                  <span
                    className="block h-8 w-8"
                    style={{
                      background: `linear-gradient(140deg, #ffffffcc 0%, ${entry.hex} 45%, ${entry.hex} 100%)`,
                      clipPath: clip ?? "circle(50%)",
                      borderRadius: clip ? 0 : "50%",
                    }}
                  />
                ) : (
                  <Lock size={18} className="text-slate-500" />
                )}
                {owned && entry.kind === "evolved" ? (
                  <Sparkles
                    size={12}
                    className="absolute -right-1 -top-1"
                    style={{ color: evolvedColor?.glow ?? "#ffffff" }}
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className={`text-sm font-extrabold leading-tight ${owned ? "text-white" : "text-slate-400"}`}>
                    {entry.name}
                  </h2>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider"
                    style={{ background: `${rarity}22`, color: rarity, border: `1px solid ${rarity}55` }}
                  >
                    {entry.rarity}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  {KIND_LABEL[entry.kind]}
                </p>
                {owned ? (
                  <>
                    <p className="mt-1.5 text-xs font-semibold" style={{ color: entry.hex }}>
                      {entry.ability}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{entry.desc}</p>
                    <p className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-400">
                      <Check size={11} className="text-emerald-400" />
                      {entry.kind === "evolved"
                        ? "Evolved form unlocked"
                        : entry.kind === "relic"
                          ? "Relic obtained"
                          : `Collected ×${count.toLocaleString("en-US")}`}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      {entry.kind === "evolved" && entry.color !== undefined
                        ? `Collect ${EVOLVE_AT} ${crystalDef(entry.color).name} crystals (${count}/${EVOLVE_AT}) to unlock this form.`
                        : "Not found yet. Keep playing to add it to your book."}
                    </p>
                    <p className="mt-1.5 text-[10px] text-slate-500">
                      <span className="font-bold uppercase tracking-wider text-slate-400">How to find: </span>
                      {entry.location}
                    </p>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-center text-[11px] text-slate-400">
        Evolved crystals appear after you collect {EVOLVE_AT} crystals of a color. Evolved matches score 25% more.
        The book has {CRYSTALS.length} standard crystals, {SPECIALS.length} special crystals, {CRYSTALS.length} evolved
        forms and {RELICS.length} relics.
      </div>
      <div className="mt-4 text-center">
        <button type="button" className="cc-btn" onClick={onBack}>
          Back to menu
        </button>
      </div>
    </div>
  );
}
