import { cardNumber, cleanTitle } from "../sheet";
import type { CardFace, CardToolConfig, CardStat } from "../types";

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS: { id: "hearts" | "diamonds" | "clubs" | "spades"; label: string; color: string }[] = [
  { id: "spades", label: "Spades", color: "black" },
  { id: "hearts", label: "Hearts", color: "red" },
  { id: "clubs", label: "Clubs", color: "black" },
  { id: "diamonds", label: "Diamonds", color: "red" },
];

const DECKS: Record<string, { label: string; ranks: string[]; suits: string[] }> = {
  full: { label: "Full 52-card deck", ranks: RANKS, suits: ["spades", "hearts", "clubs", "diamonds"] },
  euchre: { label: "Euchre deck (24 cards)", ranks: ["9", "10", "J", "Q", "K", "A"], suits: ["spades", "hearts", "clubs", "diamonds"] },
  hearts: { label: "Hearts only (13 cards)", ranks: RANKS, suits: ["hearts"] },
  piquet: { label: "Piquet deck (32 cards)", ranks: ["7", "8", "9", "10", "J", "Q", "K", "A"], suits: ["spades", "hearts", "clubs", "diamonds"] },
};

export const playingCard: CardToolConfig = {
  slug: "playing-card-maker",
  tagline: "A whole deck of playing cards with suits, indices and patterned backs.",
  instructions:
    "Pick the deck size, then print the fronts and the mirrored backs on the same sheets. Corner indices and pips are drawn to scale for poker-size cards.",
  fields: [
    {
      key: "option",
      label: "Deck",
      options: [
        { value: "full", label: "Full 52-card deck" },
        { value: "piquet", label: "Piquet (32 cards)" },
        { value: "euchre", label: "Euchre (24 cards)" },
        { value: "hearts", label: "Hearts only (13 cards)" },
      ],
    },
    { key: "flag", label: "Add two jokers" },
    { key: "text", label: "Back label", placeholder: "Printed in the middle of each back", hint: "Leave blank to use the deck title." },
  ],
  defaults: {
    title: "Playing Cards",
    subtitle: "Standard deck",
    option: "full",
    flag: true,
    text: "TryTools",
  },
  examples: [
    { label: "Full deck with jokers", spec: { title: "Playing Cards", subtitle: "Standard deck", option: "full", flag: true } },
    { label: "Euchre night", spec: { title: "Euchre Night", subtitle: "24-card deck", option: "euchre", flag: false, text: "Euchre" } },
    { label: "Piquet", spec: { title: "Piquet", subtitle: "32-card deck", option: "piquet", flag: false, text: "Piquet" } },
  ],
  size: "poker",
  build: (spec) => {
    const config = DECKS[spec.option] ?? DECKS.full;
    const faces: CardFace[] = [];
    config.suits.forEach((suit) => {
      config.ranks.forEach((rank) => {
        const details = SUITS.find((entry) => entry.id === suit)!;
        faces.push({
          style: "playing",
          title: `${rank} of ${details.label}`,
          eyebrow: details.label,
          suit: details.id,
          rank,
          footerRight: cardNumber(faces.length, 52),
        });
      });
    });
    if (spec.flag) {
      ["JOKER", "JOKER"].forEach((rank, index) => {
        faces.push({
          style: "playing",
          title: index === 0 ? "Joker (red)" : "Joker (black)",
          eyebrow: "Joker",
          suit: index === 0 ? "hearts" : "spades",
          rank,
          footerRight: "Joker",
        });
      });
    }
    const label = cleanTitle(spec.text, spec.title || "TryTools");
    const backs: CardFace[] = faces.map((face) => ({
      style: "playingBack",
      title: label,
      suit: face.suit,
      rank: face.rank,
    }));
    const stats: CardStat[] = [
      { label: "Cards", value: String(faces.length) },
      { label: "Decks", value: config.label.split(" (")[0] },
      { label: "Size", value: '2.5" × 3.5"' },
    ];
    return {
      deck: { title: cleanTitle(spec.title, "Playing Cards"), subtitle: spec.subtitle, faces, backs },
      stats,
      note: "Use the Backs toggle before printing: the back sheet is mirrored so it lines up after a long-edge flip.",
    };
  },
};
