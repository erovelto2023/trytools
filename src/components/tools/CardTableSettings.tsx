"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { Palette, RotateCcw } from "lucide-react";
import { formatTime } from "@/lib/solitaire/format";
import { BACK_STYLES, setCardPrefs, useCardPrefs } from "@/lib/solitaire/prefs";
import type { GameStats } from "@/lib/solitaire/stats";

/** The panel behind the Cards button: deck style, card back, deal number. */
export default function CardTableSettings({
  gameName,
  seed,
  stats,
  onDeal,
  onRestart,
}: {
  gameName: string;
  seed: number;
  stats: GameStats;
  onDeal: (seed: number) => void;
  onRestart: () => void;
}) {
  const prefs = useCardPrefs();
  const [open, setOpen] = useState(false);
  /* A button near the right edge must not push the panel off a phone screen. */
  const wrapRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const [deal, setDeal] = useState(String(seed % 1000000));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDeal(String(seed % 1000000));
  }, [seed]);

  useEffect(() => {
    if (!open) {
      setShift(0);
      return;
    }

    /* Keep the whole panel on screen, with a small gap at each edge. */
    const place = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const width = Math.min(320, window.innerWidth - 32);
      const left = wrap.getBoundingClientRect().left;
      const gap = 8;
      let next = 0;
      if (left + width > window.innerWidth - gap) next = window.innerWidth - gap - (left + width);
      if (left + next < gap) next = gap - left;
      setShift(Math.round(next));
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function saveImage(image: string): Promise<boolean> {
    const response = await fetch("/api/account/card-back", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image }),
    }).catch(() => null);

    if (!response || !response.ok) {
      const data = (await response?.json().catch(() => null)) as { error?: string } | null;
      setNote(data?.error ?? "Could not save the picture. Try again.");
      return false;
    }
    return true;
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBusy(true);
    setNote("");
    try {
      const image = await toCardBackImage(file);
      if (image.length > 390000) {
        setNote("That picture is too large. Choose a smaller one.");
        return;
      }
      if (!(await saveImage(image))) return;
      setCardPrefs({ customBack: image, back: "image", account: "user" });
      setNote("Your picture is now the card back.");
    } catch {
      setNote("That file is not an image this browser can read.");
    } finally {
      setBusy(false);
    }
  }

  async function removeImage() {
    setBusy(true);
    setNote("");
    await saveImage("");
    setCardPrefs({ customBack: "", back: "blue" });
    setBusy(false);
    setNote("Your picture is removed.");
  }

  function submitDeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Math.floor(Number(deal));
    if (!Number.isFinite(value) || value < 0 || value > 999999) {
      setNote("Enter a deal number from 0 to 999999.");
      return;
    }
    onDeal(value);
    setOpen(false);
    setNote("");
  }

  function restart() {
    onRestart();
    setOpen(false);
    setNote("");
  }

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="card-table-panel"
        className="btn-secondary"
      >
        <Palette className="h-4 w-4" aria-hidden="true" /> Cards
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close card settings"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            id="card-table-panel"
            role="dialog"
            aria-label={`Card style and this deal for ${gameName}`}
            className="absolute top-full left-0 z-50 mt-2 w-[320px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xl"
            style={shift ? { transform: `translateX(${shift}px)` } : undefined}
          >
            <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              Card back
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {BACK_STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setCardPrefs({ back: style.id })}
                  aria-pressed={prefs.back === style.id}
                  aria-label={`${style.name} card back`}
                  className="h-10 w-8 overflow-hidden rounded-[4px]"
                  style={{
                    backgroundColor: style.base ?? "rgba(0,0,0,0.08)",
                    backgroundImage: style.picture
                      ? `url(${style.picture})`
                      : "repeating-linear-gradient(45deg, rgba(255,255,255,0.16) 0 3px, transparent 3px 6px)",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    border: `1px solid ${style.edge ?? "rgba(0,0,0,0.3)"}`,
                    outline: prefs.back === style.id ? "2px solid #2563eb" : "none",
                    outlineOffset: 2,
                  }}
                />
              ))}
              {prefs.customBack && (
                <button
                  type="button"
                  onClick={() => setCardPrefs({ back: "image" })}
                  aria-pressed={prefs.back === "image"}
                  aria-label="Your own picture card back"
                  className="h-10 w-8 overflow-hidden rounded-[4px]"
                  style={{
                    outline: prefs.back === "image" ? "2px solid #2563eb" : "none",
                    outlineOffset: 2,
                  }}
                >
                  <img src={prefs.customBack} alt="" className="h-full w-full object-cover" />
                </button>
              )}
            </div>

            <div className="mt-3 rounded-xl bg-slate-50 p-2.5">
              {prefs.account === "user" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 ${
                      busy ? "opacity-60" : ""
                    }`}
                  >
                    {busy ? "Saving…" : prefs.customBack ? "Change your picture" : "Use your own picture"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFile}
                      disabled={busy}
                      className="sr-only"
                    />
                  </label>
                  {prefs.customBack && (
                    <button
                      type="button"
                      onClick={removeImage}
                      disabled={busy}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-700"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ) : prefs.account === "guest" ? (
                <p className="text-[11px] leading-4 text-slate-500">
                  <Link href="/login" className="font-semibold text-brand-600 hover:underline">
                    Sign in
                  </Link>{" "}
                  to use your own picture as the card back.
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">Checking your account…</p>
              )}
              <p className="mt-1 text-[10px] leading-4 text-slate-400">
                The picture is cropped to the card shape and saved to your account.
              </p>
            </div>

            <p className="mt-4 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              This deal
            </p>
            <form onSubmit={submitDeal} className="mt-2 flex items-end gap-2">
              <label className="min-w-0 flex-1 text-[11px] text-slate-500">
                Deal number
                <input
                  type="number"
                  min={0}
                  max={999999}
                  value={deal}
                  onChange={(event) => setDeal(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[12px] text-slate-800"
                />
              </label>
              <button type="submit" className="btn-secondary">
                Go
              </button>
            </form>
            <button type="button" onClick={restart} className="btn-secondary mt-2 w-full">
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restart this deal
            </button>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                Your record
              </p>
              <p className="mt-1 text-[12px] text-slate-600">
                Won {stats.wins} · Streak {stats.streak}
              </p>
              {stats.bestTimeMs !== null && (
                <p className="text-[11px] text-slate-400">
                  Best {formatTime(stats.bestTimeMs)} · Fewest {stats.bestMoves} moves
                </p>
              )}
              {stats.wins === 0 && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Win a deal to start your record.
                </p>
              )}
            </div>

            {note && <p className="mt-2 text-[11px] text-brand-600">{note}</p>}
          </div>
        </>
      )}
    </div>
  );
}

/** Crops the picture to a card shape and keeps the data URL small. */
async function toCardBackImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("image"));
      element.src = url;
    });

    const width = 420;
    const height = 588;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");

    const scale = Math.max(width / image.width, height / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    context.drawImage(
      image,
      (width - drawWidth) / 2,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight
    );

    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}
