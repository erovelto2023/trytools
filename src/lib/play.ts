/**
 * Rules for playing with another person. The database side lives in
 * play-db.ts; everything here is a pure function so a test can check it.
 *
 * The server is the referee: it holds the position, checks whose turn it is
 * and accepts only a legal move. A client never sends a position.
 */

import {
  applyMove,
  inCheck,
  legalMoves,
  moveLabel,
  parseFen,
  status,
  toFen,
  type ChessState,
  type Colour,
  type Move,
  newGame,
  type PieceType,
} from "./chess/engine";

/** Six characters without look-alike letters, so a link is easy to share. */
export const PLAY_CODE_LENGTH = 6;
const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export const PLAY_MESSAGE_MAX = 300;
export const PLAY_CHAT_TAIL = 100;
/** A waiting room older than this is not offered in the lobby. */
export const PLAY_ROOM_HOURS = 6;

export type PlayColour = "w" | "b";
export type PlayTurn = PlayColour;

/** Who plays the other side of a private room: a person, or the computer. */
export type PlayMode = "friend" | "computer";

/** How hard the computer plays. It is the same choice for all three games. */
export type PlayLevel = "easy" | "normal" | "hard";

export const PLAY_LEVELS: { id: PlayLevel; name: string; note: string }[] = [
  { id: "easy", name: "Easy", note: "It misses things. Good for a first game." },
  { id: "normal", name: "Normal", note: "It watches one move ahead." },
  { id: "hard", name: "Hard", note: "It looks further ahead and hits harder." },
];

export function isPlayLevel(value: unknown): value is PlayLevel {
  return PLAY_LEVELS.some((level) => level.id === value);
}

/** The name of a level, or the normal level for an unknown one. */
export function levelName(level: string): string {
  return PLAY_LEVELS.find((item) => item.id === level)?.name ?? "Normal";
}

/** The computer sits in the guest seat of a private game. */
export const BOT_ID = "computer";
export const BOT_NAME = "Computer";

/** The games a room can hold. */
export type RoomGame = "chess" | "checkers" | "battleship" | "connect4" | "hustle";

export const PLAY_GAMES: { id: RoomGame; name: string; note: string }[] = [
  { id: "chess", name: "Chess", note: "White and Black, every rule." },
  { id: "checkers", name: "Checkers", note: "Jump, crown a king, win." },
  { id: "battleship", name: "Battleship", note: "Ten seas, one fleet each." },
  { id: "connect4", name: "Connect Four", note: "Drop a disc, line up four." },
  { id: "hustle", name: "Hustle Squares", note: "Answer to claim three in a row." },
];

export function isRoomGame(value: string): value is RoomGame {
  return PLAY_GAMES.some((game) => game.id === value);
}

export type PlayMove = {
  from: number;
  to: number;
  promotion: string;
  label: string;
  by: string;
};

export function isPlayCode(value: string): boolean {
  return new RegExp(`^[${CODE_ALPHABET}]{${PLAY_CODE_LENGTH}}$`).test(value);
}

export function newPlayCode(random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < PLAY_CODE_LENGTH; index += 1) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function otherColour(colour: PlayColour): PlayColour {
  return colour === "w" ? "b" : "w";
}

/** The guest plays the side the host did not take. */
export function guestColour(hostColour: PlayColour): PlayColour {
  return otherColour(hostColour);
}

/** True when the viewer is one of the two players. */
export function isPlayer(
  game: { hostId: string; guestId: string },
  userId: string
): boolean {
  return game.hostId === userId || (game.guestId !== "" && game.guestId === userId);
}

/** The viewer's colour, or null for a person who is not in the game. */
export function colourFor(
  game: { hostId: string; guestId: string; hostColour: PlayColour },
  userId: string
): PlayColour | null {
  if (game.hostId === userId) return game.hostColour;
  if (game.guestId === userId) return guestColour(game.hostColour);
  return null;
}

export function canJoin(
  game: { hostId: string; guestId: string; status: string },
  userId: string
): boolean {
  return game.status === "waiting" && game.guestId === "" && game.hostId !== userId;
}

/** A chat line, cleaned and cut down, or "" when there is nothing to send. */
export function cleanMessage(text: unknown): string {
  const raw = typeof text === "string" ? text : "";
  const flat = raw
    /* Control characters and line breaks would break the line layout. */
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return flat.slice(0, PLAY_MESSAGE_MAX);
}

export type MoveCheck =
  | { ok: false; error: string }
  | {
      ok: true;
      fen: string;
      turn: PlayTurn;
      moves: PlayMove[];
      status: "playing" | "finished";
      result: string;
      wonBy: PlayColour | null;
    };

function readSquare(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 63
    ? value
    : null;
}

function readPromotion(value: unknown): PieceType | undefined {
  return value === "q" || value === "r" || value === "b" || value === "n" ? value : undefined;
}

/**
 * Checks one move from one player against the stored position.
 * It returns the next position, or the reason the move is refused.
 */
export function checkMove({
  fen,
  playerColour,
  turn,
  moves,
  userId,
  move,
}: {
  fen: string;
  playerColour: PlayColour;
  turn: PlayTurn;
  moves: PlayMove[];
  userId: string;
  move: { from: unknown; to: unknown; promotion?: unknown };
}): MoveCheck {
  const state = parseFen(fen);
  if (!state) return { ok: false, error: "This game has no position." };

  if (playerColour !== turn) return { ok: false, error: "Wait for your turn." };

  const from = readSquare(move.from);
  const to = readSquare(move.to);
  if (from === null || to === null) return { ok: false, error: "That square is not on the board." };

  const chosen: Move = { from, to, promotion: readPromotion(move.promotion) };
  const legal = legalMoves(state).find(
    (item) =>
      item.from === from &&
      item.to === to &&
      (item.promotion ?? undefined) === (chosen.promotion ?? undefined)
  );
  if (!legal) return { ok: false, error: "That move is not allowed." };

  const next = applyMove(state, legal);
  const outcome = status(next);
  const label = moveLabel(state, legal);
  const played = [...moves, { from, to, promotion: chosen.promotion ?? "", label, by: userId }];

  let result = "";
  let wonBy: PlayColour | null = null;
  let finished = false;

  if (outcome.type === "checkmate") {
    result = `${playerColour === "w" ? "White" : "Black"} wins by checkmate.`;
    wonBy = playerColour;
    finished = true;
  } else if (outcome.type === "stalemate") {
    result = "Draw by stalemate.";
    finished = true;
  } else if (outcome.type === "draw") {
    result =
      outcome.reason === "fifty" ? "Draw by the fifty-move rule." : "Draw. Not enough pieces.";
    finished = true;
  } else if (outcome.type === "check") {
    result = "";
  }

  return {
    ok: true,
    fen: toFen(next),
    turn: next.turn,
    moves: played,
    status: finished ? "finished" : "playing",
    result,
    wonBy,
  };
}

export type ActionCheck =
  | { ok: true; start: boolean }
  | { ok: false; error: string };

/**
 * Checks a draw offer, an accept or a decline. Only a player can act, and only
 * the other player can accept the offer.
 */
export function checkDrawAction({
  status,
  drawOfferBy,
  hostId,
  guestId,
  userId,
  action,
}: {
  status: string;
  drawOfferBy: string;
  hostId: string;
  guestId: string;
  userId: string;
  action: string;
}): ActionCheck {
  if (hostId !== userId && guestId !== userId) {
    return { ok: false, error: "You are not in this game." };
  }
  if (status !== "playing") return { ok: false, error: "This game is not running." };

  if (action === "offer") {
    if (drawOfferBy === userId) return { ok: false, error: "You already offered a draw." };
    if (drawOfferBy) return { ok: false, error: "Answer the other player's offer first." };
    return { ok: true, start: false };
  }

  if (!drawOfferBy) return { ok: false, error: "There is no draw offer." };

  if (action === "accept") {
    if (drawOfferBy === userId) return { ok: false, error: "Wait for the other player." };
    return { ok: true, start: false };
  }

  /* Declining is also how the offerer takes an offer back. */
  return { ok: true, start: false };
}

/** A rematch starts when both players have asked for one. */
export function checkRematch({
  status,
  rematchBy,
  hostId,
  guestId,
  userId,
}: {
  status: string;
  rematchBy: string;
  hostId: string;
  guestId: string;
  userId: string;
}): ActionCheck {
  if (hostId !== userId && guestId !== userId) {
    return { ok: false, error: "You are not in this game." };
  }
  if (status !== "finished") return { ok: false, error: "Finish this game first." };
  if (!rematchBy || rematchBy === userId) return { ok: true, start: false };
  return { ok: true, start: true };
}

/**
 * The record line for one player of a finished room. A room with no winner is
 * a draw for both people.
 */
export function recordForPlayer(
  game: { winnerId: string; moves: number; startedAt: number; endedAt: number },
  playerId: string
): { won: boolean; drawn: boolean; moves: number; timeMs: number } {
  const drawn = !game.winnerId;
  return {
    won: !drawn && game.winnerId === playerId,
    drawn,
    moves: Math.max(1, game.moves),
    timeMs: Math.max(1000, game.endedAt - game.startedAt),
  };
}

/** The name of a game, or "Game" for an unknown one. */
export function gameName(game: string): string {
  return PLAY_GAMES.find((item) => item.id === game)?.name ?? "Game";
}

/** The opening position and first turn for a new room. */
export function newRoomPosition(): { fen: string; turn: PlayTurn } {
  const state: ChessState = newGame();
  return { fen: toFen(state), turn: state.turn };
}

/** A plain line for the room, written for the person who is looking. */
export function statusLine({
  status: roomStatus,
  result,
  winnerColour,
  yourColour,
  turn,
}: {
  status: string;
  result: string;
  winnerColour: PlayColour | null;
  yourColour: PlayColour | null;
  turn: PlayTurn;
}): string {
  if (roomStatus === "waiting") return "Waiting for another player.";
  if (roomStatus === "finished") {
    if (winnerColour && yourColour) {
      return winnerColour === yourColour ? `You win. ${result}`.trim() : `You lost. ${result}`.trim();
    }
    return result || "The game has ended.";
  }
  if (!yourColour) return `${turn === "w" ? "White" : "Black"} to move.`;
  if (turn === yourColour) return "Your turn.";
  return "Waiting for the other player.";
}

/** Checks that a finished room can still be read, and hides nothing vital. */
export function isLiveRoom(room: { status: string; createdAt: Date | string }): boolean {
  if (room.status !== "waiting") return true;
  const created = new Date(room.createdAt).getTime();
  return Number.isFinite(created) && Date.now() - created < PLAY_ROOM_HOURS * 3600_000;
}

/** True when the position is in check, for the board highlight. */
export function inCheckNow(fen: string): boolean {
  const state = parseFen(fen);
  return state ? inCheck(state, state.turn) : false;
}
