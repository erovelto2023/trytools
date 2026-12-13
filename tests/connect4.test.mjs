import test from "node:test";
import assert from "node:assert/strict";

import {
  CONNECT_CELLS,
  connectColumnName,
  connectDrop,
  connectFromSave,
  connectLastMoveLabel,
  connectLegalColumns,
  connectOutcome,
  connectToSave,
  connectWinner,
  newConnect,
} from "../node_modules/.cache/connect4/engine.js";

/** A board with only the discs we name. */
function boardOf(discs) {
  const board = Array(CONNECT_CELLS).fill(null);
  for (const [index, disc] of Object.entries(discs)) board[Number(index)] = disc;
  return board;
}

/**
 * A full board with no four in a row. Every line of four changes the value of
 * (row + 2 * col) by one or two each step, and a run of four steps never
 * stays inside the same half of the pattern.
 */
function drawnBoard() {
  const board = [];
  for (let row = 0; row < 6; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      board.push((row + 2 * col) % 4 < 2 ? "w" : "b");
    }
  }
  return board;
}

test("a new board is empty, with seven columns and White to move", () => {
  const game = newConnect();
  assert.equal(game.board.length, 42);
  assert.ok(game.board.every((disc) => disc === null));
  assert.deepEqual(connectLegalColumns(game), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(game.turn, "w");
  assert.equal(connectOutcome(game).finished, false);
});

test("a disc falls to the bottom and the turn passes", () => {
  const game = newConnect();
  const drop = connectDrop(game, "w", 3);

  assert.ok(drop.ok);
  assert.equal(drop.index, 38);
  assert.equal(drop.state.board[38], "w");
  assert.equal(drop.state.turn, "b");
  assert.equal(drop.state.plies, 1);
  assert.equal(connectLastMoveLabel(drop.index), "Drop in D");
  assert.equal(connectColumnName(0), "A");
  assert.equal(connectColumnName(7), "");
});

test("discs stack up in one column", () => {
  const first = connectDrop(newConnect(), "w", 0);
  assert.ok(first.ok);
  const second = connectDrop(first.state, "b", 0);
  assert.ok(second.ok);

  assert.equal(second.index, 28);
  assert.equal(second.state.board[35], "w");
  assert.equal(second.state.board[28], "b");
});

test("a player cannot move out of turn or into a full column", () => {
  const game = newConnect();
  assert.equal(connectDrop(game, "b", 0).ok, false);

  let state = game;
  for (let step = 0; step < 6; step += 1) {
    const drop = connectDrop(state, state.turn, 0);
    assert.ok(drop.ok);
    state = drop.state;
  }

  const full = connectDrop(state, state.turn, 0);
  assert.equal(full.ok, false);
  assert.equal(full.error, "That column is full.");
  assert.deepEqual(connectLegalColumns(state), [1, 2, 3, 4, 5, 6]);

  const outside = connectDrop(newConnect(), "w", 9);
  assert.equal(outside.ok, false);
  assert.equal(outside.error, "Pick a column from A to G.");
});

test("a line of four across the board wins", () => {
  const board = boardOf({ 35: "w", 36: "w", 37: "w", 38: "w", 0: "b" });
  const win = connectWinner(board);
  assert.ok(win);
  assert.equal(win.colour, "w");
  assert.deepEqual(win.cells, [35, 36, 37, 38]);

  const outcome = connectOutcome({ board, turn: "b", plies: 5 });
  assert.equal(outcome.finished, true);
  assert.equal(outcome.winner, "w");
  assert.equal(outcome.result, "White wins with four in a row.");
});

test("a line of four down a column wins", () => {
  const win = connectWinner(boardOf({ 21: "b", 28: "b", 35: "b", 14: "b", 0: "w" }));
  assert.ok(win);
  assert.equal(win.colour, "b");
  assert.equal(win.cells.length, 4);
});

test("a line of four on the slant wins", () => {
  /* Down and to the right: (5,0), (4,1), (3,2), (2,3). */
  const board = boardOf({ 35: "w", 29: "w", 23: "w", 17: "w" });
  const win = connectWinner(board);
  assert.ok(win);
  assert.equal(win.colour, "w");
  assert.deepEqual([...win.cells].sort((a, b) => a - b), [17, 23, 29, 35]);

  /* Down and to the left reads as the same line from the other end. */
  const other = connectWinner(boardOf({ 38: "b", 30: "b", 22: "b", 14: "b" }));
  assert.ok(other);
  assert.equal(other.colour, "b");
});

test("three in a row is not a win", () => {
  assert.equal(connectWinner(boardOf({ 35: "w", 36: "w", 37: "w" })), null);
});

test("a full board with no line is a draw", () => {
  const board = drawnBoard();
  assert.equal(connectWinner(board), null);

  const outcome = connectOutcome({ board, turn: "w", plies: 42 });
  assert.equal(outcome.finished, true);
  assert.equal(outcome.winner, null);
  assert.equal(outcome.result, "Draw. The board is full.");
  assert.deepEqual(connectLegalColumns({ board, turn: "w", plies: 42 }), []);
});

test("a saved board reads back the same, and bad input is refused", () => {
  const game = newConnect();
  const played = connectDrop(game, "w", 3);
  assert.ok(played.ok);

  const saved = connectToSave(played.state);
  const read = connectFromSave(saved);
  assert.ok(read);
  assert.deepEqual(read.board, played.state.board);
  assert.equal(read.turn, "b");
  assert.equal(read.plies, 1);

  assert.equal(connectFromSave(null), null);
  assert.equal(connectFromSave({ board: [null], turn: "w", plies: 0 }), null);
  assert.equal(connectFromSave({ board: Array(42).fill("x"), turn: "w", plies: 0 }), null);
  assert.equal(connectFromSave({ board: Array(42).fill(null), turn: "z", plies: 0 }), null);
  assert.equal(connectFromSave({ board: Array(42).fill(null), turn: "w", plies: -1 }), null);
});
