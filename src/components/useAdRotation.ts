"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adRotationKey,
  nextAdIndex,
  parseLastShownIndex,
  type AdRotationSlot,
} from "@/lib/ad-rotation";

/**
 * Gives the position of the offer to show in one ad slot. Each page load
 * moves one step forward and saves the position in this browser.
 * Returns null on the server and on the first client render, so the slot
 * shows the chosen offer directly instead of jumping between offers.
 */
export function useAdRotation(slot: AdRotationSlot, count: number): [number | null, () => void] {
  const total = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const [index, setIndex] = useState<number | null>(null);
  const current = useRef(0);
  const ready = useRef(false);

  useEffect(() => {
    if (ready.current || total === 0) return;
    ready.current = true;
    const key = adRotationKey(slot);
    let last: number | null = null;
    try {
      last = parseLastShownIndex(localStorage.getItem(key));
    } catch {
      last = null;
    }
    const next = nextAdIndex(last, total);
    try {
      localStorage.setItem(key, String(next));
    } catch {
      // The offer still rotates during this page view when storage is blocked.
    }
    current.current = next;
    setIndex(next);
  }, [slot, total]);

  const advance = useCallback(() => {
    if (total === 0) return;
    const next = (current.current + 1) % total;
    current.current = next;
    try {
      localStorage.setItem(adRotationKey(slot), String(next));
    } catch {
      // Ignore blocked storage.
    }
    setIndex(next);
  }, [slot, total]);

  return [index, advance];
}
