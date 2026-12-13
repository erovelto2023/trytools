import test from "node:test";
import assert from "node:assert/strict";

import {
  newCheckers,
  checkersLegal,
  checkersApply,
  checkersOutcome,
  checkersFromSave,
  checkersToSave,
  checkersCount,
  checkersSquareName,
  checkersLastMoveLabel,
} from "../node_modules/.cache/checkers/engine.js";

/** A board with only the pieces we name, White to move. */
function boardWith(pieces) {
  const board = Array(64).fill(null);
  for (const [index, piece] of Object.entries(pieces)) board[Number(index)] = piece;
  return { board, turn: "w", chain: null, idle: 0 };
}

test("the opening gives White the seven men moves and Black none", () => {
  const game = newCheckers();
  const moves = checkersLegal(game);

  assert.equal(moves.length, 7);
  assert.ok(moves.every((move) => move.capture === null));
  assert.equal(checkersCount(game).w, 12);
  assert.equal(checkersCount(game).b, 12);
  assert.equal(game.turn, "w");
});

test("a man move changes the board and the turn", () => {
  const game = newCheckers();
  const played = checkersApply(game, "w", { from: 40, to: 33 });

  assert.ok(played.ok);
  assert.equal(played.state.board[33], "w");
  assert.equal(played.state.board[40], null);
  assert.equal(played.state.turn, "b");
  assert.equal(played.state.chain, null);
  assert.equal(checkersLastMoveLabel(game, { from: 40, to: 33, capture: null }), "a3-b4");
});

test("a capture takes the jumped piece off the board", () => {
  /* White c3 jumps Black d4 and lands on e5. */
  const game = boardWith({ 42: "w", 35: "b" });
  const played = checkersApply(game, "w", { from: 42, to: 28 });

  assert.ok(played.ok);
  assert.equal(played.state.board[28], "w");
  assert.equal(played.state.board[35], null);
  assert.equal(played.state.board[42], null);
  assert.equal(played.state.turn, "b");
});

test("a capture is forced when one is open", () => {
  /* White has a quiet move on a3 and a jump on c3. Only the jump is legal. */
  const game = boardWith({ 42: "w", 40: "w", 35: "b" });
  const moves = checkersLegal(game);

  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0], { from: 42, to: 28, capture: 35 });
});

test("a second jump keeps the same player and the chain, then clears", () => {
  const game = boardWith({ 42: "w", 35: "b", 21: "b" });

  const first = checkersApply(game, "w", { from: 42, to: 28 });
  assert.ok(first.ok);
  assert.equal(first.state.chain, 28);
  assert.equal(first.state.turn, "w");
  assert.equal(checkersLegal(first.state).length, 1);
  assert.equal(checkersLegal(first.state)[0].from, 28);

  const second = checkersApply(first.state, "w", { from: 28, to: 14 });
  assert.ok(second.ok);
  assert.equal(second.state.chain, null);
  assert.equal(second.state.turn, "b");
  assert.equal(second.state.board[21], null);
});

test("a man on the last row becomes a king and the move ends", () => {
  const game = boardWith({ 8: "w" });
  const played = checkersApply(game, "w", { from: 8, to: 1 });

  assert.ok(played.ok);
  assert.equal(played.state.board[1], "W");
  assert.equal(played.state.turn, "b");
  assert.equal(played.state.chain, null);
});

test("a side with no pieces loses, and the line says why", () => {
  const game = boardWith({ 35: "b" });
  const outcome = checkersOutcome(game);

  assert.equal(outcome.finished, true);
  assert.equal(outcome.winner, "b");
  assert.equal(outcome.result, "Black wins. White has no move.");
});

test("a side with no legal move loses", () => {
  /* White man on a3 is blocked by Black on b4, and the jump square c5 is taken. */
  const game = boardWith({ 40: "w", 33: "b", 26: "b" });
  const outcome = checkersOutcome(game);

  assert.equal(outcome.finished, true);
  assert.equal(outcome.winner, "b");
});

test("a running game has no outcome yet", () => {
  const outcome = checkersOutcome(newCheckers());
  assert.equal(outcome.finished, false);
  assert.equal(outcome.winner, null);
  assert.equal(outcome.result, "");
});

test("a saved state reads back the same, and bad input is refused", () => {
  const game = newCheckers();
  const copy = checkersFromSave(checkersToSave(game));

  assert.ok(copy);
  assert.deepEqual(copy, game);
  assert.equal(checkersFromSave({ board: [] }), null);
  assert.equal(checkersFromSave({ ...game, turn: "x" }), null);
  assert.equal(checkersFromSave(null), null);
});

test("the wrong player cannot move", () => {
  const game = newCheckers();
  const played = checkersApply(game, "b", { from: 33, to: 26 });

  assert.equal(played.ok, false);
  assert.equal(played.error, "Wait for your turn.");
});

test("a chain piece must be the one that moves again", () => {
  const game = boardWith({ 42: "w", 35: "b", 21: "b", 40: "w" });
  const first = checkersApply(game, "w", { from: 42, to: 28 });
  assert.ok(first.ok);

  const wrong = checkersApply(first.state, "w", { from: 40, to: 33 });
  assert.equal(wrong.ok, false);
  assert.equal(wrong.error, "That piece must jump again.");
});

test("square names run from a8 at the top left", () => {
  assert.equal(checkersSquareName(0), "a8");
  assert.equal(checkersSquareName(63), "h1");
  assert.equal(checkersSquareName(42), "c3");
});
