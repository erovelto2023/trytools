export type GameGroup = "Play now" | "Build a game";

export const GAME_GROUPS: { name: GameGroup; slug: string; description: string }[] = [
  {
    name: "Play now",
    slug: "play-now",
    description:
      "Card games, chess, arcade games and a daily word round. Every game saves in your browser, so you can stop and come back later.",
  },
  {
    name: "Build a game",
    slug: "build-a-game",
    description: "Make your own point-and-click adventure and share it as one playable file.",
  },
];
