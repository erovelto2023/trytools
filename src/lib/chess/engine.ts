/**
 * Chess rules. Every function is pure: a position goes in, a new position comes
 * out. The board is 64 squares, index 0 is a1, index 63 is h8, and white moves
 * towards a higher rank. FEN import and export keep positions small and let the
 * tests use well-known setups.
 */

export type Colour = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type Piece = { type: PieceType; colour: Colour };

export type CastlingRights = { wk: boolean; wq: boolean; bk: boolean; bq: boolean };

export type ChessState = {
  board: (Piece | null)[];
  turn: Colour;
  castling: CastlingRights;
  /** En passant target square, or -1. */
  ep: number;
  halfmove: number;
  fullmove: number;
};

export type Move = {
  from: number;
  to: number;
  /** Set only when a pawn reaches the last rank. */
  promotion?: PieceType;
};

export type Status =
  | { type: "playing" }
  | { type: "check" }
  | { type: "checkmate"; winner: Colour }
  | { type: "stalemate" }
  | { type: "draw"; reason: "fifty" | "material" };

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const PROMOTION_PIECES: PieceType[] = ["q", "r", "b", "n"];

const FILES = "abcdefgh";
const KNIGHT_STEPS = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const KING_STEPS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
const BISHOP_DIRS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const ROOK_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function fileOf(square: number): number {
  return square % 8;
}

export function rankOf(square: number): number {
  return Math.floor(square / 8);
}

export function squareAt(file: number, rank: number): number {
  return rank * 8 + file;
}

export function onBoard(file: number, rank: number): boolean {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

export function squareName(square: number): string {
  return `${FILES[fileOf(square)]}${rankOf(square) + 1}`;
}

export function squareIndex(name: string): number {
  if (!/^[a-h][1-8]$/.test(name)) return -1;
  return squareAt(FILES.indexOf(name[0]), Number(name[1]) - 1);
}

export function other(colour: Colour): Colour {
  return colour === "w" ? "b" : "w";
}

function piece(type: PieceType, colour: Colour): Piece {
  return { type, colour };
}

function cloneState(state: ChessState): ChessState {
  return {
    board: state.board.slice(),
    turn: state.turn,
    castling: { ...state.castling },
    ep: state.ep,
    halfmove: state.halfmove,
    fullmove: state.fullmove,
  };
}

export function newGame(): ChessState {
  return parseFen(START_FEN)!;
}

/** Reads a FEN string, or null when it is not valid. */
export function parseFen(fen: string): ChessState | null {
  const parts = String(fen ?? "").trim().split(/\s+/);
  if (parts.length < 4) return null;

  const board: (Piece | null)[] = Array(64).fill(null);
  const rows = parts[0].split("/");
  if (rows.length !== 8) return null;

  for (let row = 0; row < 8; row += 1) {
    const rank = 7 - row;
    let file = 0;
    for (const character of rows[row]) {
      if (/\d/.test(character)) {
        file += Number(character);
        continue;
      }
      const lower = character.toLowerCase();
      if (!["p", "n", "b", "r", "q", "k"].includes(lower) || file > 7) return null;
      board[squareAt(file, rank)] = piece(
        lower as PieceType,
        character === lower ? "b" : "w"
      );
      file += 1;
    }
    if (file !== 8) return null;
  }

  const turn: Colour = parts[1] === "b" ? "b" : "w";
  const rights = parts[2];
  const ep = parts[3] === "-" ? -1 : squareIndex(parts[3]);
  if (parts[3] !== "-" && ep < 0) return null;

  const halfmove = Number(parts[4] ?? 0);
  const fullmove = Number(parts[5] ?? 1);

  return {
    board,
    turn,
    castling: {
      wk: rights.includes("K"),
      wq: rights.includes("Q"),
      bk: rights.includes("k"),
      bq: rights.includes("q"),
    },
    ep,
    halfmove: Number.isFinite(halfmove) && halfmove >= 0 ? Math.floor(halfmove) : 0,
    fullmove: Number.isFinite(fullmove) && fullmove >= 1 ? Math.floor(fullmove) : 1,
  };
}

export function toFen(state: ChessState): string {
  const rows: string[] = [];

  for (let rank = 7; rank >= 0; rank -= 1) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file += 1) {
      const square = state.board[squareAt(file, rank)];
      if (!square) {
        empty += 1;
        continue;
      }
      if (empty) {
        row += String(empty);
        empty = 0;
      }
      const letter = square.type === "p" ? "p" : square.type;
      row += square.colour === "w" ? letter.toUpperCase() : letter;
    }
    if (empty) row += String(empty);
    rows.push(row);
  }

  const rights =
    `${state.castling.wk ? "K" : ""}${state.castling.wq ? "Q" : ""}` +
    `${state.castling.bk ? "k" : ""}${state.castling.bq ? "q" : ""}`;

  return [
    rows.join("/"),
    state.turn,
    rights || "-",
    state.ep >= 0 ? squareName(state.ep) : "-",
    state.halfmove,
    state.fullmove,
  ].join(" ");
}

export function kingSquare(board: (Piece | null)[], colour: Colour): number {
  for (let index = 0; index < 64; index += 1) {
    const square = board[index];
    if (square && square.type === "k" && square.colour === colour) return index;
  }
  return -1;
}

/** True when the square is attacked by any piece of the given colour. */
export function isAttacked(
  board: (Piece | null)[],
  square: number,
  by: Colour
): boolean {
  const file = fileOf(square);
  const rank = rankOf(square);

  /* Pawns attack one step forward from their own side. */
  const pawnRank = rank + (by === "w" ? -1 : 1);
  for (const step of [-1, 1]) {
    const fromFile = file + step;
    if (!onBoard(fromFile, pawnRank)) continue;
    const attacker = board[squareAt(fromFile, pawnRank)];
    if (attacker && attacker.colour === by && attacker.type === "p") return true;
  }

  for (const [dx, dy] of KNIGHT_STEPS) {
    if (!onBoard(file + dx, rank + dy)) continue;
    const attacker = board[squareAt(file + dx, rank + dy)];
    if (attacker && attacker.colour === by && attacker.type === "n") return true;
  }

  for (const [dx, dy] of KING_STEPS) {
    if (!onBoard(file + dx, rank + dy)) continue;
    const attacker = board[squareAt(file + dx, rank + dy)];
    if (attacker && attacker.colour === by && attacker.type === "k") return true;
  }

  const rays: [number, number, PieceType[]][] = [
    ...ROOK_DIRS.map((dir) => [dir[0], dir[1], ["r", "q"] as PieceType[]] as [number, number, PieceType[]]),
    ...BISHOP_DIRS.map((dir) => [dir[0], dir[1], ["b", "q"] as PieceType[]] as [number, number, PieceType[]]),
  ];

  for (const [dx, dy, types] of rays) {
    let stepFile = file + dx;
    let stepRank = rank + dy;
    while (onBoard(stepFile, stepRank)) {
      const attacker = board[squareAt(stepFile, stepRank)];
      if (attacker) {
        if (attacker.colour === by && types.includes(attacker.type)) return true;
        break;
      }
      stepFile += dx;
      stepRank += dy;
    }
  }

  return false;
}

export function inCheck(state: ChessState, colour: Colour): boolean {
  const king = kingSquare(state.board, colour);
  if (king < 0) return false;
  return isAttacked(state.board, king, other(colour));
}

function addPawnMove(moves: Move[], from: number, to: number, promotionRank: number) {
  if (rankOf(to) === promotionRank) {
    for (const promotion of PROMOTION_PIECES) moves.push({ from, to, promotion });
    return;
  }
  moves.push({ from, to });
}

/** Moves that follow the piece rules but may leave the own king in check. */
export function pseudoMoves(state: ChessState, colour: Colour = state.turn): Move[] {
  const moves: Move[] = [];
  const { board } = state;

  for (let from = 0; from < 64; from += 1) {
    const current = board[from];
    if (!current || current.colour !== colour) continue;

    const file = fileOf(from);
    const rank = rankOf(from);

    if (current.type === "p") {
      const direction = colour === "w" ? 1 : -1;
      const startRank = colour === "w" ? 1 : 6;
      const promotionRank = colour === "w" ? 7 : 0;

      const one = squareAt(file, rank + direction);
      if (onBoard(file, rank + direction) && !board[one]) {
        addPawnMove(moves, from, one, promotionRank);

        const two = squareAt(file, rank + direction * 2);
        if (rank === startRank && !board[two]) moves.push({ from, to: two });
      }

      for (const side of [-1, 1]) {
        const targetFile = file + side;
        const targetRank = rank + direction;
        if (!onBoard(targetFile, targetRank)) continue;
        const to = squareAt(targetFile, targetRank);
        const target = board[to];
        if (target && target.colour !== colour) {
          addPawnMove(moves, from, to, promotionRank);
        } else if (to === state.ep) {
          moves.push({ from, to });
        }
      }
      continue;
    }

    if (current.type === "n") {
      for (const [dx, dy] of KNIGHT_STEPS) {
        if (!onBoard(file + dx, rank + dy)) continue;
        const to = squareAt(file + dx, rank + dy);
        const target = board[to];
        if (!target || target.colour !== colour) moves.push({ from, to });
      }
      continue;
    }

    if (current.type === "k") {
      for (const [dx, dy] of KING_STEPS) {
        if (!onBoard(file + dx, rank + dy)) continue;
        const to = squareAt(file + dx, rank + dy);
        const target = board[to];
        if (!target || target.colour !== colour) moves.push({ from, to });
      }

      /* Castling: the king and both squares in between must be safe and empty. */
      if (colour === "w" && from === 4 && !inCheck(state, "w")) {
        if (
          state.castling.wk &&
          !board[5] &&
          !board[6] &&
          board[7]?.type === "r" &&
          board[7]?.colour === "w" &&
          !isAttacked(board, 5, "b") &&
          !isAttacked(board, 6, "b")
        ) {
          moves.push({ from, to: 6 });
        }
        if (
          state.castling.wq &&
          !board[3] &&
          !board[2] &&
          !board[1] &&
          board[0]?.type === "r" &&
          board[0]?.colour === "w" &&
          !isAttacked(board, 3, "b") &&
          !isAttacked(board, 2, "b")
        ) {
          moves.push({ from, to: 2 });
        }
      }
      if (colour === "b" && from === 60 && !inCheck(state, "b")) {
        if (
          state.castling.bk &&
          !board[61] &&
          !board[62] &&
          board[63]?.type === "r" &&
          board[63]?.colour === "b" &&
          !isAttacked(board, 61, "w") &&
          !isAttacked(board, 62, "w")
        ) {
          moves.push({ from, to: 62 });
        }
        if (
          state.castling.bq &&
          !board[59] &&
          !board[58] &&
          !board[57] &&
          board[56]?.type === "r" &&
          board[56]?.colour === "b" &&
          !isAttacked(board, 59, "w") &&
          !isAttacked(board, 58, "w")
        ) {
          moves.push({ from, to: 58 });
        }
      }
      continue;
    }

    const dirs = current.type === "r" ? ROOK_DIRS : current.type === "b" ? BISHOP_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS];

    for (const [dx, dy] of dirs) {
      let stepFile = file + dx;
      let stepRank = rank + dy;
      while (onBoard(stepFile, stepRank)) {
        const to = squareAt(stepFile, stepRank);
        const target = board[to];
        if (!target) {
          moves.push({ from, to });
        } else {
          if (target.colour !== colour) moves.push({ from, to });
          break;
        }
        stepFile += dx;
        stepRank += dy;
      }
    }
  }

  return moves;
}

/** Plays a move that is already legal and returns the next position. */
export function applyMove(state: ChessState, move: Move): ChessState {
  const next = cloneState(state);
  const moving = next.board[move.from];
  if (!moving) return next;

  const captured = next.board[move.to];

  next.board[move.from] = null;
  next.board[move.to] = move.promotion
    ? piece(move.promotion, moving.colour)
    : moving;

  /* En passant: the captured pawn stands beside the target square. */
  if (moving.type === "p" && move.to === state.ep) {
    const capturedSquare = move.to + (moving.colour === "w" ? -8 : 8);
    next.board[capturedSquare] = null;
  }

  /* Castling moves the rook too. */
  if (moving.type === "k" && Math.abs(move.to - move.from) === 2) {
    if (move.to > move.from) {
      next.board[move.from + 1] = next.board[move.from + 3];
      next.board[move.from + 3] = null;
    } else {
      next.board[move.from - 1] = next.board[move.from - 4];
      next.board[move.from - 4] = null;
    }
  }

  /* A king or rook that moves loses its right; a rook that is taken removes it. */
  if (moving.type === "k") {
    if (moving.colour === "w") {
      next.castling.wk = false;
      next.castling.wq = false;
    } else {
      next.castling.bk = false;
      next.castling.bq = false;
    }
  }
  const lostRight = (square: number) => {
    if (square === 7) next.castling.wk = false;
    if (square === 0) next.castling.wq = false;
    if (square === 63) next.castling.bk = false;
    if (square === 56) next.castling.bq = false;
  };
  lostRight(move.from);
  lostRight(move.to);

  next.ep = -1;
  if (moving.type === "p" && Math.abs(move.to - move.from) === 16) {
    next.ep = (move.from + move.to) / 2;
  }

  next.halfmove = moving.type === "p" || captured ? 0 : state.halfmove + 1;
  next.fullmove = state.turn === "b" ? state.fullmove + 1 : state.fullmove;
  next.turn = other(state.turn);

  return next;
}

/** Every legal move for the side to move. */
export function legalMoves(state: ChessState, colour: Colour = state.turn): Move[] {
  const result: Move[] = [];

  for (const move of pseudoMoves(state, colour)) {
    const next = applyMove(state, move);
    if (!inCheck(next, colour)) result.push(move);
  }

  return result;
}

/** Legal moves from one square, for the board. */
export function movesFrom(state: ChessState, from: number): Move[] {
  return legalMoves(state).filter((move) => move.from === from);
}

function hasInsufficientMaterial(board: (Piece | null)[]): boolean {
  const pieces = board.filter((square): square is Piece => Boolean(square));
  if (pieces.length === 2) return true;
  if (pieces.length === 3) {
    return pieces.some((square) => square.type === "b" || square.type === "n");
  }
  return false;
}

export function status(state: ChessState): Status {
  const check = inCheck(state, state.turn);
  const moves = legalMoves(state);

  if (!moves.length) {
    return check ? { type: "checkmate", winner: other(state.turn) } : { type: "stalemate" };
  }
  if (state.halfmove >= 100) return { type: "draw", reason: "fifty" };
  if (hasInsufficientMaterial(state.board)) return { type: "draw", reason: "material" };

  return check ? { type: "check" } : { type: "playing" };
}

/** A plain label such as "e2–e4", "Nxf3" or "e7–e8=Q". */
export function moveLabel(state: ChessState, move: Move): string {
  const moving = state.board[move.from];
  if (!moving) return squareName(move.to);
  const captured =
    Boolean(state.board[move.to]) ||
    (moving.type === "p" && move.to === state.ep);
  const prefix =
    moving.type === "p" ? (captured ? `${FILES[fileOf(move.from)]}x` : "") : `${moving.type.toUpperCase()}${captured ? "x" : ""}`;
  const promotion = move.promotion ? `=${move.promotion.toUpperCase()}` : "";
  return `${prefix}${squareName(move.to)}${promotion}`;
}

export function materialCount(board: (Piece | null)[], colour: Colour): number {
  const values: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  return board.reduce(
    (total, square) => (square && square.colour === colour ? total + values[square.type] : total),
    0
  );
}

/* ---------------------------------------------------------------------------
 * Computer player
 * ------------------------------------------------------------------------- */

export type Level = 1 | 2 | 3;

const MATE = 100_000;
const VALUE: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

/** A little bonus for the middle of the board. */
const CENTRE = [0, 1, 2, 3, 3, 2, 1, 0];

export function evaluate(state: ChessState): number {
  let score = 0;

  for (let square = 0; square < 64; square += 1) {
    const piece = state.board[square];
    if (!piece) continue;

    const file = square % 8;
    const rank = Math.floor(square / 8);
    const bonus = piece.type === "p" || piece.type === "n" ? CENTRE[file] + CENTRE[rank] : 0;
    const value = VALUE[piece.type] + bonus;
    score += piece.colour === "w" ? value : -value;
  }

  return score;
}

function moveOrder(state: ChessState, moves: Move[]): Move[] {
  const rank = (move: Move): number => {
    const target = state.board[move.to];
    let score = 0;
    if (target) score += VALUE[target.type] * 10;
    if (move.promotion) score += VALUE[move.promotion];
    return score;
  };
  return [...moves].sort((a, b) => rank(b) - rank(a));
}

function search(state: ChessState, depth: number, alpha: number, beta: number): number {
  const moves = legalMoves(state);

  if (!moves.length) {
    return inCheck(state, state.turn) ? -MATE + (10 - depth) : 0;
  }
  if (depth === 0) {
    const score = evaluate(state);
    return state.turn === "w" ? score : -score;
  }

  let best = -Infinity;
  let bestAlpha = alpha;

  for (const move of moveOrder(state, moves)) {
    const score = -search(applyMove(state, move), depth - 1, -beta, -bestAlpha);
    if (score > best) best = score;
    if (best > bestAlpha) bestAlpha = best;
    if (bestAlpha >= beta) break;
  }

  return best;
}

/**
 * The best move for the side to move. Level 1 looks one move ahead, level 2
 * two, and level 3 three. It returns null when the game is over.
 */
export function bestMove(state: ChessState, level: Level = 2): Move | null {
  const moves = legalMoves(state);
  if (!moves.length) return null;

  const depth = level === 1 ? 1 : level === 2 ? 2 : 3;
  let bestScore = -Infinity;
  let best: Move | null = null;

  for (const move of moveOrder(state, moves)) {
    /* A small random nudge makes the same position less repetitive. */
    const jitter = level === 1 ? Math.random() * 40 : Math.random() * 4;
    const score = -search(applyMove(state, move), depth - 1, -Infinity, Infinity) + jitter;
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }

  return best;
}
