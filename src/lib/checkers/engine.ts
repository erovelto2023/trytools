/**
 * English draughts (American checkers) on an 8x8 board.
 *
 * The board is 64 squares: index = row * 8 + col. Row 0 is the top and holds
 * the Black home row; row 7 is the bottom and holds the White home row. Only
 * dark squares are used, where (row + col) is odd.
 *
 * Pieces are "w" (white man), "W" (white king), "b" (black man), "B" (black
 * king). Everything here is a pure function, so the room code and a test can
 * share it.
 */

export type CheckersColour = "w" | "b";

export type CheckersState = {
  board: (string | null)[];
  turn: CheckersColour;
  /** A square that must jump again before the turn passes, or null. */
  chain: number | null;
  /** Plies since the last capture or man move, for the draw rule. */
  idle: number;
};

export type CheckersMove = { from: number; to: number; capture: number | null };

export const CHECKERS_SIZE = 8;

const DIRS: [number, number][] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const NAME_ROW = "abcdefgh";

function rowOf(index: number): number {
  return Math.floor(index / CHECKERS_SIZE);
}

function colOf(index: number): number {
  return index % CHECKERS_SIZE;
}

function inside(row: number, col: number): boolean {
  return row >= 0 && row < CHECKERS_SIZE && col >= 0 && col < CHECKERS_SIZE;
}

function isDark(row: number, col: number): boolean {
  return (row + col) % 2 === 1;
}

function indexOf(row: number, col: number): number {
  return row * CHECKERS_SIZE + col;
}

function colourOf(piece: string): CheckersColour {
  return piece === "w" || piece === "W" ? "w" : "b";
}

function isKing(piece: string): boolean {
  return piece === "W" || piece === "B";
}

function other(colour: CheckersColour): CheckersColour {
  return colour === "w" ? "b" : "w";
}

/** The standard opening: 12 men a side, White to move. */
export function newCheckers(): CheckersState {
  const board: (string | null)[] = Array(64).fill(null);

  for (let row = 0; row < CHECKERS_SIZE; row += 1) {
    for (let col = 0; col < CHECKERS_SIZE; col += 1) {
      if (!isDark(row, col)) continue;
      if (row <= 2) board[indexOf(row, col)] = "b";
      if (row >= 5) board[indexOf(row, col)] = "w";
    }
  }

  return { board, turn: "w", chain: null, idle: 0 };
}

/** The directions a piece may move or jump in. Men only go forward. */
function stepsFor(piece: string): [number, number][] {
  if (isKing(piece)) return DIRS;
  return colourOf(piece) === "w"
    ? [
        [-1, -1],
        [-1, 1],
      ]
    : [
        [1, -1],
        [1, 1],
      ];
}

function jumpsFrom(state: CheckersState, from: number): CheckersMove[] {
  const piece = state.board[from];
  if (!piece) return [];

  const colour = colourOf(piece);
  const moves: CheckersMove[] = [];

  for (const [dr, dc] of stepsFor(piece)) {
    const middleRow = rowOf(from) + dr;
    const middleCol = colOf(from) + dc;
    const landRow = rowOf(from) + 2 * dr;
    const landCol = colOf(from) + 2 * dc;
    if (!inside(middleRow, middleCol) || !inside(landRow, landCol)) continue;

    const middle = indexOf(middleRow, middleCol);
    const land = indexOf(landRow, landCol);
    const over = state.board[middle];
    if (!over || colourOf(over) === colour) continue;
    if (state.board[land]) continue;

    moves.push({ from, to: land, capture: middle });
  }

  return moves;
}

function stepsFrom(state: CheckersState, from: number): CheckersMove[] {
  const piece = state.board[from];
  if (!piece) return [];

  const moves: CheckersMove[] = [];
  for (const [dr, dc] of stepsFor(piece)) {
    const row = rowOf(from) + dr;
    const col = colOf(from) + dc;
    if (!inside(row, col)) continue;
    const land = indexOf(row, col);
    if (state.board[land]) continue;
    moves.push({ from, to: land, capture: null });
  }
  return moves;
}

/** Every legal move. A capture is forced whenever one is open. */
export function checkersLegal(state: CheckersState): CheckersMove[] {
  if (state.chain !== null) return jumpsFrom(state, state.chain);

  const colour = state.turn;
  const jumps: CheckersMove[] = [];
  const steps: CheckersMove[] = [];

  for (let index = 0; index < state.board.length; index += 1) {
    const piece = state.board[index];
    if (!piece || colourOf(piece) !== colour) continue;
    jumps.push(...jumpsFrom(state, index));
    steps.push(...stepsFrom(state, index));
  }

  return jumps.length ? jumps : steps;
}

function cloneState(state: CheckersState): CheckersState {
  return {
    board: state.board.slice(),
    turn: state.turn,
    chain: state.chain,
    idle: state.idle,
  };
}

/**
 * Plays one move for one player. The move must be in `checkersLegal`; a
 * multi-jump keeps the turn and sets `chain` so the same piece goes again.
 */
export function checkersApply(
  state: CheckersState,
  colour: CheckersColour,
  move: { from: number; to: number }
): { ok: true; state: CheckersState } | { ok: false; error: string } {
  if (colour !== state.turn) return { ok: false, error: "Wait for your turn." };
  if (state.chain !== null && move.from !== state.chain) {
    return { ok: false, error: "That piece must jump again." };
  }

  const chosen = checkersLegal(state).find(
    (item) => item.from === move.from && item.to === move.to
  );
  if (!chosen) return { ok: false, error: "That move is not allowed." };

  const next = cloneState(state);
  const piece = next.board[chosen.from];
  if (!piece) return { ok: false, error: "That move is not allowed." };

  const wasMan = !isKing(piece);
  next.board[chosen.from] = null;
  next.board[chosen.to] = piece;
  if (chosen.capture !== null) next.board[chosen.capture] = null;

  /* A man that reaches the far row is crowned at once, and the move ends. */
  let crowned = false;
  const landRow = rowOf(chosen.to);
  if (piece === "w" && landRow === 0) {
    next.board[chosen.to] = "W";
    crowned = true;
  } else if (piece === "b" && landRow === CHECKERS_SIZE - 1) {
    next.board[chosen.to] = "B";
    crowned = true;
  }

  next.idle = chosen.capture !== null || wasMan ? 0 : next.idle + 1;

  /* A capture that leaves another jump open keeps the same player moving. */
  const again = !crowned && chosen.capture !== null && jumpsFrom(next, chosen.to).length > 0;
  if (again) {
    next.chain = chosen.to;
  } else {
    next.chain = null;
    next.turn = other(state.turn);
  }

  return { ok: true, state: next };
}

export function checkersCount(state: CheckersState): { w: number; b: number } {
  let w = 0;
  let b = 0;
  for (const piece of state.board) {
    if (!piece) continue;
    if (colourOf(piece) === "w") w += 1;
    else b += 1;
  }
  return { w, b };
}

const WIN_NAME: Record<CheckersColour, string> = { w: "White", b: "Black" };

/** True when the game is over, and the plain line that says why. */
export function checkersOutcome(state: CheckersState): {
  finished: boolean;
  winner: CheckersColour | null;
  result: string;
} {
  const { w, b } = checkersCount(state);

  if (w === 0 && b === 0) {
    return { finished: true, winner: null, result: "Draw. No pieces left." };
  }
  if (w === 0) {
    return { finished: true, winner: "b", result: "Black wins. White has no move." };
  }
  if (b === 0) {
    return { finished: true, winner: "w", result: "White wins. Black has no move." };
  }
  if (state.idle >= 80) {
    return { finished: true, winner: null, result: "Draw. Forty moves with no capture." };
  }
  if (checkersLegal(state).length === 0) {
    const winner = other(state.turn);
    return {
      finished: true,
      winner,
      result: `${WIN_NAME[winner]} wins. ${WIN_NAME[other(winner)]} has no move.`,
    };
  }

  return { finished: false, winner: null, result: "" };
}

/** Plain JSON for the room document. */
export function checkersToSave(state: CheckersState): unknown {
  return {
    board: state.board.slice(),
    turn: state.turn,
    chain: state.chain,
    idle: state.idle,
  };
}

/** Reads a saved state; returns null when the value is not a checkers state. */
export function checkersFromSave(value: unknown): CheckersState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { board?: unknown; turn?: unknown; chain?: unknown; idle?: unknown };

  if (!Array.isArray(raw.board) || raw.board.length !== 64) return null;

  const board: (string | null)[] = [];
  for (const square of raw.board) {
    if (square === null) {
      board.push(null);
    } else if (square === "w" || square === "W" || square === "b" || square === "B") {
      board.push(square);
    } else {
      return null;
    }
  }

  if (raw.turn !== "w" && raw.turn !== "b") return null;

  if (raw.chain !== null && typeof raw.chain !== "number") return null;
  if (typeof raw.chain === "number" && (!Number.isInteger(raw.chain) || raw.chain < 0 || raw.chain > 63)) {
    return null;
  }

  if (typeof raw.idle !== "number" || !Number.isInteger(raw.idle) || raw.idle < 0) return null;

  const chain = typeof raw.chain === "number" ? raw.chain : null;
  return { board, turn: raw.turn, chain, idle: raw.idle };
}

/** "a1" style name. Index 0 is a8, the top left corner. */
export function checkersSquareName(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > 63) return "";
  return `${NAME_ROW[colOf(index)]}${CHECKERS_SIZE - rowOf(index)}`;
}

/** The short line for the move list, such as "c3-d4" or "c3xd4". */
export function checkersLastMoveLabel(_state: CheckersState, move: CheckersMove): string {
  return `${checkersSquareName(move.from)}${move.capture !== null ? "x" : "-"}${checkersSquareName(
    move.to
  )}`;
}
