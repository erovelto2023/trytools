/**
 * The database side of the two-player rooms. The rules live in play.ts; this
 * file reads and writes them, and the server is the only writer of a position.
 */

import { dbConnect } from "./mongodb";
import { PlayGame, PlayMessage } from "./models";
import { boardName } from "./board-name";
import { recordGame } from "./player-stats";
import {
  canJoin,
  checkDrawAction,
  checkMove,
  checkRematch,
  cleanMessage,
  colourFor,
  guestColour,
  isLiveRoom,
  newPlayCode,
  newRoomPosition,
  recordForPlayer,
  PLAY_CHAT_TAIL,
  PLAY_ROOM_HOURS,
  type PlayColour,
  type PlayMove,
  type RoomGame,
} from "./play";
import {
  checkersApply,
  checkersFromSave,
  checkersLastMoveLabel,
  checkersLegal,
  checkersOutcome,
  checkersToSave,
  newCheckers,
  type CheckersState,
} from "./checkers/engine";
import {
  battleAction,
  battleFromSave,
  battleOutcome,
  battleToSave,
  battleView,
  getVariant,
  newBattle,
  type BattleState,
} from "./battleship/engine";

export type PlayUser = { id: string; name: string };

export type RoomView = {
  code: string;
  game: string;
  /** The battleship variant, or "". */
  variant: string;
  /** Checkers or battleship data, already filtered for the viewer. */
  state: unknown;
  status: "waiting" | "playing" | "finished";
  fen: string;
  turn: PlayColour;
  moves: PlayMove[];
  host: { name: string; colour: PlayColour };
  guest: { name: string; colour: PlayColour } | null;
  /** The viewer's colour, or null for someone who is not in the game. */
  you: PlayColour | null;
  /** Always empty for a watcher. The chat is private to the two players. */
  chat: { id: string; name: string; text: string; at: string }[];
  result: string;
  winnerColour: PlayColour | null;
  /** A standing draw offer, seen from the viewer's side. */
  drawOffer: "you" | "them" | null;
  /** A rematch request, seen from the viewer's side. */
  rematch: "you" | "them" | null;
  notice: string;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
};

function shortName(name: string): string {
  return boardName(name) || "Player";
}

function chatView(messages: { _id: unknown; name: string; text: string; createdAt: Date }[]) {
  return messages.map((message) => ({
    id: String(message._id),
    name: message.name,
    text: message.text,
    at: new Date(message.createdAt).toISOString(),
  }));
}

async function roomChat(gameId: unknown) {
  const rows = await PlayMessage.find({ gameId: String(gameId) })
    .sort({ createdAt: -1 })
    .limit(PLAY_CHAT_TAIL)
    .lean();
  return chatView(rows.reverse());
}

/**
 * Game data for the room, safe for this viewer. Checkers has no secrets; a
 * battleship watcher gets nothing, and a player never sees a ship afloat.
 */
function roomState(
  game: {
    game: string;
    state?: unknown;
    hostColour: PlayColour;
    hostName: string;
    guestName: string;
  },
  you: PlayColour | null
): unknown {
  if (game.game === "checkers") {
    const state = checkersFromSave(game.state);
    return state ? checkersToSave(state) : null;
  }
  if (game.game === "battleship") {
    if (!you) return null;
    const state = battleFromSave(game.state);
    return state ? battleView(state, you, { w: game.hostName, b: game.guestName }) : null;
  }
  return null;
}

/** One game, written for the person who asks for it. */
export async function loadRoom(code: string, userId: string): Promise<RoomView | null> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return null;
  if (!isLiveRoom(game)) return null;

  const you = colourFor(game, userId);
  /* The chat belongs to the two players. A watcher never gets a line of it. */
  const chat = you ? await roomChat(game._id) : [];

  return {
    code: game.code,
    game: game.game,
    variant: game.variant ?? "",
    state: roomState(game, you),
    status: game.status,
    fen: game.fen,
    turn: game.turn,
    moves: (game.moves ?? []) as PlayMove[],
    host: { name: game.hostName, colour: game.hostColour },
    guest: game.guestId
      ? { name: game.guestName, colour: guestColour(game.hostColour) }
      : null,
    you,
    result: game.result ?? "",
    winnerColour: game.winnerId
      ? game.winnerId === game.hostId
        ? game.hostColour
        : guestColour(game.hostColour)
      : null,
    drawOffer: game.drawOfferBy
      ? game.drawOfferBy === userId
        ? "you"
        : "them"
      : null,
    rematch: game.rematchBy ? (game.rematchBy === userId ? "you" : "them") : null,
    notice: game.notice ?? "",
    startedAt: game.startedAt ? new Date(game.startedAt).toISOString() : null,
    endedAt: game.endedAt ? new Date(game.endedAt).toISOString() : null,
    createdAt: new Date(game.createdAt).toISOString(),
    chat,
  };
}

/** Opens a waiting room. The code is short and unique. */
export async function createGame(
  user: PlayUser,
  hostColour: PlayColour,
  game: RoomGame = "chess",
  variant = ""
): Promise<{ code: string } | { error: string }> {
  await dbConnect();

  const fleet = game === "battleship" ? getVariant(variant) : null;
  if (game === "battleship" && !fleet) return { error: "Pick a battleship fleet." };

  let fen = "";
  let turn: PlayColour = "w";
  let state: unknown = null;

  if (game === "checkers") {
    state = checkersToSave(newCheckers());
  } else if (fleet) {
    state = battleToSave(newBattle(fleet.id));
  } else {
    const start = newRoomPosition();
    fen = start.fen;
    turn = start.turn;
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = newPlayCode();
    try {
      await PlayGame.create({
        code,
        game,
        variant: fleet ? fleet.id : "",
        state,
        hostId: user.id,
        hostName: shortName(user.name),
        hostColour,
        status: "waiting",
        fen,
        turn,
        moves: [],
      });
      return { code };
    } catch (error) {
      /* A taken code is the only error worth retrying. */
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }

  return { error: "Could not start a game. Try again." };
}

/** Takes the open seat. Only one other player can join, and never the host. */
export async function joinGame(
  user: PlayUser,
  code: string
): Promise<{ code: string } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return { error: "No game has that code." };

  if (game.hostId === user.id) return { error: "This is your own game. Share the link instead." };
  if (!canJoin(game, user.id)) {
    return {
      error: game.status === "waiting" ? "That seat is taken." : "That game has already started.",
    };
  }

  const joined = await PlayGame.findOneAndUpdate(
    { code, status: "waiting", guestId: "" },
    {
      $set: {
        guestId: user.id,
        guestName: shortName(user.name),
        status: "playing",
        startedAt: new Date(),
      },
    },
    { new: true }
  ).lean();

  if (!joined) return { error: "That seat is taken." };
  return { code: joined.code };
}

export type OpenRoom = {
  code: string;
  game: string;
  variant: string;
  hostName: string;
  hostColour: PlayColour;
  createdAt: string;
};

/** Waiting rooms for the lobby, newest first. */
export async function openGames(): Promise<OpenRoom[]> {
  await dbConnect();
  const rows = await PlayGame.find({
    status: "waiting",
    guestId: "",
    createdAt: { $gt: new Date(Date.now() - PLAY_ROOM_HOURS * 3600_000) },
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return rows.map((game) => ({
    code: game.code,
    game: game.game ?? "chess",
    variant: game.variant ?? "",
    hostName: game.hostName,
    hostColour: game.hostColour,
    createdAt: new Date(game.createdAt).toISOString(),
  }));
}

/**
 * Writes the finished game to both player records, once. One caller claims the
 * room, so a fast last move and a resign cannot both count the game.
 */
async function recordFinished(code: string): Promise<void> {
  await dbConnect();

  const claimed = await PlayGame.findOneAndUpdate(
    { code, status: "finished", recorded: false },
    { $set: { recorded: true } },
    { new: true }
  ).lean();
  if (!claimed) return;

  const endedAt = claimed.endedAt ? new Date(claimed.endedAt).getTime() : Date.now();
  const startedAt = claimed.startedAt ? new Date(claimed.startedAt).getTime() : endedAt;
  const shape = {
    winnerId: claimed.winnerId,
    moves: (claimed.moves ?? []).length,
    startedAt,
    endedAt,
  };

  const players = [
    { id: claimed.hostId, name: claimed.hostName },
    ...(claimed.guestId ? [{ id: claimed.guestId, name: claimed.guestName }] : []),
  ];

  for (const player of players) {
    try {
      await recordGame(player, {
        game: (claimed.game ?? "chess") as "chess" | "checkers" | "battleship",
        ...recordForPlayer(shape, player.id),
        seed: 0,
        person: true,
      });
    } catch (error) {
      /* A failed record must not turn a finished game into an error. */
      console.error("[play] record failed", error);
    }
  }
}

/** One move, checked against the stored position. */
export async function moveInRoom(
  user: PlayUser,
  code: string,
  move: { from: unknown; to: unknown; promotion?: unknown }
): Promise<{ ok: true } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return { error: "No game has that code." };
  if (game.status !== "playing") return { error: "This game is not running." };

  const colour = colourFor(game, user.id);
  if (!colour) return { error: "You are not in this game." };

  if (game.game === "checkers") {
    return checkersMoveInRoom(
      {
        code: game.code,
        state: game.state,
        moves: (game.moves ?? []) as PlayMove[],
        hostId: game.hostId,
        guestId: game.guestId,
        hostColour: game.hostColour,
      },
      user,
      colour,
      move
    );
  }
  if (game.game === "battleship") {
    return { error: "This game fires from the fleet board." };
  }

  const checked = checkMove({
    fen: game.fen,
    playerColour: colour,
    turn: game.turn,
    moves: (game.moves ?? []) as PlayMove[],
    userId: user.id,
    move,
  });
  if (!checked.ok) return { error: checked.error };

  const winnerId =
    checked.wonBy === null
      ? ""
      : checked.wonBy === game.hostColour
        ? game.hostId
        : game.guestId;

  /* The position in the filter stops two fast moves from overwriting each other. */
  const written = await PlayGame.updateOne(
    { code, fen: game.fen, status: "playing" },
    {
      $set: {
        fen: checked.fen,
        turn: checked.turn,
        moves: checked.moves,
        status: checked.status,
        result: checked.result,
        winnerId,
        /* A move withdraws a draw offer that is still open. */
        drawOfferBy: "",
        notice: "",
        endedAt: checked.status === "finished" ? new Date() : null,
      },
    }
  );

  if (!written.modifiedCount) return { error: "The board changed. Look again." };

  if (checked.status === "finished") await recordFinished(code);
  return { ok: true };
}

/** One checkers move. The engine checks the rules and any forced jump. */
async function checkersMoveInRoom(
  game: {
    code: string;
    state: unknown;
    moves: PlayMove[];
    hostId: string;
    guestId: string;
    hostColour: PlayColour;
  },
  user: PlayUser,
  colour: PlayColour,
  move: { from: unknown; to: unknown }
): Promise<{ ok: true } | { error: string }> {
  const state = checkersFromSave(game.state);
  if (!state) return { error: "This game has no position." };

  const from = typeof move.from === "number" ? move.from : -1;
  const to = typeof move.to === "number" ? move.to : -1;
  const legal = checkersLegal(state).find((item) => item.from === from && item.to === to);
  if (!legal) return { error: "That move is not allowed." };

  const applied = checkersApply(state, colour, { from, to });
  if (!applied.ok) return { error: applied.error };

  const next = applied.state;
  const outcome = checkersOutcome(next);
  const label = checkersLastMoveLabel(state, legal);
  const moves: PlayMove[] = [
    ...game.moves,
    { from, to, promotion: "", label, by: user.id },
  ];

  const winnerId =
    outcome.winner === null
      ? ""
      : outcome.winner === game.hostColour
        ? game.hostId
        : game.guestId;

  const written = await PlayGame.updateOne(
    { code: game.code, status: "playing" },
    {
      $set: {
        state: checkersToSave(next),
        turn: next.turn,
        moves,
        status: outcome.finished ? "finished" : "playing",
        result: outcome.result,
        winnerId,
        drawOfferBy: "",
        notice: "",
        endedAt: outcome.finished ? new Date() : null,
      },
    }
  );

  if (!written.modifiedCount) return { error: "The board changed. Look again." };
  if (outcome.finished) await recordFinished(game.code);
  return { ok: true };
}

/** "A1" style name for a battleship square. */
function battleSquareName(size: number, index: number): string {
  const row = Math.floor(index / size);
  const col = index % size;
  return `${String.fromCharCode(65 + row)}${col + 1}`;
}

/** A short line for the action list, such as "Fire at C4". */
function battleLabel(size: number, action: unknown): string {
  const data = (action ?? {}) as { type?: unknown; square?: unknown; index?: unknown; axis?: unknown };
  if (data.type === "place") return "Fleet placed";
  if (data.type === "scan") return "Scan";
  if (data.type === "broadside") {
    const index = typeof data.index === "number" ? data.index : 0;
    return `Broadside ${data.axis === "col" ? `column ${index + 1}` : `row ${String.fromCharCode(65 + index)}`}`;
  }
  const square = typeof data.square === "number" ? data.square : 0;
  return `Fire at ${battleSquareName(size, square)}`;
}

/** One battleship action: place a fleet, fire, scan or fire a broadside. */
export async function battleInRoom(
  user: PlayUser,
  code: string,
  action: unknown
): Promise<{ ok: true } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return { error: "No game has that code." };
  if (game.game !== "battleship") return { error: "This room is not a battleship game." };
  if (game.status !== "playing") return { error: "This game is not running." };

  const colour = colourFor(game, user.id);
  if (!colour) return { error: "You are not in this game." };

  const state = battleFromSave(game.state);
  if (!state) return { error: "This game has no fleet." };

  const applied = battleAction(state, colour, action);
  if (!applied.ok) return { error: applied.error };

  const next = applied.state;
  const outcome = battleOutcome(next);
  const moves: PlayMove[] = [
    ...((game.moves ?? []) as PlayMove[]),
    {
      from: 0,
      to: 0,
      promotion: "",
      label: battleLabel(next.size, action),
      by: user.id,
    },
  ];

  const winnerId =
    outcome.winner === null
      ? ""
      : outcome.winner === game.hostColour
        ? game.hostId
        : game.guestId;

  const written = await PlayGame.updateOne(
    { code, status: "playing" },
    {
      $set: {
        state: battleToSave(next),
        turn: next.turn,
        moves,
        status: outcome.finished ? "finished" : "playing",
        result: outcome.result,
        winnerId,
        drawOfferBy: "",
        notice: "",
        endedAt: outcome.finished ? new Date() : null,
      },
    }
  );

  if (!written.modifiedCount) return { error: "The board changed. Look again." };
  if (outcome.finished) await recordFinished(code);
  return { ok: true };
}

/** The player who gives up loses; the other one wins. */
export async function resignGame(
  user: PlayUser,
  code: string
): Promise<{ ok: true } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return { error: "No game has that code." };
  if (game.status !== "playing") return { error: "This game is not running." };

  const colour = colourFor(game, user.id);
  if (!colour) return { error: "You are not in this game." };

  const winnerId = game.hostId === user.id ? game.guestId : game.hostId;
  const who = shortName(user.name);
  const result = `${who} resigned.`;

  const written = await PlayGame.updateOne(
    { code, status: "playing" },
    { $set: { status: "finished", winnerId, result, endedAt: new Date() } }
  );

  if (written.modifiedCount) await recordFinished(code);
  return { ok: true };
}

/** An open draw offer, an accept or a decline. */
export async function drawAction(
  user: PlayUser,
  code: string,
  action: string
): Promise<{ ok: true } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return { error: "No game has that code." };

  const check = checkDrawAction({
    status: game.status,
    drawOfferBy: game.drawOfferBy ?? "",
    hostId: game.hostId,
    guestId: game.guestId,
    userId: user.id,
    action,
  });
  if (!check.ok) return { error: check.error };

  if (action === "offer") {
    await PlayGame.updateOne({ code, status: "playing" }, { $set: { drawOfferBy: user.id, notice: "" } });
    return { ok: true };
  }

  if (action === "accept") {
    const written = await PlayGame.updateOne(
      { code, status: "playing", drawOfferBy: { $ne: "" } },
      {
        $set: {
          status: "finished",
          winnerId: "",
          result: "Draw by agreement.",
          endedAt: new Date(),
          drawOfferBy: "",
          notice: "",
        },
      }
    );
    if (written.modifiedCount) await recordFinished(code);
    return { ok: true };
  }

  /* The offerer can take an offer back; the other player declines it. */
  const mine = game.drawOfferBy === user.id;
  const notice = mine
    ? "The draw offer is withdrawn."
    : `${shortName(user.name)} declined the draw.`;

  await PlayGame.updateOne({ code, status: "playing" }, { $set: { drawOfferBy: "", notice } });
  return { ok: true };
}

/** Both players ask for a new game in the same room, with the sides swapped. */
export async function rematchGame(
  user: PlayUser,
  code: string
): Promise<{ ok: true } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return { error: "No game has that code." };

  const check = checkRematch({
    status: game.status,
    rematchBy: game.rematchBy ?? "",
    hostId: game.hostId,
    guestId: game.guestId,
    userId: user.id,
  });
  if (!check.ok) return { error: check.error };

  if (!check.start) {
    await PlayGame.updateOne(
      { code, status: "finished" },
      { $set: { rematchBy: user.id, notice: "" } }
    );
    return { ok: true };
  }

  let fen = "";
  let turn: PlayColour = "w";
  let state: unknown = null;

  if (game.game === "checkers") {
    state = checkersToSave(newCheckers());
  } else if (game.game === "battleship") {
    state = battleToSave(newBattle(game.variant ?? "classic"));
  } else {
    const start = newRoomPosition();
    fen = start.fen;
    turn = start.turn;
  }
  const hostColour = game.hostColour === "w" ? "b" : "w";

  await PlayGame.updateOne(
    { code, status: "finished" },
    {
      $set: {
        hostColour,
        fen,
        state,
        turn,
        moves: [],
        status: "playing",
        winnerId: "",
        result: "",
        drawOfferBy: "",
        rematchBy: "",
        notice: "New game. The sides are swapped.",
        startedAt: new Date(),
        endedAt: null,
        /* The new game gets its own record when it ends. */
        recorded: false,
      },
    }
  );

  return { ok: true };
}

/** A chat line from one of the two players. */
export async function sendMessage(
  user: PlayUser,
  code: string,
  text: unknown
): Promise<{ ok: true } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).select("hostId guestId status").lean();
  if (!game) return { error: "No game has that code." };
  if (game.hostId !== user.id && game.guestId !== user.id) {
    return { error: "You are not in this game." };
  }

  const clean = cleanMessage(text);
  if (!clean) return { error: "Write a message first." };

  await PlayMessage.create({
    gameId: String(game._id),
    userId: user.id,
    name: shortName(user.name),
    text: clean,
  });

  return { ok: true };
}
