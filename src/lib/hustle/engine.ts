/**
 * Hustle Squares: a 3 by 3 grid where a square is won by a correct answer.
 *
 * A player picks an empty square, then answers a question. A right answer
 * claims the square. A wrong answer passes the question to the other player,
 * who may steal the square. If both are wrong, the square stays open, so both
 * players can go back for it on a later turn. Three in a row wins. A full board
 * is won by the side with more squares.
 *
 * The room keeps the turn; these functions only change the board.
 */

import { hustleQuestion, type HustleQuestion } from "./questions";

export type HustleColour = "w" | "b";
export type HustleCell = "" | "w" | "b";
/** "ask" is the first question, "steal" is the same question for the other side. */
export type HustleStage = "ask" | "steal";

export type HustlePending = {
  square: number;
  questionId: string;
  stage: HustleStage;
};

export type HustleState = {
  /** Nine cells, top row first. "" is open, so either side can still take it. */
  cells: HustleCell[];
  /** The question on the table, or null when a player must pick a square. */
  pending: HustlePending | null;
  /** Questions this board has already used, so a game does not repeat one. */
  used: string[];
};

export const HUSTLE_CELLS = 9;

/** The eight lines of three: across, down and both diagonals. */
export const HUSTLE_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const LINE_NAMES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function newHustle(): HustleState {
  return { cells: Array<HustleCell>(HUSTLE_CELLS).fill(""), pending: null, used: [] };
}

/** "A1" to "C3": the row letter first, then the column number. */
export function hustleSquareName(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index >= HUSTLE_CELLS) return "";
  return `${LINE_NAMES[Math.floor(index / 3)]}${(index % 3) + 1}`;
}

export function hustleOther(colour: HustleColour): HustleColour {
  return colour === "w" ? "b" : "w";
}

/** The empty squares a player may pick now. */
export function hustleOpenSquares(cells: HustleCell[]): number[] {
  const open: number[] = [];
  cells.forEach((cell, index) => {
    if (cell === "") open.push(index);
  });
  return open;
}

/** How many squares one side holds. */
export function hustleCount(cells: HustleCell[], colour: HustleColour): number {
  return cells.filter((cell) => cell === colour).length;
}

/** The three cells of a winning line for one side, or null. */
export function hustleLine(cells: HustleCell[], colour: HustleColour): number[] | null {
  return HUSTLE_LINES.find((line) => line.every((index) => cells[index] === colour)) ?? null;
}

/** True when a square would complete a line for one side. */
export function hustleWinsAt(cells: HustleCell[], colour: HustleColour, square: number): boolean {
  if (cells[square] !== "") return false;
  const next = cells.slice();
  next[square] = colour;
  return hustleLine(next, colour) !== null;
}

/** The winning square for one side, or null when it has none open. */
export function hustleWinningSquare(
  cells: HustleCell[],
  colour: HustleColour
): number | null {
  for (const square of hustleOpenSquares(cells)) {
    if (hustleWinsAt(cells, colour, square)) return square;
  }
  return null;
}

export type HustleOutcome = {
  finished: boolean;
  winner: HustleColour | null;
  result: string;
};

/** The state of the game: still running, won by a line, or won on squares. */
export function hustleOutcome(cells: HustleCell[]): HustleOutcome {
  const side = (colour: HustleColour) => (colour === "w" ? "White" : "Black");

  for (const colour of ["w", "b"] as const) {
    if (hustleLine(cells, colour)) {
      return { finished: true, winner: colour, result: `${side(colour)} wins with three in a row.` };
    }
  }

  if (hustleOpenSquares(cells).length > 0) {
    return { finished: false, winner: null, result: "" };
  }

  /* Nine squares always split five to four, so a full board always has a winner. */
  const white = hustleCount(cells, "w");
  const black = hustleCount(cells, "b");
  const winner: HustleColour = white > black ? "w" : "b";
  return {
    finished: true,
    winner,
    result: `${side(winner)} wins on squares, ${Math.max(white, black)} to ${Math.min(white, black)}.`,
  };
}

/** A player picks a square, which brings up a question. */
export function hustlePick(
  state: HustleState,
  square: number,
  questionId: string
): { ok: true; state: HustleState } | { ok: false; error: string } {
  if (state.pending) return { ok: false, error: "Answer the question first." };
  if (!Number.isInteger(square) || square < 0 || square >= HUSTLE_CELLS) {
    return { ok: false, error: "That square is not on the board." };
  }
  if (state.cells[square] !== "") return { ok: false, error: "That square is already taken." };
  if (!hustleQuestion(questionId)) return { ok: false, error: "That question is not in the bank." };

  return {
    ok: true,
    state: {
      cells: state.cells.slice(),
      pending: { square, questionId, stage: "ask" },
      used: state.used.includes(questionId) ? state.used.slice() : [...state.used, questionId],
    },
  };
}

export type HustleAnswer = {
  ok: true;
  state: HustleState;
  correct: boolean;
  square: number;
  stage: HustleStage;
  question: HustleQuestion;
} | { ok: false; error: string };

/**
 * One answer for the player whose turn it is. A right answer claims the square.
 * A wrong first answer passes the question on. A wrong steal leaves the square
 * open, so it can be played for again.
 */
export function hustleAnswer(
  state: HustleState,
  colour: HustleColour,
  option: number
): HustleAnswer {
  const pending = state.pending;
  if (!pending) return { ok: false, error: "Pick a square first." };

  const question = hustleQuestion(pending.questionId);
  if (!question) return { ok: false, error: "That question is not in the bank." };
  if (!Number.isInteger(option) || option < 0 || option >= question.options.length) {
    return { ok: false, error: "Pick one of the four answers." };
  }

  const cells = state.cells.slice();
  const correct = option === question.answer;
  const stage = pending.stage;

  if (correct) {
    cells[pending.square] = colour;
    return {
      ok: true,
      state: { cells, pending: null, used: state.used.slice() },
      correct,
      square: pending.square,
      stage,
      question,
    };
  }

  if (stage === "ask") {
    return {
      ok: true,
      state: { cells, pending: { ...pending, stage: "steal" }, used: state.used.slice() },
      correct,
      square: pending.square,
      stage,
      question,
    };
  }

  /* Both answers were wrong: the square stays open for a later turn. */
  return {
    ok: true,
    state: { cells, pending: null, used: state.used.slice() },
    correct,
    square: pending.square,
    stage,
    question,
  };
}

/** The saved room data, cleaned for storage. */
export function hustleToSave(state: HustleState): HustleState {
  return {
    cells: state.cells.slice(),
    pending: state.pending ? { ...state.pending } : null,
    used: state.used.slice(),
  };
}

/* "burned" is read for old saves; a burned square is simply open now. */
const CELL_VALUES = new Set<string>(["", "w", "b", "burned"]);

/** Reads a saved board. A damaged or old save gives null, never a broken grid. */
export function hustleFromSave(raw: unknown): HustleState | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as { cells?: unknown; pending?: unknown; used?: unknown };
  if (!Array.isArray(data.cells) || data.cells.length !== HUSTLE_CELLS) return null;
  if (!data.cells.every((cell) => typeof cell === "string" && CELL_VALUES.has(cell))) {
    return null;
  }

  const cells = (data.cells as string[]).map((cell) =>
    cell === "burned" ? "" : cell
  ) as HustleCell[];
  const used = Array.isArray(data.used)
    ? data.used.filter((id): id is string => typeof id === "string" && Boolean(hustleQuestion(id)))
    : [];

  if (data.pending === null || data.pending === undefined) {
    return { cells: cells.slice(), pending: null, used };
  }

  const pending = data.pending as Partial<HustlePending>;
  if (
    typeof pending.square !== "number" ||
    !Number.isInteger(pending.square) ||
    pending.square < 0 ||
    pending.square >= HUSTLE_CELLS ||
    typeof pending.questionId !== "string" ||
    !hustleQuestion(pending.questionId) ||
    (pending.stage !== "ask" && pending.stage !== "steal") ||
    cells[pending.square] !== ""
  ) {
    return null;
  }

  return {
    cells: cells.slice(),
    pending: { square: pending.square, questionId: pending.questionId, stage: pending.stage },
    used: used.includes(pending.questionId) ? used : [...used, pending.questionId],
  };
}
