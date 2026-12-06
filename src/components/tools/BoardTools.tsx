"use client";

import type { ComponentType } from "react";
import BoardMaker from "./BoardMaker";
import { BOARD_TOOLS } from "@/lib/boards/catalog";

function makeBoardTool(board: string): ComponentType {
  function BoardTool() {
    return <BoardMaker board={board} />;
  }
  return BoardTool;
}

/** Registry entries for every game-board maker. */
export const boardRegistry: Record<string, ComponentType> = Object.fromEntries(
  BOARD_TOOLS.map((tool) => [tool.slug, makeBoardTool(tool.boardSlug)])
);
