export type CardGroup =
  | "Trading & Playing"
  | "Oracle & Reflection"
  | "Party & Challenge"
  | "Learning"
  | "Kitchen & Home"
  | "Weddings & Events";

export const CARD_GROUPS: { name: CardGroup; slug: string; description: string }[] = [
  {
    name: "Trading & Playing",
    slug: "trading-playing",
    description: "Creature stat cards and full playing-card decks with printed backs.",
  },
  {
    name: "Oracle & Reflection",
    slug: "oracle-reflection",
    description: "Tall tarot-style oracle cards and centred affirmation cards.",
  },
  {
    name: "Party & Challenge",
    slug: "party-challenge",
    description: "Dares with difficulty pips and two-panel would-you-rather dilemmas.",
  },
  {
    name: "Learning",
    slug: "learning",
    description: "Two-sided study flashcards and matching-pair memory cards.",
  },
  {
    name: "Kitchen & Home",
    slug: "kitchen-home",
    description: "Landscape recipe cards sized for a standard recipe box.",
  },
  {
    name: "Weddings & Events",
    slug: "weddings-events",
    description: "Print-ready wedding invitations, save-the-date cards, place cards, table numbers and welcome signs.",
  },
];

const GROUP_BY_SLUG: Record<string, CardGroup> = {
  "creature-card-maker": "Trading & Playing",
  "playing-card-maker": "Trading & Playing",
  "tarot-card-maker": "Oracle & Reflection",
  "affirmation-card-maker": "Oracle & Reflection",
  "challenge-card-maker": "Party & Challenge",
  "would-you-rather-card-maker": "Party & Challenge",
  "flashcard-maker": "Learning",
  "memory-match-card-maker": "Learning",
  "recipe-card-maker": "Kitchen & Home",
  "wedding-invitation-maker": "Weddings & Events",
  "place-card-maker": "Weddings & Events",
};

export function cardGroupFor(slug: string): CardGroup | undefined {
  return GROUP_BY_SLUG[slug];
}
