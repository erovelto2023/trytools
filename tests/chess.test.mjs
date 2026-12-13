import test from "node:test";
import assert from "node:assert/strict";
import {
  START_FEN,
  applyMove,
  bestMove,
  legalMoves,
  movesFrom,
  newGame,
  parseFen,
  squareIndex,
  status,
  toFen,
} from "../src/lib/chess/engine.ts";

const position = (fen) => {
  const state = parseFen(fen);
  assert.ok(state, `bad FEN: ${fen}`);
  return state;
};

function perft(state, depth) {
  if (depth === 0) return 1;
  let total = 0;
  for (const move of legalMoves(state)) {
    total += perft(applyMove(state, move), depth - 1);
  }
  return total;
}

test("the start position gives 20 moves", () => {
  assert.equal(legalMoves(newGame()).length, 20);
});

test("perft counts match the known values", () => {
  const state = newGame();
  assert.equal(perft(state, 1), 20);
  assert.equal(perft(state, 2), 400);
  assert.equal(perft(state, 3), 8902);
});

test("a FEN round trip keeps the position", () => {
  assert.equal(toFen(newGame()), START_FEN);
});

test("a pawn may take en passant", () => {
  const state = position("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
  const move = movesFrom(state, squareIndex("e5")).find((item) => item.to === squareIndex("d6"));
  assert.ok(move, "en passant move is missing");

  const next = applyMove(state, move);
  assert.equal(next.board[squareIndex("d6")]?.type, "p");
  assert.equal(next.board[squareIndex("d5")], null);
});

test("castling moves the rook and is blocked by an attack", () => {
  const open = position("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  const kingside = movesFrom(open, 4).find((move) => move.to === 6);
  assert.ok(kingside, "kingside castling is missing");

  const next = applyMove(open, kingside);
  assert.equal(next.board[6]?.type, "k");
  assert.equal(next.board[5]?.type, "r");
  assert.equal(next.board[7], null);

  const attacked = position("4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1");
  assert.ok(!movesFrom(attacked, 4).some((move) => move.to === 6), "castled through check");
});

test("no castling rights means no castling", () => {
  const state = position("r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1");
  assert.ok(!movesFrom(state, 4).some((move) => move.to === 6 || move.to === 2));
});

test("a pawn on the last rank offers four pieces", () => {
  const state = position("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  const moves = movesFrom(state, squareIndex("a7"));
  assert.equal(moves.length, 4);

  const queen = moves.find((move) => move.promotion === "q");
  const next = applyMove(state, queen);
  assert.equal(next.board[squareIndex("a8")]?.type, "q");
});

test("checkmate and stalemate are told apart", () => {
  const mate = position("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3");
  const mateStatus = status(mate);
  assert.equal(mateStatus.type, "checkmate");
  assert.equal(mateStatus.winner, "b");

  const stale = position("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  assert.equal(status(stale).type, "stalemate");
});

test("a pinned piece stays on its line", () => {
  const state = position("4r3/8/8/8/8/8/4R3/4K3 w - - 0 1");
  const moves = movesFrom(state, squareIndex("e2"));
  assert.ok(moves.length > 0);
  assert.ok(moves.every((move) => move.to % 8 === 4));
});

test("king and bishop cannot win", () => {
  const state = position("4k3/8/8/8/8/8/8/4KB2 w - - 0 1");
  assert.equal(status(state).type, "draw");
});

test("the computer returns a legal move on both sides", () => {
  for (const level of [1, 2]) {
    const move = bestMove(newGame(), level);
    assert.ok(move);
    assert.ok(legalMoves(newGame()).some((m) => m.from === move.from && m.to === move.to));
  }
  assert.equal(bestMove(position("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), 1), null);
});

test("the computer takes a free queen", () => {
  const state = position("4k3/8/8/8/8/8/4q3/3QK3 w - - 0 1");
  const move = bestMove(state, 2);
  assert.equal(move.to, squareIndex("e2"));
});
