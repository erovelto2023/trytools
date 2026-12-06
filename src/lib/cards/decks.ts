import type { CardSpec } from "./types";

export type SavedCardDeck = {
  id: string;
  name: string;
  tool: string;
  spec: CardSpec;
  updatedAt?: string;
};

const KEY = "trytools-card-decks-v1";
const MAX_DECKS = 30;

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Decks saved for the puzzle-book builder. Browser-only, never uploaded. */
export function loadSavedCardDecks(): SavedCardDeck[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedCardDeck[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((deck) => deck && typeof deck.tool === "string" && deck.spec && typeof deck.name === "string").slice(0, MAX_DECKS);
  } catch {
    return [];
  }
}

/** Saves a deck, replacing an earlier save of the same tool and name. */
export function saveCardDeck(input: { name: string; tool: string; spec: CardSpec }): SavedCardDeck[] {
  const name = input.name.trim() || "Card deck";
  const existing = loadSavedCardDecks();
  const id = `${input.tool}-${slug(name) || "deck"}`;
  const deck: SavedCardDeck = {
    id,
    name,
    tool: input.tool,
    spec: input.spec,
    updatedAt: new Date().toISOString(),
  };
  const next = [deck, ...existing.filter((item) => item.id !== id && !(item.tool === input.tool && item.name === name))].slice(0, MAX_DECKS);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // A full storage quota should not break the studio.
  }
  return next;
}
