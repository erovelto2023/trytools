/**
 * Klondike solitaire rules. Every function is pure: it takes a game and
 * returns a new game, or null when the move is not allowed. Nothing is
 * uploaded and no step depends on a server.
 */

export type Suit = "spades" | "hearts" | "diamonds" | "clubs";
export type DrawCount = 1 | 3;

export type Card = {
  /** Stable id such as "hearts-12", so saved games restore cleanly. */
  id: string;
  suit: Suit;
  /** 1 = ace, 11 = jack, 12 = queen, 13 = king. */
  rank: number;
  faceUp: boolean;
};

export type Foundations = Record<Suit, Card[]>;

export type GameState = {
  seed: number;
  drawCount: DrawCount;
  stock: Card[];
  waste: Card[];
  foundations: Foundations;
  tableau: Card[][];
  moves: number;
  startedAt: number;
  /** Set when every foundation is complete, so the timer stops. */
  wonAt: number | null;
};

export type MoveSource =
  | { pile: "waste" }
  | { pile: "foundation"; suit: Suit }
  | { pile: "tableau"; column: number; index: number };

export type MoveTarget = { pile: "tableau"; column: number } | { pile: "foundation"; suit: Suit };

export const SUITS: Suit[] = ["spades", "hearts", "diamonds", "clubs"];

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

export const SUIT_NAME: Record<Suit, string> = {
  spades: "spades",
  hearts: "hearts",
  diamonds: "diamonds",
  clubs: "clubs",
};

const RANK_NAMES: Record<number, string> = {
  1: "Ace",
  11: "Jack",
  12: "Queen",
  13: "King",
};

const RANK_SHORT: Record<number, string> = { 1: "A", 11: "J", 12: "Q", 13: "K" };

export function rankLabel(rank: number): string {
  return RANK_NAMES[rank] ?? String(rank);
}

/** The short mark printed on a card face: A, 2–10, J, Q, K. */
export function rankShort(rank: number): string {
  return RANK_SHORT[rank] ?? String(rank);
}

export function cardLabel(card: Card): string {
  return `${rankLabel(card.rank)} of ${SUIT_NAME[card.suit]}`;
}

export function isRed(suit: Suit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31) || 1;
}

/** Small deterministic shuffle, so a seed always deals the same game. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank += 1) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  return deck;
}

/** Seeded Fisher–Yates shuffle, shared by every card game. */
export function shuffleWithSeed(deck: Card[], seed: number): Card[] {
  const random = seededRandom(seed);
  const cards = [...deck];
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [cards[index], cards[swap]] = [cards[swap], cards[index]];
  }
  return cards;
}

export function newGame(
  seed: number = newSeed(),
  drawCount: DrawCount = 1,
  startedAt: number = Date.now()
): GameState {
  const deck = shuffleWithSeed(buildDeck(), seed);
  const tableau: Card[][] = Array.from({ length: 7 }, () => []);

  /* Row by row: the first row gives every column a card, the last row only
     the seventh column. The last card in each column starts face up. */
  for (let row = 0; row < 7; row += 1) {
    for (let column = row; column < 7; column += 1) {
      const card = deck.pop()!;
      tableau[column].push({ ...card, faceUp: row === column });
    }
  }

  return {
    seed,
    drawCount,
    stock: deck.map((card) => ({ ...card, faceUp: false })),
    waste: [],
    foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
    tableau,
    moves: 0,
    startedAt,
    wonAt: null,
  };
}

export function drawFromStock(state: GameState): GameState | null {
  if (state.stock.length === 0) {
    if (state.waste.length === 0) return null;
    return {
      ...state,
      stock: state.waste
        .slice()
        .reverse()
        .map((card) => ({ ...card, faceUp: false })),
      waste: [],
      moves: state.moves + 1,
    };
  }

  const count = Math.min(state.drawCount, state.stock.length);
  const drawn = state.stock
    .slice(-count)
    .reverse()
    .map((card) => ({ ...card, faceUp: true }));

  return {
    ...state,
    stock: state.stock.slice(0, state.stock.length - count),
    waste: [...state.waste, ...drawn],
    moves: state.moves + 1,
  };
}

export function canDropOnTableau(card: Card, column: Card[]): boolean {
  const top = column.at(-1);
  if (!top) return card.rank === 13;
  return top.faceUp && top.rank === card.rank + 1 && isRed(top.suit) !== isRed(card.suit);
}

export function canDropOnFoundation(card: Card, pile: Card[]): boolean {
  const top = pile.at(-1);
  if (!top) return card.rank === 1;
  return top.suit === card.suit && top.rank === card.rank - 1;
}

/** True when the cards form a full descending run in alternating colours. */
export function isRun(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  if (cards.some((card) => !card.faceUp)) return false;
  return cards.every(
    (card, index) =>
      index === 0 ||
      (card.rank === cards[index - 1].rank - 1 && isRed(card.suit) !== isRed(cards[index - 1].suit))
  );
}

function cloneFoundations(foundations: Foundations): Foundations {
  return {
    spades: [...foundations.spades],
    hearts: [...foundations.hearts],
    diamonds: [...foundations.diamonds],
    clubs: [...foundations.clubs],
  };
}

/** Turn over the card that a move uncovers. */
export function revealTop(column: Card[]): Card[] {
  const next = [...column];
  const top = next.at(-1);
  if (top && !top.faceUp) next[next.length - 1] = { ...top, faceUp: true };
  return next;
}

function settle(state: GameState): GameState {
  if (state.wonAt !== null) return state;
  const won = SUITS.every((suit) => state.foundations[suit].length === 13);
  return won ? { ...state, wonAt: Date.now() } : state;
}

export function moveTableauToTableau(
  state: GameState,
  from: number,
  index: number,
  to: number
): GameState | null {
  if (from === to) return null;
  if (!state.tableau[from] || !state.tableau[to]) return null;

  const source = state.tableau[from];
  if (index < 0 || index >= source.length) return null;

  const run = source.slice(index);
  if (!isRun(run)) return null;
  if (!canDropOnTableau(run[0], state.tableau[to])) return null;

  const tableau = state.tableau.map((column, columnIndex) => {
          if (columnIndex === from) return revealTop(source.slice(0, index));
    if (columnIndex === to) return [...column, ...run];
    return column;
  });

  return settle({ ...state, tableau, moves: state.moves + 1 });
}

export function moveTableauToFoundation(
  state: GameState,
  columnIndex: number,
  suit: Suit
): GameState | null {
  const column = state.tableau[columnIndex];
  const card = column?.at(-1);
  if (!card || card.suit !== suit) return null;
  if (!canDropOnFoundation(card, state.foundations[suit])) return null;

  const tableau = state.tableau.map((current, index) =>
    index === columnIndex ? revealTop(column.slice(0, -1)) : current
  );
  const foundations = cloneFoundations(state.foundations);
  foundations[suit] = [...foundations[suit], { ...card, faceUp: true }];

  return settle({ ...state, tableau, foundations, moves: state.moves + 1 });
}

export function moveWasteToTableau(state: GameState, columnIndex: number): GameState | null {
  const card = state.waste.at(-1);
  if (!card) return null;
  if (!state.tableau[columnIndex]) return null;
  if (!canDropOnTableau(card, state.tableau[columnIndex])) return null;

  const tableau = state.tableau.map((column, index) =>
    index === columnIndex ? [...column, { ...card, faceUp: true }] : column
  );

  return settle({
    ...state,
    tableau,
    waste: state.waste.slice(0, -1),
    moves: state.moves + 1,
  });
}

export function moveWasteToFoundation(state: GameState, suit: Suit): GameState | null {
  const card = state.waste.at(-1);
  if (!card || card.suit !== suit) return null;
  if (!canDropOnFoundation(card, state.foundations[suit])) return null;

  const foundations = cloneFoundations(state.foundations);
  foundations[suit] = [...foundations[suit], { ...card, faceUp: true }];

  return settle({
    ...state,
    foundations,
    waste: state.waste.slice(0, -1),
    moves: state.moves + 1,
  });
}

export function moveFoundationToTableau(state: GameState, suit: Suit, columnIndex: number): GameState | null {
  const card = state.foundations[suit]?.at(-1);
  if (!card || !state.tableau[columnIndex]) return null;
  if (!canDropOnTableau(card, state.tableau[columnIndex])) return null;

  const foundations = cloneFoundations(state.foundations);
  foundations[suit] = foundations[suit].slice(0, -1);
  const tableau = state.tableau.map((column, index) =>
    index === columnIndex ? [...column, card] : column
  );

  return settle({ ...state, foundations, tableau, moves: state.moves + 1 });
}

export function flipTableauCard(state: GameState, columnIndex: number): GameState | null {
  const column = state.tableau[columnIndex];
  const top = column?.at(-1);
  if (!top || top.faceUp) return null;

  const tableau = state.tableau.map((current, index) =>
    index === columnIndex ? revealTop(column) : current
  );
  return { ...state, tableau, moves: state.moves + 1 };
}

export function tryMove(state: GameState, source: MoveSource, target: MoveTarget): GameState | null {
  if (target.pile === "tableau") {
    if (source.pile === "tableau") {
      return moveTableauToTableau(state, source.column, source.index, target.column);
    }
    if (source.pile === "waste") return moveWasteToTableau(state, target.column);
    return moveFoundationToTableau(state, source.suit, target.column);
  }

  if (source.pile === "tableau") {
    return moveTableauToFoundation(state, source.column, target.suit);
  }
  if (source.pile === "waste") return moveWasteToFoundation(state, target.suit);
  return null;
}

/** The button that sends every card home is offered only when nothing is hidden. */
export function canAutoFinish(state: GameState): boolean {
  if (state.wonAt !== null) return false;
  if (state.stock.length > 0 || state.waste.length > 0) return false;
  return state.tableau.every((column) => column.every((card) => card.faceUp));
}

export function autoFinish(state: GameState): GameState {
  let next = state;

  for (let guard = 0; guard < 60; guard += 1) {
    let moved = false;

    for (let column = 0; column < next.tableau.length; column += 1) {
      const card = next.tableau[column].at(-1);
      if (!card || !card.faceUp) continue;
      if (!canDropOnFoundation(card, next.foundations[card.suit])) continue;
      const result = moveTableauToFoundation(next, column, card.suit);
      if (result) {
        next = result;
        moved = true;
      }
    }

    if (!moved) {
      const card = next.waste.at(-1);
      if (card && canDropOnFoundation(card, next.foundations[card.suit])) {
        const result = moveWasteToFoundation(next, card.suit);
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

const SUIT_SET = new Set<string>(SUITS);

export function isCard(value: unknown): value is Card {
  if (!value || typeof value !== "object") return false;
  const card = value as Record<string, unknown>;
  return (
    typeof card.id === "string" &&
    typeof card.suit === "string" &&
    SUIT_SET.has(card.suit) &&
    typeof card.rank === "number" &&
    Number.isInteger(card.rank) &&
    card.rank >= 1 &&
    card.rank <= 13 &&
    typeof card.faceUp === "boolean"
  );
}

function isCardList(value: unknown): value is Card[] {
  return Array.isArray(value) && value.every(isCard);
}

/**
 * Reads a saved game. A damaged or partial save is rejected, so the player
 * gets a fresh deal instead of a broken board.
 */
export function parseGame(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== "object") return null;

    const foundations = data.foundations as Record<string, unknown> | undefined;
    if (!foundations || typeof foundations !== "object") return null;
    if (!SUITS.every((suit) => isCardList(foundations[suit]))) return null;

    const tableau = data.tableau;
    if (!Array.isArray(tableau) || tableau.length !== 7) return null;
    if (!tableau.every(isCardList)) return null;

    if (!isCardList(data.stock) || !isCardList(data.waste)) return null;

    if (
      typeof data.seed !== "number" ||
      (data.drawCount !== 1 && data.drawCount !== 3) ||
      typeof data.moves !== "number" ||
      typeof data.startedAt !== "number" ||
      (data.wonAt !== null && typeof data.wonAt !== "number")
    ) {
      return null;
    }

    const cards: Card[] = [
      ...(data.stock as Card[]),
      ...(data.waste as Card[]),
      ...SUITS.flatMap((suit) => (data.foundations as Foundations)[suit]),
      ...(data.tableau as Card[][]).flat(),
    ];
    if (cards.length !== 52) return null;
    if (new Set(cards.map((card) => card.id)).size !== 52) return null;
    if (!cards.every((card) => card.id === `${card.suit}-${card.rank}`)) return null;

    return {
      seed: data.seed,
      drawCount: data.drawCount,
      stock: data.stock as Card[],
      waste: data.waste as Card[],
      foundations: data.foundations as Foundations,
      tableau: data.tableau as Card[][],
      moves: data.moves,
      startedAt: data.startedAt,
      wonAt: data.wonAt as number | null,
    };
  } catch {
    return null;
  }
}
