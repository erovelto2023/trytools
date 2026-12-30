import type { Tool } from "../tools";
import { cardGroupFor } from "../cardGroups";

export type CardCatalogEntry = Tool & { cardSlug: string };

const entry = (cardSlug: string, name: string, description: string, about: string, icon: string, keywords: string[]): CardCatalogEntry => ({
  slug: cardSlug,
  cardSlug,
  name,
  description,
  about,
  category: "Cards",
  cardGroup: cardGroupFor(cardSlug),
  icon,
  keywords,
});

/** Metadata for the card-generator family, spread into the tools catalogue. */
export const CARD_TOOLS: CardCatalogEntry[] = [
  entry(
    "creature-card-maker",
    "Creature Card Maker",
    "Build collectible creature cards with art, cost, attack, health and abilities.",
    "Write one creature per line with its attack, health and ability, and every card is laid out like a trading card: art window, cost gem, title band, ability box, rarity and card number. Choose an element for the whole set and print one copy of each or a full playset. Cards are poker size (2.5 × 3.5 in) and print several to a page with cut guides. Everything is generated in your browser — nothing is uploaded.",
    "Shapes",
    ["creature card", "trading card", "card game", "stat card", "collectible card", "printable game", "card maker"]
  ),
  entry(
    "playing-card-maker",
    "Playing Card Maker",
    "Generate a whole deck of playing cards with indices, pips and patterned backs.",
    "Pick a full 52-card deck, a 32-card piquet deck, euchre's 24 cards or hearts only, and add two jokers if you want them. Every card gets corner indices, suit pips arranged the way a real deck does, face-card panels and its own patterned back. The back sheets are mirrored, so printing fronts and backs double-sided lines up after a flip. Poker size (2.5 × 3.5 in) with cut guides on every sheet. Everything is generated in your browser — nothing is uploaded.",
    "Shuffle",
    ["playing cards", "deck of cards", "poker cards", "card deck maker", "printable playing cards", "jokers", "card back"]
  ),
  entry(
    "affirmation-card-maker",
    "Affirmation Card Maker",
    "Print centred affirmation cards with a reflection prompt and a small action.",
    "One affirmation per line becomes a 3 × 5 in card with the message set large in the middle, a themed reflection question and a small action at the foot. Affirmations shrink to fit rather than overflowing, so long lines stay on the card. Pick a mood for the set and number the cards if you like. Four cards print on a Letter sheet with cut guides. Everything is generated in your browser — nothing is uploaded.",
    "Quote",
    ["affirmation cards", "positive affirmations", "mindfulness cards", "quote cards", "inspiration deck", "printable cards"]
  ),
  entry(
    "tarot-card-maker",
    "Tarot Card Maker",
    "Create tall oracle cards with keywords and upright and reversed readings.",
    "Each line becomes a tarot-proportioned card (2.75 × 4.75 in) with a numeral, a name banner, optional keywords and two separate reading sections — upright and reversed. Numbering can be Roman or plain. The card is framed for shuffling, and the deck prints with matching patterned backs. Everything is generated in your browser — nothing is uploaded.",
    "Sparkles",
    ["tarot cards", "oracle deck", "oracle cards", "tarot maker", "divination cards", "printable tarot"]
  ),
  entry(
    "challenge-card-maker",
    "Challenge Card Maker",
    "Make party challenge cards with rules, time limits, points and difficulty pips.",
    "Write a challenge and its rule, choose a setting, and every card gets a title band, a rule block, difficulty pips and a scoring line with players, time and points. Cards are poker size and print several to a sheet with cut guides. Difficulty and setting can be changed for the whole deck in one place. Everything is generated in your browser — nothing is uploaded.",
    "Rows3",
    ["challenge cards", "party game", "dare cards", "family game", "classroom game", "printable game cards"]
  ),
  entry(
    "would-you-rather-card-maker",
    "Would You Rather Card Maker",
    "Print two-panel dilemma cards with a bold OR divider.",
    "Each dilemma is written as Option A | Option B and printed as two equal panels with a big OR between them, so nobody can miss the choice. Pick a tone, then shuffle the deck if you want a different order. Poker size (2.5 × 3.5 in), several to a page, with cut guides. Everything is generated in your browser — nothing is uploaded.",
    "ArrowLeftRight",
    ["would you rather", "dilemma cards", "conversation cards", "party game", "icebreaker cards", "printable game"]
  ),
  entry(
    "flashcard-maker",
    "Flashcard Maker",
    "Build two-sided study cards with terms on the front and answers on the back.",
    "Enter a term, its definition and an example, and the front stays deliberately spare while the back carries the definition and a worked example. Backs print as mirrored sheets, so duplex printing lines up. Choose a subject and number the cards. Quote size (3 × 5 in) with cut guides. Everything is generated in your browser — nothing is uploaded.",
    "Table",
    ["flashcards", "study cards", "revision cards", "two sided cards", "vocabulary cards", "printable flashcards"]
  ),
  entry(
    "memory-match-card-maker",
    "Memory Match Card Maker",
    "Make square matching-pair cards, duplicated and shuffled for a memory game.",
    "Choose how many pairs and the deck is built with every symbol exactly twice, shuffled with your seed so pairs are not next to each other. Add custom labels or print the pictures alone. Square cards (2.5 × 2.5 in) print six to a Letter sheet, with a patterned back so the symbols cannot show through. Everything is generated in your browser — nothing is uploaded.",
    "Blocks",
    ["memory game", "matching pairs", "memory cards", "concentration game", "kids game", "printable cards"]
  ),
  entry(
    "wedding-invitation-maker",
    "Wedding Invitation & Save-the-Date Maker",
    "Design print-ready wedding invitations and save-the-date cards in 5 × 7, 4 × 6 and square sizes.",
    "Type the couple's names, the date and the details, and the card is laid out like a classic wedding invitation with a fine double border, a small ornament and centred type. Choose a wedding invitation or a save-the-date card, then pick 5 × 7, 4 × 6 or 5 × 5 square. Add a matching back with a monogram if you want one. Switch to the Design tab for the font, colours, border and paper size, then download a print-ready PDF with cut marks. Everything is drawn in your browser — nothing is uploaded and no sign-in is needed.",
    "Mail",
    [
      "wedding invitation",
      "invitation maker",
      "save the date",
      "wedding invitation template",
      "printable invitation",
      "save the date card",
      "wedding stationery",
    ]
  ),
  entry(
    "recipe-card-maker",
    "Recipe Card Maker",
    "Print landscape recipe cards with ingredients and numbered method columns.",
    "Your ingredients and method become a 6 × 4 in landscape card with two columns: ingredients on the left and numbered steps on the right. Set servings and course, and the card scales the type to fit rather than spilling off the edge. Two cards print on a Letter sheet. Everything is generated in your browser — nothing is uploaded.",
    "ListOrdered",
    ["recipe cards", "recipe card template", "kitchen cards", "recipe box", "printable recipe", "cooking cards"]
  ),
];
