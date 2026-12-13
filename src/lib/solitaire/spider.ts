/**
 * Spider solitaire rules. It reuses the card type, the deck and the seeded
 * shuffle from the Klondike engine. Every function is pure: it takes a game
 * and returns a new game, or null when the move is not allowed.
 */

import {
  SUITS,
  buildDeck,
  newSeed,
  revealTop,
  shuffleWithSeed,
  isCard,
  type Card,
  type Suit,
} from "./engine";

/** How many suits are in play. One suit is the easy game. */
export type SpiderSuits = 1 | 2 | 4;

export type SpiderState = {
  seed: number;
  suits: SpiderSuits;
  /** Undealt cards. The next deal takes the last ten. */
  stock: Card[];
  tableau: Card[][];
  /** Full king-to-ace runs that left the board. Eight sets win the deal. */
  sets: number;
  moves: number;
  startedAt: number;
  wonAt: number | null;
};

export const SPIDER_COLUMNS = 10;
export const SETS_TO_WIN = 8;

/** Two decks: 104 cards. Several copies of each suit carry their own id. */
export function spiderDeck(suits: SpiderSuits): Card[] {
  const inPlay: Suit[] = suits === 1 ? ["spades"] : suits === 2 ? ["spades", "hearts"] : SUITS;
  const copies = 8 / inPlay.length;
  const base = buildDeck();
  const cards: Card[] = [];

  for (const suit of inPlay) {
    for (let copy = 0; copy < copies; copy += 1) {
      for (const card of base) {
        if (card.suit !== suit) continue;
        cards.push({ ...card, id: `${card.id}-${copy}`, faceUp: false });
      }
    }
  }

  return cards;
}

/** A fresh deal: 54 cards on ten columns, 50 cards in the deck. */
export function newSpiderGame(
  seed: number = newSeed(),
  suits: SpiderSuits = 1,
  startedAt: number = Date.now()
): SpiderState {
  const deck = shuffleWithSeed(spiderDeck(suits), seed);
  const tableau: Card[][] = Array.from({ length: SPIDER_COLUMNS }, () => []);
  /* The first four columns start with six cards, the other six with five. */
  const heights = tableau.map((_, column) => (column < 4 ? 6 : 5));

  heights.forEach((height, column) => {
    for (let row = 0; row < height; row += 1) {
      const card = deck.pop()!;
      tableau[column].push({ ...card, faceUp: row === height - 1 });
    }
  });

  return {
    seed,
    suits,
    stock: deck.map((card) => ({ ...card, faceUp: false })),
    tableau,
    sets: 0,
    moves: 0,
    startedAt,
    wonAt: null,
  };
}

/** True when the cards form a descending run in one suit. */
export function isSpiderRun(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  if (cards.some((card) => !card.faceUp)) return false;
  return cards.every(
    (card, index) =>
      index === 0 ||
      (card.suit === cards[index - 1].suit && card.rank === cards[index - 1].rank - 1)
  );
}

/** Any card may rest on a card one rank higher, or start an empty column. */
export function canDropOnSpiderColumn(card: Card, column: Card[]): boolean {
  const top = column.at(-1);
  if (!top) return true;
  return top.faceUp && top.rank === card.rank + 1;
}

function settle(state: SpiderState): SpiderState {
  if (state.wonAt !== null) return state;
  return state.sets >= SETS_TO_WIN ? { ...state, wonAt: Date.now() } : state;
}

/** Remove every complete king-to-ace run from the board. */
function collect(state: SpiderState): SpiderState {
  let sets = state.sets;

  const tableau = state.tableau.map((column) => {
    let cards = [...column];

    while (cards.length >= 13) {
      const run = cards.slice(-13);
      const complete = run.every(
        (card, index) =>
          card.faceUp && card.suit === run[0].suit && card.rank === 13 - index
      );
      if (!complete) break;
      cards = cards.slice(0, -13);
      sets += 1;
      const top = cards.at(-1);
      if (top && !top.faceUp) cards = revealTop(cards);
    }

    return cards;
  });

  return sets === state.sets ? state : { ...state, sets, tableau };
}

export function moveSpiderCards(
  state: SpiderState,
  from: number,
  index: number,
  to: number
): SpiderState | null {
  if (from === to) return null;

  const source = state.tableau[from];
  const target = state.tableau[to];
  if (!source || !target) return null;
  if (index < 0 || index >= source.length) return null;

  const run = source.slice(index);
  if (!isSpiderRun(run)) return null;
  if (!canDropOnSpiderColumn(run[0], target)) return null;

  const tableau = state.tableau.map((column, columnIndex) => {
    if (columnIndex === from) {
      const left = source.slice(0, index);
      const top = left.at(-1);
      return top && !top.faceUp ? revealTop(left) : left;
    }
    if (columnIndex === to) return [...column, ...run];
    return column;
  });

  return settle(collect({ ...state, tableau, moves: state.moves + 1 }));
}

/** A new row needs ten cards in the deck and no empty column. */
export function canDealSpiderRow(state: SpiderState): boolean {
  return (
    state.stock.length >= SPIDER_COLUMNS &&
    state.tableau.every((column) => column.length > 0)
  );
}

/** Turn over the next ten cards, one per column. */
export function dealSpiderRow(state: SpiderState): SpiderState | null {
  if (!canDealSpiderRow(state)) return null;

  const dealt = state.stock.slice(-SPIDER_COLUMNS);
  const tableau = state.tableau.map((column, index) => [
    ...column,
    { ...dealt[index], faceUp: true },
  ]);

  return settle(
    collect({
      ...state,
      stock: state.stock.slice(0, state.stock.length - SPIDER_COLUMNS),
      tableau,
      moves: state.moves + 1,
    })
  );
}

/** True when some run can move to another column. */
export function hasSpiderMove(state: SpiderState): boolean {
  for (let from = 0; from < SPIDER_COLUMNS; from += 1) {
    const column = state.tableau[from];
    for (let index = 0; index < column.length; index += 1) {
      if (!isSpiderRun(column.slice(index))) continue;
      for (let to = 0; to < SPIDER_COLUMNS; to += 1) {
        if (to === from) continue;
        if (canDropOnSpiderColumn(column[index], state.tableau[to])) return true;
      }
    }
  }
  return false;
}

function isCardList(value: unknown): value is Card[] {
  return Array.isArray(value) && value.every(isCard);
}

const SUIT_COUNTS = new Set<number>([1, 2, 4]);

/**
 * Reads a saved game. A damaged or partial save is rejected, so the player
 * gets a fresh deal instead of a broken board.
 */
export function parseSpiderGame(raw: string | null): SpiderState | null {
  if (!raw) return null;

  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== "object") return null;

    const tableau = data.tableau;
    if (!Array.isArray(tableau) || tableau.length !== SPIDER_COLUMNS) return null;
    if (!tableau.every(isCardList)) return null;
    if (!isCardList(data.stock)) return null;

    if (
      typeof data.seed !== "number" ||
      typeof data.suits !== "number" ||
      !SUIT_COUNTS.has(data.suits) ||
      typeof data.sets !== "number" ||
      !Number.isInteger(data.sets) ||
      data.sets < 0 ||
      data.sets > SETS_TO_WIN ||
      typeof data.moves !== "number" ||
      typeof data.startedAt !== "number" ||
      (data.wonAt !== null && typeof data.wonAt !== "number")
    ) {
      return null;
    }

    const stock = data.stock as Card[];
    const columns = data.tableau as Card[][];
    if (stock.length + columns.flat().length !== 104 - data.sets * 13) return null;

    const cards = [...stock, ...columns.flat()];
    if (new Set(cards.map((card) => card.id)).size !== cards.length) return null;
    if (!cards.every((card) => card.id.startsWith(`${card.suit}-${card.rank}-`))) return null;

    return {
      seed: data.seed,
      suits: data.suits as SpiderSuits,
      stock,
      tableau: columns,
      sets: data.sets,
      moves: data.moves,
      startedAt: data.startedAt,
      wonAt: data.wonAt as number | null,
    };
  } catch {
    return null;
  }
}
