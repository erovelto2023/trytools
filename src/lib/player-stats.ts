/**
 * The player record behind badges, streaks and the daily boards. Every write
 * goes through this file, so one action can update the day count, the tool
 * list, the game record and the badges together.
 */

import { dbConnect } from "./mongodb";
import {
  BadgeAward,
  DailyResult,
  PlayerStats,
  User,
  type PlayerGameRecord,
} from "./models";
import {
  BADGES,
  CARD_GAME_KEYS,
  earnedBadges,
  isGameKey,
  type BadgeFacts,
  type BadgeId,
  type GameKey,
} from "./badges";
import { boardName } from "./board-name";
import { dailyDealNumber } from "./daily";
import { effectivePlan } from "./plans";
import { countFinishedChallenges } from "./community-db";
import { addUtcDays, utcDateKey } from "./word-guess/date";

export type { GameKey };
export { isGameKey };

export type Session = { id: string; name: string };

export type GameResult = {
  game: GameKey;
  won: boolean;
  /** A drawn game is played and drawn, never a win or a loss. */
  drawn?: boolean;
  moves: number;
  timeMs: number;
  seed: number;
  /** Chess only: 1 easy, 2 normal, 3 hard. Left out for a game with a person. */
  level?: number;
  /** True for a game against another person, not the computer. */
  person?: boolean;
  /** 2048 only: the score at the end of the board. */
  score?: number;
  /** 2048 only: the highest tile on the board. */
  tile?: number;
};

export type PlayerSnapshot = {
  toolsUsed: number;
  daysUsed: number;
  currentStreak: number;
  bestStreak: number;
  games: Record<string, PlayerGameRecord>;
  /** Chess wins against the Hard computer. */
  chessHardWins: number;
  /** Chess wins against another person. */
  chessPeopleWins: number;
  nightOwl: boolean;
  badgeIds: BadgeId[];
};

const EMPTY_RECORD: PlayerGameRecord = {
  played: 0,
  won: 0,
  drawn: 0,
  bestTimeMs: null,
  bestMoves: null,
  bestScore: null,
  bestTile: null,
  streak: 0,
  bestStreak: 0,
};

/** Reads the live name into the record and creates it on first use. */
async function loadPlayer(session: Session) {
  const existing = await PlayerStats.findOne({ userId: session.id });
  if (existing) {
    if (session.name && existing.name !== session.name) existing.name = session.name;
    return existing;
  }
  return new PlayerStats({ userId: session.id, name: session.name });
}

/** Adds today to the day list and moves the streak forward by one rule. */
function markDay(doc: InstanceType<typeof PlayerStats>, day: string): void {
  if (!doc.days.includes(day)) {
    doc.days.push(day);
    if (doc.days.length > 400) doc.days = doc.days.slice(-400);
  }

  const streak = doc.streak ?? { current: 0, best: 0, lastDay: "" };
  if (streak.lastDay === day) return;

  const yesterday = addUtcDays(day, -1);
  const current = yesterday !== null && streak.lastDay === yesterday ? streak.current + 1 : 1;
  doc.streak = { current, best: Math.max(streak.best, current), lastDay: day };
}

async function saveDailyResult(
  session: Session,
  result: { day: string; game: string; won: boolean; moves: number; timeMs: number; attempts: number }
): Promise<void> {
  const account = await User.findById(session.id).select("name anonymousBoards").lean();
  const name = account?.anonymousBoards ? "Anonymous" : boardName(account?.name ?? session.name);

  /* The first finished round of the day is the one that counts. */
  await DailyResult.updateOne(
    { userId: session.id, day: result.day, game: result.game },
    {
      $setOnInsert: {
        userId: session.id,
        /* A board never holds a full account name, and Anonymous when chosen. */
        name,
        day: result.day,
        game: result.game,
        won: result.won,
        moves: result.moves,
        timeMs: result.timeMs,
        attempts: result.attempts,
      },
    },
    { upsert: true }
  );
}

/**
 * Gives every badge the record has earned and returns only the new ones, so a
 * caller can show one notice per badge.
 */
export async function grantBadges(
  session: Session,
  doc: InstanceType<typeof PlayerStats>
): Promise<BadgeId[]> {
  const [user, wordPlayed, wordWins, challengesFinished] = await Promise.all([
    User.findById(session.id)
      .select("plan planStatus planRenewsAt cancelAtPeriodEnd avatar bio")
      .lean(),
    DailyResult.countDocuments({ userId: session.id, game: "word-guess" }),
    DailyResult.countDocuments({ userId: session.id, game: "word-guess", won: true }),
    countFinishedChallenges(session.id),
  ]);

  const games = (doc.games ?? {}) as Record<string, PlayerGameRecord>;
  const cardRecords = CARD_GAME_KEYS.map((key) => games[key]).filter(Boolean);

  const facts: BadgeFacts = {
    toolsUsed: doc.tools.length,
    daysUsed: doc.days.length,
    currentStreak: doc.streak.current,
    bestStreak: doc.streak.best,
    cardWins: cardRecords.reduce((sum, record) => sum + (record?.won ?? 0), 0),
    gamesWon: CARD_GAME_KEYS.filter((key) => (games[key]?.won ?? 0) > 0),
    chessWins: games.chess?.won ?? 0,
    chessHardWins: doc.chessHardWins ?? 0,
    chessPeopleWins: doc.chessPeopleWins ?? 0,
    checkersWins: games.checkers?.won ?? 0,
    battleshipWins: games.battleship?.won ?? 0,
    wordPlayed,
    wordWins,
    nightOwl: Boolean(doc.nightOwl),
    hasPhoto: Boolean(user?.avatar),
    hasBio: (user?.bio ?? "").trim().length >= 40,
    paid: user ? effectivePlan(user) !== "free" : false,
    challengesFinished,
  };

  const earned = earnedBadges(facts);
  if (!earned.length) return [];

  const already = await BadgeAward.find({ userId: session.id, badgeId: { $in: earned } })
    .select("badgeId")
    .lean();
  const held = new Set(already.map((award) => award.badgeId));
  const fresh = earned.filter((id) => !held.has(id));
  if (!fresh.length) return [];

  try {
    await BadgeAward.insertMany(
      fresh.map((badgeId) => ({ userId: session.id, badgeId })),
      { ordered: false }
    );
    return fresh;
  } catch {
    /* Two requests can race. Report only the badges this call added. */
    const now = await BadgeAward.find({ userId: session.id, badgeId: { $in: fresh } })
      .select("badgeId")
      .lean();
    const raced = new Set(now.map((award) => award.badgeId));
    return fresh.filter((id) => !raced.has(id));
  }
}

/** Marks a day as active and, when a tool is given, records that tool. */
export async function touchPlayer(
  session: Session,
  options: { tool?: string; hour?: number } = {}
): Promise<{ streak: number; newBadges: BadgeId[] }> {
  await dbConnect();

  const day = utcDateKey();
  const doc = await loadPlayer(session);
  markDay(doc, day);

  const tool = (options.tool ?? "").trim();
  if (/^[a-z0-9-]{1,60}$/.test(tool) && !doc.tools.includes(tool)) {
    doc.tools.push(tool);
    if (doc.tools.length > 500) doc.tools = doc.tools.slice(-500);
  }

  if (typeof options.hour === "number" && options.hour >= 0 && options.hour < 5) {
    doc.nightOwl = true;
  }

  await doc.save();
  return { streak: doc.streak.current, newBadges: await grantBadges(session, doc) };
}

/** Saves one finished card deal. A win also enters a daily board. */
export async function recordGame(
  session: Session,
  result: GameResult
): Promise<{ record: PlayerGameRecord; newBadges: BadgeId[] }> {
  await dbConnect();

  const day = utcDateKey();
  const doc = await loadPlayer(session);
  markDay(doc, day);

  const games = (doc.games ?? {}) as Record<string, PlayerGameRecord>;
  const before = games[result.game] ?? EMPTY_RECORD;
  const moves = Math.max(1, Math.floor(result.moves));
  const timeMs = Math.max(1, Math.floor(result.timeMs));
  const drawn = result.drawn === true;
  const won = result.won && !drawn;
  /* 2048 sends a score. Other games send none, so they keep a null. */
  const score =
    typeof result.score === "number" && Number.isFinite(result.score) && result.score >= 0
      ? Math.floor(result.score)
      : null;
  const bestScore =
    score === null
      ? (before.bestScore ?? null)
      : before.bestScore == null
        ? score
        : Math.max(before.bestScore, score);
  const tile =
    typeof result.tile === "number" && Number.isFinite(result.tile) && result.tile >= 2
      ? Math.floor(result.tile)
      : null;
  const bestTile =
    tile === null
      ? (before.bestTile ?? null)
      : before.bestTile == null
        ? tile
        : Math.max(before.bestTile, tile);

  const record: PlayerGameRecord = {
    played: before.played + 1,
    won: before.won + (won ? 1 : 0),
    drawn: (before.drawn ?? 0) + (drawn ? 1 : 0),
    bestTimeMs: won
      ? before.bestTimeMs === null
        ? timeMs
        : Math.min(before.bestTimeMs, timeMs)
      : before.bestTimeMs,
    bestMoves: won
      ? before.bestMoves === null
        ? moves
        : Math.min(before.bestMoves, moves)
      : before.bestMoves,
    bestScore,
    bestTile,
    streak: won ? before.streak + 1 : 0,
    bestStreak: won ? Math.max(before.bestStreak, before.streak + 1) : before.bestStreak,
  };

  games[result.game] = record;
  doc.games = games;
  doc.markModified("games");

  /* A win on Hard is the only level that gets its own count. */
  if (result.game === "chess" && won && result.level === 3) {
    doc.chessHardWins = (doc.chessHardWins ?? 0) + 1;
  }

  /* A win against a person also counts on its own badge. */
  if (result.game === "chess" && won && result.person) {
    doc.chessPeopleWins = (doc.chessPeopleWins ?? 0) + 1;
  }

  await doc.save();

  if (result.won && result.game === "freecell") {
    const dailyNumber = dailyDealNumber(day);
    if (Math.abs(Math.floor(result.seed)) % 1_000_000 === dailyNumber) {
      await saveDailyResult(session, {
        day,
        game: result.game,
        won: true,
        moves,
        timeMs,
        attempts: 0,
      });
    }
  }

  return { record, newBadges: await grantBadges(session, doc) };
}

/** Saves one finished daily word round. */
export async function recordWordRound(
  session: Session,
  round: { day: string; won: boolean; attempts: number; timeMs: number }
): Promise<{ newBadges: BadgeId[] }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(round.day)) return { newBadges: [] };

  await dbConnect();

  const doc = await loadPlayer(session);
  markDay(doc, round.day);
  await doc.save();

  await saveDailyResult(session, {
    day: round.day,
    game: "word-guess",
    won: round.won,
    moves: 0,
    timeMs: Math.max(0, Math.min(86_400_000, Math.floor(round.timeMs))),
    attempts: Math.max(0, Math.min(6, Math.floor(round.attempts))),
  });

  return { newBadges: await grantBadges(session, doc) };
}

/** The record and the badges for a profile page or a dashboard card. */
export async function getPlayerSnapshot(session: Session): Promise<PlayerSnapshot> {
  await dbConnect();

  const [doc, awards] = await Promise.all([
    PlayerStats.findOne({ userId: session.id }).lean(),
    BadgeAward.find({ userId: session.id }).select("badgeId").lean(),
  ]);

  const held = new Set(awards.map((award) => award.badgeId));
  return {
    toolsUsed: doc?.tools.length ?? 0,
    daysUsed: doc?.days.length ?? 0,
    currentStreak: doc?.streak?.current ?? 0,
    bestStreak: doc?.streak?.best ?? 0,
    games: (doc?.games ?? {}) as Record<string, PlayerGameRecord>,
    chessHardWins: doc?.chessHardWins ?? 0,
    chessPeopleWins: doc?.chessPeopleWins ?? 0,
    nightOwl: Boolean(doc?.nightOwl),
    badgeIds: BADGES.map((badge) => badge.id).filter((id) => held.has(id)),
  };
}
