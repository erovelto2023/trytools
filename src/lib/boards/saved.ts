import type { BoardSpec } from "./types";

export type SavedBoard = {
  id: string;
  name: string;
  tool: string;
  spec: BoardSpec;
  updatedAt?: string;
};

const KEY = "trytools-saved-boards-v1";
const MAX_BOARDS = 30;

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Boards saved for the puzzle-book builder. Browser-only, never uploaded. */
export function loadSavedBoards(): SavedBoard[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedBoard[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((board) => board && typeof board.tool === "string" && board.spec && typeof board.name === "string")
      .slice(0, MAX_BOARDS);
  } catch {
    return [];
  }
}

/** Saves a board, replacing an earlier save of the same tool and name. */
export function saveBoard(input: { name: string; tool: string; spec: BoardSpec }): SavedBoard[] {
  const name = input.name.trim() || "Game board";
  const existing = loadSavedBoards();
  const id = `${input.tool}-${slug(name) || "board"}`;
  const board: SavedBoard = {
    id,
    name,
    tool: input.tool,
    spec: input.spec,
    updatedAt: new Date().toISOString(),
  };
  const next = [
    board,
    ...existing.filter((item) => item.id !== id && !(item.tool === input.tool && item.name === name)),
  ].slice(0, MAX_BOARDS);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // A full storage quota should not break the studio.
  }
  return next;
}
