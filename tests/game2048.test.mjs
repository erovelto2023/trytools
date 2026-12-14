/**
 * Rules tests for 2048.
 *
 * The engine is TypeScript, which Node cannot load alone. `npm run test:2048`
 * compiles it to `node_modules/.cache/game2048` first; run the npm script, not
 * `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  CELLS,
  WIN_TILE,
  canMove,
  emptyGrid,
  maxTile,
  move,
  newGame,
  parseGame,
  slide,
  spawn,
} from "../node_modules/.cache/game2048/engine.js";

/** A fixed number source, so a spawn always lands in the same place. */
const fixed = (values) => {
  let index = 0;
  return () => values[index++ % values.length];
};

const board = (...rows) => rows.flat();

const state = (grid, extra = {}) => ({
  grid,
  score: 0,
  moves: 0,
  startedAt: 0,
  won: false,
  wonSeen: false,
  over: false,
  ...extra,
});

test("a new game has two tiles and a clean score", () => {
  const game = newGame(fixed([0.5, 0.2, 0.5, 0.2]), 1000);
  assert.equal(game.grid.length, CELLS);
  assert.equal(game.grid.filter((value) => value !== 0).length, 2);
  assert.equal(game.grid.every((value) => value === 0 || value === 2 || value === 4), true);
  assert.equal(game.score, 0);
  assert.equal(game.moves, 0);
  assert.equal(game.startedAt, 1000);
  assert.equal(game.over, false);
  assert.equal(game.won, false);
});

test("spawn fills empty cells and stops on a full board", () => {
  const grid = spawn(emptyGrid(), fixed([0, 0.5]));
  assert.deepEqual(
    grid.map((value) => (value === 0 ? 0 : 1)),
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  );
  const four = spawn(emptyGrid(), fixed([0, 0.95]));
  assert.equal(four[0], 4);

  const full = board([2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]);
  assert.deepEqual(spawn(full, fixed([0, 0])), full);
});

test("slide left joins equal neighbours once", () => {
  const result = slide(board([2, 2, 2, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]), "left");
  assert.deepEqual(result.grid.slice(0, 4), [4, 4, 0, 0]);
  assert.equal(result.gained, 8);
  assert.equal(result.moved, true);
});

test("a joined tile never joins again in the same move", () => {
  const result = slide(board([4, 4, 8, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]), "left");
  assert.deepEqual(result.grid.slice(0, 4), [8, 8, 0, 0]);
  assert.equal(result.gained, 8);
});

test("slide right and left are mirrors", () => {
  const row = [2, 2, 2, 0];
  const right = slide(board(row, [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]), "right");
  assert.deepEqual(right.grid.slice(0, 4), [0, 0, 2, 4]);
  assert.equal(right.gained, 4);

  const left = slide(board([0, 2, 2, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]), "left");
  assert.deepEqual(left.grid.slice(0, 4), [4, 2, 0, 0]);
  assert.equal(left.gained, 4);
});

test("slide up and down work on columns", () => {
  const start = board([2, 0, 0, 0], [2, 0, 0, 0], [4, 0, 0, 0], [0, 0, 0, 0]);
  const up = slide(start, "up");
  assert.deepEqual(
    up.grid.filter((_, index) => index % 4 === 0),
    [4, 4, 0, 0]
  );
  assert.equal(up.gained, 4);

  const down = slide(start, "down");
  assert.deepEqual(
    down.grid.filter((_, index) => index % 4 === 0),
    [0, 0, 4, 4]
  );
  assert.equal(down.gained, 4);
});

test("a slide that changes nothing reports no move", () => {
  const still = board([2, 4, 8, 16], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]);
  const result = slide(still, "left");
  assert.equal(result.moved, false);
  assert.equal(result.gained, 0);
  assert.equal(move(state(still), "left", fixed([0, 0])), null);
});

test("a move adds a tile, counts the move and adds the score", () => {
  const start = state(board([2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]), {
    score: 10,
    moves: 3,
  });
  const next = move(start, "left", fixed([0.9, 0.5]));
  assert.ok(next);
  assert.equal(next.score, 14);
  assert.equal(next.moves, 4);
  assert.equal(next.grid[0], 4);
  assert.equal(next.grid.filter((value) => value !== 0).length, 2);
  assert.equal(start.grid[0], 2, "the old board must not change");
});

test("a full board with no pair is over", () => {
  const full = board([2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]);
  assert.equal(canMove(full), false);

  const pair = board([2, 2, 4, 8], [4, 8, 16, 32], [2, 4, 8, 16], [4, 8, 16, 32]);
  assert.equal(canMove(pair), true);
});

test("the last move marks the board over", () => {
  const almost = board([2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [0, 4, 2, 8]);
  assert.equal(canMove(almost), true);
  const next = move(state(almost), "left", fixed([0.9, 0.5]));
  assert.ok(next);
  assert.equal(next.grid.filter((value) => value === 0).length, 0);
  assert.equal(next.over, true);
});

test("a 2048 tile sets the win flag and the game goes on", () => {
  const start = state(board([1024, 1024, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]));
  const next = move(start, "left", fixed([0.999, 0.5]));
  assert.ok(next);
  assert.equal(next.won, true);
  assert.equal(next.wonSeen, false);
  assert.equal(maxTile(next.grid), WIN_TILE);
  assert.equal(next.over, false);
});

test("a saved game loads again in the same shape", () => {
  const game = newGame(fixed([0.1, 0.2, 0.6, 0.3]), 5000);
  const loaded = parseGame(JSON.stringify(game));
  assert.deepEqual(loaded, game);
});

test("a damaged save is refused", () => {
  const game = newGame(fixed([0.1, 0.2]), 5000);
  assert.equal(parseGame(null), null);
  assert.equal(parseGame("not json"), null);
  assert.equal(parseGame(JSON.stringify({ ...game, grid: game.grid.slice(1) })), null);
  assert.equal(parseGame(JSON.stringify({ ...game, grid: [3, ...game.grid.slice(1)] })), null);
  assert.equal(parseGame(JSON.stringify({ ...game, grid: [6, ...game.grid.slice(1)] })), null);
  assert.equal(parseGame(JSON.stringify({ ...game, score: -5 })), null);
  assert.equal(parseGame(JSON.stringify({ ...game, won: "yes" })), null);
});
