/**
 * Rules tests for the four card games.
 *
 * The engines import each other without a file extension, which Node cannot
 * resolve on its own. `npm run test:card-games` therefore compiles the engines
 * to `node_modules/.cache/card-games` and this file imports that output.
 * Run the npm script, not `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  newGame,
  drawFromStock,
  moveTableauToTableau as klondikeTableauMove,
  moveTableauToFoundation as klondikeFoundationMove,
  parseGame,
  isRun,
} from "../node_modules/.cache/card-games/engine.js";
import {
  spiderDeck,
  newSpiderGame,
  isSpiderRun,
  canDropOnSpiderColumn,
  moveSpiderCards,
  canDealSpiderRow,
  dealSpiderRow,
  parseSpiderGame,
  SPIDER_COLUMNS,
} from "../node_modules/.cache/card-games/spider.js";
import {
  newFreeCellGame,
  freeCellCapacity,
  moveTableauToTableau as freeCellTableauMove,
  moveTableauToFreeCell,
  moveFreeCellToTableau,
  moveTableauToFoundation as freeCellFoundationMove,
  moveFreeCellToFoundation,
  autoFinish,
  canAutoFinish,
  parseFreeCellGame,
} from "../node_modules/.cache/card-games/freecell.js";
import {
  newPyramidGame,
  isCovered,
  drawPyramidCard,
  removePyramidCards,
  removeWithWaste,
  removeWasteKing,
  parsePyramidGame,
  PYRAMID_CARDS,
  PYRAMID_POSITIONS,
  pyramidIndex,
} from "../node_modules/.cache/card-games/pyramid.js";

/* A plain card. The engines only read id, suit, rank and faceUp. */
const c = (suit, rank, faceUp = true) => ({ id: `${suit}-${rank}`, suit, rank, faceUp });

const SUITS = ["spades", "hearts", "diamonds", "clubs"];
const RANKS = Array.from({ length: 13 }, (_, index) => index + 1);
const fullSuit = (suit, count = 13) =>
  Array.from({ length: count }, (_, index) => c(suit, index + 1));

/* ---------------- Klondike ---------------- */

test("klondike deals seven columns and a 24 card stock", () => {
  const game = newGame(1234, 1, 0);
  assert.equal(game.tableau.length, 7);
  assert.deepEqual(
    game.tableau.map((column) => column.length),
    [1, 2, 3, 4, 5, 6, 7]
  );
  assert.equal(game.stock.length, 24);
  assert.equal(game.waste.length, 0);
  for (const column of game.tableau) {
    assert.equal(column.at(-1).faceUp, true);
    assert.equal(column.slice(0, -1).every((card) => !card.faceUp), true);
  }
  const all = [...game.stock, ...game.tableau.flat()];
  assert.equal(all.length, 52);
  assert.equal(new Set(all.map((card) => card.id)).size, 52);
});

test("klondike draws one card and recycles the waste", () => {
  const game = newGame(1234, 1, 0);
  const drawn = drawFromStock(game);
  assert.equal(drawn.stock.length, 23);
  assert.equal(drawn.waste.length, 1);
  assert.equal(drawn.waste[0].faceUp, true);

  const empty = { ...game, stock: [], waste: [c("spades", 5), c("hearts", 9)] };
  const recycled = drawFromStock(empty);
  assert.equal(recycled.stock.length, 2);
  assert.equal(recycled.waste.length, 0);
  assert.equal(recycled.stock.every((card) => !card.faceUp), true);
  assert.deepEqual(
    recycled.stock.map((card) => card.id),
    ["hearts-9", "spades-5"]
  );
});

test("klondike moves a run and needs alternating colours", () => {
  const start = {
    ...newGame(1234, 1, 0),
    stock: [],
    waste: [],
    tableau: [
      [c("spades", 13), c("hearts", 12), c("clubs", 11)],
      [c("diamonds", 5)],
      ...Array.from({ length: 5 }, () => []),
    ],
  };
  assert.equal(isRun([c("spades", 13, true), c("hearts", 12, true)]), true);
  assert.equal(isRun([c("spades", 13, true), c("hearts", 12, true), c("hearts", 11, true)]), false);

  const moved = klondikeTableauMove(start, 0, 0, 2);
  assert.ok(moved);
  assert.equal(moved.tableau[2].length, 3);
  assert.equal(moved.tableau[0].length, 0);
});

test("klondike sends an ace to its foundation", () => {
  const start = {
    ...newGame(1234, 1, 0),
    stock: [],
    waste: [],
    tableau: [[c("spades", 1)], ...Array.from({ length: 6 }, () => [])],
  };
  const moved = klondikeFoundationMove(start, 0, "spades");
  assert.ok(moved);
  assert.equal(moved.foundations.spades.length, 1);
  assert.equal(moved.tableau[0].length, 0);
  assert.equal(klondikeFoundationMove(start, 0, "hearts"), null);
});

test("klondike rejects a damaged save", () => {
  const game = newGame(99, 1, 0);
  assert.ok(parseGame(JSON.stringify(game)));
  const short = structuredClone(game);
  short.tableau[0].pop();
  assert.equal(parseGame(JSON.stringify(short)), null);
  assert.equal(parseGame("not json"), null);
  assert.equal(parseGame(null), null);
});

/* ---------------- Spider ---------------- */

test("spider uses two full decks with unique ids", () => {
  for (const suits of [1, 2, 4]) {
    const deck = spiderDeck(suits);
    assert.equal(deck.length, 104);
    assert.equal(new Set(deck.map((card) => card.id)).size, 104);
    assert.equal(new Set(deck.map((card) => card.suit)).size, suits);
  }
});

test("spider deals ten columns and 50 stock cards", () => {
  const game = newSpiderGame(4321, 1, 0);
  assert.equal(game.tableau.length, SPIDER_COLUMNS);
  assert.deepEqual(
    game.tableau.map((column) => column.length),
    [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]
  );
  assert.equal(game.stock.length, 50);
  assert.equal(game.tableau.flat().length, 54);
  for (const column of game.tableau) {
    assert.equal(column.at(-1).faceUp, true);
  }
});

test("spider runs must be one suit", () => {
  assert.equal(isSpiderRun([c("spades", 9), c("spades", 8)]), true);
  assert.equal(isSpiderRun([c("spades", 9), c("hearts", 8)]), false);
  assert.equal(canDropOnSpiderColumn(c("spades", 5), [c("hearts", 6)]), true);
  assert.equal(canDropOnSpiderColumn(c("spades", 5), [c("hearts", 7)]), false);

  const start = {
    ...newSpiderGame(1, 1, 0),
    stock: [],
    tableau: Array.from({ length: 10 }, (_, index) =>
      index === 0 ? [c("spades", 9), c("hearts", 8)] : index === 1 ? [c("spades", 10)] : []
    ),
  };
  assert.equal(moveSpiderCards(start, 0, 0, 1), null);
});

test("spider removes a complete king to ace set", () => {
  const lowRanks = RANKS.slice(1).reverse(); // king down to two
  const start = {
    ...newSpiderGame(1, 1, 0),
    stock: [],
    tableau: Array.from({ length: 10 }, (_, index) =>
      index === 0
        ? lowRanks.map((rank) => c("spades", rank))
        : index === 1
          ? [c("clubs", 7, false), c("spades", 1)]
          : []
    ),
  };
  const next = moveSpiderCards(start, 1, 1, 0);
  assert.ok(next);
  assert.equal(next.sets, 1);
  assert.equal(next.tableau[0].length, 0);
  assert.equal(next.tableau[1].length, 1);
  assert.equal(next.tableau[1][0].faceUp, true);
});

test("spider cannot deal onto an empty column", () => {
  const start = {
    ...newSpiderGame(1, 1, 0),
    stock: spiderDeck(1).slice(0, 20),
    tableau: Array.from({ length: 10 }, (_, index) =>
      index === 0 ? [] : [c("spades", index + 2)]
    ),
  };
  assert.equal(canDealSpiderRow(start), false);
  assert.equal(dealSpiderRow(start), null);

  const filled = {
    ...start,
    tableau: Array.from({ length: 10 }, () => [c("spades", 4)]),
  };
  const next = dealSpiderRow(filled);
  assert.ok(next);
  assert.equal(next.stock.length, 10);
  assert.equal(next.tableau.every((column) => column.length === 2), true);
});

test("spider rejects a damaged save", () => {
  const game = newSpiderGame(77, 1, 0);
  assert.ok(parseSpiderGame(JSON.stringify(game)));
  const short = structuredClone(game);
  short.tableau[0].pop();
  assert.equal(parseSpiderGame(JSON.stringify(short)), null);
  assert.equal(parseSpiderGame(JSON.stringify({ ...game, suits: 3 })), null);
  assert.equal(parseSpiderGame(null), null);
});

/* ---------------- FreeCell ---------------- */

const freeCellState = (tableau, extra = {}) => ({
  seed: 1,
  freeCells: [null, null, null, null],
  foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
  tableau: Array.from({ length: 8 }, (_, index) => tableau[index] ?? []),
  moves: 0,
  startedAt: 0,
  wonAt: null,
  ...extra,
});

test("freecell deals eight columns of face-up cards", () => {
  const game = newFreeCellGame(2024, 0);
  assert.deepEqual(
    game.tableau.map((column) => column.length),
    [7, 7, 7, 7, 6, 6, 6, 6]
  );
  assert.equal(game.tableau.flat().length, 52);
  assert.equal(game.tableau.flat().every((card) => card.faceUp), true);
  assert.equal(new Set(game.tableau.flat().map((card) => card.id)).size, 52);
  assert.equal(game.freeCells.filter(Boolean).length, 0);
});

test("freecell run length is limited by free cells and columns", () => {
  const filled = Array.from({ length: 8 }, (_, index) =>
    index === 0
      ? [c("spades", 12), c("hearts", 11)]
      : index === 1
        ? [c("hearts", 13)]
        : index === 2
          ? [c("clubs", 12)]
          : [c("diamonds", 5)]
  );
  const start = freeCellState(filled, {
    freeCells: [c("diamonds", 9), c("hearts", 9), c("clubs", 9), c("spades", 9)],
  });
  assert.equal(freeCellCapacity(start, false), 1);
  assert.equal(freeCellTableauMove(start, 0, 0, 1), null);
  assert.ok(freeCellTableauMove(start, 0, 1, 2));
});

test("freecell holds a card in a free cell and gives it back", () => {
  const start = freeCellState([[c("spades", 13)], [c("hearts", 12)]]);
  const held = moveTableauToFreeCell(start, 0, 2);
  assert.ok(held);
  assert.equal(held.freeCells[2].id, "spades-13");
  assert.equal(held.tableau[0].length, 0);
  assert.equal(moveTableauToFreeCell(held, 0, 2), null);
  assert.ok(moveFreeCellToTableau(held, 2, 0));
});

test("freecell builds foundations from aces only", () => {
  const start = freeCellState([[c("spades", 1)], [c("spades", 2)]]);
  assert.equal(freeCellFoundationMove(start, 1, "spades"), null);
  const aced = freeCellFoundationMove(start, 0, "spades");
  assert.ok(aced);
  const two = freeCellFoundationMove(aced, 1, "spades");
  assert.equal(two.foundations.spades.length, 2);

  const cell = moveTableauToFreeCell(start, 0, 0);
  assert.equal(moveFreeCellToFoundation(cell, 0, "spades").foundations.spades.length, 1);
});

test("freecell send-all-home finishes a near-final deal", () => {
  const start = freeCellState([[c("clubs", 13)]], {
    foundations: {
      spades: fullSuit("spades"),
      hearts: fullSuit("hearts"),
      diamonds: fullSuit("diamonds"),
      clubs: fullSuit("clubs", 12),
    },
  });
  assert.equal(canAutoFinish(start), true);
  const next = autoFinish(start);
  assert.notEqual(next.wonAt, null);
  assert.equal(next.foundations.clubs.length, 13);
  assert.equal(next.tableau[0].length, 0);
  assert.equal(start.tableau[0].length, 1, "the old game must not change");
});

test("freecell send-all-home stays hidden on a fresh deal", () => {
  assert.equal(canAutoFinish(newFreeCellGame(5, 0)), false);
});

test("freecell rejects a damaged save", () => {
  const game = newFreeCellGame(303, 0);
  assert.ok(parseFreeCellGame(JSON.stringify(game)));
  const short = structuredClone(game);
  short.tableau[0].pop();
  assert.equal(parseFreeCellGame(JSON.stringify(short)), null);
  const dup = structuredClone(game);
  dup.tableau[1][0] = structuredClone(dup.tableau[0][0]);
  assert.equal(parseFreeCellGame(JSON.stringify(dup)), null);
});

/* ---------------- Pyramid ---------------- */

const pyramidState = (pyramid, extra = {}) => ({
  seed: 1,
  pyramid: Array.from({ length: PYRAMID_CARDS }, (_, index) => pyramid[index] ?? null),
  stock: [],
  waste: [],
  removed: 0,
  moves: 0,
  startedAt: 0,
  wonAt: null,
  ...extra,
});

test("pyramid deals 28 cards and a 24 card stock", () => {
  const game = newPyramidGame(808, 0);
  assert.equal(game.pyramid.length, 28);
  assert.equal(game.stock.length, 24);
  const all = [...game.pyramid, ...game.stock];
  assert.equal(all.length, 52);
  assert.equal(new Set(all.map((card) => card.id)).size, 52);
  assert.equal(PYRAMID_POSITIONS.length, 28);
  assert.equal(pyramidIndex(6, 0), 21);
});

test("pyramid covers the cards above the bottom row", () => {
  const game = newPyramidGame(808, 0);
  assert.equal(isCovered(game.pyramid, 0), true);
  assert.equal(isCovered(game.pyramid, 21), false);
  assert.equal(isCovered(game.pyramid, 27), false);
});

test("pyramid removes a king alone", () => {
  const king = pyramidState([]);
  king.pyramid[27] = c("spades", 13);
  const next = removePyramidCards(king, 27);
  assert.ok(next);
  assert.equal(next.pyramid[27], null);
  assert.equal(next.removed, 1);

  const queen = pyramidState([]);
  queen.pyramid[27] = c("spades", 12);
  assert.equal(removePyramidCards(queen, 27), null);
});

test("pyramid removes pairs that add to 13", () => {
  const pair = pyramidState([]);
  pair.pyramid[21] = c("spades", 12);
  pair.pyramid[27] = c("spades", 1);
  const next = removePyramidCards(pair, 21, 27);
  assert.ok(next);
  assert.equal(next.pyramid[21], null);
  assert.equal(next.pyramid[27], null);
  assert.equal(next.removed, 2);

  const wrong = pyramidState([]);
  wrong.pyramid[21] = c("spades", 11);
  wrong.pyramid[27] = c("spades", 1);
  assert.equal(removePyramidCards(wrong, 21, 27), null);
});

test("pyramid pairs the waste top with a pyramid card", () => {
  const start = pyramidState([]);
  start.pyramid[27] = c("hearts", 12);
  start.waste = [c("clubs", 1)];
  const next = removeWithWaste(start, 27);
  assert.ok(next);
  assert.equal(next.pyramid[27], null);
  assert.equal(next.waste.length, 0);
  assert.equal(next.removed, 2);

  const king = pyramidState([], { waste: [c("clubs", 13)] });
  assert.equal(removeWasteKing(king).waste.length, 0);
  assert.equal(removeWasteKing(pyramidState([], { waste: [c("clubs", 12)] })), null);
});

test("pyramid draws and recycles the waste", () => {
  const game = newPyramidGame(808, 0);
  const drawn = drawPyramidCard(game);
  assert.equal(drawn.stock.length, 23);
  assert.equal(drawn.waste.length, 1);

  const empty = pyramidState([], { stock: [], waste: [c("clubs", 4), c("hearts", 5)] });
  const again = drawPyramidCard(empty);
  assert.equal(again.stock.length, 2);
  assert.equal(again.waste.length, 0);
  assert.equal(drawPyramidCard(pyramidState([])), null);
});

test("pyramid rejects a damaged save", () => {
  const game = newPyramidGame(808, 0);
  assert.ok(parsePyramidGame(JSON.stringify(game)));
  const short = structuredClone(game);
  short.stock.pop();
  assert.equal(parsePyramidGame(JSON.stringify(short)), null);
  assert.equal(parsePyramidGame(JSON.stringify({ ...game, pyramid: [] })), null);
  assert.equal(parsePyramidGame(null), null);
});
