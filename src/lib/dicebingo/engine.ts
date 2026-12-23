/**
 * Dice Bingo rules. The same code runs in the browser for pass-and-play and on
 * the server for online rooms, so a move can never mean two different things.
 *
 * A card has 24 numbered spaces and one FREE centre. Each card holds 24
 * different numbers from 1 to 66, so no number appears twice on one card.
 * You always roll two six-sided dice. You can play a face on its own, or join the two faces into
 * a two-digit number in either order: a 1 and a 6 let you play 1, 6, 16 or
 * 61. You mark one space per roll. When the dice make no unmarked space on
 * your card, you can re-roll. Each player gets 3 re-rolls per game. With no
 * re-rolls left, you pass the turn.
 */

export const FREE_CELL = 12;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const MAX_REROLLS = 3;
export const MAX_MATCH_WINS = 3;

export const AVATARS = ["🦊", "🐼", "🦁", "🐸", "🐙", "🦄", "🐯", "🐨"] as const;
export const AVATAR_COLORS = [
  "#fb923c",
  "#38bdf8",
  "#facc15",
  "#34d399",
  "#f472b6",
  "#a78bfa",
  "#f87171",
  "#2dd4bf",
] as const;

/* "match" is the Best of 3 bingo: four corners, a row, a column or a diagonal. */
export type BingoPattern = "line" | "x" | "corners" | "full" | "match";
export type TurnTimer = 0 | 15 | 30 | 60;
export type TournamentRounds = 3 | 5 | 7;
export const TOURNAMENT_ROUND_OPTIONS: TournamentRounds[] = [3, 5, 7];
export type GameType = "classic" | "advanced";
export type RoomStatus = "lobby" | "playing" | "finished";
export type TurnPhase = "roll" | "reroll" | "mark";

export type DiceBingoSettings = {
  maxPlayers: number;
  pattern: BingoPattern;
  turnTimer: TurnTimer;
  bonusRolls: boolean;
  powerUps: boolean;
  randomCards: boolean;
  gameType: GameType;
  /** Best of 3: first to 3 bingos wins the match, and cards stay the same. */
  bestOf: boolean;
  /** Tournament: play a set number of rounds. Each round win earns one point. */
  tournament: boolean;
  /** Rounds in one tournament: 3, 5 or 7. */
  tournamentRounds: TournamentRounds;
};

export type PowerUps = {
  wild: number;
};

export type DiceBingoPlayer = {
  id: string;
  name: string;
  avatar: number;
  isHost: boolean;
  ready: boolean;
  /** 25 cells. 0 is the FREE centre. Other cells hold 24 different numbers from 1 to 66. */
  card: number[];
  /** Numbered cells already marked. The FREE centre is never listed. */
  marked: number[];
  /** Re-rolls left for this player in this game. */
  rerolls: number;
  /** Bingos won in the current Best of 3 match. */
  wins: number;
  /** Tournament points: one for each round won. */
  points: number;
  powerUps: PowerUps;
  /** True for a computer player in a solo game. */
  computer?: boolean;
  /** Studio-cast character id for a computer player, or "". */
  characterId?: string;
};

export type DiceBingoLogEntry = {
  id: number;
  text: string;
  at: number;
};

export type RoundHistoryEntry = {
  round: number;
  winnerName: string;
  result: string;
  at: number;
};

export type DiceBingoState = {
  /** Raised on every change, so the server can refuse a stale write. */
  version: number;
  round: number;
  /** Round number inside the current tournament, from 1 to the round limit. */
  tournamentRound: number;
  status: RoomStatus;
  hostId: string;
  settings: DiceBingoSettings;
  players: DiceBingoPlayer[];
  turnIndex: number;
  phase: TurnPhase;
  dice: number[];
  /** True when the active player keeps the turn after this roll. */
  bonusRoll: boolean;
  turnStartedAt: number;
  roundStartedAt: number;
  winnerId: string;
  winningCells: number[];
  winningPattern: string;
  result: string;
  rematchVotes: string[];
  log: DiceBingoLogEntry[];
  logSeq: number;
  roundHistory: RoundHistoryEntry[];
};

export type DiceBingoAction =
  | { type: "ready"; ready: boolean }
  | { type: "avatar"; avatar: number }
  | { type: "settings"; settings: Partial<DiceBingoSettings> }
  | { type: "kick"; playerId: string }
  | { type: "start" }
  | { type: "roll" }
  | { type: "reroll" }
  | { type: "pass" }
  | { type: "mark"; cell: number }
  | { type: "wild"; cell: number }
  | { type: "rematchVote" }
  | { type: "backToLobby" };

export type ActionResult = { ok: true; state: DiceBingoState } | { ok: false; error: string };

export type DiceBingoPlayerSummary = {
  id: string;
  name: string;
  avatar: number;
  isHost: boolean;
  ready: boolean;
  markedCount: number;
  rerolls: number;
  wins: number;
  /** Tournament points so far. */
  points: number;
  /** The dice style this player chose, when it is known. */
  dice?: string;
  /** A badge title from the player's account, when they have one. */
  title?: string;
  isWinner: boolean;
  computer?: boolean;
  characterId?: string;
};

export type DiceBingoRoomView = {
  code: string;
  version: number;
  round: number;
  status: RoomStatus;
  hostId: string;
  settings: DiceBingoSettings;
  players: DiceBingoPlayerSummary[];
  you: {
    id: string;
    name: string;
    avatar: number;
    isHost: boolean;
    ready: boolean;
    card: number[];
    marked: number[];
    rerolls: number;
    powerUps: PowerUps;
    rematchVoted: boolean;
  } | null;
  activePlayerId: string;
  activePlayerName: string;
  turnIndex: number;
  phase: TurnPhase;
  dice: number[];
  available: number[];
  bonusRoll: boolean;
  turnStartedAt: number;
  winnerId: string;
  winnerName: string;
  winningCells: number[];
  winningPattern: string;
  winningCard: number[] | null;
  winningMarked: number[];
  result: string;
  rematchCount: number;
  log: DiceBingoLogEntry[];
  roundHistory: RoundHistoryEntry[];
  /** Round number inside the current tournament, or 0 outside one. */
  tournamentRound: number;
  serverNow: number;
};

export const PATTERN_OPTIONS: { id: BingoPattern; name: string; note: string }[] = [
  { id: "line", name: "Line", note: "Any row, column or diagonal." },
  { id: "x", name: "X pattern", note: "Both diagonals at once." },
  { id: "corners", name: "Four corners", note: "All four corner spaces." },
  { id: "full", name: "Full house", note: "All 24 numbered spaces." },
];

export const TIMER_OPTIONS: { value: TurnTimer; label: string }[] = [
  { value: 0, label: "No limit" },
  { value: 15, label: "15 seconds" },
  { value: 30, label: "30 seconds" },
  { value: 60, label: "60 seconds" },
];

export const PLAYER_COUNT_OPTIONS = [2, 3, 4, 5, 6, 7, 8] as const;

export const GAME_TYPE_OPTIONS: { id: GameType; name: string; note: string }[] = [
  { id: "classic", name: "Classic", note: "Standard rolls and bonus rolls." },
  { id: "advanced", name: "Advanced", note: "Unlocks one Wild Card per player." },
];

export const DEFAULT_SETTINGS: DiceBingoSettings = {
  maxPlayers: 4,
  pattern: "line",
  turnTimer: 0,
  bonusRolls: true,
  powerUps: false,
  randomCards: true,
  gameType: "classic",
  bestOf: false,
  tournament: false,
  tournamentRounds: 3,
};

/* ------------------------------------------------------------------ */
/* Dice styles and unlocks                                             */
/* ------------------------------------------------------------------ */

/** Wins needed to unlock each new set of dice. */
export const WINS_PER_DICE_SET = 5;
/** Two dice styles are free at the start. */
export const STARTER_DICE = 2;

export type DiceStyle = {
  id: string;
  name: string;
  /** Set number: 0 is free, set n needs n * 5 wins. */
  set: number;
  /** Background of the first and second die. */
  a: string;
  b: string;
  /** Colour of the pips. */
  pip: string;
};

export const DICE_STYLES: DiceStyle[] = [
  { id: "classic", name: "Classic", set: 0, a: "linear-gradient(145deg, #fda4af 0%, #fb7185 35%, #e11d48 100%)", b: "linear-gradient(145deg, #fde68a 0%, #fbbf24 38%, #f97316 100%)", pip: "#fff7ed" },
  { id: "midnight", name: "Midnight", set: 0, a: "linear-gradient(145deg, #6366f1 0%, #4338ca 45%, #1e1b4b 100%)", b: "linear-gradient(145deg, #a78bfa 0%, #7c3aed 45%, #3b0764 100%)", pip: "#eef2ff" },
  { id: "emerald", name: "Emerald", set: 1, a: "linear-gradient(145deg, #6ee7b7 0%, #10b981 45%, #065f46 100%)", b: "linear-gradient(145deg, #a7f3d0 0%, #34d399 45%, #047857 100%)", pip: "#ecfdf5" },
  { id: "sunset", name: "Sunset", set: 1, a: "linear-gradient(145deg, #fca5a5 0%, #f43f5e 45%, #9f1239 100%)", b: "linear-gradient(145deg, #fdba74 0%, #fb923c 45%, #9a3412 100%)", pip: "#fff7ed" },
  { id: "ocean", name: "Ocean", set: 2, a: "linear-gradient(145deg, #67e8f9 0%, #06b6d4 45%, #155e75 100%)", b: "linear-gradient(145deg, #7dd3fc 0%, #0ea5e9 45%, #075985 100%)", pip: "#f0f9ff" },
  { id: "cherry", name: "Cherry", set: 2, a: "linear-gradient(145deg, #fda4af 0%, #e11d48 45%, #7f1d1d 100%)", b: "linear-gradient(145deg, #fecdd3 0%, #fb7185 45%, #be123c 100%)", pip: "#fff1f2" },
  { id: "royal", name: "Royal", set: 3, a: "linear-gradient(145deg, #c4b5fd 0%, #8b5cf6 45%, #4c1d95 100%)", b: "linear-gradient(145deg, #f0abfc 0%, #d946ef 45%, #701a75 100%)", pip: "#faf5ff" },
  { id: "mint", name: "Mint", set: 3, a: "linear-gradient(145deg, #bbf7d0 0%, #4ade80 45%, #166534 100%)", b: "linear-gradient(145deg, #ccfbf1 0%, #2dd4bf 45%, #115e59 100%)", pip: "#f0fdf4" },
  { id: "bubblegum", name: "Bubblegum", set: 4, a: "linear-gradient(145deg, #fbcfe8 0%, #f472b6 45%, #be185d 100%)", b: "linear-gradient(145deg, #f5d0fe 0%, #e879f9 45%, #a21caf 100%)", pip: "#fff1f2" },
  { id: "glacier", name: "Glacier", set: 4, a: "linear-gradient(145deg, #e0f2fe 0%, #7dd3fc 45%, #0369a1 100%)", b: "linear-gradient(145deg, #cffafe 0%, #67e8f9 45%, #0e7490 100%)", pip: "#082f49" },
  { id: "lava", name: "Lava", set: 5, a: "linear-gradient(145deg, #fde047 0%, #f97316 45%, #b91c1c 100%)", b: "linear-gradient(145deg, #fca5a5 0%, #ef4444 45%, #450a0a 100%)", pip: "#fff7ed" },
  { id: "forest", name: "Forest", set: 5, a: "linear-gradient(145deg, #bef264 0%, #65a30d 45%, #365314 100%)", b: "linear-gradient(145deg, #86efac 0%, #16a34a 45%, #14532d 100%)", pip: "#f7fee7" },
  { id: "gold", name: "Gold Rush", set: 6, a: "linear-gradient(145deg, #fef08a 0%, #facc15 45%, #a16207 100%)", b: "linear-gradient(145deg, #fde68a 0%, #eab308 45%, #854d0e 100%)", pip: "#422006" },
  { id: "silver", name: "Silver", set: 6, a: "linear-gradient(145deg, #f8fafc 0%, #cbd5e1 45%, #64748b 100%)", b: "linear-gradient(145deg, #e2e8f0 0%, #94a3b8 45%, #475569 100%)", pip: "#1e293b" },
  { id: "galaxy", name: "Galaxy", set: 7, a: "linear-gradient(145deg, #818cf8 0%, #4f46e5 45%, #172554 100%)", b: "linear-gradient(145deg, #f0abfc 0%, #a21caf 45%, #1e1b4b 100%)", pip: "#fdf4ff" },
  { id: "rainbow", name: "Rainbow", set: 7, a: "linear-gradient(135deg, #f87171 0%, #fbbf24 25%, #34d399 50%, #38bdf8 75%, #a78bfa 100%)", b: "linear-gradient(135deg, #a78bfa 0%, #38bdf8 25%, #34d399 50%, #fbbf24 75%, #f87171 100%)", pip: "#ffffff" },
  { id: "neon", name: "Neon", set: 8, a: "linear-gradient(145deg, #d9f99d 0%, #84cc16 40%, #1a2e05 100%)", b: "linear-gradient(145deg, #a5f3fc 0%, #22d3ee 40%, #083344 100%)", pip: "#f7fee7" },
  { id: "thunder", name: "Thunder", set: 8, a: "linear-gradient(145deg, #fde047 0%, #eab308 40%, #1e293b 100%)", b: "linear-gradient(145deg, #cbd5e1 0%, #64748b 40%, #0f172a 100%)", pip: "#fefce8" },
  { id: "sapphire", name: "Sapphire", set: 9, a: "linear-gradient(145deg, #93c5fd 0%, #2563eb 45%, #1e3a8a 100%)", b: "linear-gradient(145deg, #a5b4fc 0%, #6366f1 45%, #312e81 100%)", pip: "#eff6ff" },
  { id: "firestorm", name: "Firestorm", set: 9, a: "linear-gradient(145deg, #fb923c 0%, #ea580c 40%, #7c2d12 100%)", b: "linear-gradient(145deg, #fde047 0%, #f59e0b 40%, #b45309 100%)", pip: "#fff7ed" },
];

/** How many dice styles the wins have unlocked: 2 at the start, then 2 every 5 wins. */
export function unlockedDiceCount(wins: number): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(wins) ? wins : 0));
  const sets = Math.min(10, Math.floor(safe / WINS_PER_DICE_SET));
  return Math.min(DICE_STYLES.length, STARTER_DICE + sets * 2);
}

/** Wins needed before a dice style unlocks. */
export function diceUnlockWins(style: DiceStyle): number {
  return style.set * WINS_PER_DICE_SET;
}

/** A dice style by id, or the Classic dice when the id is not known. */
export function diceStyle(id: unknown): DiceStyle {
  return DICE_STYLES.find((item) => item.id === id) ?? DICE_STYLES[0];
}

/** True when the id names a dice style that the wins have unlocked. */
export function diceUnlocked(id: unknown, wins: number): boolean {
  return DICE_STYLES.slice(0, unlockedDiceCount(wins)).some((item) => item.id === id);
}

/** A dice style id that is unlocked at this win count, or Classic when it is not. */
export function cleanDiceChoice(id: unknown, wins: number): string {
  return diceUnlocked(id, wins) ? String(id) : DICE_STYLES[0].id;
}

/* ------------------------------------------------------------------ */
/* Card themes and unlocks                                             */
/* ------------------------------------------------------------------ */

export type CardTheme = {
  id: string;
  name: string;
  /** Set number: 0 is free, set n needs n * 5 wins. */
  set: number;
  /** Card background: gradients that make the look of the board. */
  board: string;
  /** Soft glow colour around the card. */
  glow: string;
  /** Unmarked cell background and number colour. */
  cell: string;
  cellText: string;
};

export const CARD_THEMES: CardTheme[] = [
  {
    id: "classic",
    name: "Classic",
    set: 0,
    board: "linear-gradient(135deg, #342078 0%, #1c114f 55%, #2b186a 100%)",
    glow: "rgba(139,92,246,0.35)",
    cell: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(224,231,255,0.93) 100%)",
    cellText: "#1e1b4b",
  },
  {
    id: "neon",
    name: "Neon",
    set: 0,
    board:
      "radial-gradient(circle at 12% 8%, rgba(236,72,153,0.42) 0, transparent 38%), radial-gradient(circle at 90% 92%, rgba(34,211,238,0.4) 0, transparent 40%), linear-gradient(160deg, #16072f 0%, #1f0a48 55%, #07102c 100%)",
    glow: "rgba(236,72,153,0.4)",
    cell: "linear-gradient(180deg, #2a105f 0%, #170a3a 100%)",
    cellText: "#f0abfc",
  },
  {
    id: "beach",
    name: "Beach",
    set: 1,
    board:
      "radial-gradient(circle at 82% 12%, rgba(253,224,71,0.55) 0, transparent 28%), linear-gradient(160deg, #0e7490 0%, #0891b2 42%, #f59e0b 78%, #fb7185 100%)",
    glow: "rgba(56,189,248,0.35)",
    cell: "linear-gradient(180deg, #fff7ed 0%, #fed7aa 100%)",
    cellText: "#7c2d12",
  },
  {
    id: "space",
    name: "Space",
    set: 1,
    board:
      "radial-gradient(circle at 20% 25%, rgba(255,255,255,0.85) 0 1px, transparent 2px), radial-gradient(circle at 70% 15%, rgba(255,255,255,0.7) 0 1px, transparent 2px), radial-gradient(circle at 45% 65%, rgba(255,255,255,0.6) 0 1px, transparent 2px), radial-gradient(circle at 86% 78%, rgba(165,180,252,0.85) 0 1.5px, transparent 2.5px), radial-gradient(circle at 30% 88%, rgba(255,255,255,0.6) 0 1px, transparent 2px), linear-gradient(160deg, #0b1030 0%, #1e1b4b 50%, #312e81 100%)",
    glow: "rgba(99,102,241,0.4)",
    cell: "linear-gradient(180deg, #27306b 0%, #141a45 100%)",
    cellText: "#e0e7ff",
  },
  {
    id: "candy",
    name: "Candy",
    set: 2,
    board:
      "radial-gradient(circle at 15% 12%, rgba(255,255,255,0.3) 0, transparent 30%), linear-gradient(160deg, #be185d 0%, #db2777 45%, #a21caf 100%)",
    glow: "rgba(244,114,182,0.4)",
    cell: "linear-gradient(180deg, #fff1f2 0%, #fbcfe8 100%)",
    cellText: "#831843",
  },
  {
    id: "arcade",
    name: "Arcade",
    set: 2,
    board:
      "repeating-linear-gradient(0deg, rgba(74,222,128,0.12) 0 2px, transparent 2px 14px), linear-gradient(160deg, #052e16 0%, #0a1f12 55%, #020617 100%)",
    glow: "rgba(74,222,128,0.35)",
    cell: "linear-gradient(180deg, #14532d 0%, #052e16 100%)",
    cellText: "#bbf7d0",
  },
  {
    id: "ocean",
    name: "Ocean",
    set: 3,
    board:
      "radial-gradient(circle at 80% 10%, rgba(125,211,252,0.35) 0, transparent 35%), linear-gradient(160deg, #0c4a6e 0%, #075985 50%, #1e3a8a 100%)",
    glow: "rgba(56,189,248,0.35)",
    cell: "linear-gradient(180deg, #e0f2fe 0%, #bae6fd 100%)",
    cellText: "#0c4a6e",
  },
  {
    id: "sunset",
    name: "Sunset",
    set: 3,
    board:
      "radial-gradient(circle at 50% 100%, rgba(251,191,36,0.5) 0, transparent 45%), linear-gradient(160deg, #3b0764 0%, #9d174d 55%, #c2410c 100%)",
    glow: "rgba(251,113,133,0.4)",
    cell: "linear-gradient(180deg, #fff7ed 0%, #fed7aa 100%)",
    cellText: "#7c2d12",
  },
  {
    id: "forest",
    name: "Forest",
    set: 4,
    board:
      "radial-gradient(circle at 20% 15%, rgba(190,242,100,0.25) 0, transparent 35%), linear-gradient(160deg, #14532d 0%, #166534 50%, #1a2e05 100%)",
    glow: "rgba(74,222,128,0.3)",
    cell: "linear-gradient(180deg, #f7fee7 0%, #d9f99d 100%)",
    cellText: "#365314",
  },
  {
    id: "royal",
    name: "Royal",
    set: 4,
    board:
      "radial-gradient(circle at 85% 10%, rgba(250,204,21,0.28) 0, transparent 32%), linear-gradient(160deg, #2e1065 0%, #4c1d95 55%, #1e1b4b 100%)",
    glow: "rgba(250,204,21,0.3)",
    cell: "linear-gradient(180deg, #fefce8 0%, #fde68a 100%)",
    cellText: "#422006",
  },
  {
    id: "galaxy",
    name: "Galaxy",
    set: 5,
    board:
      "radial-gradient(circle at 25% 20%, rgba(244,114,182,0.4) 0, transparent 35%), radial-gradient(circle at 78% 80%, rgba(56,189,248,0.4) 0, transparent 38%), linear-gradient(160deg, #1e1b4b 0%, #4c1d95 50%, #0f172a 100%)",
    glow: "rgba(168,85,247,0.45)",
    cell: "linear-gradient(180deg, #f5d0fe 0%, #c4b5fd 100%)",
    cellText: "#3b0764",
  },
  {
    id: "gold",
    name: "Gold",
    set: 5,
    board:
      "radial-gradient(circle at 50% 0%, rgba(254,240,138,0.35) 0, transparent 40%), linear-gradient(160deg, #1c1917 0%, #292524 55%, #422006 100%)",
    glow: "rgba(250,204,21,0.35)",
    cell: "linear-gradient(180deg, #fef9c3 0%, #facc15 100%)",
    cellText: "#422006",
  },
];

/** How many card themes the wins have unlocked: 2 at the start, then 2 every 5 wins. */
export function unlockedThemeCount(wins: number): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(wins) ? wins : 0));
  const sets = Math.min(5, Math.floor(safe / WINS_PER_DICE_SET));
  return Math.min(CARD_THEMES.length, STARTER_DICE + sets * 2);
}

/** Wins needed before a card theme unlocks. */
export function themeUnlockWins(theme: CardTheme): number {
  return theme.set * WINS_PER_DICE_SET;
}

/** A card theme by id, or the Classic theme when the id is not known. */
export function cardTheme(id: unknown): CardTheme {
  return CARD_THEMES.find((item) => item.id === id) ?? CARD_THEMES[0];
}

/** True when the id names a card theme that the wins have unlocked. */
export function themeUnlocked(id: unknown, wins: number): boolean {
  return CARD_THEMES.slice(0, unlockedThemeCount(wins)).some((item) => item.id === id);
}

/** A card theme id that is unlocked at this win count, or Classic when it is not. */
export function cleanThemeChoice(id: unknown, wins: number): string {
  return themeUnlocked(id, wins) ? String(id) : CARD_THEMES[0].id;
}

/** The games won and the chosen dice style saved for a player. */
export type DiceProgress = {
  wins: number;
  dice: string;
  /** The chosen card theme id. */
  theme: string;
  /** Wins in online rooms, including matches and tournaments. */
  onlineWins: number;
  /** Best of 3 matches won, online or on one device. */
  matchWins: number;
  /** Tournaments won, online or on one device. */
  tournamentWins: number;
  /** The date key (YYYY-MM-DD) of the last daily challenge try, or "". */
  dailyPlayed: string;
  /** The date key of the last daily challenge win, or "". */
  dailyWon: string;
  /** Days won in a row in the daily challenge. */
  dailyRun: number;
  /** Achievement ids earned by these totals. */
  achievements: string[];
};

/** Where a win came from. Each kind adds one win to the total. */
export type DiceWinKind =
  | "local"
  | "online"
  | "local-match"
  | "online-match"
  | "local-tournament"
  | "online-tournament";

/* The extra counters that each kind of win adds. */
const WIN_ADD: Record<DiceWinKind, { online?: true; match?: true; tournament?: true }> = {
  local: {},
  online: { online: true },
  "local-match": { match: true },
  "online-match": { online: true, match: true },
  "local-tournament": { tournament: true },
  "online-tournament": { online: true, tournament: true },
};

export const DICE_WIN_KINDS = Object.keys(WIN_ADD) as DiceWinKind[];

export function isDiceWinKind(value: unknown): value is DiceWinKind {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(WIN_ADD, value);
}

/** The extra counters that one win of this kind adds. */
export function winIncrements(
  kind: DiceWinKind
): { onlineWins?: 1; matchWins?: 1; tournamentWins?: 1 } {
  const add = WIN_ADD[kind] ?? {};
  return {
    ...(add.online ? { onlineWins: 1 as const } : {}),
    ...(add.match ? { matchWins: 1 as const } : {}),
    ...(add.tournament ? { tournamentWins: 1 as const } : {}),
  };
}

export type DiceAchievement = {
  id: string;
  name: string;
  note: string;
  goal: number;
  /** The number this achievement tracks at the given progress. */
  value: (progress: DiceProgress) => number;
};

export const DICE_ACHIEVEMENTS: DiceAchievement[] = [
  { id: "first-win", name: "First bingo", note: "Win your first game.", goal: 1, value: (p) => p.wins },
  { id: "warming-up", name: "Warming up", note: "Win 5 games.", goal: 5, value: (p) => p.wins },
  { id: "dice-shelf", name: "Dice shelf", note: "Unlock 10 dice styles.", goal: 10, value: (p) => unlockedDiceCount(p.wins) },
  { id: "dice-all", name: "All 20 dice", note: "Unlock all 20 dice styles.", goal: 20, value: (p) => unlockedDiceCount(p.wins) },
  { id: "veteran", name: "Dice veteran", note: "Win 25 games.", goal: 25, value: (p) => p.wins },
  { id: "room-winner", name: "Room winner", note: "Win a game in an online room.", goal: 1, value: (p) => p.onlineWins },
  { id: "room-regular", name: "Room regular", note: "Win 5 games in online rooms.", goal: 5, value: (p) => p.onlineWins },
  { id: "match-winner", name: "Match winner", note: "Win a Best of 3 match.", goal: 1, value: (p) => p.matchWins },
  { id: "match-expert", name: "Match expert", note: "Win 3 Best of 3 matches.", goal: 3, value: (p) => p.matchWins },
  { id: "champion", name: "Tournament champion", note: "Win a tournament.", goal: 1, value: (p) => p.tournamentWins },
  { id: "dice-legend", name: "Dice legend", note: "Win 3 tournaments.", goal: 3, value: (p) => p.tournamentWins },
];

export function achievementById(id: string): DiceAchievement | null {
  return DICE_ACHIEVEMENTS.find((item) => item.id === id) ?? null;
}

/** The achievement ids earned by these totals. */
export function earnedAchievements(progress: DiceProgress): string[] {
  return DICE_ACHIEVEMENTS.filter((item) => item.value(progress) >= item.goal).map((item) => item.id);
}

function count(value: unknown): number {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? Math.min(1_000_000, number) : 0;
}

/** Safe progress values from saved data or from a new player. Achievements come from the totals. */
export function cleanDiceProgress(input: unknown): DiceProgress {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const wins = count(raw.wins);
  const base: DiceProgress = {
    wins,
    dice: cleanDiceChoice(raw.dice, wins),
    theme: cleanThemeChoice(raw.theme, wins),
    onlineWins: count(raw.onlineWins),
    matchWins: count(raw.matchWins),
    tournamentWins: count(raw.tournamentWins),
    dailyPlayed: isDailyKey(raw.dailyPlayed) ? raw.dailyPlayed : "",
    dailyWon: isDailyKey(raw.dailyWon) ? raw.dailyWon : "",
    dailyRun: count(raw.dailyRun),
    achievements: [],
  };
  base.achievements = earnedAchievements(base);
  return base;
}

/** Adds one win of the given kind and returns the new totals. */
export function addWinToProgress(progress: DiceProgress, kind: DiceWinKind = "local"): DiceProgress {
  const current = cleanDiceProgress(progress);
  const add = winIncrements(kind);
  return cleanDiceProgress({
    ...current,
    wins: current.wins + 1,
    onlineWins: current.onlineWins + (add.onlineWins ?? 0),
    matchWins: current.matchWins + (add.matchWins ?? 0),
    tournamentWins: current.tournamentWins + (add.tournamentWins ?? 0),
  });
}

/* ------------------------------------------------------------------ */
/* Daily challenge                                                     */
/* ------------------------------------------------------------------ */

/** Settings for the daily challenge: one game against one studio rival. */
export const DAILY_SETTINGS: DiceBingoSettings = {
  ...DEFAULT_SETTINGS,
  maxPlayers: 2,
  pattern: "line",
  turnTimer: 0,
  bonusRolls: true,
  powerUps: false,
  randomCards: true,
  gameType: "classic",
  bestOf: false,
  tournament: false,
  tournamentRounds: 3,
};

export const DAILY_OPPONENT = { name: "Nadia Vale", characterId: "nadia-vale" };

/** Days in a row that earn the daily bonus win. */
export const DAILY_RUN_FOR_BONUS = 3;

import { utcDayKey } from "../daily-date";

/** The UTC date key of a time, as YYYY-MM-DD. Every player has the same key. */
export function dailyKey(now: number = Date.now()): string {
  const time = Number.isFinite(now) ? now : Date.now();
  return utcDayKey(new Date(time));
}

/** The day before a date key. */
export function dailyPrevKey(key: string): string {
  const time = Date.parse(`${key}T00:00:00Z`);
  if (!Number.isFinite(time)) return "";
  return new Date(time - 86_400_000).toISOString().slice(0, 10);
}

/** True when the text is a real date key such as 2026-12-22. */
export function isDailyKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && dailyKey(time) === value;
}

/** A number seed from a date key. The same day gives the same seed to every player. */
export function dailySeed(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** A repeatable random source: the same seed gives the same numbers. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The daily dice source. A roll and each re-roll take two values (one per
 * die). Roll number n always gives the same dice for a date, whatever the
 * players chose before it. Re-rolls and passes do not change later dice.
 */
export function dailyRollRng(key: string): () => number {
  let call = 0;
  return () => {
    const roll = Math.floor(call / 2) + 1;
    const die = (call % 2) + 1;
    call += 1;
    return seededRandom(dailySeed(`${key}:${roll}:${die}`))();
  };
}

/** The daily game: the same cards for every player on that day. */
export function createDailyGame(key: string, now: number = Date.now()): DiceBingoState {
  return createComputerGame(
    { name: "You", avatar: 0, opponents: [{ ...DAILY_OPPONENT }] },
    DAILY_SETTINGS,
    seededRandom(dailySeed(key)),
    now
  );
}

/** True when today's try is still open. */
export function canPlayDaily(progress: Pick<DiceProgress, "dailyPlayed">, date: string): boolean {
  return progress.dailyPlayed !== date;
}

/** The win run that still counts today: 0 when the last win is older than yesterday. */
export function dailyRunNow(progress: Pick<DiceProgress, "dailyWon" | "dailyRun">, date: string): number {
  return progress.dailyWon === date || progress.dailyWon === dailyPrevKey(date)
    ? progress.dailyRun
    : 0;
}

export type DailyOutcome = { progress: DiceProgress; run: number; bonus: number };

/**
 * Applies today's daily result to progress. A win adds one game win and keeps
 * the day run. Every third day in a row adds one bonus win.
 */
export function dailyResult(progress: DiceProgress, date: string, won: boolean): DailyOutcome {
  const before = cleanDiceProgress(progress);
  if (before.dailyPlayed !== date || before.dailyWon === date) {
    return { progress: before, run: before.dailyRun, bonus: 0 };
  }
  if (!won) {
    return { progress: cleanDiceProgress({ ...before, dailyRun: 0 }), run: 0, bonus: 0 };
  }
  const run = before.dailyWon === dailyPrevKey(date) ? before.dailyRun + 1 : 1;
  const bonus = run % DAILY_RUN_FOR_BONUS === 0 ? 1 : 0;
  let next = addWinToProgress(before, "local");
  if (bonus > 0) next = addWinToProgress(next, "local");
  next = cleanDiceProgress({ ...next, dailyWon: date, dailyRun: run });
  return { progress: next, run, bonus };
}

/** The badge title shown next to a player's name in an online room. */
export function diceTitle(progress: Pick<DiceProgress, "wins" | "onlineWins" | "tournamentWins">): string {
  if (progress.tournamentWins >= 3) return "Dice legend";
  if (progress.tournamentWins >= 1) return "Champion";
  if (progress.wins >= 45) return "Dice master";
  if (progress.onlineWins >= 5) return "Room regular";
  return "";
}

/** The next set of dice to unlock, or null when all 20 are open. */
export function nextDiceUnlock(
  wins: number
): { at: number; remaining: number; styles: DiceStyle[] } | null {
  const unlocked = unlockedDiceCount(wins);
  if (unlocked >= DICE_STYLES.length) return null;
  const styles = DICE_STYLES.slice(unlocked, unlocked + 2);
  const at = (styles[0]?.set ?? 0) * WINS_PER_DICE_SET;
  const safe = Math.max(0, Math.floor(Number.isFinite(wins) ? wins : 0));
  return { at, remaining: Math.max(1, at - safe), styles };
}

/** Every number the two dice can make: faces 1-6 and two-digit numbers 11-66. */
const CARD_VALUES: number[] = [1, 2, 3, 4, 5, 6];
for (let a = 1; a <= 6; a += 1) {
  for (let b = 1; b <= 6; b += 1) CARD_VALUES.push(a * 10 + b);
}

const ROWS: number[][] = Array.from({ length: 5 }, (_, row) =>
  Array.from({ length: 5 }, (_, col) => row * 5 + col)
);
const COLS: number[][] = Array.from({ length: 5 }, (_, col) =>
  Array.from({ length: 5 }, (_, row) => row * 5 + col)
);
const DIAGONALS: number[][] = [
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];
const ALL_CELLS: number[] = Array.from({ length: 25 }, (_, index) => index);
const X_CELLS: number[] = [...new Set([...DIAGONALS[0], ...DIAGONALS[1]])].sort((a, b) => a - b);
const CORNER_CELLS: number[] = [0, 4, 20, 24];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function isBingoPattern(value: unknown): value is BingoPattern {
  return value === "line" || value === "x" || value === "corners" || value === "full";
}

export function avatarFor(index: unknown): number {
  return typeof index === "number" && Number.isInteger(index) && index >= 0
    ? index % AVATARS.length
    : 0;
}

export function cleanName(value: unknown, fallback = "Player"): string {
  const text = String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18);
  return text || fallback;
}

export function cleanSettings(input: unknown, current?: DiceBingoSettings): DiceBingoSettings {
  const base = current ?? DEFAULT_SETTINGS;
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const gameType: GameType =
    raw.gameType === undefined ? base.gameType : raw.gameType === "advanced" ? "advanced" : "classic";
  const rawCount = Number(raw.maxPlayers ?? base.maxPlayers);
  const maxPlayers = Number.isFinite(rawCount)
    ? Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, Math.round(rawCount)))
    : base.maxPlayers;
  const pattern = raw.pattern === undefined ? base.pattern : isBingoPattern(raw.pattern) ? raw.pattern : base.pattern;
  const rawTimer = Number(raw.turnTimer ?? base.turnTimer);
  const turnTimer: TurnTimer =
    rawTimer === 15 || rawTimer === 30 || rawTimer === 60 ? rawTimer : 0;
  const bonusRolls =
    typeof raw.bonusRolls === "boolean" ? raw.bonusRolls : base.bonusRolls;
  const randomCards =
    typeof raw.randomCards === "boolean" ? raw.randomCards : base.randomCards;
  const wantBestOf = typeof raw.bestOf === "boolean" ? raw.bestOf : base.bestOf;
  const wantTournament =
    typeof raw.tournament === "boolean" ? raw.tournament : base.tournament;
  /* A tournament and Best of 3 cannot both run. Tournament wins when both are on. */
  const tournament = wantTournament;
  const bestOf = wantBestOf && !tournament;
  const rawRounds = Number(raw.tournamentRounds ?? base.tournamentRounds);
  const tournamentRounds: TournamentRounds =
    rawRounds === 5 || rawRounds === 7 ? rawRounds : 3;
  const wantPowerUps =
    typeof raw.powerUps === "boolean" ? raw.powerUps : base.powerUps;

  return {
    maxPlayers,
    pattern,
    turnTimer,
    bonusRolls,
    powerUps: gameType === "advanced" && wantPowerUps,
    randomCards,
    gameType,
    bestOf,
    tournament,
    tournamentRounds,
  };
}

/**
 * The pattern that wins a round: Best of 3 uses its own bingo pattern.
 * A tournament plays the chosen pattern in every round.
 */
export function playPattern(settings: DiceBingoSettings): BingoPattern {
  return settings.bestOf ? "match" : settings.pattern;
}

export function patternName(pattern: BingoPattern): string {
  if (pattern === "match") return "Bingo";
  return PATTERN_OPTIONS.find((item) => item.id === pattern)?.name ?? "Line";
}

export function patternRule(pattern: BingoPattern): string {
  if (pattern === "match") return "Four corners, a row, a column or a diagonal.";
  return PATTERN_OPTIONS.find((item) => item.id === pattern)?.note ?? "Any row, column or diagonal.";
}

export function powerUpsOn(settings: DiceBingoSettings): boolean {
  return settings.gameType === "advanced" && settings.powerUps;
}

export function zeroPowerUps(): PowerUps {
  return { wild: 0 };
}

export function freshPowerUps(settings: DiceBingoSettings): PowerUps {
  return powerUpsOn(settings) ? { wild: 1 } : zeroPowerUps();
}

function bump(state: DiceBingoState): DiceBingoState {
  return { ...state, version: state.version + 1 };
}

function pushLog(state: DiceBingoState, text: string, at: number): DiceBingoState {
  const entry: DiceBingoLogEntry = { id: state.logSeq, text, at };
  return { ...state, logSeq: state.logSeq + 1, log: [...state.log, entry].slice(-40) };
}

function ok(state: DiceBingoState): ActionResult {
  return { ok: true, state };
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

function activePlayer(state: { players: DiceBingoPlayer[]; turnIndex: number }): DiceBingoPlayer {
  return state.players[state.turnIndex] ?? state.players[0];
}

function randomFace(rng: () => number): number {
  const value = Math.floor(rng() * 6) + 1;
  return Math.max(1, Math.min(6, value));
}

function cleanCell(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 24
    ? value
    : null;
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** True for a die face 1-6 or a two-digit number made of two die faces (11-66). */
export function isCardValue(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isInteger(value)) return false;
  if (value >= 1 && value <= 6) return true;
  if (value < 11 || value > 66) return false;
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return tens >= 1 && tens <= 6 && ones >= 1 && ones <= 6;
}

/**
 * A valid card holds 24 different numbers from 1 to 66, plus the FREE centre.
 * No number appears twice on one card.
 */
export function isValidCard(card: unknown): card is number[] {
  if (!Array.isArray(card) || card.length !== 25) return false;
  if (card[FREE_CELL] !== 0) return false;
  const seen = new Set<number>();
  for (let index = 0; index < 25; index += 1) {
    if (index === FREE_CELL) continue;
    const value = card[index];
    if (!isCardValue(value) || seen.has(value)) return false;
    seen.add(value);
  }
  return seen.size === 24;
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const pick = Math.max(0, Math.min(index, Math.floor(rng() * (index + 1))));
    [copy[index], copy[pick]] = [copy[pick], copy[index]];
  }
  return copy;
}

/**
 * One fresh 5 by 5 card: 24 different numbers from 1 to 66, and a FREE centre.
 * No number appears twice on one card.
 */
export function newCard(rng: () => number = Math.random): number[] {
  const pool = shuffle(CARD_VALUES, rng).slice(0, 24);
  pool.splice(FREE_CELL, 0, 0);
  return pool;
}

function cardSignature(card: number[]): string {
  return card.join(",");
}

/** Eight ways to turn the 5 by 5 grid. Every one keeps the FREE centre in place. */
const CARD_SYMMETRIES: ((row: number, col: number) => [number, number])[] = [
  (row, col) => [row, col],
  (row, col) => [col, 4 - row],
  (row, col) => [4 - row, 4 - col],
  (row, col) => [4 - col, row],
  (row, col) => [4 - row, col],
  (row, col) => [row, 4 - col],
  (row, col) => [col, row],
  (row, col) => [4 - col, 4 - row],
];

/** Turns the grid and renames each digit 1-6. The card rules stay the same. */
function changeCard(card: number[], shift: number, symmetry: number): number[] {
  const move = CARD_SYMMETRIES[symmetry] ?? CARD_SYMMETRIES[0];
  const mapDigit = (digit: number) => ((digit - 1 + shift) % 6) + 1;
  const out = new Array<number>(25).fill(0);
  for (let index = 0; index < 25; index += 1) {
    const value = card[index] ?? 0;
    if (value === 0) continue;
    const [row, col] = move(Math.floor(index / 5), index % 5);
    out[row * 5 + col] =
      value <= 6
        ? mapDigit(value)
        : mapDigit(Math.floor(value / 10)) * 10 + mapDigit(value % 10);
  }
  return out;
}

function differentCard(base: number[], used: Set<string>): number[] | null {
  for (let shift = 1; shift < 6; shift += 1) {
    for (let symmetry = 0; symmetry < CARD_SYMMETRIES.length; symmetry += 1) {
      const changed = changeCard(base, shift, symmetry);
      if (!used.has(cardSignature(changed))) return changed;
    }
  }
  return null;
}

function dealCards(count: number, rng: () => number, avoid: Set<string> = new Set()): number[][] {
  const used = new Set(avoid);
  const cards: number[][] = [];
  for (let index = 0; index < count; index += 1) {
    let card = newCard(rng);
    for (let tries = 0; tries < 40 && used.has(cardSignature(card)); tries += 1) {
      card = newCard(rng);
    }
    /* A weak random source can repeat a shuffle. Turn the grid and rename the
       digits to give a different card that still follows the card rules. */
    if (used.has(cardSignature(card))) {
      const changed = differentCard(card, used);
      if (changed) card = changed;
    }
    used.add(cardSignature(card));
    cards.push(card);
  }
  return cards;
}

/**
 * Gives a fresh card to each player in a running round whose card breaks the
 * card rules, such as an old card with repeated numbers. Valid cards stay the
 * same. A new card clears that player's marks. A room with no old cards is
 * returned unchanged.
 */
export function repairCards(
  state: DiceBingoState,
  rng: () => number = Math.random,
  now: number = Date.now()
): DiceBingoState {
  if (state.status !== "playing") return state;
  const old = state.players.map(
    (player) => player.card.length > 0 && !isValidCard(player.card)
  );
  if (!old.some(Boolean)) return state;

  const kept = new Set<string>();
  state.players.forEach((player, index) => {
    if (!old[index] && player.card.length > 0) kept.add(cardSignature(player.card));
  });
  const fresh = dealCards(old.filter(Boolean).length, rng, kept);
  let cursor = 0;
  const players = state.players.map((player, index) => {
    if (!old[index]) return player;
    const card = fresh[cursor];
    cursor += 1;
    return { ...player, card: card ? [...card] : newCard(rng), marked: [] };
  });
  const fixed: DiceBingoState = { ...state, players };
  return bump(pushLog(fixed, "Old cards with repeated numbers were replaced.", now));
}

/* ------------------------------------------------------------------ */
/* Win patterns                                                        */
/* ------------------------------------------------------------------ */

function isMarked(marked: number[], cell: number): boolean {
  return cell === FREE_CELL || marked.includes(cell);
}

export function winningTargets(pattern: BingoPattern): number[][] {
  if (pattern === "x") return [X_CELLS];
  if (pattern === "corners") return [CORNER_CELLS];
  if (pattern === "full") return [ALL_CELLS];
  if (pattern === "match") return [...ROWS, ...COLS, ...DIAGONALS, CORNER_CELLS];
  return [...ROWS, ...COLS, ...DIAGONALS];
}

export function targetName(pattern: BingoPattern, index: number): string {
  if (pattern === "x") return "Both diagonals";
  if (pattern === "corners") return "Four corners";
  if (pattern === "full") return "Full house";
  if (pattern === "match" && index === 12) return "Four corners";
  if (index < 5) return `Row ${index + 1}`;
  if (index < 10) return `Column ${index - 4}`;
  return index === 10 ? "Diagonal ↘" : "Diagonal ↗";
}

/** The cells of the first completed pattern, or null when none is complete. */
export function winningCellsFor(marked: number[], pattern: BingoPattern): number[] | null {
  for (const target of winningTargets(pattern)) {
    if (target.every((cell) => isMarked(marked, cell))) return [...target];
  }
  return null;
}

/** The closest unfinished target, for the winning-pattern tracker. */
export function closestTarget(
  marked: number[],
  pattern: BingoPattern
): { index: number; name: string; cells: number[]; have: number; total: number; complete: boolean } {
  const targets = winningTargets(pattern);
  let bestIndex = 0;
  let bestCells = targets[0] ?? ALL_CELLS;
  let bestHave = -1;
  let bestComplete = false;

  targets.forEach((target, index) => {
    const have = target.filter((cell) => isMarked(marked, cell)).length;
    const complete = have === target.length;
    if (
      bestHave < 0 ||
      (complete && !bestComplete) ||
      (complete === bestComplete && have > bestHave)
    ) {
      bestIndex = index;
      bestCells = target;
      bestHave = have;
      bestComplete = complete;
    }
  });

  return {
    index: bestIndex,
    name: targetName(pattern, bestIndex),
    cells: [...bestCells],
    have: Math.max(0, bestHave),
    total: bestCells.length,
    complete: bestComplete,
  };
}

/* ------------------------------------------------------------------ */
/* Dice and turns                                                      */
/* ------------------------------------------------------------------ */

/** Two six-sided dice, and never more. */
export function rollDice(rng: () => number = Math.random): number[] {
  return [randomFace(rng), randomFace(rng)];
}

/**
 * Every die face, plus each two-digit number made from the two dice in both
 * orders. A 1 and a 6 give 1, 6, 16 and 61. The highest number is 66.
 */
export function availableNumbers(dice: number[]): number[] {
  const faces = dice.filter((value) => value >= 1 && value <= 6);
  const out: number[] = [];
  const add = (value: number) => {
    if (!out.includes(value)) out.push(value);
  };
  faces.forEach(add);
  for (let a = 0; a < faces.length; a += 1) {
    for (let b = 0; b < faces.length; b += 1) {
      if (a === b) continue;
      add((faces[a] ?? 0) * 10 + (faces[b] ?? 0));
    }
  }
  return out;
}

/** A double or a lucky seven earns one more roll after a mark when bonus rolls are on. */
export function bonusFor(dice: number[], enabled: boolean): boolean {
  if (!enabled || dice.length < 2) return false;
  if (dice.reduce((sum, value) => sum + value, 0) === 7) return true;
  for (let a = 0; a < dice.length; a += 1) {
    for (let b = a + 1; b < dice.length; b += 1) {
      if (dice[a] === dice[b]) return true;
    }
  }
  return false;
}

export function diceText(dice: number[]): string {
  return dice.join(" + ");
}

function rerollsLeft(player: DiceBingoPlayer): number {
  return typeof player.rerolls === "number" && player.rerolls > 0 ? player.rerolls : 0;
}

function cardHasMatch(player: DiceBingoPlayer, available: number[]): boolean {
  return player.card.some(
    (value, index) =>
      index !== FREE_CELL &&
      value > 0 &&
      !player.marked.includes(index) &&
      available.includes(value)
  );
}

function markableCells(state: DiceBingoState): number[] {
  const player = activePlayer(state);
  const available = availableNumbers(state.dice);
  const cells: number[] = [];
  for (let index = 0; index < 25; index += 1) {
    if (index === FREE_CELL) continue;
    const value = player.card[index] ?? 0;
    if (value < 1 || player.marked.includes(index)) continue;
    if (!available.includes(value)) continue;
    cells.push(index);
  }
  return cells;
}

/** The numbered cells the active player may mark right now. */
export function legalMarkCells(state: DiceBingoState): number[] {
  if (state.status !== "playing" || state.phase !== "mark") return [];
  return markableCells(state);
}

function passTurn(state: DiceBingoState, now: number, prefix = ""): DiceBingoState {
  const nextIndex = (state.turnIndex + 1) % state.players.length;
  const nextPlayer = state.players[nextIndex] ?? state.players[0];
  const next: DiceBingoState = {
    ...state,
    turnIndex: nextIndex,
    phase: "roll",
    bonusRoll: false,
    turnStartedAt: now,
  };
  return pushLog(next, `${prefix ? `${prefix} ` : ""}${nextPlayer.name}'s turn.`, now);
}

function finishGame(state: DiceBingoState, winnerId: string, cells: number[], now: number): DiceBingoState {
  const winner = state.players.find((player) => player.id === winnerId);
  if (!winner) return state;
  const bestOf = state.settings.bestOf;
  const tournament = state.settings.tournament;
  const wins = bestOf ? winner.wins + 1 : 0;
  let players = state.players;
  let pattern = bestOf ? "Bingo" : patternName(state.settings.pattern);
  let result: string;

  if (tournament) {
    const points = (winner.points ?? 0) + 1;
    players = state.players.map((player) =>
      player.id === winnerId ? { ...player, points } : player
    );
    const rounds = state.settings.tournamentRounds;
    const played = Math.min(rounds, Math.max(1, state.tournamentRound ?? 1));
    if (played >= rounds) {
      const top = Math.max(...players.map((player) => player.points ?? 0));
      const champions = players.filter((player) => (player.points ?? 0) === top);
      const names = champions.map((player) => player.name);
      pattern = "Tournament";
      result =
        champions.length === 1
          ? `${names[0]} won the tournament with ${top} ${top === 1 ? "point" : "points"}!`
          : `${names.join(" and ")} shared the tournament with ${top} points!`;
    } else {
      result = `${winner.name} won round ${played} of ${rounds} and now has ${points} ${points === 1 ? "point" : "points"}.`;
    }
  } else if (!bestOf) {
    result = `${winner.name} completed ${pattern.toLowerCase()}!`;
  } else {
    result =
      wins >= MAX_MATCH_WINS
        ? `${winner.name} won the match with ${wins} bingos!`
        : `${winner.name} got bingo ${wins} of ${MAX_MATCH_WINS}.`;
  }

  const withHistory: DiceBingoState = {
    ...state,
    status: "finished",
    players: bestOf
      ? state.players.map((player) => (player.id === winnerId ? { ...player, wins } : player))
      : players,
    winnerId,
    winningCells: [...cells],
    winningPattern: pattern,
    result,
    bonusRoll: false,
    rematchVotes: [],
    roundHistory: [
      ...state.roundHistory,
      { round: state.round, winnerName: winner.name, result, at: now },
    ].slice(-12),
  };
  return pushLog(withHistory, `BINGO! ${result}`, now);
}

/* ------------------------------------------------------------------ */
/* Player helpers                                                      */
/* ------------------------------------------------------------------ */

function makePlayer(
  input: { id: string; name: string; avatar?: number },
  isHost: boolean,
  settings: DiceBingoSettings
): DiceBingoPlayer {
  return {
    id: input.id,
    name: cleanName(input.name),
    avatar: avatarFor(input.avatar),
    isHost,
    ready: isHost,
    card: [],
    marked: [],
    rerolls: MAX_REROLLS,
    wins: 0,
    points: 0,
    powerUps: zeroPowerUps(),
  };
}

function uniqueName(players: DiceBingoPlayer[], wanted: string): string {
  const base = cleanName(wanted);
  if (!players.some((player) => player.name.toLowerCase() === base.toLowerCase())) return base;
  for (let suffix = 2; suffix < 20; suffix += 1) {
    const candidate = `${base} ${suffix}`.slice(0, 20);
    if (!players.some((player) => player.name.toLowerCase() === candidate.toLowerCase())) {
      return candidate;
    }
  }
  return base;
}

/* ------------------------------------------------------------------ */
/* Room actions                                                        */
/* ------------------------------------------------------------------ */

export function createLobby(
  host: { id: string; name: string; avatar?: number },
  settings: DiceBingoSettings | Partial<DiceBingoSettings> = DEFAULT_SETTINGS,
  now: number = Date.now()
): DiceBingoState {
  const clean = cleanSettings(settings);
  const hostPlayer = makePlayer({ ...host, name: uniqueName([], host.name) }, true, clean);
  const state: DiceBingoState = {
    version: 1,
    round: 0,
    tournamentRound: 0,
    status: "lobby",
    hostId: host.id,
    settings: { ...clean, maxPlayers: Math.max(clean.maxPlayers, MIN_PLAYERS) },
    players: [hostPlayer],
    turnIndex: 0,
    phase: "roll",
    dice: [],
    bonusRoll: false,
    turnStartedAt: now,
    roundStartedAt: 0,
    winnerId: "",
    winningCells: [],
    winningPattern: "",
    result: "",
    rematchVotes: [],
    log: [],
    logSeq: 1,
    roundHistory: [],
  };
  return pushLog(state, `${hostPlayer.name} opened the room.`, now);
}

export function addPlayer(
  state: DiceBingoState,
  player: { id: string; name: string; avatar?: number }
): ActionResult {
  const existing = state.players.find((item) => item.id === player.id);
  if (existing) return ok(state);
  if (state.status !== "lobby") return fail("This game has already started.");
  if (state.players.length >= state.settings.maxPlayers) return fail("This room is full.");
  if (!player.id) return fail("A player needs an account.");

  const nextPlayer = makePlayer(
    { ...player, name: uniqueName(state.players, player.name) },
    false,
    state.settings
  );
  let next: DiceBingoState = { ...state, players: [...state.players, nextPlayer] };
  next = pushLog(next, `${nextPlayer.name} joined the room.`, Date.now());
  return ok(bump(next));
}

export function setAvatar(state: DiceBingoState, actorId: string, avatar: unknown): ActionResult {
  if (state.status !== "lobby") return fail("Avatars can change in the lobby only.");
  const current = state.players.find((player) => player.id === actorId);
  if (!current) return fail("You are not in this room.");
  const value = avatarFor(avatar);
  if (value === current.avatar) return ok(state);
  const next: DiceBingoState = {
    ...state,
    players: state.players.map((player) =>
      player.id === actorId ? { ...player, avatar: value } : player
    ),
  };
  return ok(bump(next));
}

export function setReady(state: DiceBingoState, actorId: string, ready: boolean): ActionResult {
  if (state.status !== "lobby") return fail("Ready changes work in the lobby only.");
  const current = state.players.find((player) => player.id === actorId);
  if (!current) return fail("You are not in this room.");
  if (current.isHost) return fail("The host is always ready.");
  if (current.ready === ready) return ok(state);
  const next: DiceBingoState = {
    ...state,
    players: state.players.map((player) =>
      player.id === actorId ? { ...player, ready } : player
    ),
  };
  return ok(bump(pushLog(next, `${current.name} is ${ready ? "ready" : "not ready"}.`, Date.now())));
}

export function updateSettings(
  state: DiceBingoState,
  actorId: string,
  patch: unknown
): ActionResult {
  if (state.status !== "lobby") return fail("Settings can change in the lobby only.");
  if (actorId !== state.hostId) return fail("Only the host can change the settings.");
  if (!patch || typeof patch !== "object") return fail("Send the settings to change.");
  const merged = cleanSettings({ ...state.settings, ...(patch as Record<string, unknown>) }, state.settings);
  if (merged.maxPlayers < state.players.length) {
    return fail("Remove players before you make the room smaller.");
  }
  const next: DiceBingoState = { ...state, settings: merged };
  return ok(bump(pushLog(next, "The host updated the room settings.", Date.now())));
}

export function kickPlayer(state: DiceBingoState, actorId: string, targetId: string): ActionResult {
  if (state.status !== "lobby") return fail("Players can be removed in the lobby only.");
  if (actorId !== state.hostId) return fail("Only the host can remove a player.");
  if (targetId === state.hostId) return fail("The host cannot be removed.");
  const target = state.players.find((player) => player.id === targetId);
  if (!target) return fail("That player is not in this room.");
  const players = state.players.filter((player) => player.id !== targetId);
  const next: DiceBingoState = { ...state, players };
  return ok(bump(pushLog(next, `${target.name} was removed from the room.`, Date.now())));
}

function dealCardsForRound(
  state: DiceBingoState,
  rng: () => number,
  reuse: boolean
): number[][] {
  const kept: (number[] | null)[] = state.players.map((player) => {
    if (reuse && isValidCard(player.card)) return [...player.card];
    return null;
  });
  const used = new Set<string>();
  kept.forEach((card) => {
    if (card) used.add(cardSignature(card));
  });

  const missing = kept.filter((card) => card === null).length;
  const fresh = dealCards(missing, rng, used);
  let cursor = 0;
  return kept.map((card) => {
    if (card) return card;
    const next = fresh[cursor];
    cursor += 1;
    return next ?? newCard(rng);
  });
}

export function startRound(
  state: DiceBingoState,
  actorId: string,
  rng: () => number = Math.random,
  now: number = Date.now()
): ActionResult {
  if (state.status !== "lobby" && state.status !== "finished") {
    return fail("This round is still running.");
  }
  if (actorId !== state.hostId) return fail("Only the host can start the round.");
  if (state.players.length < MIN_PLAYERS) return fail("Wait for at least one more player.");
  if (state.players.length > state.settings.maxPlayers) return fail("This room has too many players.");
  if (state.status === "lobby") {
    const waiting = state.players.filter((player) => !player.isHost && !player.ready);
    if (waiting.length > 0) return fail("Wait for every other player to get ready.");
  }

  const bestOf = state.settings.bestOf;
  const tournament = state.settings.tournament;
  /* In a Best of 3 match the next round keeps the cards and the bingo count. */
  const continuesMatch =
    bestOf &&
    state.status === "finished" &&
    !state.players.some((player) => player.wins >= MAX_MATCH_WINS);
  /* A running tournament keeps its points. After the last round a new one starts at 0. */
  const freshTournament =
    tournament &&
    state.status === "finished" &&
    (state.tournamentRound ?? 0) >= state.settings.tournamentRounds;
  const newRound = state.round + 1;
  const startIndex = state.round % state.players.length;
  const reuse =
    continuesMatch ||
    (!bestOf && !tournament && !state.settings.randomCards && state.round > 0);
  const cards = dealCardsForRound(state, rng, reuse);
  const powers = freshPowerUps(state.settings);
  const players = state.players.map((player, index) => ({
    ...player,
    ready: true,
    wins: continuesMatch ? player.wins : 0,
    points: tournament ? (freshTournament ? 0 : (player.points ?? 0)) : 0,
    card: [...cards[index]],
    marked: [],
    rerolls: MAX_REROLLS,
    powerUps: { ...powers },
  }));
  const first = players[startIndex] ?? players[0];

  let next: DiceBingoState = {
    ...state,
    round: newRound,
    tournamentRound: tournament
      ? freshTournament || state.status === "lobby" || state.round === 0
        ? 1
        : (state.tournamentRound ?? 0) + 1
      : 0,
    status: "playing",
    players,
    turnIndex: startIndex,
    phase: "roll",
    dice: [],
    bonusRoll: false,
    turnStartedAt: now,
    roundStartedAt: now,
    winnerId: "",
    winningCells: [],
    winningPattern: "",
    result: "",
    rematchVotes: [],
  };
  next = pushLog(next, `Round ${newRound} starts. ${first.name} rolls first.`, now);
  return ok(bump(next));
}

export function backToLobby(
  state: DiceBingoState,
  actorId: string,
  now: number = Date.now()
): ActionResult {
  if (actorId !== state.hostId) return fail("Only the host can return to the lobby.");
  if (state.status !== "finished") return fail("The round is still running.");
  const players = state.players.map((player) => ({
    ...player,
    ready: player.isHost,
    wins: 0,
    points: 0,
    marked: [],
    rerolls: MAX_REROLLS,
    powerUps: zeroPowerUps(),
  }));
  let next: DiceBingoState = {
    ...state,
    status: "lobby",
    tournamentRound: 0,
    players,
    turnIndex: 0,
    phase: "roll",
    dice: [],
    bonusRoll: false,
    turnStartedAt: now,
    winnerId: "",
    winningCells: [],
    winningPattern: "",
    result: "",
    rematchVotes: [],
  };
  next = pushLog(next, "The room is back in the lobby.", now);
  return ok(bump(next));
}

export function leaveLobby(state: DiceBingoState, actorId: string): ActionResult {
  if (state.status !== "lobby") return fail("Leave this room after the round ends.");
  const player = state.players.find((item) => item.id === actorId);
  if (!player) return fail("You are not in this room.");
  if (player.isHost) return fail("The host closes the room instead.");
  let next: DiceBingoState = {
    ...state,
    players: state.players.filter((item) => item.id !== actorId),
  };
  next = pushLog(next, `${player.name} left the room.`, Date.now());
  return ok(bump(next));
}

export function voteRematch(
  state: DiceBingoState,
  actorId: string,
  now: number = Date.now()
): ActionResult {
  if (state.status !== "finished") return fail("A rematch vote works after a round ends.");
  const player = state.players.find((item) => item.id === actorId);
  if (!player) return fail("You are not in this room.");
  if (state.rematchVotes.includes(actorId)) return ok(state);
  let next: DiceBingoState = {
    ...state,
    rematchVotes: [...state.rematchVotes, actorId],
  };
  next = pushLog(next, `${player.name} is ready for a rematch.`, now);
  return ok(bump(next));
}

/**
 * Sets the turn phase after a roll or a re-roll. A matching roll waits for one
 * mark. A roll with no match lets the player re-roll or pass the turn.
 */
function resolveRoll(
  state: DiceBingoState,
  player: DiceBingoPlayer,
  dice: number[],
  label: string,
  now: number
): DiceBingoState {
  const available = availableNumbers(dice);
  const hasMatch = cardHasMatch(player, available);
  const bonusRoll = hasMatch ? bonusFor(dice, state.settings.bonusRolls) : false;
  const base: DiceBingoState = {
    ...state,
    dice,
    bonusRoll,
    phase: hasMatch ? "mark" : "reroll",
  };
  if (hasMatch) return pushLog(base, label, now);

  const left = rerollsLeft(player);
  if (left > 0) {
    return pushLog(
      base,
      `${label} No match. ${player.name} can re-roll (${left} ${left === 1 ? "re-roll" : "re-rolls"} left) or pass.`,
      now
    );
  }
  return pushLog(base, `${label} No match. No re-rolls left. ${player.name} must pass.`, now);
}

export function rollForActive(
  state: DiceBingoState,
  rng: () => number = Math.random,
  now: number = Date.now()
): ActionResult {
  if (state.status !== "playing") return fail("This round is not running.");
  if (state.phase === "mark") return fail("Mark one matching space first.");
  if (state.phase === "reroll") return fail("Re-roll or pass the turn.");

  const current = activePlayer(state);
  const dice = rollDice(rng);
  const label = `${current.name} rolled ${diceText(dice)}.`;
  return ok(bump(resolveRoll(state, current, dice, label, now)));
}

/** Spends one re-roll after a roll with no match, then rolls two dice again. */
export function rerollForActive(
  state: DiceBingoState,
  rng: () => number = Math.random,
  now: number = Date.now()
): ActionResult {
  if (state.status !== "playing") return fail("This round is not running.");
  if (state.phase !== "reroll") return fail("You can re-roll only when the dice have no match.");

  const current = activePlayer(state);
  if (rerollsLeft(current) <= 0) return fail("You have no re-rolls left. Pass the turn.");

  const players = state.players.map((player) =>
    player.id === current.id ? { ...player, rerolls: rerollsLeft(player) - 1 } : player
  );
  const updated = players[state.turnIndex] ?? players[0];
  const dice = rollDice(rng);
  const label = `${updated.name} re-rolled ${diceText(dice)}.`;
  return ok(bump(resolveRoll({ ...state, players }, updated, dice, label, now)));
}

/** Gives the turn to the next player after a roll with no match. */
export function passForActive(
  state: DiceBingoState,
  actorId: string,
  now: number = Date.now()
): ActionResult {
  if (state.status !== "playing") return fail("This round is not running.");
  if (state.phase !== "reroll") return fail("Pass the turn only when the dice have no match.");
  const current = activePlayer(state);
  if (actorId !== current.id) return fail("Wait for your turn.");
  return ok(bump(passTurn(state, now, `${current.name} passed.`)));
}

export function applyMark(
  state: DiceBingoState,
  actorId: string,
  cell: unknown,
  _rng: () => number = Math.random,
  now: number = Date.now()
): ActionResult {
  if (state.status !== "playing") return fail("This round is not running.");
  if (state.phase !== "mark") {
    return fail(state.phase === "reroll" ? "No space matches. Re-roll or pass." : "Roll the dice first.");
  }
  const current = activePlayer(state);
  if (actorId !== current.id) return fail("Wait for your turn.");
  const index = cleanCell(cell);
  if (index === null) return fail("That space is not on the card.");
  const value = current.card[index] ?? 0;
  if (index === FREE_CELL || value === 0) return fail("The FREE centre is always marked.");
  if (current.marked.includes(index)) return fail("That space is already marked.");
  const available = availableNumbers(state.dice);
  if (!available.includes(value)) return fail(`The dice do not show ${value}.`);

  const marked = [...current.marked, index];
  const players = state.players.map((player) =>
    player.id === current.id ? { ...player, marked } : player
  );
  let next: DiceBingoState = { ...state, players };
  next = pushLog(next, `${current.name} marked ${value}.`, now);

  const win = winningCellsFor(marked, playPattern(state.settings));
  if (win) return ok(bump(finishGame(next, current.id, win, now)));

  /* One space per roll, so the roll ends here. A bonus roll keeps the turn. */
  if (state.bonusRoll) {
    next = { ...next, phase: "roll", bonusRoll: true, turnStartedAt: now };
    next = pushLog(next, `${current.name} takes the bonus roll.`, now);
  } else {
    next = passTurn(next, now);
  }
  return ok(bump(next));
}

export function applyWild(
  state: DiceBingoState,
  actorId: string,
  cell: unknown,
  now: number = Date.now()
): ActionResult {
  if (state.status !== "playing") return fail("This round is not running.");
  if (!powerUpsOn(state.settings)) return fail("Power-ups are off in this room.");
  if (state.phase !== "mark" && state.phase !== "reroll") return fail("Roll the dice first.");
  const current = activePlayer(state);
  if (actorId !== current.id) return fail("Wait for your turn.");
  if (current.powerUps.wild <= 0) return fail("You have no Wild Card left.");
  const index = cleanCell(cell);
  if (index === null) return fail("That space is not on the card.");
  const value = current.card[index] ?? 0;
  if (index === FREE_CELL || value === 0) return fail("Pick a numbered space.");
  if (current.marked.includes(index)) return fail("That space is already marked.");

  const marked = [...current.marked, index];
  const players = state.players.map((player) =>
    player.id === current.id
      ? {
          ...player,
          marked,
          powerUps: { ...player.powerUps, wild: player.powerUps.wild - 1 },
        }
      : player
  );
  let next: DiceBingoState = { ...state, players };
  next = pushLog(next, `${current.name} used a Wild Card on ${value}.`, now);

  const win = winningCellsFor(marked, playPattern(state.settings));
  if (win) return ok(bump(finishGame(next, current.id, win, now)));

  /* The Wild Card marks one space and ends the roll. */
  if (state.phase === "mark" && state.bonusRoll) {
    next = { ...next, phase: "roll", bonusRoll: true, turnStartedAt: now };
    next = pushLog(next, `${current.name} takes the bonus roll.`, now);
  } else {
    next = passTurn(next, now);
  }
  return ok(bump(next));
}

/** One public entry point for server actions. */
export function applyDiceAction(
  state: DiceBingoState,
  actorId: string,
  action: unknown,
  rng: () => number = Math.random,
  now: number = Date.now()
): ActionResult {
  if (!action || typeof action !== "object" || typeof (action as { type?: unknown }).type !== "string") {
    return fail("Send an action.");
  }
  const player = state.players.find((item) => item.id === actorId);
  if (!player) return fail("You are not in this room.");
  const data = action as Record<string, unknown>;
  const active = state.players[state.turnIndex] ?? state.players[0];

  switch (data.type) {
    case "ready":
      return setReady(state, actorId, data.ready === true);
    case "avatar":
      return setAvatar(state, actorId, data.avatar);
    case "settings":
      return updateSettings(state, actorId, data.settings);
    case "kick":
      return kickPlayer(state, actorId, String(data.playerId ?? ""));
    case "start":
      return startRound(state, actorId, rng, now);
    case "roll":
      if (actorId !== active.id) return fail("Wait for your turn.");
      return rollForActive(state, rng, now);
    case "reroll":
      if (actorId !== active.id) return fail("Wait for your turn.");
      return rerollForActive(state, rng, now);
    case "pass":
      return passForActive(state, actorId, now);
    case "mark":
      return applyMark(state, actorId, data.cell, rng, now);
    case "wild":
      return applyWild(state, actorId, data.cell, now);
    case "rematchVote":
      return voteRematch(state, actorId, now);
    case "backToLobby":
      return backToLobby(state, actorId, now);
    default:
      return fail("That action is not known.");
  }
}

/**
 * Plays a full turn for the active player when the turn timer has run out.
 * The server calls this before it reads or changes a room.
 */
export function autoPlayExpired(
  state: DiceBingoState,
  now: number = Date.now(),
  rng: () => number = Math.random
): DiceBingoState {
  if (state.status !== "playing" || state.settings.turnTimer <= 0) return state;
  if (now - state.turnStartedAt < state.settings.turnTimer * 1000) return state;

  const starter = activePlayer(state);
  let next = pushLog(
    state,
    `Time ran out for ${starter.name}. The turn plays for them.`,
    now
  );
  const startIndex = next.turnIndex;

  for (let guard = 0; guard < 24; guard += 1) {
    if (next.status !== "playing") break;

    if (next.phase === "roll") {
      const rolled = rollForActive(next, rng, now);
      if (!rolled.ok) break;
      next = rolled.state;
    } else if (next.phase === "reroll") {
      const player = activePlayer(next);
      const acted =
        rerollsLeft(player) > 0
          ? rerollForActive(next, rng, now)
          : passForActive(next, player.id, now);
      if (!acted.ok) break;
      next = acted.state;
    } else if (next.phase === "mark") {
      const cells = legalMarkCells(next);
      if (!cells.length) break;
      const marked = applyMark(next, activePlayer(next).id, cells[0], rng, now);
      if (!marked.ok) break;
      next = marked.state;
    }

    if (next.status !== "playing") break;
    /* A bonus roll keeps the same player, so the loop rolls for them again. */
    if (next.turnIndex !== startIndex) break;
  }

  return bump(next);
}

/** True when marking this cell completes the current winning pattern. */
function cellWins(player: DiceBingoPlayer, cell: number, pattern: BingoPattern): boolean {
  return winningCellsFor([...player.marked, cell], pattern) !== null;
}

/** The best numbered cell to mark, so the computer works toward the pattern. */
function bestComputerCell(player: DiceBingoPlayer, cells: number[], pattern: BingoPattern): number {
  for (const cell of cells) {
    if (cellWins(player, cell, pattern)) return cell;
  }
  let best = cells[0] ?? 0;
  let bestScore = -1;
  for (const cell of cells) {
    const marked = [...player.marked, cell];
    let score = 0;
    for (const target of winningTargets(pattern)) {
      if (!target.includes(cell)) continue;
      const have = target.filter((item) => isMarked(marked, item)).length;
      const near = have === target.length - 1 ? 0.25 : 0;
      score = Math.max(score, have / target.length + near);
    }
    if (score > bestScore) {
      bestScore = score;
      best = cell;
    }
  }
  return best;
}

/** A numbered cell the active player can mark with a Wild Card, if any. */
function unmarkedCells(player: DiceBingoPlayer): number[] {
  const cells: number[] = [];
  for (let cell = 0; cell < 25; cell += 1) {
    if (cell === FREE_CELL || player.marked.includes(cell)) continue;
    if ((player.card[cell] ?? 0) > 0) cells.push(cell);
  }
  return cells;
}

/**
 * The next move for a computer player, or null when it is not the computer's
 * turn. The computer rolls, re-rolls while it can, passes when it cannot, and
 * marks the space that helps its winning pattern most.
 */
export function computerAction(state: DiceBingoState): DiceBingoAction | null {
  if (state.status !== "playing") return null;
  const player = activePlayer(state);
  if (!player.computer) return null;
  const pattern = playPattern(state.settings);
  const wildReady = powerUpsOn(state.settings) && player.powerUps.wild > 0;

  if (state.phase === "roll") return { type: "roll" };

  if (state.phase === "reroll") {
    if (wildReady) {
      const winning = unmarkedCells(player).find((cell) => cellWins(player, cell, pattern));
      if (winning !== undefined) return { type: "wild", cell: winning };
    }
    if (rerollsLeft(player) > 0) return { type: "reroll" };
    if (wildReady) {
      const cells = unmarkedCells(player);
      if (cells.length > 0) return { type: "wild", cell: bestComputerCell(player, cells, pattern) };
    }
    return { type: "pass" };
  }

  const cells = legalMarkCells(state);
  if (cells.length === 0) return null;
  const legalWin = cells.some((cell) => cellWins(player, cell, pattern));
  if (wildReady && !legalWin) {
    const winning = unmarkedCells(player).find((cell) => cellWins(player, cell, pattern));
    if (winning !== undefined) return { type: "wild", cell: winning };
  }
  return { type: "mark", cell: bestComputerCell(player, cells, pattern) };
}

export type ComputerOpponent = {
  name: string;
  characterId: string;
};

/** Starts a solo game with one person against 1 to 7 computer characters. */
export function createComputerGame(
  input: {
    name?: string;
    avatar?: number;
    opponents?: ComputerOpponent[];
  },
  settings: DiceBingoSettings | Partial<DiceBingoSettings> = DEFAULT_SETTINGS,
  rng: () => number = Math.random,
  now: number = Date.now()
): DiceBingoState {
  const list: ComputerOpponent[] = (input.opponents ?? [])
    .slice(0, MAX_PLAYERS - 1)
    .map((item) => ({
      name: cleanName(item.name, "Computer"),
      characterId: cleanName(item.characterId, ""),
    }));
  if (list.length === 0) list.push({ name: "Computer", characterId: "" });

  const seats = 1 + list.length;
  const clean: DiceBingoSettings = {
    ...cleanSettings(settings),
    maxPlayers: seats,
    turnTimer: 0,
  };
  let state = createLobby(
    {
      id: "local-0",
      name: cleanName(input.name, "You"),
      avatar: avatarFor(input.avatar ?? 0),
    },
    clean,
    now
  );
  list.forEach((item, index) => {
    const added = addPlayer(state, {
      id: `computer-${index + 1}`,
      name: item.name,
      avatar: avatarFor(index + 1),
    });
    if (added.ok) state = added.state;
  });
  const characters = new Map(list.map((item, index) => [`computer-${index + 1}`, item.characterId]));
  state = bump({
    ...state,
    players: state.players.map((player) => ({
      ...player,
      ready: true,
      ...(characters.has(player.id)
        ? { computer: true, characterId: characters.get(player.id) }
        : {}),
    })),
  });
  const started = startRound(state, state.hostId, rng, now);
  return started.ok ? started.state : state;
}

/** Starts a pass-and-play game with 2-8 people on one device. */
export function createLocalGame(
  names: string[],
  settings: DiceBingoSettings | Partial<DiceBingoSettings> = DEFAULT_SETTINGS,
  rng: () => number = Math.random,
  now: number = Date.now()
): DiceBingoState {
  const clean = names
    .map((name, index) => cleanName(name, `Player ${index + 1}`))
    .slice(0, MAX_PLAYERS);
  while (clean.length < MIN_PLAYERS) clean.push(`Player ${clean.length + 1}`);
  const playersInput = clean.map((name, index) => ({
    id: `local-${index}`,
    name,
    avatar: index % AVATARS.length,
  }));
  let state = createLobby(playersInput[0], { ...cleanSettings(settings), maxPlayers: clean.length }, now);
  for (const player of playersInput.slice(1)) {
    const added = addPlayer(state, { ...player, avatar: player.avatar });
    if (added.ok) state = added.state;
  }
  /* On one device every seat is present, so no ready step is needed. */
  state = bump({
    ...state,
    players: state.players.map((player) => ({ ...player, ready: true })),
  });
  const started = startRound(state, state.hostId, rng, now);
  return started.ok ? started.state : state;
}

/** True when the last round of a tournament has ended. */
export function tournamentOver(state: DiceBingoState): boolean {
  return (
    state.settings.tournament &&
    state.status === "finished" &&
    (state.tournamentRound ?? 0) >= state.settings.tournamentRounds
  );
}

/** The players with the most points when a tournament has ended, else none. */
export function tournamentChampions(state: DiceBingoState): DiceBingoPlayer[] {
  if (!tournamentOver(state)) return [];
  const top = Math.max(...state.players.map((player) => player.points ?? 0));
  return state.players.filter((player) => (player.points ?? 0) === top);
}

/** A safe view for one viewer: only their card is sent, plus the winner's card at the end. */
export function roomView(
  state: DiceBingoState,
  viewerId: string | null,
  code = "",
  now: number = Date.now()
): DiceBingoRoomView {
  const me = viewerId ? state.players.find((player) => player.id === viewerId) ?? null : null;
  const active = activePlayer(state);
  const winner = state.status === "finished"
    ? state.players.find((player) => player.id === state.winnerId) ?? null
    : null;

  return {
    code,
    version: state.version,
    round: state.round,
    status: state.status,
    hostId: state.hostId,
    settings: { ...state.settings },
    players: state.players.map((player) => ({
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      isHost: player.isHost,
      ready: player.ready,
      markedCount: player.marked.length,
      rerolls: rerollsLeft(player),
      wins: player.wins ?? 0,
      points: player.points ?? 0,
      isWinner: state.status === "finished" && player.id === state.winnerId,
      ...(player.computer ? { computer: true } : {}),
      ...(player.characterId ? { characterId: player.characterId } : {}),
    })),
    you: me
      ? {
          id: me.id,
          name: me.name,
          avatar: me.avatar,
          isHost: me.isHost,
          ready: me.ready,
          card: [...me.card],
          marked: [...me.marked],
          rerolls: rerollsLeft(me),
          powerUps: { ...me.powerUps },
          rematchVoted: state.rematchVotes.includes(me.id),
        }
      : null,
    activePlayerId: active.id,
    activePlayerName: active.name,
    turnIndex: state.turnIndex,
    phase: state.phase,
    dice: [...state.dice],
    available: availableNumbers(state.dice),
    bonusRoll: state.bonusRoll,
    turnStartedAt: state.turnStartedAt,
    winnerId: state.winnerId,
    winnerName: winner?.name ?? "",
    winningCells: [...state.winningCells],
    winningPattern: state.winningPattern,
    winningCard: winner ? [...winner.card] : null,
    winningMarked: winner ? [...winner.marked] : [],
    result: state.result,
    rematchCount: state.rematchVotes.length,
    log: state.log.slice(-24).map((entry) => ({ ...entry })),
    roundHistory: state.roundHistory.slice(-8).map((entry) => ({ ...entry })),
    tournamentRound: state.tournamentRound ?? 0,
    serverNow: now,
  };
}

/** Players ordered for the winner screen: the winner first, then most marks. */
export function rankedPlayers(state: DiceBingoState): DiceBingoPlayer[] {
  return [...state.players].sort((a, b) => {
    if (a.id === state.winnerId) return -1;
    if (b.id === state.winnerId) return 1;
    return b.marked.length - a.marked.length || a.name.localeCompare(b.name);
  });
}
