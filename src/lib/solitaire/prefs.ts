"use client";

/**
 * The card-back choice, shared by every card game and kept in this browser.
 * The card faces keep their standard look. The signed-in player's own card-back
 * picture is cached here too, so the board draws it at once; the account is the
 * source of truth.
 */

import { useEffect, useSyncExternalStore } from "react";

export type BackStyle =
  | "blue"
  | "crimson"
  | "forest"
  | "slate"
  | "cream"
  | "midnight"
  | "leaf"
  | "rose"
  | "sky"
  | "chalk"
  | "marble"
  | "botanical"
  | "parchment"
  | "gilded"
  | "navy"
  | "cloud"
  | "mountains"
  | "fern"
  | "damask"
  | "onyx"
  | "image";
export type AccountState = "unknown" | "guest" | "user";

export type CardPrefs = {
  back: BackStyle;
  /** Data URL of the account card back, or "". */
  customBack: string;
  /** Whether the account card-back request found a signed-in player. */
  account: AccountState;
};

export const BACK_STYLES: {
  id: BackStyle;
  name: string;
  /** A plain back: the fill and the edge. */
  base?: string;
  edge?: string;
  /** A printed paper back, drawn from an image. */
  picture?: string;
}[] = [
  { id: "blue", name: "Blue", base: "#1d3f8f", edge: "#0b2a63" },
  { id: "crimson", name: "Crimson", base: "#9f1239", edge: "#4c0519" },
  { id: "forest", name: "Forest", base: "#166534", edge: "#052e16" },
  { id: "slate", name: "Slate", base: "#334155", edge: "#0f172a" },
  { id: "cream", name: "Cream paper", picture: "/cards/backs/cream.webp" },
  { id: "midnight", name: "Midnight", picture: "/cards/backs/midnight.webp" },
  { id: "leaf", name: "Leaf", picture: "/cards/backs/leaf.webp" },
  { id: "rose", name: "Rose", picture: "/cards/backs/rose.webp" },
  { id: "sky", name: "Sky", picture: "/cards/backs/sky.webp" },
  { id: "chalk", name: "Chalkboard", picture: "/cards/backs/chalk.webp" },
  { id: "marble", name: "Marble", picture: "/cards/backs/marble.webp" },
  { id: "botanical", name: "Botanical", picture: "/cards/backs/botanical.webp" },
  { id: "parchment", name: "Parchment", picture: "/cards/backs/parchment.webp" },
  { id: "gilded", name: "Gilded marble", picture: "/cards/backs/gilded.webp" },
  { id: "navy", name: "Navy gold", picture: "/cards/backs/navy.webp" },
  { id: "cloud", name: "Cloud", picture: "/cards/backs/cloud.webp" },
  { id: "mountains", name: "Mountains", picture: "/cards/backs/mountains.webp" },
  { id: "fern", name: "Fern", picture: "/cards/backs/fern.webp" },
  { id: "damask", name: "Red damask", picture: "/cards/backs/damask.webp" },
  { id: "onyx", name: "Onyx", picture: "/cards/backs/onyx.webp" },
];

const KEY = "tt-card-prefs-v1";

const DEFAULTS: CardPrefs = {
  back: "blue",
  customBack: "",
  account: "unknown",
};

const BACK_IDS = new Set<string>(BACK_STYLES.map((style) => style.id));

let prefs: CardPrefs = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function normalise(value: unknown): CardPrefs {
  if (!value || typeof value !== "object") return DEFAULTS;
  const record = value as Record<string, unknown>;

  return {
    back:
      BACK_IDS.has(String(record.back)) || record.back === "image"
        ? (record.back as BackStyle)
        : DEFAULTS.back,
    customBack: typeof record.customBack === "string" ? record.customBack : "",
    account: "unknown",
  };
}

function ensureLoaded(): void {
  if (loaded) return;
  loaded = true;
  if (typeof window === "undefined") return;

  try {
    const raw = localStorage.getItem(KEY);
    if (raw) prefs = normalise(JSON.parse(raw));
  } catch {
    prefs = DEFAULTS;
  }
}

export function getCardPrefs(): CardPrefs {
  ensureLoaded();
  return prefs;
}

export function setCardPrefs(patch: Partial<CardPrefs>): void {
  ensureLoaded();
  prefs = { ...prefs, ...patch };
  listeners.forEach((listener) => listener());
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* A full storage must not stop the game. */
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCardPrefs(): CardPrefs {
  return useSyncExternalStore(subscribe, getCardPrefs, () => DEFAULTS);
}

/**
 * Reads the account card back once per game page. A guest gets "guest", so the
 * card settings can offer a sign-in link instead of an upload box.
 */
export function useAccountCardBack(): void {
  useEffect(() => {
    ensureLoaded();
    if (prefs.account !== "unknown") return;

    let live = true;
    prefs = { ...prefs, account: "guest" };
    listeners.forEach((listener) => listener());

    void fetch("/api/account/card-back", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { image?: unknown };
      })
      .then((data) => {
        if (!live) return;
        const image = typeof data?.image === "string" ? data.image : "";
        prefs = { ...prefs, account: "user", customBack: image || prefs.customBack };
        listeners.forEach((listener) => listener());
        try {
          localStorage.setItem(KEY, JSON.stringify(prefs));
        } catch {
          /* The cache is optional. */
        }
      })
      .catch(() => {
        /* Offline: keep the cached picture and the saved back. */
      });

    return () => {
      live = false;
    };
  }, []);
}
