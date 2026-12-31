/**
 * The badge list and the rule for each badge. A rule reads only a player's
 * facts, so the server can check every badge in one pass and a test can prove
 * the rules without a database.
 */

export type BadgeId =
  | "day-one"
  | "explorer"
  | "toolbox"
  | "regular"
  | "devoted"
  | "unstoppable"
  | "first-win"
  | "card-shark"
  | "all-rounder"
  | "chess-first-win"
  | "chess-hard-win"
  | "chess-person-win"
  | "chess-club"
  | "checkers-win"
  | "battleship-win"
  | "daily-player"
  | "wordsmith"
  | "night-owl"
  | "photo"
  | "story"
  | "supporter"
  | "week-done";

export type BadgeGroup =
  | "Start"
  | "Streaks"
  | "Card games"
  | "Chess"
  | "Checkers"
  | "Battleship"
  | "Daily words"
  | "Profile"
  | "Community";

export type Badge = {
  id: BadgeId;
  name: string;
  /** What a player must do to earn it. Shown in the list. */
  how: string;
  /** A small picture. Emoji keeps the rules file usable on the server. */
  icon: string;
  group: BadgeGroup;
};

export const BADGES: Badge[] = [
  {
    id: "day-one",
    name: "Day one",
    how: "Use any tool while signed in.",
    icon: "🌱",
    group: "Start",
  },
  {
    id: "explorer",
    name: "Explorer",
    how: "Use 10 different tools.",
    icon: "🧭",
    group: "Start",
  },
  {
    id: "toolbox",
    name: "Full toolbox",
    how: "Use 25 different tools.",
    icon: "🧰",
    group: "Start",
  },
  {
    id: "regular",
    name: "Regular",
    how: "Come back 3 days in a row.",
    icon: "🔥",
    group: "Streaks",
  },
  {
    id: "devoted",
    name: "Devoted",
    how: "Come back 7 days in a row.",
    icon: "⚡",
    group: "Streaks",
  },
  {
    id: "unstoppable",
    name: "Unstoppable",
    how: "Come back 30 days in a row.",
    icon: "🏔️",
    group: "Streaks",
  },
  {
    id: "first-win",
    name: "First win",
    how: "Win one card deal.",
    icon: "🃏",
    group: "Card games",
  },
  {
    id: "card-shark",
    name: "Card shark",
    how: "Win 10 card deals.",
    icon: "🦈",
    group: "Card games",
  },
  {
    id: "all-rounder",
    name: "All-rounder",
    how: "Win a deal in all four card games.",
    icon: "🏅",
    group: "Card games",
  },
  {
    id: "chess-first-win",
    name: "Checkmate",
    how: "Win one chess game.",
    icon: "♟️",
    group: "Chess",
  },
  {
    id: "chess-hard-win",
    name: "Hard hitter",
    how: "Beat the chess computer on Hard.",
    icon: "🧠",
    group: "Chess",
  },
  {
    id: "chess-person-win",
    name: "Over the board",
    how: "Win one chess game against another person.",
    icon: "⚔️",
    group: "Chess",
  },
  {
    id: "chess-club",
    name: "Chess club",
    how: "Win 10 chess games.",
    icon: "🏆",
    group: "Chess",
  },
  {
    id: "checkers-win",
    name: "King me",
    how: "Win one checkers game against another person.",
    icon: "⭕",
    group: "Checkers",
  },
  {
    id: "battleship-win",
    name: "Sink the fleet",
    how: "Win one battleship game against another person.",
    icon: "🚢",
    group: "Battleship",
  },
  {
    id: "daily-player",
    name: "Daily player",
    how: "Finish a daily word round.",
    icon: "📅",
    group: "Daily words",
  },
  {
    id: "wordsmith",
    name: "Wordsmith",
    how: "Win 10 daily word rounds.",
    icon: "✍️",
    group: "Daily words",
  },
  {
    id: "night-owl",
    name: "Night owl",
    how: "Use a tool between midnight and 5 in the morning.",
    icon: "🦉",
    group: "Start",
  },
  {
    id: "photo",
    name: "Say cheese",
    how: "Add a profile photo.",
    icon: "📸",
    group: "Profile",
  },
  {
    id: "story",
    name: "A short story",
    how: "Write at least 40 characters about yourself.",
    icon: "📖",
    group: "Profile",
  },
  {
    id: "supporter",
    name: "Supporter",
    how: "Join a paid plan.",
    icon: "💎",
    group: "Profile",
  },
  {
    id: "week-done",
    name: "Week done",
    how: "Finish a weekly challenge on the community page.",
    icon: "🎯",
    group: "Community",
  },
];

/** The four card games that count for the all-rounder badge. */
export const CARD_GAME_KEYS = ["solitaire", "spider", "freecell", "pyramid"] as const;

/** Every game that keeps a record. Card game rules read the card keys only. */
export const GAME_KEYS = [
  ...CARD_GAME_KEYS,
  "chess",
  "checkers",
  "battleship",
  "connect4",
  "hustle",
  "2048",
] as const;

export type GameKey = (typeof GAME_KEYS)[number];

export function isGameKey(value: string): value is GameKey {
  return (GAME_KEYS as readonly string[]).includes(value);
}

export type BadgeFacts = {
  toolsUsed: number;
  daysUsed: number;
  currentStreak: number;
  bestStreak: number;
  cardWins: number;
  /** The card games with at least one win. */
  gamesWon: string[];
  /** Chess games won, at any level. */
  chessWins: number;
  /** Chess games won against the Hard computer. */
  chessHardWins: number;
  /** Chess games won against another person. */
  chessPeopleWins: number;
  /** Checkers games won against another person. */
  checkersWins: number;
  /** Battleship games won against another person. */
  battleshipWins: number;
  wordPlayed: number;
  wordWins: number;
  nightOwl: boolean;
  hasPhoto: boolean;
  hasBio: boolean;
  paid: boolean;
  /** Weekly community challenges finished, all time. */
  challengesFinished: number;
};

const rules: Record<BadgeId, (facts: BadgeFacts) => boolean> = {
  "day-one": (facts) => facts.toolsUsed >= 1 || facts.daysUsed >= 1,
  explorer: (facts) => facts.toolsUsed >= 10,
  toolbox: (facts) => facts.toolsUsed >= 25,
  regular: (facts) => Math.max(facts.currentStreak, facts.bestStreak) >= 3,
  devoted: (facts) => Math.max(facts.currentStreak, facts.bestStreak) >= 7,
  unstoppable: (facts) => Math.max(facts.currentStreak, facts.bestStreak) >= 30,
  "first-win": (facts) => facts.cardWins >= 1,
  "card-shark": (facts) => facts.cardWins >= 10,
  "all-rounder": (facts) => CARD_GAME_KEYS.every((game) => facts.gamesWon.includes(game)),
  "chess-first-win": (facts) => facts.chessWins >= 1,
  "chess-hard-win": (facts) => facts.chessHardWins >= 1,
  "chess-person-win": (facts) => facts.chessPeopleWins >= 1,
  "chess-club": (facts) => facts.chessWins >= 10,
  "checkers-win": (facts) => facts.checkersWins >= 1,
  "battleship-win": (facts) => facts.battleshipWins >= 1,
  "daily-player": (facts) => facts.wordPlayed >= 1,
  wordsmith: (facts) => facts.wordWins >= 10,
  "night-owl": (facts) => facts.nightOwl,
  photo: (facts) => facts.hasPhoto,
  story: (facts) => facts.hasBio,
  supporter: (facts) => facts.paid,
  "week-done": (facts) => facts.challengesFinished >= 1,
};

/** Every badge the facts earn, in list order. */
export function earnedBadges(facts: BadgeFacts): BadgeId[] {
  return BADGES.filter((badge) => rules[badge.id](facts)).map((badge) => badge.id);
}

export function badgeById(id: string): Badge | undefined {
  return BADGES.find((badge) => badge.id === id);
}

export function badgeName(id: string): string {
  return badgeById(id)?.name ?? "Badge";
}

/** The group headings in the order they are shown. */
export const BADGE_GROUPS: BadgeGroup[] = [
  "Start",
  "Streaks",
  "Card games",
  "Chess",
  "Daily words",
  "Profile",
  "Community",
];
