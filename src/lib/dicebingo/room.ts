/**
 * Database side of the Dice Bingo rooms. Rules live in engine.ts; this file
 * reads and writes rooms, and the server is the only place dice are rolled.
 */

import { dbConnect } from "../mongodb";
import { DiceBingoProgress, DiceBingoRoom } from "../models";
import { boardName } from "../board-name";
import { isPlayCode, newPlayCode } from "../play";
import { addDiceWin } from "./progress";
import {
  MAX_MATCH_WINS,
  MAX_REROLLS,
  addPlayer,
  applyDiceAction,
  autoPlayExpired,
  avatarFor,
  cleanDiceProgress,
  cleanName,
  cleanSettings,
  createLobby,
  diceTitle,
  leaveLobby,
  repairCards,
  roomView,
  tournamentChampions,
  type DiceBingoRoomView,
  type DiceBingoState,
  type DiceWinKind,
} from "./engine";

export { isPlayCode };

export type DiceRoomUser = { id: string; name: string };

function playerName(name: string): string {
  return cleanName(boardName(name), "Player");
}

function readState(value: unknown): DiceBingoState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as Partial<DiceBingoState>;
  if (!Array.isArray(state.players) || state.players.length === 0) return null;
  if (!state.settings || typeof state.settings !== "object") return null;
  if (typeof state.version !== "number") return null;
  /* Rooms saved before re-rolls existed get a full set of re-rolls. */
  const players = state.players.map((player) => ({
    ...player,
    wins: typeof player.wins === "number" ? player.wins : 0,
    points: typeof player.points === "number" ? player.points : 0,
    rerolls: typeof player.rerolls === "number" ? player.rerolls : MAX_REROLLS,
    powerUps: {
      wild: typeof player.powerUps?.wild === "number" ? player.powerUps.wild : 0,
    },
  }));
  return {
    ...state,
    settings: cleanSettings(state.settings),
    tournamentRound: typeof state.tournamentRound === "number" ? state.tournamentRound : 0,
    players,
  } as DiceBingoState;
}

async function writeState(
  code: string,
  oldVersion: number,
  state: DiceBingoState
): Promise<boolean> {
  const saved = await DiceBingoRoom.updateOne(
    { code, "state.version": oldVersion },
    { $set: { state, status: state.status } }
  );
  return saved.modifiedCount > 0;
}

/** Accounts that get a win when this change ends a game, with the kind of win. */
function finishedWinners(
  before: DiceBingoState,
  after: DiceBingoState
): { ids: string[]; kind: DiceWinKind } | null {
  if (before.status === "finished" || after.status !== "finished") return null;
  if (after.settings.tournament) {
    /* Every champion of a finished tournament gets the trophy and one win. */
    const ids = tournamentChampions(after)
      .filter((player) => !player.computer)
      .map((player) => player.id);
    return ids.length > 0 ? { ids, kind: "online-tournament" } : null;
  }
  const winner = after.players.find((player) => player.id === after.winnerId);
  if (!winner || winner.computer) return null;
  /* In Best of 3 a single bingo is not a win. The match win counts as one. */
  if (after.settings.bestOf && winner.wins < MAX_MATCH_WINS) return null;
  return { ids: [winner.id], kind: after.settings.bestOf ? "online-match" : "online" };
}

/** Adds the win to each winner's account. A failed save never stops the game. */
async function saveWinner(before: DiceBingoState, after: DiceBingoState): Promise<void> {
  const won = finishedWinners(before, after);
  if (!won) return;
  await Promise.all(
    won.ids.map((id) =>
      addDiceWin(id, won.kind).catch((cause) =>
        console.error("[dice-bingo] win save failed", cause)
      )
    )
  );
}

/** Adds each player's chosen dice and badge title to a room view. */
async function withPlayerBadges(
  view: DiceBingoRoomView,
  state: DiceBingoState
): Promise<DiceBingoRoomView> {
  try {
    const ids = state.players
      .filter((player) => !player.computer && /^[a-f0-9]{24}$/.test(player.id))
      .map((player) => player.id);
    if (ids.length === 0) return view;
    const docs = await DiceBingoProgress.find({ userId: { $in: ids } })
      .select("userId wins dice onlineWins matchWins tournamentWins")
      .lean();
    const byId = new Map(docs.map((doc) => [doc.userId, cleanDiceProgress(doc)]));
    return {
      ...view,
      players: view.players.map((player) => {
        const progress = byId.get(player.id);
        if (!progress) return player;
        return { ...player, dice: progress.dice, title: diceTitle(progress) };
      }),
    };
  } catch (cause) {
    console.error("[dice-bingo] player badges failed", cause);
    return view;
  }
}

/** Opens a new private room with the signed-in player as host. */
export async function createDiceRoom(
  user: DiceRoomUser,
  input: { settings?: unknown; avatar?: unknown } = {}
): Promise<{ code: string } | { error: string }> {
  await dbConnect();
  const now = Date.now();
  const settings = cleanSettings(input.settings);
  const state = createLobby(
    { id: user.id, name: playerName(user.name), avatar: avatarFor(input.avatar) },
    settings,
    now
  );

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = newPlayCode();
    try {
      await DiceBingoRoom.create({ code, state, status: state.status });
      return { code };
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  return { error: "Could not open a room. Try again." };
}

/** Takes a seat in a lobby. A player already in the room simply comes back. */
export async function joinDiceRoom(
  user: DiceRoomUser,
  code: string,
  input: { avatar?: unknown } = {}
): Promise<{ code: string } | { error: string }> {
  await dbConnect();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const room = await DiceBingoRoom.findOne({ code }).lean();
    if (!room) return { error: "No room has that code." };
    const state = readState(room.state);
    if (!state) return { error: "This room could not be read." };
    if (state.players.some((player) => player.id === user.id)) return { code };

    const joined = addPlayer(repairCards(state), {
      id: user.id,
      name: playerName(user.name),
      avatar: avatarFor(input.avatar ?? state.players.length),
    });
    if (!joined.ok) return { error: joined.error };
    if (await writeState(code, state.version, joined.state)) return { code };
  }

  return { error: "The room changed. Try again." };
}

/** The room for one viewer. Expired turns are played before the room is sent. */
export async function loadDiceRoom(
  code: string,
  userId: string | null
): Promise<DiceBingoRoomView | null> {
  await dbConnect();

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const room = await DiceBingoRoom.findOne({ code }).lean();
    if (!room) return null;
    const state = readState(room.state);
    if (!state) return null;

    const now = Date.now();
    /* Old rooms get fresh cards before any turn plays or any view is sent. */
    const repaired = repairCards(state, Math.random, now);
    const played = autoPlayExpired(repaired, now, Math.random);
    if (played.version === state.version) {
      return withPlayerBadges(roomView(state, userId, code, now), state);
    }
    if (await writeState(code, state.version, played)) {
      await saveWinner(state, played);
      return withPlayerBadges(roomView(played, userId, code, now), played);
    }
  }

  return null;
}

/** Applies one action from a player. Returns an error line, or ok when saved. */
export async function actInDiceRoom(
  user: DiceRoomUser,
  code: string,
  action: unknown
): Promise<{ ok: true } | { error: string }> {
  await dbConnect();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const room = await DiceBingoRoom.findOne({ code }).lean();
    if (!room) return { error: "No room has that code." };
    const state = readState(room.state);
    if (!state) return { error: "This room could not be read." };
    if (!state.players.some((player) => player.id === user.id)) {
      return { error: "You are not in this room." };
    }

    const now = Date.now();
    const repaired = repairCards(state, Math.random, now);
    const ready = autoPlayExpired(repaired, now, Math.random);
    if (ready.version !== repaired.version) {
      if (await writeState(code, state.version, ready)) {
        await saveWinner(state, ready);
        return { ok: true };
      }
      continue;
    }

    const result = applyDiceAction(repaired, user.id, action, Math.random, now);
    if (!result.ok) {
      /* Keep the fresh cards even when the action is refused. */
      if (repaired.version !== state.version) await writeState(code, state.version, repaired);
      return { error: result.error };
    }
    if (await writeState(code, state.version, result.state)) {
      await saveWinner(state, result.state);
      return { ok: true };
    }
  }

  return { error: "The room is busy. Try again." };
}

/** Leaves a lobby seat, or lets the host close a room that is not running. */
export async function closeDiceRoom(
  user: DiceRoomUser,
  code: string
): Promise<{ ok: true; deleted: boolean } | { error: string }> {
  await dbConnect();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const room = await DiceBingoRoom.findOne({ code }).lean();
    if (!room) return { error: "No room has that code." };
    const state = readState(room.state);
    if (!state) return { error: "This room could not be read." };
    if (!state.players.some((player) => player.id === user.id)) {
      return { error: "You are not in this room." };
    }

    if (state.status === "finished" && state.hostId === user.id) {
      const removed = await DiceBingoRoom.deleteOne({ code, "state.version": state.version });
      if (removed.deletedCount > 0) return { ok: true, deleted: true };
      continue;
    }

    if (state.status !== "lobby") {
      return { error: "Finish the round before you close the room." };
    }

    if (state.hostId === user.id) {
      const removed = await DiceBingoRoom.deleteOne({ code, "state.version": state.version });
      if (removed.deletedCount > 0) return { ok: true, deleted: true };
      continue;
    }

    const left = leaveLobby(state, user.id);
    if (!left.ok) return { error: left.error };
    if (await writeState(code, state.version, left.state)) {
      return { ok: true, deleted: false };
    }
  }

  return { error: "The room is busy. Try again." };
}
