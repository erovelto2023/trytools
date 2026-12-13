/**
 * FreeCell rules. It reuses the Klondike card type, deck, shuffle, run test
 * and foundation rule. Every function is pure.
 */

import {
  SUITS,
  buildDeck,
  canDropOnFoundation,
  canDropOnTableau,
  isCard,
  isRun,
  newSeed,
  shuffleWithSeed,
  type Card,
  type Suit,
} from "./engine";

export type FreeCellState = {
  seed: number;
  /** Four single-card spaces. null means the space is empty. */
  freeCells: (Card | null)[];
  foundations: Record<Suit, Card[]>;
  tableau: Card[][];
  moves: number;
  startedAt: number;
  wonAt: number | null;
};

export const FREE_CELLS = 4;
export const FREE_COLUMNS = 8;

/** A fresh deal: 7 cards in the first four columns, 6 in the other four. */
export function newFreeCellGame(
  seed: number = newSeed(),
  startedAt: number = Date.now()
): FreeCellState {
  const deck = shuffleWithSeed(buildDeck(), seed);
  const tableau: Card[][] = Array.from({ length: FREE_COLUMNS }, () => []);

  for (let row = 0; row < 7; row += 1) {
    for (let column = 0; column < FREE_COLUMNS; column += 1) {
      if (row === 6 && column >= 4) continue;
      tableau[column].push({ ...deck.pop()!, faceUp: true });
    }
  }

  return {
    seed,
    freeCells: Array<Card | null>(FREE_CELLS).fill(null),
    foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
    tableau,
    moves: 0,
    startedAt,
    wonAt: null,
  };
}

function cloneFoundations(foundations: Record<Suit, Card[]>): Record<Suit, Card[]> {
  return {
    spades: [...foundations.spades],
    hearts: [...foundations.hearts],
    diamonds: [...foundations.diamonds],
    clubs: [...foundations.clubs],
  };
}

function settle(state: FreeCellState): FreeCellState {
  if (state.wonAt !== null) return state;
  const won = SUITS.every((suit) => state.foundations[suit].length === 13);
  return won ? { ...state, wonAt: Date.now() } : state;
}

export function freeCellsLeft(state: FreeCellState): number {
  return state.freeCells.filter((card) => !card).length;
}

/**
 * How many cards one move may carry. Each empty free cell and each empty
 * column can hold one more card, and a target column stops being empty.
 */
export function freeCellCapacity(state: FreeCellState, movingToEmpty: boolean): number {
  const free = freeCellsLeft(state);
  const empty = state.tableau.filter((column) => column.length === 0).length;
  const spare = Math.max(0, empty - (movingToEmpty ? 1 : 0));
  return (free + 1) * (spare + 1);
}

export function moveTableauToTableau(
  state: FreeCellState,
  from: number,
  index: number,
  to: number
): FreeCellState | null {
  if (from === to) return null;
  if (!state.tableau[from] || !state.tableau[to]) return null;

  const source = state.tableau[from];
  if (index < 0 || index >= source.length) return null;

  const run = source.slice(index);
  if (!isRun(run)) return null;
  if (!canDropOnTableau(run[0], state.tableau[to])) return null;
  if (run.length > freeCellCapacity(state, state.tableau[to].length === 0)) return null;

  const tableau = state.tableau.map((column, columnIndex) => {
    if (columnIndex === from) return source.slice(0, index);
    if (columnIndex === to) return [...column, ...run];
    return column;
  });

  return settle({ ...state, tableau, moves: state.moves + 1 });
}

export function moveTableauToFreeCell(
  state: FreeCellState,
  column: number,
  cell: number
): FreeCellState | null {
  const card = state.tableau[column]?.at(-1);
  if (!card) return null;
  if (cell < 0 || cell >= FREE_CELLS) return null;
  if (state.freeCells[cell]) return null;

  const freeCells = state.freeCells.map((current, index) => (index === cell ? card : current));
  const tableau = state.tableau.map((current, index) =>
    index === column ? current.slice(0, -1) : current
  );

  return settle({ ...state, freeCells, tableau, moves: state.moves + 1 });
}

export function moveFreeCellToTableau(
  state: FreeCellState,
  cell: number,
  column: number
): FreeCellState | null {
  const card = state.freeCells[cell];
  if (!card || !state.tableau[column]) return null;
  if (!canDropOnTableau(card, state.tableau[column])) return null;

  const freeCells = state.freeCells.map((current, index) => (index === cell ? null : current));
  const tableau = state.tableau.map((current, index) =>
    index === column ? [...current, card] : current
  );

  return settle({ ...state, freeCells, tableau, moves: state.moves + 1 });
}

export function moveTableauToFoundation(
  state: FreeCellState,
  column: number,
  suit: Suit
): FreeCellState | null {
  const card = state.tableau[column]?.at(-1);
  if (!card || card.suit !== suit) return null;
  if (!canDropOnFoundation(card, state.foundations[suit])) return null;

  const tableau = state.tableau.map((current, index) =>
    index === column ? current.slice(0, -1) : current
  );
  const foundations = cloneFoundations(state.foundations);
  foundations[suit] = [...foundations[suit], card];

  return settle({ ...state, tableau, foundations, moves: state.moves + 1 });
}

export function moveFreeCellToFoundation(
  state: FreeCellState,
  cell: number,
  suit: Suit
): FreeCellState | null {
  const card = state.freeCells[cell];
  if (!card || card.suit !== suit) return null;
  if (!canDropOnFoundation(card, state.foundations[suit])) return null;

  const freeCells = state.freeCells.map((current, index) => (index === cell ? null : current));
  const foundations = cloneFoundations(state.foundations);
  foundations[suit] = [...foundations[suit], card];

  return settle({ ...state, freeCells, foundations, moves: state.moves + 1 });
}

/** Sends every card that fits a foundation, until nothing moves. */
export function autoFinish(state: FreeCellState): FreeCellState {
  let next = state;

  for (let guard = 0; guard < 60; guard += 1) {
    let moved = false;

    for (let column = 0; column < next.tableau.length; column += 1) {
      const card = next.tableau[column].at(-1);
      if (!card) continue;
      if (!canDropOnFoundation(card, next.foundations[card.suit])) continue;
      const result = moveTableauToFoundation(next, column, card.suit);
      if (result) {
        next = result;
        moved = true;
      }
    }

    if (!moved) {
      for (let cell = 0; cell < next.freeCells.length; cell += 1) {
        const card = next.freeCells[cell];
        if (!card) continue;
        if (!canDropOnFoundation(card, next.foundations[card.suit])) continue;
        const result = moveFreeCellToFoundation(next, cell, card.suit);
        if (result) {
          next = result;
          moved = true;
        }
      }
    }

    if (!moved) break;
  }

  return next;
}

/** The send-all-home button shows only when that finishes the whole deal. */
export function canAutoFinish(state: FreeCellState): boolean {
  if (state.wonAt !== null) return false;
  return autoFinish(state).wonAt !== null;
}

function isCardList(value: unknown): value is Card[] {
  return Array.isArray(value) && value.every(isCard);
}

/** Reads a saved game and rejects a damaged or partial save. */
export function parseFreeCellGame(raw: string | null): FreeCellState | null {
  if (!raw) return null;

  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== "object") return null;

    const foundations = data.foundations as Record<string, unknown> | undefined;
    if (!foundations || typeof foundations !== "object") return null;
    if (!SUITS.every((suit) => isCardList(foundations[suit]))) return null;

    const tableau = data.tableau;
    if (!Array.isArray(tableau) || tableau.length !== FREE_COLUMNS) return null;
    if (!tableau.every(isCardList)) return null;

    const freeCells = data.freeCells;
    if (!Array.isArray(freeCells) || freeCells.length !== FREE_CELLS) return null;
    if (!freeCells.every((cell) => cell === null || isCard(cell))) return null;

    if (
      typeof data.seed !== "number" ||
      typeof data.moves !== "number" ||
      typeof data.startedAt !== "number" ||
      (data.wonAt !== null && typeof data.wonAt !== "number")
    ) {
      return null;
    }

    const cells = freeCells as (Card | null)[];
    const columns = tableau as Card[][];
    const cards: Card[] = [
      ...(data.freeCells as (Card | null)[]).filter((card): card is Card => card !== null),
      ...SUITS.flatMap((suit) => (data.foundations as Record<Suit, Card[]>)[suit]),
      ...columns.flat(),
    ];
    if (cards.length !== 52) return null;
    if (new Set(cards.map((card) => card.id)).size !== 52) return null;
    if (!cards.every((card) => card.id === `${card.suit}-${card.rank}`)) return null;

    return {
      seed: data.seed,
      freeCells: cells,
      foundations: data.foundations as Record<Suit, Card[]>,
      tableau: columns,
      moves: data.moves,
      startedAt: data.startedAt,
      wonAt: data.wonAt as number | null,
    };
  } catch {
    return null;
  }
}
