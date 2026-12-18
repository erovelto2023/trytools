"use client";

import { useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";

export type CcSettings = {
  sound: boolean;
  music: boolean;
  volume: number;
  reduceMotion: boolean;
  colorBlind: boolean;
};

type Props = {
  settings: CcSettings;
  onChange: (patch: Partial<CcSettings>) => void;
  onBack: () => void;
  onReset: () => void;
  onTestSound: () => void;
};

const TOGGLES: { key: keyof Pick<CcSettings, "sound" | "music" | "reduceMotion" | "colorBlind">; name: string; desc: string }[] = [
  { key: "sound", name: "Sound effects", desc: "Swap, match, explosion and booster sounds." },
  { key: "music", name: "Music", desc: "A soft looping melody that changes with each world." },
  { key: "reduceMotion", name: "Reduce motion", desc: "Less shake, fewer particles and calmer backgrounds." },
  { key: "colorBlind", name: "Color blind aids", desc: "Adds 1 to 6 pips to every crystal so each color is easy to tell apart." },
];

export default function SettingsScreen({ settings, onChange, onBack, onReset, onTestSound }: Props) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="cc-screen max-w-[640px]">
      <div className="flex items-center gap-3">
        <button type="button" className="cc-icon-btn" onClick={onBack} aria-label="Back to menu">
          <ArrowLeft size={18} />
        </button>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-violet-300">Settings</p>
          <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">Game Options</h1>
        </div>
      </div>

      <div className="cc-panel mt-4 divide-y divide-white/10 p-2">
        {TOGGLES.map((item) => {
          const on = settings[item.key];
          return (
            <div key={item.key} className="flex items-center justify-between gap-4 p-3">
              <div>
                <p className="text-sm font-bold text-white">{item.name}</p>
                <p className="mt-0.5 text-xs text-slate-400">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={item.name}
                onClick={() => onChange({ [item.key]: !on })}
                className={`relative h-7 w-12 shrink-0 rounded-full border transition ${
                  on ? "border-violet-300/60 bg-violet-500" : "border-white/15 bg-slate-700"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    on ? "left-[26px]" : "left-0.5"
                  }`}
                />
              </button>
            </div>
          );
        })}

        <div className="p-3">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="cc-volume" className="text-sm font-bold text-white">
              Master volume
            </label>
            <span className="text-xs font-bold text-violet-200">{Math.round(settings.volume * 100)}%</span>
          </div>
          <input
            id="cc-volume"
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(settings.volume * 100)}
            onChange={(e) => onChange({ volume: Number(e.target.value) / 100 })}
            className="mt-3 w-full accent-violet-400"
          />
          <button type="button" className="cc-btn mt-2 !py-1.5 !text-xs" onClick={onTestSound}>
            Play test sound
          </button>
        </div>
      </div>

      <div className="cc-panel mt-4 p-4">
        <p className="text-sm font-bold text-white">Progress and save data</p>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          Your Keeper level, stars, boosters, collection, streak and best scores save in this browser. Clearing this
          data cannot be undone.
        </p>
        {confirming ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="cc-btn cc-btn-danger"
              onClick={() => {
                setConfirming(false);
                onReset();
              }}
            >
              <RotateCcw size={15} /> Yes, reset everything
            </button>
            <button type="button" className="cc-btn" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="cc-btn mt-3" onClick={() => setConfirming(true)}>
            <RotateCcw size={15} /> Reset progress
          </button>
        )}
      </div>

      <div className="mt-4 text-center">
        <button type="button" className="cc-btn cc-btn-primary" onClick={onBack}>
          Back to menu
        </button>
      </div>
    </div>
  );
}
