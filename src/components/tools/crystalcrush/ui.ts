/** Small UI helpers shared by the Crystal Crush screens. */

import {
  Bomb,
  Hammer,
  MoveHorizontal,
  MoveVertical,
  PlusCircle,
  Shuffle,
  Sparkles,
  Timer,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { COLS, ROWS, crystalDef, type BoosterId } from "@/lib/crystalcrush/content";
import type { GameState, LevelDef } from "@/lib/crystalcrush/types";

export const BOOSTER_ICONS: Record<BoosterId, LucideIcon> = {
  hammer: Hammer,
  row: MoveHorizontal,
  column: MoveVertical,
  bomb: Bomb,
  rainbow: Wand2,
  collector: Sparkles,
  shuffle: Shuffle,
  moves: PlusCircle,
  time: Timer,
};

export const BOOSTER_SHORT: Record<BoosterId, string> = {
  hammer: "Hammer",
  row: "Row",
  column: "Column",
  bomb: "Bomb",
  rainbow: "Rainbow",
  collector: "Collector",
  shuffle: "Shuffle",
  moves: "+5 Moves",
  time: "Freeze",
};

export const fmt = (n: number): string => Math.max(0, Math.floor(n)).toLocaleString("en-US");

/** Name of what sits in one cell, for screen readers. */
function cellName(g: GameState, idx: number): string {
  const cell = g.board[idx];
  if (!cell) return "empty";
  if (cell.blocker) return "a blocker";
  if (cell.color < 0) return "empty";
  return crystalDef(cell.color).name;
}

/** One short sentence about the keyboard cursor and the selected crystal. */
export function cursorText(g: GameState, cursor: number, selected: number | null): string {
  const row = Math.floor(cursor / COLS) + 1;
  const col = (cursor % COLS) + 1;
  let text = `Row ${row}, column ${col}: ${cellName(g, cursor)}.`;
  if (selected !== null) {
    text += ` Selected row ${Math.floor(selected / COLS) + 1}, column ${(selected % COLS) + 1}: ${cellName(g, selected)}.`;
  }
  return text;
}

/** The whole board as words, row by row. */
export function describeBoard(g: GameState): string {
  const rows: string[] = [];
  for (let r = 0; r < ROWS; r += 1) {
    const names: string[] = [];
    for (let c = 0; c < COLS; c += 1) {
      const cell = g.board[r * COLS + c];
      names.push(cell.blocker ? "blocked" : cell.color < 0 ? "empty" : crystalDef(cell.color).name);
    }
    rows.push(`Row ${r + 1}: ${names.join(", ")}.`);
  }
  return rows.join(" ");
}

/** Goal of a campaign level as one short line, for the map preview. */
export function levelGoalText(def: LevelDef): string {
  const o = def.objective;
  if (o.type === "score") return `Score ${fmt(o.target)} points`;
  if (o.type === "collect") {
    return `Clear ${o.items.map((item) => `${item.count} ${crystalDef(item.color).name}`).join(" and ")}`;
  }
  if (o.type === "obstacles") return `Destroy ${o.count} obstacles`;
  if (o.type === "treasure") return `Open ${o.count} treasure chests`;
  if (o.type === "rescue") return `Free ${o.count} trapped crystals`;
  return `Defeat ${o.name}`;
}

export function levelLimitText(def: LevelDef): string {
  return def.seconds > 0 ? `${def.seconds} seconds` : `${def.moves} moves`;
}
