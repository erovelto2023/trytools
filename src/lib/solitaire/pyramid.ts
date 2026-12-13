/**
 * Pyramid solitaire rules. Pairs of exposed cards that add to 13 are removed,
 * and a king goes alone. It reuses the shared card type, deck and shuffle.
 */

import { buildDeck, isCard, newSeed, shuffleWithSeed, type Card } from "./engine";

export type PyramidState = {
  seed: number;
  /** 28 cards in seven rows. null means the card was removed. */
  pyramid: (Card | null)[];
  stock: Card[];
  waste: Card[];
  /** Cards taken off the board, so a save can be checked. */
  removed: number;
  moves: number;
  startedAt: number;
  wonAt: number | null;
};

export const PYRAMID_ROWS = 7;
export const PYRAMID_CARDS = 28;

export type PyramidSpot = { row: number; column: number };

/** Row by row: row 0 has one card, row 6 has seven. */
export const PYRAMID_POSITIONS: PyramidSpot[] = (() => {
  const spots: PyramidSpot[] = [];
  for (let row = 0; row < PYRAMID_ROWS; row += 1) {
    for (let column = 0; column <= row; column += 1) spots.push({ row, column });
  }
  return spots;
})();

/** The index of the card in one row and column. */
export function pyramidIndex(row: number, column: number): number {
  return (row * (row + 1)) / 2 + column;
}

export function newPyramidGame(
  seed: number = newSeed(),
  startedAt: number = Date.now()
): PyramidState {
  const deck = shuffleWithSeed(buildDeck(), seed).map((card) => ({ ...card, faceUp: true }));

  return {
    seed,
    pyramid: deck.slice(0, PYRAMID_CARDS),
    stock: deck.slice(PYRAMID_CARDS),
    waste: [],
    removed: 0,
    moves: 0,
    startedAt,
    wonAt: null,
  };
}

/** A card shows only when no card below covers it. */
export function isCovered(pyramid: (Card | null)[], index: number): boolean {
  const spot = PYRAMID_POSITIONS[index];
  if (!spot || spot.row === PYRAMID_ROWS - 1) return false;

  const left = pyramid[pyramidIndex(spot.row + 1, spot.column)];
  const right = pyramid[pyramidIndex(spot.row + 1, spot.column + 1)];
  return Boolean(left || right);
}

function settle(state: PyramidState): PyramidState {
  if (state.wonAt !== null) return state;
  const clean = state.pyramid.every((card) => card === null);
  return clean ? { ...state, wonAt: Date.now() } : state;
}

export function drawPyramidCard(state: PyramidState): PyramidState | null {
  if (state.stock.length === 0) {
    if (state.waste.length === 0) return null;
    return {
      ...state,
      stock: state.waste
        .slice()
        .reverse()
        .map((card) => ({ ...card, faceUp: true })),
      waste: [],
      moves: state.moves + 1,
    };
  }

  const card = state.stock.at(-1)!;
  return {
    ...state,
    stock: state.stock.slice(0, -1),
    waste: [...state.waste, card],
    moves: state.moves + 1,
  };
}

/** Removes one king, or two exposed cards that add to 13. */
export function removePyramidCards(
  state: PyramidState,
  first: number,
  second?: number
): PyramidState | null {
  const card = state.pyramid[first];
  if (!card || isCovered(state.pyramid, first)) return null;

  if (second === undefined) {
    if (card.rank !== 13) return null;
  } else {
    if (second === first) return null;
    const partner = state.pyramid[second];
    if (!partner || isCovered(state.pyramid, second)) return null;
    if (card.rank + partner.rank !== 13) return null;
  }

  const pyramid = state.pyramid.map((current, index) =>
    index === first || index === second ? null : current
  );

  return settle({
    ...state,
    pyramid,
    removed: state.removed + (second === undefined ? 1 : 2),
    moves: state.moves + 1,
  });
}

/** Removes an exposed pyramid card together with the top waste card. */
export function removeWithWaste(state: PyramidState, index: number): PyramidState | null {
  const card = state.pyramid[index];
  const waste = state.waste.at(-1);
  if (!card || !waste) return null;
  if (isCovered(state.pyramid, index)) return null;
  if (card.rank + waste.rank !== 13) return null;

  const pyramid = state.pyramid.map((current, spot) => (spot === index ? null : current));

  return settle({
    ...state,
    pyramid,
    waste: state.waste.slice(0, -1),
    removed: state.removed + 2,
    moves: state.moves + 1,
  });
}

/** A king on the waste pile goes on its own. */
export function removeWasteKing(state: PyramidState): PyramidState | null {
  const waste = state.waste.at(-1);
  if (!waste || waste.rank !== 13) return null;

  return settle({
    ...state,
    waste: state.waste.slice(0, -1),
    removed: state.removed + 1,
    moves: state.moves + 1,
  });
}

/** Reads a saved game and rejects a damaged or partial save. */
export function parsePyramidGame(raw: string | null): PyramidState | null {
  if (!raw) return null;

  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== "object") return null;

    const pyramid = data.pyramid;
    if (!Array.isArray(pyramid) || pyramid.length !== PYRAMID_CARDS) return null;
    if (!pyramid.every((card) => card === null || isCard(card))) return null;
    if (!Array.isArray(data.stock) || !data.stock.every(isCard)) return null;
    if (!Array.isArray(data.waste) || !data.waste.every(isCard)) return null;

    if (
      typeof data.seed !== "number" ||
      typeof data.moves !== "number" ||
      typeof data.startedAt !== "number" ||
      typeof data.removed !== "number" ||
      !Number.isInteger(data.removed) ||
      data.removed < 0 ||
      data.removed > 52 ||
      (data.wonAt !== null && typeof data.wonAt !== "number")
    ) {
      return null;
    }

    const cards = [
      ...(pyramid as (Card | null)[]).filter((card): card is Card => card !== null),
      ...(data.stock as Card[]),
      ...(data.waste as Card[]),
    ];
    if (cards.length !== 52 - data.removed) return null;
    if (new Set(cards.map((card) => card.id)).size !== cards.length) return null;
    if (!cards.every((card) => card.id === `${card.suit}-${card.rank}`)) return null;

    return {
      seed: data.seed,
      pyramid: pyramid as (Card | null)[],
      stock: data.stock as Card[],
      waste: data.waste as Card[],
      removed: data.removed,
      moves: data.moves,
      startedAt: data.startedAt,
      wonAt: data.wonAt as number | null,
    };
  } catch {
    return null;
  }
}
