import type { CardSizeId, CardSpec, CardToolConfig } from "../types";
import { creatureCard } from "./creature";
import { playingCard } from "./playing";
import { affirmationCard } from "./affirmation";
import { tarotCard } from "./tarot";
import { challengeCard } from "./challenge";
import { duelCard } from "./duel";
import { flashCard } from "./flashcard";
import { memoryCard } from "./memory";
import { recipeCard } from "./recipe";
import { invitationCard } from "./invitation";

export const CARD_TOOL_CONFIGS: CardToolConfig[] = [
  creatureCard,
  playingCard,
  challengeCard,
  duelCard,
  affirmationCard,
  flashCard,
  tarotCard,
  memoryCard,
  recipeCard,
  invitationCard,
];

export function configForCard(cardSlug: string): CardToolConfig | undefined {
  return CARD_TOOL_CONFIGS.find((config) => config.slug === cardSlug);
}

/** The card size a tool prints at, honouring a size chosen in the option field. */
export function cardSizeFor(config: CardToolConfig, spec: CardSpec): CardSizeId {
  return config.sizeForOption?.[spec.option] ?? config.size;
}
