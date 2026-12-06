"use client";

import type { ComponentType } from "react";
import CardMaker from "./CardMaker";
import { CARD_TOOLS } from "@/lib/cards/catalog";

function makeCardTool(card: string): ComponentType {
  function CardTool() {
    return <CardMaker card={card} />;
  }
  return CardTool;
}

/** Registry entries for every card maker. */
export const cardRegistry: Record<string, ComponentType> = Object.fromEntries(
  CARD_TOOLS.map((tool) => [tool.slug, makeCardTool(tool.cardSlug)])
);
