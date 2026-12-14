"use client";

import { SUIT_SYMBOL, rankShort, type Card } from "@/lib/solitaire/engine";
import { BACK_STYLES, useCardPrefs } from "@/lib/solitaire/prefs";

/**
 * The printed face of one playing card. The face keeps its standard look: a
 * small rank and suit in the corner, and the suit in the middle. The parent
 * sets the size.
 */
export function CardFace({ card }: { card: Card }) {
  const colour = card.suit === "hearts" || card.suit === "diamonds" ? "#b3122b" : "#17202b";

  return (
    <span
      className="absolute inset-0 overflow-hidden rounded-[5px] border border-[#c3c8d0] bg-[#fffefa] shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
      style={{ color: colour }}
    >
      <span className="absolute top-[3px] left-[4px] flex items-start gap-[1px] leading-none">
        <span className="text-[11px] font-bold sm:text-[13px] md:text-[15px]">
          {rankShort(card.rank)}
        </span>
        <span className="text-[10px] sm:text-[12px] md:text-[14px]">
          {SUIT_SYMBOL[card.suit]}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="absolute inset-0 grid place-items-center text-[18px] sm:text-[24px] md:text-[30px]"
      >
        {SUIT_SYMBOL[card.suit]}
      </span>
    </span>
  );
}

/** The back of one playing card. The parent sets the size. */
export function CardBack() {
  const { back, customBack } = useCardPrefs();

  if (back === "image" && customBack) {
    return (
      <span className="absolute inset-0 overflow-hidden rounded-[5px] border border-black/40 shadow-[0_1px_3px_rgba(0,0,0,0.4)]">
        {/* A saved picture is already small, so the browser can draw it as is. */}
        <img src={customBack} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }

  const style = BACK_STYLES.find((entry) => entry.id === back) ?? BACK_STYLES[0];

  /* A printed paper back covers the whole card. */
  if (style.picture) {
    return (
      <span className="absolute inset-0 overflow-hidden rounded-[5px] border border-black/30 shadow-[0_1px_3px_rgba(0,0,0,0.4)]">
        <img src={style.picture} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }

  return (
    <span
      className="absolute inset-0 overflow-hidden rounded-[5px] border shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
      style={{ borderColor: style.edge ?? "rgba(0,0,0,0.3)", backgroundColor: style.base ?? "transparent" }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-[3px] rounded-[3px] border border-white/40"
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, rgba(255,255,255,0.13) 0 3px, transparent 3px 6px)",
        }}
      />
    </span>
  );
}
