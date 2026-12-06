export type BoardGroup = "Classic & Family" | "Race & Adventure" | "Strategy Maps" | "Quiz & Challenge";

export const BOARD_GROUPS: { name: BoardGroup; slug: string; description: string }[] = [
  {
    name: "Classic & Family",
    slug: "classic-family",
    description: "Bingo cards, tic-tac-toe and chessboards, and a numbered snakes-and-ladders board.",
  },
  {
    name: "Race & Adventure",
    slug: "race-adventure",
    description: "A winding race track with events, and an illustrated route of locations and clues.",
  },
  {
    name: "Strategy Maps",
    slug: "strategy-maps",
    description: "Hex-grid territory maps with terrain tiles, resources and coordinates.",
  },
  {
    name: "Quiz & Challenge",
    slug: "quiz-challenge",
    description: "Category-and-points trivia boards and printable habit or challenge trackers.",
  },
];

const GROUP_BY_SLUG: Record<string, BoardGroup> = {
  "bingo-board-maker": "Classic & Family",
  "classic-board-maker": "Classic & Family",
  "snakes-ladders-board-maker": "Classic & Family",
  "race-track-board-maker": "Race & Adventure",
  "adventure-map-board-maker": "Race & Adventure",
  "hex-map-board-maker": "Strategy Maps",
  "trivia-board-maker": "Quiz & Challenge",
  "habit-tracker-board-maker": "Quiz & Challenge",
};

export function boardGroupFor(slug: string): BoardGroup | undefined {
  return GROUP_BY_SLUG[slug];
}
