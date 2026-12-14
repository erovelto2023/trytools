/**
 * The computer player for a private game. It uses the same rules engines as
 * the room, so the server checks a computer move like a person's move.
 *
 * Three levels: easy plays loose, normal watches one move ahead, and hard
 * looks a little further. Everything here is a pure function, except the
 * random choice, which a test can replace with a fixed one.
 */

import { bestMove, parseFen, type Move } from "./chess/engine";
import {
  checkersApply,
  checkersCount,
  checkersLegal,
  type CheckersMove,
  type CheckersState,
} from "./checkers/engine";
import {
  battleOutcome,
  battleshipVariantOf,
  type BattleColour,
  type BattleShip,
  type BattleState,
  type Variant,
} from "./battleship/engine";
import {
  CONNECT_WINDOWS,
  connectLandingRow,
  connectOpenColumns,
  connectWinner,
  type ConnectColour,
  type ConnectState,
} from "./connect4/engine";
import {
  HUSTLE_LINES,
  hustleOpenSquares,
  hustleOther,
  hustleWinningSquare,
  type HustleCell,
  type HustleColour,
} from "./hustle/engine";
import { hustleQuestion } from "./hustle/questions";
import type { PlayLevel } from "./play";

/** A chess move for the computer, or null when it has no move. */
export function botChessMove(fen: string, level: PlayLevel = "normal"): Move | null {
  const state = parseFen(fen);
  if (!state) return null;
  /* Easy looks one move ahead with noise, hard looks three. */
  const depth = level === "easy" ? 1 : level === "hard" ? 3 : 2;
  return bestMove(state, depth);
}

/** How good a checkers position is for one side: pieces, kings, and rows. */
function checkersValue(state: CheckersState, colour: "w" | "b"): number {
  const counts = checkersCount(state);
  const theirs = colour === "w" ? "b" : "w";
  let value = (12 - counts[theirs]) * 2 - (12 - counts[colour]);

  for (let cell = 0; cell < state.board.length; cell += 1) {
    const piece = state.board[cell];
    if (!piece) continue;
    const row = Math.floor(cell / 8);
    if (piece === "W") value += 4;
    if (piece === "B") value -= 4;
    /* A forward piece is closer to a crown. */
    const mine = piece.toLowerCase() === colour;
    if (mine && piece !== "W" && piece !== "B") {
      value += (colour === "w" ? 7 - row : row) * 0.2;
    }
  }

  return value;
}

/** A checkers move for the computer: take a piece, or crown a king. */
export function botCheckersMove(
  state: CheckersState,
  random: () => number = Math.random,
  level: PlayLevel = "normal"
): CheckersMove | null {
  const moves = checkersLegal(state);
  if (!moves.length) return null;

  /* Easy plays a legal move without looking for a jump. */
  if (level === "easy") {
    return moves[Math.floor(random() * moves.length)] ?? moves[0];
  }

  const mineColour = state.turn;
  const theirsColour = mineColour === "w" ? "b" : "w";

  if (level === "hard") {
    /* Take the move that still looks best after the other side answers. */
    let best: CheckersMove[] = [];
    let bestValue = -Infinity;

    for (const move of moves) {
      const applied = checkersApply(state, mineColour, move);
      if (!applied.ok) continue;

      let value = checkersValue(applied.state, mineColour);
      const answers = checkersLegal(applied.state);
      for (const answer of answers) {
        const reply = checkersApply(applied.state, theirsColour, answer);
        if (!reply.ok) continue;
        value = Math.min(value, checkersValue(reply.state, mineColour));
      }

      if (value > bestValue) {
        bestValue = value;
        best = [move];
      } else if (value === bestValue) {
        best.push(move);
      }
    }

    if (!best.length) return moves[0];
    return best[Math.floor(random() * best.length)] ?? best[0];
  }

  let best: CheckersMove[] = [];
  let bestScore = -Infinity;

  for (const move of moves) {
    const applied = checkersApply(state, mineColour, move);
    if (!applied.ok) continue;

    const counts = checkersCount(applied.state);
    let score = (12 - counts[theirsColour]) * 2 - (12 - counts[mineColour]);
    const piece = applied.state.board[move.to];
    if (piece === "W" || piece === "B") score += 3;
    score += random() * 0.4;

    if (score > bestScore) {
      bestScore = score;
      best = [move];
    } else if (score === bestScore) {
      best.push(move);
    }
  }

  if (!best.length) return null;
  return best[Math.floor(random() * best.length)] ?? best[0];
}

/** A legal random fleet for one side. */
export function randomFleet(
  variant: Variant,
  random: () => number = Math.random
): { id: string; cells: number[] }[] {
  const size = variant.size;

  for (let round = 0; round < 30; round += 1) {
    const taken = new Set<number>();
    const ships: { id: string; cells: number[] }[] = [];
    let failed = false;

    for (const ship of variant.fleet) {
      let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries += 1) {
        const down = random() < 0.5;
        const row = Math.floor(random() * size);
        const col = Math.floor(random() * size);
        if (down && row + ship.length > size) continue;
        if (!down && col + ship.length > size) continue;

        const cells: number[] = [];
        for (let step = 0; step < ship.length; step += 1) {
          cells.push(down ? (row + step) * size + col : row * size + col + step);
        }
        if (cells.some((cell) => taken.has(cell))) continue;

        cells.forEach((cell) => taken.add(cell));
        ships.push({ id: ship.id, cells });
        placed = true;
      }
      if (!placed) {
        failed = true;
        break;
      }
    }

    if (!failed) return ships;
  }

  return [];
}

function shipSunk(ship: BattleShip, shots: Record<number, "hit" | "miss">): boolean {
  return ship.cells.every((cell) => shots[cell] === "hit");
}

function pick<T>(list: T[], random: () => number): T | undefined {
  return list[Math.floor(random() * list.length)] ?? list[0];
}

/**
 * One battleship action for the computer: place the fleet, scan, fire a
 * broadside, or fire at a square. Normal fires next to a hit, and hard also
 * follows the line of a ship, so it feels like an opponent and not a coin.
 */
export function botBattleAction(
  state: BattleState,
  colour: BattleColour,
  random: () => number = Math.random,
  level: PlayLevel = "normal"
): unknown | null {
  const variant = battleshipVariantOf(state);
  const mine = state[colour];
  const theirs = state[colour === "w" ? "b" : "w"];

  if (battleOutcome(state).finished) return null;

  if (!mine.ready) {
    const ships = randomFleet(variant, random);
    return ships.length ? { type: "place", ships } : null;
  }
  if (!theirs.ready) return null;

  const size = state.size;
  const space = size * size;
  const open: number[] = [];
  for (let square = 0; square < space; square += 1) {
    if (!theirs.shots[square]) open.push(square);
  }
  if (!open.length) return null;

  /* Patch a hit on its own fleet first, while the repair is still there. */
  if (variant.rule === "repair" && !mine.ruleUsed) {
    const hit = Object.entries(mine.shots).find(([, mark]) => mark === "hit");
    if (hit) return { type: "repair", square: Number(hit[0]) };
  }

  /* A fireball is best where its 3 by 3 reach covers a known hit. */
  if (variant.rule === "fireball" && !mine.ruleUsed) {
    let centre = open[0];
    let bestScore = -1;
    for (const square of open) {
      const row = Math.floor(square / size);
      const col = square % size;
      let score = 0;
      for (const [key, mark] of Object.entries(theirs.shots)) {
        if (mark !== "hit") continue;
        const cell = Number(key);
        const reach =
          Math.abs(Math.floor(cell / size) - row) + Math.abs((cell % size) - col);
        if (reach <= 1) score += 2;
      }
      score += random() * 0.5;
      if (score > bestScore) {
        bestScore = score;
        centre = square;
      }
    }
    return { type: "fireball", square: centre };
  }

  if (variant.special === "scan" && !mine.specialUsed) {
    /* Easy scans anywhere open; the other levels look near a known hit. */
    if (level === "easy") {
      const square = pick(open, random) ?? open[0];
      return { type: "scan", square };
    }

    let best = open[0];
    let bestScore = -1;
    for (const square of open) {
      const row = Math.floor(square / size);
      const col = square % size;
      let score = 0;
      for (const [key, mark] of Object.entries(theirs.shots)) {
        if (mark !== "hit") continue;
        const cell = Number(key);
        if (Math.abs(Math.floor(cell / size) - row) <= 1 && Math.abs((cell % size) - col) <= 1) {
          score += 1;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = square;
      }
    }
    return { type: "scan", square: best };
  }

  if (variant.special === "broadside" && !mine.specialUsed) {
    if (level === "easy") {
      const lines: { index: number; axis: "row" | "col" }[] = [];
      for (const axis of ["row", "col"] as const) {
        for (let index = 0; index < size; index += 1) {
          for (let step = 0; step < size; step += 1) {
            const square = axis === "row" ? index * size + step : step * size + index;
            if (!theirs.shots[square]) {
              lines.push({ index, axis });
              break;
            }
          }
        }
      }
      const line = pick(lines, random);
      return line ? { type: "broadside", index: line.index, axis: line.axis } : null;
    }

    /* Fire along the line with the most hits, else the line with the most open water. */
    let best: { index: number; axis: "row" | "col" } | null = null;
    let bestScore = -1;
    for (const axis of ["row", "col"] as const) {
      for (let index = 0; index < size; index += 1) {
        let hits = 0;
        let openCells = 0;
        for (let step = 0; step < size; step += 1) {
          const square = axis === "row" ? index * size + step : step * size + index;
          const mark = theirs.shots[square];
          if (mark === "hit") hits += 1;
          if (!mark) openCells += 1;
        }
        if (!openCells) continue;
        const score = hits * 10 + openCells;
        if (score > bestScore) {
          bestScore = score;
          best = { index, axis };
        }
      }
    }
    return best ? { type: "broadside", index: best.index, axis: best.axis } : null;
  }

  /* Easy fires at any open water and forgets its earlier hits. */
  if (level === "easy") {
    const square = pick(open, random) ?? open[0];
    return { type: "fire", square };
  }

  /* Finish a ship that is already hit before hunting a new one. */
  const live = theirs.ships.filter((ship) => !shipSunk(ship, theirs.shots));
  const hitCells = live
    .flatMap((ship) => ship.cells)
    .filter((cell) => theirs.shots[cell] === "hit");
  const around: number[] = [];

  for (const cell of hitCells) {
    const row = Math.floor(cell / size);
    const col = cell % size;
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) continue;
      const square = nextRow * size + nextCol;
      if (!theirs.shots[square] && !around.includes(square)) around.push(square);
    }
  }

  if (around.length) {
    if (level === "hard") {
      /* Follow the line of two hits before trying a new square. */
      const line: number[] = [];
      for (const cell of hitCells) {
        const row = Math.floor(cell / size);
        const col = cell % size;
        for (const [dr, dc] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ] as const) {
          const nextRow = row + dr;
          const nextCol = col + dc;
          if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) continue;
          const square = nextRow * size + nextCol;
          if (!theirs.shots[square] && !line.includes(square)) line.push(square);
        }
      }
      if (line.length) {
        const square = pick(line, random) ?? line[0];
        return { type: "fire", square };
      }
    }
    const square = pick(around, random) ?? around[0];
    return { type: "fire", square };
  }

  /* Hard covers the squares a ship of three or more must touch. */
  const hunt =
    level === "hard"
      ? open.filter((square) => (Math.floor(square / size) + (square % size)) % 2 === 0)
      : open;
  const square = pick(hunt.length ? hunt : open, random) ?? open[0];
  return { type: "fire", square };
}

/* ── Connect Four ──────────────────────────────────────────────────────── */

/** Columns from the middle out, because the middle joins more lines. */
const CONNECT_CENTRE_FIRST = [3, 2, 4, 1, 5, 0, 6];
const CONNECT_WEIGHT = [0, 1, 10, 60, 100_000];

function connectOther(colour: ConnectColour): ConnectColour {
  return colour === "w" ? "b" : "w";
}

/** Drops a disc on a plain board, or returns null when the column is full. */
function connectDropOn(
  board: (ConnectColour | null)[],
  col: number,
  colour: ConnectColour
): (ConnectColour | null)[] | null {
  const row = connectLandingRow(board, col);
  if (row === null) return null;
  const next = board.slice();
  next[row * 7 + col] = colour;
  return next;
}

/** How good a board looks for one side: open lines, and the middle. */
function connectValue(board: (ConnectColour | null)[], colour: ConnectColour): number {
  let score = 0;

  for (const window of CONNECT_WINDOWS) {
    let mine = 0;
    let theirs = 0;
    for (const cell of window) {
      const disc = board[cell];
      if (!disc) continue;
      if (disc === colour) mine += 1;
      else theirs += 1;
    }
    if (mine && !theirs) score += CONNECT_WEIGHT[mine];
    else if (theirs && !mine) score -= CONNECT_WEIGHT[theirs] * 1.2;
  }

  for (let row = 0; row < 6; row += 1) {
    const disc = board[row * 7 + 3];
    if (disc === colour) score += 3;
    else if (disc) score -= 3;
  }

  return score;
}

/** Looks ahead for the hard computer. The score is always for `bot`. */
function connectSearch(
  board: (ConnectColour | null)[],
  turn: ConnectColour,
  bot: ConnectColour,
  depth: number,
  alpha: number,
  beta: number
): number {
  const win = connectWinner(board);
  if (win) return win.colour === bot ? 1_000_000 + depth : -1_000_000 - depth;
  if (board.every(Boolean)) return 0;
  if (depth <= 0) return connectValue(board, bot);

  const open = connectOpenColumns(board);
  const me = turn === bot;
  let best = me ? -Infinity : Infinity;

  for (const col of CONNECT_CENTRE_FIRST) {
    if (!open.includes(col)) continue;
    const next = connectDropOn(board, col, turn);
    if (!next) continue;

    const value = connectSearch(next, connectOther(turn), bot, depth - 1, alpha, beta);
    if (me) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha) break;
  }

  return best;
}

/**
 * A Connect Four column for the computer. Easy drops anywhere, normal takes a
 * win or blocks one, and hard looks four moves ahead.
 */
export function botConnectMove(
  state: ConnectState,
  random: () => number = Math.random,
  level: PlayLevel = "normal"
): number | null {
  const open = connectOpenColumns(state.board);
  if (!open.length) return null;

  if (level === "easy") return pick(open, random) ?? open[0];

  const me = state.turn;
  const them = connectOther(me);

  /** The first column that wins at once for one side, if there is one. */
  const winning = (colour: ConnectColour): number | null => {
    for (const col of open) {
      const next = connectDropOn(state.board, col, colour);
      if (next && connectWinner(next)?.colour === colour) return col;
    }
    return null;
  };

  const now = winning(me);
  if (now !== null) return now;

  if (level === "normal") {
    const block = winning(them);
    if (block !== null) return block;
    const pickFrom = CONNECT_CENTRE_FIRST.filter((col) => open.includes(col));
    return pick(pickFrom, random) ?? open[0];
  }

  let best: number[] = [];
  let bestValue = -Infinity;

  for (const col of CONNECT_CENTRE_FIRST) {
    if (!open.includes(col)) continue;
    const next = connectDropOn(state.board, col, me);
    if (!next) continue;

    /* Three more plies after this one, so a reply and a counter are seen. */
    const value = connectSearch(next, them, me, 3, -Infinity, Infinity);
    if (value > bestValue) {
      bestValue = value;
      best = [col];
    } else if (value === bestValue) {
      best.push(col);
    }
  }

  if (!best.length) return open[0];
  return pick(best, random) ?? best[0];
}

/** How strong one square is for one side: lines that are still open to it. */
function hustleSquareValue(cells: HustleCell[], square: number, colour: HustleColour): number {
  const other = hustleOther(colour);
  const next = cells.slice();
  next[square] = colour;
  let value = 0;

  for (const line of HUSTLE_LINES) {
    if (!line.includes(square)) continue;
    if (line.some((index) => next[index] === other)) continue;
    value += line.filter((index) => next[index] === colour).length;
  }

  return value;
}

/**
 * The square the computer picks. Easy picks anywhere, normal takes a win or
 * blocks one, and hard also favours squares that build two lines at once.
 */
export function botHustlePick(
  cells: HustleCell[],
  colour: HustleColour,
  level: PlayLevel = "normal",
  random: () => number = Math.random
): number | null {
  const open = hustleOpenSquares(cells);
  if (!open.length) return null;
  if (level === "easy") return pick(open, random) ?? open[0];

  const win = hustleWinningSquare(cells, colour);
  if (win !== null) return win;

  /* Every level above easy stops a line that is about to be completed. */
  const block = hustleWinningSquare(cells, hustleOther(colour));
  if (block !== null) return block;

  if (level === "normal") {
    if (open.includes(4)) return 4;
    const corners = [0, 2, 6, 8].filter((square) => open.includes(square));
    return pick(corners, random) ?? pick(open, random) ?? open[0];
  }

  const other = hustleOther(colour);
  let best: number[] = [];
  let bestValue = -Infinity;

  for (const square of open) {
    const mine = hustleSquareValue(cells, square, colour);
    const theirs = hustleSquareValue(cells, square, other);
    /* A block is worth more than a quiet build. The centre joins four lines. */
    const centre = square === 4 ? 1 : 0;
    const value = mine * 2 - theirs + centre;
    if (value > bestValue) {
      bestValue = value;
      best = [square];
    } else if (value === bestValue) {
      best.push(square);
    }
  }

  if (!best.length) return open[0];
  return pick(best, random) ?? best[0];
}

/**
 * The answer the computer gives. It knows the right option, but a weaker level
 * picks it less often than a stronger one. A wrong pick is always a real option.
 */
export function botHustleAnswer(
  questionId: string,
  level: PlayLevel = "normal",
  random: () => number = Math.random
): number | null {
  const question = hustleQuestion(questionId);
  if (!question) return null;

  const rate = level === "easy" ? 0.45 : level === "hard" ? 0.9 : 0.7;
  if (random() < rate) return question.answer;

  const wrong = question.options.map((_, index) => index).filter((index) => index !== question.answer);
  if (!wrong.length) return question.answer;
  return pick(wrong, random) ?? wrong[0];
}
