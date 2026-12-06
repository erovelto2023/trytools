import type { CardToolConfig } from "../types";
import { creatureCard } from "./creature";
import { playingCard } from "./playing";
import { affirmationCard } from "./affirmation";
import { tarotCard } from "./tarot";
import { challengeCard } from "./challenge";
import { duelCard } from "./duel";
import { flashCard } from "./flashcard";
import { memoryCard } from "./memory";
import { recipeCard } from "./recipe";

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
];

export function configForCard(cardSlug: string): CardToolConfig | undefined {
  return CARD_TOOL_CONFIGS.find((config) => config.slug === cardSlug);
}
