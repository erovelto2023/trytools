/**
 * Connect Four on a 7 by 6 board.
 *
 * The board is 42 cells: index = row * 7 + col. Row 0 is the top and row 5 is
 * the bottom. A disc falls to the lowest empty row in its column. Discs are
 * "w" and "b", the same names the rooms use for White and Black.
 *
 * Everything here is a pure function, so the room code, the computer player
 * and a test can share it.
 */

export type ConnectColour = "w" | "b";

export type ConnectState = {
  board: (ConnectColour | null)[];
  turn: ConnectColour;
  /** How many discs are on the board. */
  plies: number;
};

export const CONNECT_COLS = 7;
export const CONNECT_ROWS = 6;
export const CONNECT_CELLS = CONNECT_COLS * CONNECT_ROWS;

const COLUMN_NAMES = "ABCDEFG";

export type ConnectWin = { colour: ConnectColour; cells: number[] };

/** An empty board, with White to move. */
export function newConnect(): ConnectState {
  return {
    board: Array<ConnectColour | null>(CONNECT_CELLS).fill(null),
    turn: "w",
    plies: 0,
  };
}

function other(colour: ConnectColour): ConnectColour {
  return colour === "w" ? "b" : "w";
}

/** The name of a column, "A" to "G", or "" when the column is not there. */
export function connectColumnName(col: number): string {
  return Number.isInteger(col) && col >= 0 && col < CONNECT_COLS ? COLUMN_NAMES[col] : "";
}

/** The row a disc lands on in one column, or null when the column is full. */
export function connectLandingRow(
  board: (ConnectColour | null)[],
  col: number
): number | null {
  if (!Number.isInteger(col) || col < 0 || col >= CONNECT_COLS) return null;
  for (let row = CONNECT_ROWS - 1; row >= 0; row -= 1) {
    if (!board[row * CONNECT_COLS + col]) return row;
  }
  return null;
}

/** The columns that still have room, left to right. */
export function connectOpenColumns(board: (ConnectColour | null)[]): number[] {
  const open: number[] = [];
  for (let col = 0; col < CONNECT_COLS; col += 1) {
    if (connectLandingRow(board, col) !== null) open.push(col);
  }
  return open;
}

/** The columns a player may pick now. */
export function connectLegalColumns(state: ConnectState): number[] {
  return connectOpenColumns(state.board);
}

/**
 * Every run of four cells in a line, once each: across, down, down and to the
 * right, and down and to the left.
 */
export const CONNECT_WINDOWS: number[][] = (() => {
  const windows: number[][] = [];
  for (let row = 0; row < CONNECT_ROWS; row += 1) {
    for (let col = 0; col < CONNECT_COLS; col += 1) {
      const across = col + 3 < CONNECT_COLS;
      const down = row + 3 < CONNECT_ROWS;
      if (across) {
        windows.push([0, 1, 2, 3].map((step) => row * CONNECT_COLS + col + step));
      }
      if (down) {
        windows.push([0, 1, 2, 3].map((step) => (row + step) * CONNECT_COLS + col));
      }
      if (across && down) {
        windows.push([0, 1, 2, 3].map((step) => (row + step) * CONNECT_COLS + col + step));
      }
      if (down && col - 3 >= 0) {
        windows.push([0, 1, 2, 3].map((step) => (row + step) * CONNECT_COLS + col - step));
      }
    }
  }
  return windows;
})();

/** A line of four for one side, or null when no side has one. */
export function connectWinner(board: (ConnectColour | null)[]): ConnectWin | null {
  for (const window of CONNECT_WINDOWS) {
    const first = board[window[0]];
    if (!first) continue;
    if (window.every((cell) => board[cell] === first)) {
      return { colour: first, cells: window };
    }
  }
  return null;
}

/**
 * Drops one disc for one player. It returns the new state and the cell the
 * disc landed on, or the reason the drop is refused.
 */
export function connectDrop(
  state: ConnectState,
  colour: ConnectColour,
  col: number
): { ok: true; state: ConnectState; index: number } | { ok: false; error: string } {
  if (colour !== state.turn) return { ok: false, error: "Wait for your turn." };
  if (!Number.isInteger(col) || col < 0 || col >= CONNECT_COLS) {
    return { ok: false, error: "Pick a column from A to G." };
  }

  const row = connectLandingRow(state.board, col);
  if (row === null) return { ok: false, error: "That column is full." };

  const board = state.board.slice();
  const index = row * CONNECT_COLS + col;
  board[index] = colour;

  return {
    ok: true,
    state: { board, turn: other(colour), plies: state.plies + 1 },
    index,
  };
}

const WIN_NAME: Record<ConnectColour, string> = { w: "White", b: "Black" };

/** True when the game is over, and the plain line that says why. */
export function connectOutcome(state: ConnectState): {
  finished: boolean;
  winner: ConnectColour | null;
  result: string;
} {
  const win = connectWinner(state.board);
  if (win) {
    return {
      finished: true,
      winner: win.colour,
      result: `${WIN_NAME[win.colour]} wins with four in a row.`,
    };
  }
  if (state.plies >= CONNECT_CELLS) {
    return { finished: true, winner: null, result: "Draw. The board is full." };
  }
  return { finished: false, winner: null, result: "" };
}

/** Plain JSON for the room document. */
export function connectToSave(state: ConnectState): unknown {
  return { board: state.board.slice(), turn: state.turn, plies: state.plies };
}

/** Reads a saved board; returns null when the value is not a Connect Four state. */
export function connectFromSave(value: unknown): ConnectState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { board?: unknown; turn?: unknown; plies?: unknown };

  if (!Array.isArray(raw.board) || raw.board.length !== CONNECT_CELLS) return null;

  const board: (ConnectColour | null)[] = [];
  for (const disc of raw.board) {
    if (disc === null) board.push(null);
    else if (disc === "w" || disc === "b") board.push(disc);
    else return null;
  }

  if (raw.turn !== "w" && raw.turn !== "b") return null;

  if (
    typeof raw.plies !== "number" ||
    !Number.isInteger(raw.plies) ||
    raw.plies < 0 ||
    raw.plies > CONNECT_CELLS
  ) {
    return null;
  }

  return { board, turn: raw.turn, plies: raw.plies };
}

/** The short line for the move list, such as "Drop in D". */
export function connectLastMoveLabel(index: number): string {
  const name = connectColumnName(index % CONNECT_COLS);
  return name ? `Drop in ${name}` : "Drop";
}
