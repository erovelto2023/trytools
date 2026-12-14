/**
 * The database side of the two-player rooms. The rules live in play.ts; this
 * file reads and writes them, and the server is the only writer of a position.
 */

import { dbConnect } from "./mongodb";
import { PlayGame, PlayMessage, User } from "./models";
import { characterById, pickCast, randomCharacter, swapInCast } from "./characters";
import { boardName } from "./board-name";
import { recordGame } from "./player-stats";
import {
  BOT_ID,
  BOT_NAME,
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
  isPlayLevel,
  type PlayColour,
  type PlayLevel,
  type PlayMode,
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
import {
  connectDrop,
  connectFromSave,
  connectLastMoveLabel,
  connectOutcome,
  connectToSave,
  newConnect,
} from "./connect4/engine";
import {
  hustleAnswer,
  hustleFromSave,
  hustleOther,
  hustleOutcome,
  hustlePick,
  hustleSquareName,
  hustleToSave,
  newHustle,
  type HustleState,
} from "./hustle/engine";
import { hustleDrawQuestion } from "./hustle/questions";
import {
  botBattleAction,
  botCheckersMove,
  botChessMove,
  botConnectMove,
  botHustleAnswer,
  botHustlePick,
} from "./play-bot";

export type PlayUser = { id: string; name: string };

export type RoomView = {
  code: string;
  game: string;
  /** True when the other side is the computer. */
  bot: boolean;
  /** How hard the computer plays: easy, normal or hard. */
  level: string;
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
  /** The studio-cast character each colour plays as, or "". */
  characters: { w: string; b: string };
  /** The nine character ids on the board, or [] for a room saved before casts. */
  cast: string[];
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
  if (game.game === "connect4") {
    const state = connectFromSave(game.state);
    return state ? connectToSave(state) : null;
  }
  if (game.game === "hustle") {
    const state = hustleFromSave(game.state);
    return state ? hustleToSave(state) : null;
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
    bot: Boolean(game.bot),
    level: game.level ?? "normal",
    variant: game.variant ?? "",
    state: roomState(game, you),
    status: game.status,
    fen: game.fen,
    turn: game.turn,
    moves: (game.moves ?? []) as PlayMove[],
    characters: {
      [game.hostColour]: game.hostCharacter ?? "",
      [guestColour(game.hostColour)]: game.guestCharacter ?? "",
    } as { w: string; b: string },
    cast: Array.isArray(game.cast) ? game.cast : [],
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
  variant = "",
  mode: PlayMode = "friend",
  level: PlayLevel = "normal"
): Promise<{ code: string } | { error: string }> {
  await dbConnect();

  const fleet = game === "battleship" ? getVariant(variant) : null;
  if (game === "battleship" && !fleet) return { error: "Pick a battleship fleet." };

  const bot = mode === "computer";

  /* The host's chosen character, and a random face for the computer seat. */
  const host = await User.findById(user.id).select("characterId").lean();
  const hostCharacter = host?.characterId ?? "";
  const botCharacter = bot ? randomCharacter() : null;

  /* The board cast is fixed now, so later changes never move a running board. */
  const cast = game === "hustle" ? pickCast([hostCharacter, botCharacter?.id ?? ""]) : [];

  /* One game at a time. A game against a person has to end first; your own
     old open room is closed, so the lobby never lists you twice. */
  if (!bot) {
    const running = await PlayGame.findOne({
      $or: [{ hostId: user.id }, { guestId: user.id }],
      status: "playing",
      bot: { $ne: true },
    })
      .select("code")
      .lean();
    if (running) {
      return {
        error: `You are already in a game (${running.code}). Finish it or leave it first.`,
      };
    }
  }
  await closeOpenRooms(user.id, bot);

  let fen = "";
  let turn: PlayColour = "w";
  let state: unknown = null;

  if (game === "checkers") {
    state = checkersToSave(newCheckers());
  } else if (game === "connect4") {
    state = connectToSave(newConnect());
  } else if (game === "hustle") {
    state = hustleToSave(newHustle());
  } else if (fleet) {
    let battle = newBattle(fleet.id);
    if (bot) {
      /* The computer lays its ships before the board opens. */
      const action = botBattleAction(battle, guestColour(hostColour), Math.random, level);
      const placed = action ? battleAction(battle, guestColour(hostColour), action) : null;
      if (placed && placed.ok) battle = placed.state;
    }
    state = battleToSave(battle);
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
        hostCharacter,
        guestId: bot ? BOT_ID : "",
        /* The computer plays as its character, so every line of the room names it. */
        guestName: bot ? (botCharacter?.name ?? BOT_NAME) : "",
        guestCharacter: botCharacter ? botCharacter.id : "",
        cast,
        bot,
        level: bot ? level : "normal",
        hostColour,
        status: bot ? "playing" : "waiting",
        startedAt: bot ? new Date() : null,
        fen,
        turn,
        moves: [],
      });
      /* A private game starts at once. The computer may move first. */
      if (bot) await botReplies(code);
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

  if (game.bot) return { error: "This is a private game against the computer." };
  if (game.hostId === user.id) return { error: "This is your own game. Share the link instead." };
  if (!canJoin(game, user.id)) {
    return {
      error: game.status === "waiting" ? "That seat is taken." : "That game has already started.",
    };
  }

  const guest = await User.findById(user.id).select("characterId").lean();
  const guestCharacter = guest?.characterId ?? "";
  /* A guest who joins with a face already on the board takes that square's place. */
  const cast = Array.isArray(game.cast)
    ? swapInCast(game.cast, guestCharacter, [game.hostCharacter ?? "", guestCharacter])
    : [];

  const joined = await PlayGame.findOneAndUpdate(
    { code, status: "waiting", guestId: "" },
    {
      $set: {
        guestId: user.id,
        guestName: shortName(user.name),
        guestCharacter,
        ...(cast.length ? { cast } : {}),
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
  /** The host's character, or "". */
  hostCharacter: string;
  createdAt: string;
};

/** Waiting rooms for the lobby, newest first. */
export async function openGames(): Promise<OpenRoom[]> {
  await dbConnect();
  const rows = await PlayGame.find({
    status: "waiting",
    guestId: "",
    bot: { $ne: true },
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
    hostCharacter: game.hostCharacter ?? "",
    createdAt: new Date(game.createdAt).toISOString(),
  }));
}

export type MyRoom = {
  code: string;
  game: string;
  variant: string;
  bot: boolean;
  /** How hard the computer plays: easy, normal or hard. */
  level: string;
  status: "waiting" | "playing" | "finished";
  /** The other side, or "Open seat", or the computer. */
  opponent: string;
  /** The character in each seat, or "". */
  yourCharacter: string;
  opponentCharacter: string;
  yourColour: PlayColour;
  yourTurn: boolean;
  result: string;
  updatedAt: string;
};

/**
 * The rooms this player is in, newest first. It is the way back into a game
 * after leaving the page: a game that two people started is not in the open
 * list, so the lobby shows it here instead.
 */
export async function myGames(userId: string): Promise<MyRoom[]> {
  await dbConnect();
  const dayAgo = new Date(Date.now() - 24 * 3600_000);
  const openCut = new Date(Date.now() - PLAY_ROOM_HOURS * 3600_000);

  const rows = await PlayGame.find({
    $or: [{ hostId: userId }, { guestId: userId }],
    $and: [
      {
        $or: [
          { status: "playing" },
          { status: "waiting", createdAt: { $gt: openCut } },
          { status: "finished", endedAt: { $gt: dayAgo } },
        ],
      },
    ],
  })
    .sort({ updatedAt: -1 })
    .limit(12)
    .lean();

  return rows.map((game) => {
    const you = colourFor(game, userId) ?? game.hostColour;
    const other =
      game.hostId === userId
        ? game.guestId
          ? game.guestName
          : "Open seat"
        : game.hostName;

    return {
      code: game.code,
      game: game.game ?? "chess",
      variant: game.variant ?? "",
      bot: Boolean(game.bot),
      level: game.level ?? "normal",
      status: game.status,
      opponent: game.bot
        ? (characterById(game.guestCharacter)?.name ?? game.guestName ?? BOT_NAME)
        : other,
      yourCharacter: (game.hostId === userId ? game.hostCharacter : game.guestCharacter) ?? "",
      opponentCharacter: (game.hostId === userId ? game.guestCharacter : game.hostCharacter) ?? "",
      yourColour: you,
      yourTurn: game.status === "playing" && game.turn === you,
      result: game.result ?? "",
      updatedAt: new Date(game.updatedAt ?? game.createdAt).toISOString(),
    };
  });
}

/**
 * Leaves a room. An open seat or a private game is closed; a game against a
 * person counts as a resignation, so the other player is not left waiting.
 */
export async function closeRoom(
  user: PlayUser,
  code: string
): Promise<{ ok: true; deleted: boolean } | { error: string }> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game) return { error: "No game has that code." };

  const you = colourFor(game, user.id);
  if (!you) return { error: "You are not in this game." };

  /* A private game is yours alone, so leaving closes it for good. */
  const mineOnly = Boolean(game.bot) || (game.status === "waiting" && game.hostId === user.id);
  if (mineOnly) {
    await PlayMessage.deleteMany({ gameId: String(game._id) });
    await PlayGame.deleteOne({ code });
    return { ok: true, deleted: true };
  }

  if (game.status === "playing") {
    const ended = await resignGame(user, code);
    if ("error" in ended) return ended;
  }

  return { ok: true, deleted: false };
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

  /* The computer has no record. A private game still counts for the person. */
  const players = [
    { id: claimed.hostId, name: claimed.hostName },
    ...(claimed.guestId && claimed.guestId !== BOT_ID
      ? [{ id: claimed.guestId, name: claimed.guestName }]
      : []),
  ];

  for (const player of players) {
    try {
      await recordGame(player, {
        game: (claimed.game ?? "chess") as
          | "chess"
          | "checkers"
          | "battleship"
          | "connect4"
          | "hustle",
        ...recordForPlayer(shape, player.id),
        seed: 0,
        person: !claimed.bot,
      });
    } catch (error) {
      /* A failed record must not turn a finished game into an error. */
      console.error("[play] record failed", error);
    }
  }
}

/**
 * Closes the rooms a player left behind: an open seat with no guest, or a
 * private game against the computer. It runs before a new game starts, so a
 * player is never in two games of the same kind.
 */
async function closeOpenRooms(userId: string, bot: boolean): Promise<void> {
  const rooms = await PlayGame.find({
    hostId: userId,
    bot,
    status: { $in: ["waiting", "playing"] },
  })
    .select("_id")
    .lean();
  if (!rooms.length) return;

  await PlayMessage.deleteMany({ gameId: { $in: rooms.map((room) => String(room._id)) } });
  await PlayGame.deleteMany({ _id: { $in: rooms.map((room) => room._id) } });
}

const BOT_STEPS = 24;

/**
 * The computer takes its turns in a private room. A computer move goes through
 * the same rules as a person's move, and a chain of jumps or a bonus shot can
 * run a few steps before the turn comes back to the player.
 */
async function botReplies(code: string): Promise<void> {
  await dbConnect();
  const game = await PlayGame.findOne({ code }).lean();
  if (!game || !game.bot || game.status !== "playing") return;

  const botColour = guestColour(game.hostColour);
  /* The computer plays as its character, so the move log names it the same way. */
  const botName = game.guestName || BOT_NAME;
  const level: PlayLevel = isPlayLevel(game.level) ? game.level : "normal";
  let fen = game.fen;
  let turn = game.turn;
  let state: unknown = game.state;
  let moves = (game.moves ?? []) as PlayMove[];
  let roomStatus: "playing" | "finished" = "playing";
  let result = "";
  let winnerId = "";
  let touched = false;

  const winnerFor = (wonBy: PlayColour | null): string =>
    wonBy === null ? "" : wonBy === game.hostColour ? game.hostId : game.guestId;

  for (let step = 0; step < BOT_STEPS && roomStatus === "playing"; step += 1) {
    if (game.game === "chess") {
      if (turn !== botColour) break;
      const move = botChessMove(fen, level);
      if (!move) break;
      const checked = checkMove({
        fen,
        playerColour: botColour,
        turn,
        moves,
        userId: BOT_ID,
        move: { from: move.from, to: move.to, promotion: move.promotion },
      });
      if (!checked.ok) break;

      fen = checked.fen;
      turn = checked.turn;
      moves = checked.moves;
      touched = true;
      if (checked.status === "finished") {
        roomStatus = "finished";
        result = checked.result;
        winnerId = winnerFor(checked.wonBy);
      }
      continue;
    }

    if (game.game === "checkers") {
      const current = checkersFromSave(state);
      if (!current || current.turn !== botColour) break;
      const move = botCheckersMove(current, Math.random, level);
      if (!move) break;
      const applied = checkersApply(current, botColour, move);
      if (!applied.ok) break;

      const next = applied.state;
      const outcome = checkersOutcome(next);
      moves = [
        ...moves,
        {
          from: move.from,
          to: move.to,
          promotion: "",
          label: checkersLastMoveLabel(current, move),
          by: BOT_ID,
        },
      ];
      state = checkersToSave(next);
      turn = next.turn;
      touched = true;
      if (outcome.finished) {
        roomStatus = "finished";
        result = outcome.result;
        winnerId = winnerFor(outcome.winner);
      }
      continue;
    }

    if (game.game === "connect4") {
      const current = connectFromSave(state);
      if (!current || current.turn !== botColour) break;
      const col = botConnectMove(current, Math.random, level);
      if (col === null) break;
      const applied = connectDrop(current, botColour, col);
      if (!applied.ok) break;

      const next = applied.state;
      const outcome = connectOutcome(next);
      moves = [
        ...moves,
        {
          from: col,
          to: 0,
          promotion: "",
          label: connectLastMoveLabel(applied.index),
          by: BOT_ID,
        },
      ];
      state = connectToSave(next);
      turn = next.turn;
      touched = true;
      if (outcome.finished) {
        roomStatus = "finished";
        result = outcome.result;
        winnerId = winnerFor(outcome.winner);
      }
      continue;
    }

    if (game.game === "hustle") {
      const current = hustleFromSave(state);
      if (!current) break;
      if (turn !== botColour) break;

      /* A pick takes a square; the next step answers the question. */
      if (!current.pending) {
        const square = botHustlePick(current.cells, botColour, level, Math.random);
        const question = hustleDrawQuestion(current.used, Math.random);
        if (square === null || !question) break;
        const picked = hustlePick(current, square, question.id);
        if (!picked.ok) break;

        state = hustleToSave(picked.state);
        moves = [
          ...moves,
          {
            from: square,
            to: 0,
            promotion: "",
            label: `${botName} picked ${hustleSquareName(square)}`,
            by: BOT_ID,
          },
        ];
        touched = true;
        continue;
      }

      const option = botHustleAnswer(current.pending.questionId, level, Math.random);
      if (option === null) break;
      const answered = hustleAnswer(current, botColour, option);
      if (!answered.ok) break;

      const next = answered.state;
      const outcome = hustleOutcome(next.cells);
      const label = answered.correct
        ? `${botName} answered right`
        : answered.stage === "steal"
          ? `${botName} answered wrong. The square stays open`
          : `${botName} answered wrong`;

      moves = [
        ...moves,
        { from: answered.square, to: option, promotion: "", label, by: BOT_ID },
      ];
      state = hustleToSave(next);
      /* The answer always gives the turn to the other side. */
      turn = hustleOther(botColour);
      touched = true;
      if (outcome.finished) {
        roomStatus = "finished";
        result = outcome.result;
        winnerId = winnerFor(outcome.winner);
      }
      continue;
    }

    const current = battleFromSave(state);
    if (!current) break;
    const action = botBattleAction(current, botColour, Math.random, level);
    if (!action) break;
    const applied = battleAction(current, botColour, action);
    if (!applied.ok) break;

    const next = applied.state;
    const outcome = battleOutcome(next);
    moves = [
      ...moves,
      {
        from: 0,
        to: 0,
        promotion: "",
        label: battleLabel(next.size, action),
        by: BOT_ID,
      },
    ];
    state = battleToSave(next);
    turn = next.turn;
    touched = true;
    if (outcome.finished) {
      roomStatus = "finished";
      result = outcome.result;
      winnerId = winnerFor(outcome.winner);
    }
  }

  if (!touched) return;

  await PlayGame.updateOne(
    { code, status: "playing" },
    {
      $set: {
        state,
        fen,
        turn,
        moves,
        status: roomStatus,
        result,
        winnerId,
        notice: "",
        endedAt: roomStatus === "finished" ? new Date() : null,
      },
    }
  );

  if (roomStatus === "finished") await recordFinished(code);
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
    const played = await checkersMoveInRoom(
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
    if ("ok" in played) await botReplies(code);
    return played;
  }
  if (game.game === "connect4") {
    const played = await connect4MoveInRoom(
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
    if ("ok" in played) await botReplies(code);
    return played;
  }
  if (game.game === "hustle") {
    const played = await hustleMoveInRoom(
      {
        code: game.code,
        state: game.state,
        turn: game.turn,
        moves: (game.moves ?? []) as PlayMove[],
        hostId: game.hostId,
        guestId: game.guestId,
        hostColour: game.hostColour,
      },
      user,
      colour,
      move
    );
    if ("ok" in played) await botReplies(code);
    return played;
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
  await botReplies(code);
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

/** One Connect Four drop. The engine checks the turn and the column. */
async function connect4MoveInRoom(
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
  const state = connectFromSave(game.state);
  if (!state) return { error: "This game has no board." };

  const col = typeof move.from === "number" ? move.from : -1;
  const applied = connectDrop(state, colour, col);
  if (!applied.ok) return { error: applied.error };

  const next = applied.state;
  const outcome = connectOutcome(next);
  const moves: PlayMove[] = [
    ...game.moves,
    { from: col, to: 0, promotion: "", label: connectLastMoveLabel(applied.index), by: user.id },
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
        state: connectToSave(next),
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

/**
 * One Hustle Squares action: pick a square, or answer the question on the
 * table. The room keeps the turn, so the answering player is the one to move.
 */
async function hustleMoveInRoom(
  game: {
    code: string;
    state: unknown;
    turn: PlayColour;
    moves: PlayMove[];
    hostId: string;
    guestId: string;
    hostColour: PlayColour;
  },
  user: PlayUser,
  colour: PlayColour,
  move: { from: unknown; to: unknown }
): Promise<{ ok: true } | { error: string }> {
  if (colour !== game.turn) return { error: "Wait for your turn." };

  const current = hustleFromSave(game.state);
  if (!current) return { error: "This game has no board." };

  const square = typeof move.from === "number" ? move.from : -1;
  const option = typeof move.to === "number" ? move.to : -1;
  const side = colour === "w" ? "White" : "Black";

  let next: HustleState;
  let turn = game.turn;
  let entry: PlayMove;

  if (current.pending) {
    const answered = hustleAnswer(current, colour, option);
    if (!answered.ok) return { error: answered.error };

    next = answered.state;
    /* A right answer claims the square. Either way the turn changes hands. */
    turn = hustleOther(colour);
    const label = answered.correct
      ? `${side} answered right for ${hustleSquareName(answered.square)}`
      : answered.stage === "steal"
        ? `${side} answered wrong. ${hustleSquareName(answered.square)} stays open`
        : `${side} answered wrong`;

    entry = { from: answered.square, to: option, promotion: "", label, by: user.id };
  } else {
    const question = hustleDrawQuestion(current.used, Math.random);
    if (!question) return { error: "No question is free. Try again." };

    const picked = hustlePick(current, square, question.id);
    if (!picked.ok) return { error: picked.error };

    next = picked.state;
    entry = {
      from: square,
      to: 0,
      promotion: "",
      label: `${side} picked ${hustleSquareName(square)}`,
      by: user.id,
    };
  }

  const outcome = hustleOutcome(next.cells);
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
        state: hustleToSave(next),
        turn,
        moves: [...game.moves, entry],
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
  if (data.type === "repair") {
    const square = typeof data.square === "number" ? data.square : 0;
    return `Repair at ${battleSquareName(size, square)}`;
  }
  if (data.type === "fireball") {
    const square = typeof data.square === "number" ? data.square : 0;
    return `Fireball at ${battleSquareName(size, square)}`;
  }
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
  await botReplies(code);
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

  /* A private game has no second person to ask, so one request starts it. */
  if (!check.start && !game.bot) {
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
  } else if (game.game === "connect4") {
    state = connectToSave(newConnect());
  } else if (game.game === "hustle") {
    state = hustleToSave(newHustle());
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

  if (game.bot) await botReplies(code);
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
