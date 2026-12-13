"use client";

/**
 * A small channel for "badge earned" notices. The game and activity requests
 * return badge ids; any page can announce them and one toast listens.
 */

import type { BadgeId } from "./badges";

export const BADGE_EVENT = "tt:badges";

export function announceBadges(ids: unknown): void {
  if (typeof window === "undefined") return;
  if (!Array.isArray(ids)) return;

  const clean = ids.filter((id): id is BadgeId => typeof id === "string" && id.length > 0);
  if (!clean.length) return;

  window.dispatchEvent(new CustomEvent(BADGE_EVENT, { detail: clean }));
}

export function onBadges(handler: (ids: BadgeId[]) => void): () => void {
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (!Array.isArray(detail)) return;
    handler(detail.filter((id): id is BadgeId => typeof id === "string"));
  };

  window.addEventListener(BADGE_EVENT, listener);
  return () => window.removeEventListener(BADGE_EVENT, listener);
}
