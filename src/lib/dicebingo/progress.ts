/**
 * Account progress for Dice Bingo: games won, chosen dice, achievements and
 * trophies. Signed-in players keep this in the database, so it follows them
 * to any device.
 */

import { dbConnect } from "../mongodb";
import { DiceBingoProgress, User } from "../models";
import { boardName } from "../board-name";
import {
  CARD_THEMES,
  DICE_STYLES,
  cardTheme,
  cleanDiceProgress,
  dailyPrevKey,
  diceTitle,
  diceUnlocked,
  isDailyKey,
  isDiceWinKind,
  themeUnlocked,
  winIncrements,
  type DiceProgress,
  type DiceWinKind,
} from "./engine";

const MAX_MERGE_WINS = 500;
const FIELDS = "wins dice theme onlineWins matchWins tournamentWins dailyPlayed dailyWon dailyRun";

/** Makes sure the account has a progress record. Two first saves at once are safe. */
async function ensureProgress(userId: string): Promise<void> {
  try {
    await DiceBingoProgress.updateOne(
      { userId },
      {
        $setOnInsert: {
          dice: DICE_STYLES[0].id,
          theme: CARD_THEMES[0].id,
          dailyPlayed: "",
          dailyWon: "",
          dailyRun: 0,
          lastMergeToken: "",
        },
      },
      { upsert: true }
    );
  } catch (error) {
    /* A second request made the record at the same time. It is there now. */
    if ((error as { code?: number }).code !== 11000) throw error;
  }
}

/** The wins, dice, trophies and achievements on one account. */
export async function loadDiceProgress(userId: string): Promise<DiceProgress> {
  await dbConnect();
  const doc = await DiceBingoProgress.findOne({ userId }).select(FIELDS).lean();
  return cleanDiceProgress(doc);
}

/** Adds one game won to the account and returns the new totals. */
export async function addDiceWin(userId: string, kind: unknown = "local"): Promise<DiceProgress> {
  await dbConnect();
  const safeKind: DiceWinKind = isDiceWinKind(kind) ? kind : "local";
  await ensureProgress(userId);
  const doc = await DiceBingoProgress.findOneAndUpdate(
    { userId },
    { $inc: { wins: 1, ...winIncrements(safeKind) } },
    { new: true }
  )
    .select(FIELDS)
    .lean();
  return cleanDiceProgress(doc);
}

/** Saves the chosen dice style when the wins on the account have unlocked it. */
export async function setDiceChoice(
  userId: string,
  id: unknown
): Promise<{ progress: DiceProgress } | { error: string }> {
  const wanted = typeof id === "string" ? id : "";
  if (!DICE_STYLES.some((item) => item.id === wanted)) {
    return { error: "That dice style is not known." };
  }
  const current = await loadDiceProgress(userId);
  if (!diceUnlocked(wanted, current.wins)) {
    return { error: "Win more games to unlock that dice style." };
  }
  await ensureProgress(userId);
  await DiceBingoProgress.updateOne({ userId }, { $set: { dice: wanted } });
  return { progress: { ...current, dice: wanted } };
}

/** Saves the chosen card theme when the wins on the account have unlocked it. */
export async function setCardTheme(
  userId: string,
  id: unknown
): Promise<{ progress: DiceProgress } | { error: string }> {
  const wanted = typeof id === "string" ? id : "";
  if (!CARD_THEMES.some((item) => item.id === wanted)) {
    return { error: "That card theme is not known." };
  }
  const current = await loadDiceProgress(userId);
  if (!themeUnlocked(wanted, current.wins)) {
    return { error: "Win more games to unlock that card theme." };
  }
  await ensureProgress(userId);
  await DiceBingoProgress.updateOne({ userId }, { $set: { theme: wanted } });
  return { progress: { ...current, theme: wanted } };
}

/** Uses one daily try: saves today as played unless it is already used. */
export async function startDiceDaily(
  userId: string,
  date: string
): Promise<{ progress: DiceProgress } | { error: string }> {
  if (!isDailyKey(date)) return { error: "Send a real daily date." };
  await dbConnect();
  await ensureProgress(userId);
  const doc = await DiceBingoProgress.findOneAndUpdate(
    { userId, dailyPlayed: { $ne: date } },
    { $set: { dailyPlayed: date } },
    { new: true }
  )
    .select(FIELDS)
    .lean();
  if (!doc) return { error: "Today's challenge is already used." };
  return { progress: cleanDiceProgress(doc) };
}

export type DailySave = { progress: DiceProgress; run: number; bonus: number };

/**
 * Saves today's daily result one time. A win adds one game win and keeps the
 * day run. Every third day in a row adds one bonus win.
 */
export async function finishDiceDaily(
  userId: string,
  date: string,
  won: boolean
): Promise<DailySave | { error: string }> {
  if (!isDailyKey(date)) return { error: "Send a real daily date." };
  await dbConnect();
  const doc = await DiceBingoProgress.findOne({ userId }).select(FIELDS).lean();
  const before = cleanDiceProgress(doc);
  if (before.dailyPlayed !== date) return { error: "Start today's challenge first." };
  if (before.dailyWon === date) return { error: "Today's result is already saved." };

  let run = 0;
  let bonus = 0;
  const set: Record<string, unknown> = {};
  const inc: Record<string, number> = {};
  if (won) {
    run = before.dailyWon === dailyPrevKey(date) ? before.dailyRun + 1 : 1;
    bonus = run % 3 === 0 ? 1 : 0;
    set.dailyWon = date;
    set.dailyRun = run;
    inc.wins = 1 + bonus;
  } else {
    set.dailyRun = 0;
  }
  const update: Record<string, unknown> = {};
  if (Object.keys(set).length > 0) update.$set = set;
  if (Object.keys(inc).length > 0) update.$inc = inc;
  const saved = await DiceBingoProgress.findOneAndUpdate(
    { userId, dailyPlayed: date, dailyWon: { $ne: date } },
    update,
    { new: true }
  )
    .select(FIELDS)
    .lean();
  if (!saved) return { error: "Today's result is already saved." };
  return { progress: cleanDiceProgress(saved), run, bonus };
}

/**
 * Adds the browser's guest wins to the account. The same `token` is only
 * added one time, so a retry or a second tab cannot add these wins twice.
 * A guest dice or card theme choice is kept when it is unlocked and is a higher set.
 */
export async function mergeDiceProgress(
  userId: string,
  input: unknown,
  token: string
): Promise<DiceProgress> {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const guestWins = Math.min(MAX_MERGE_WINS, Math.max(0, Math.floor(Number(raw.wins))));
  const wanted = typeof raw.dice === "string" ? raw.dice : "";
  const wantedTheme = typeof raw.theme === "string" ? raw.theme : "";
  const mergeToken = token.trim().slice(0, 80);
  await dbConnect();
  if (!Number.isFinite(guestWins) || guestWins <= 0 || !mergeToken) return loadDiceProgress(userId);

  await ensureProgress(userId);
  /* One atomic update adds the wins only when this browser token is new. */
  const doc = await DiceBingoProgress.findOneAndUpdate(
    { userId, lastMergeToken: { $ne: mergeToken } },
    { $inc: { wins: guestWins }, $set: { lastMergeToken: mergeToken } },
    { new: true }
  )
    .select(FIELDS)
    .lean();
  if (!doc) return loadDiceProgress(userId);

  const progress = cleanDiceProgress(doc);
  const guestStyle = DICE_STYLES.find((item) => item.id === wanted);
  const currentStyle = DICE_STYLES.find((item) => item.id === progress.dice);
  if (
    guestStyle &&
    diceUnlocked(guestStyle.id, progress.wins) &&
    guestStyle.set > (currentStyle?.set ?? 0)
  ) {
    await DiceBingoProgress.updateOne({ userId }, { $set: { dice: guestStyle.id } });
    progress.dice = guestStyle.id;
  }
  const guestTheme = CARD_THEMES.find((item) => item.id === wantedTheme);
  if (
    guestTheme &&
    themeUnlocked(guestTheme.id, progress.wins) &&
    guestTheme.set > cardTheme(progress.theme).set
  ) {
    await DiceBingoProgress.updateOne({ userId }, { $set: { theme: guestTheme.id } });
    progress.theme = guestTheme.id;
  }
  /* A newer daily try from this browser takes over the account's daily state. */
  const guestPlayed = isDailyKey(raw.dailyPlayed) ? raw.dailyPlayed : "";
  if (guestPlayed && guestPlayed > progress.dailyPlayed) {
    const daily = {
      dailyPlayed: guestPlayed,
      dailyWon: isDailyKey(raw.dailyWon) && raw.dailyWon <= guestPlayed ? raw.dailyWon : "",
      dailyRun: Math.min(100_000, Math.max(0, Math.floor(Number(raw.dailyRun)) || 0)),
    };
    await DiceBingoProgress.updateOne({ userId }, { $set: daily });
    Object.assign(progress, daily);
  }
  return progress;
}

export type DiceLeaderRow = {
  name: string;
  wins: number;
  tournamentWins: number;
  title: string;
};

/** The players with the most Dice Bingo wins, for the top players board. */
export async function topDicePlayers(limit = 10): Promise<DiceLeaderRow[]> {
  await dbConnect();
  const count = Math.max(1, Math.min(25, Math.floor(limit)));
  const docs = await DiceBingoProgress.find({ wins: { $gt: 0 } })
    .sort({ wins: -1, tournamentWins: -1, updatedAt: 1 })
    .limit(count)
    .select("userId onlineWins matchWins tournamentWins wins")
    .lean();
  if (docs.length === 0) return [];

  const ids = docs.map((doc) => doc.userId).filter((id) => /^[a-f0-9]{24}$/.test(id));
  const users = await User.find({ _id: { $in: ids } }).select("name anonymousBoards").lean();
  const accounts = new Map(
    users.map((user) => [
      String(user._id),
      { name: user.name ?? "", anonymous: Boolean(user.anonymousBoards) },
    ])
  );

  const rows: DiceLeaderRow[] = [];
  for (const doc of docs) {
    const account = accounts.get(doc.userId);
    if (!account) continue;
    const progress = cleanDiceProgress(doc);
    rows.push({
      name: account.anonymous ? "Anonymous" : boardName(account.name || "Player"),
      wins: progress.wins,
      tournamentWins: progress.tournamentWins,
      title: diceTitle(progress),
    });
  }
  return rows;
}
