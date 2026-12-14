"use client";

/**
 * The shared win moment for the games: a short confetti fall and a panel with
 * the result. It shows once, when a game turns from open to won, and the player
 * can close it to see the board or start the next game.
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { Sparkles, Trophy, X } from "lucide-react";

const COLOURS = ["#f5c542", "#ef4444", "#22c55e", "#3b82f6", "#a855f7", "#f97316"];

/** Fixed values, so the server and the browser draw the same pieces. */
function shot(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

const PIECES = Array.from({ length: 44 }, (_, index) => ({
  id: index,
  left: Math.round(shot(index + 1) * 100),
  drift: Math.round((shot(index + 71) - 0.5) * 160),
  delay: Number((shot(index + 141) * 0.9).toFixed(2)),
  duration: Number((2.2 + shot(index + 211) * 1.8).toFixed(2)),
  size: 6 + Math.round(shot(index + 281) * 8),
  colour: COLOURS[index % COLOURS.length],
  round: index % 3 === 0,
}));

export function WinCelebration({
  open,
  title,
  detail,
  streak,
  playAgainLabel = "Play again",
  closeLabel = "Look at the board",
  onPlayAgain,
  onClose,
}: {
  /** True only for the win that just happened, not for a saved won deal. */
  open: boolean;
  /** The headline, such as "You won!". */
  title: string;
  /** One short line with the result, such as "93 moves in 4:12". */
  detail: string;
  /** Wins in a row. Shown when it is more than one. */
  streak: number;
  /** The first button, such as "Play again" or "Rematch". */
  playAgainLabel?: string;
  /** The second button, which closes the panel. */
  closeLabel?: string;
  onPlayAgain: () => void;
  onClose: () => void;
}) {
  /* The games pass a new close function on each render, so keep the latest. */
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-black/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {PIECES.map((piece) => (
          <span
            key={piece.id}
            className="tt-confetti absolute top-0 block"
            style={
              {
                left: `${piece.left}%`,
                width: piece.size,
                height: piece.round ? piece.size : piece.size * 1.6,
                borderRadius: piece.round ? "999px" : "2px",
                backgroundColor: piece.colour,
                animationDelay: `${piece.delay}s`,
                animationDuration: `${piece.duration}s`,
                "--tt-drift": `${piece.drift}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div
        className="tt-win-panel card relative w-full max-w-sm overflow-hidden p-7 text-center shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the win message"
          className="absolute top-3 right-3 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:outline-none"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 shadow-lg shadow-amber-500/30">
          <Trophy className="h-10 w-10 text-white" aria-hidden="true" />
        </div>

        <h2 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
        <p className="mt-1.5 text-sm text-slate-600">{detail}</p>

        {streak > 1 && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[12px] font-semibold text-amber-800">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {streak} wins in a row
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <button type="button" onClick={onPlayAgain} className="btn-primary" autoFocus>
            {playAgainLabel}
          </button>
          <button type="button" onClick={onClose} className="btn-ghost">
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default WinCelebration;
