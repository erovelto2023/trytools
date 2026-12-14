/**
 * Tests for the computer player in a private game.
 *
 * `npm run test:play-bot` compiles the engine files to
 * `node_modules/.cache/play-bot`, and this file imports that output.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  botBattleAction,
  botCheckersMove,
  botChessMove,
  botConnectMove,
  botHustleAnswer,
  botHustlePick,
  randomFleet,
} from "../node_modules/.cache/play-bot/play-bot.js";
import { HUSTLE_QUESTIONS } from "../node_modules/.cache/play-bot/hustle/questions.js";
import {
  VARIANTS,
  battleAction,
  battleOutcome,
  newBattle,
} from "../node_modules/.cache/play-bot/battleship/engine.js";
import {
  checkersApply,
  checkersLegal,
  newCheckers,
} from "../node_modules/.cache/play-bot/checkers/engine.js";
import {
  legalMoves,
  newGame,
  parseFen,
  toFen,
  applyMove,
} from "../node_modules/.cache/play-bot/chess/engine.js";
import {
  CONNECT_CELLS,
  connectDrop,
  connectLegalColumns,
  connectOutcome,
  newConnect,
} from "../node_modules/.cache/play-bot/connect4/engine.js";

/** A repeatable random source, so a test always sees the same game. */
function seeded(seed = 1) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

for (const variant of VARIANTS) {
  test(`a random fleet is legal on the ${variant.name}`, () => {
    const ships = randomFleet(variant, seeded(variant.size));
    assert.equal(ships.length, variant.fleet.length);

    const cells = ships.flatMap((ship) => ship.cells);
    assert.equal(new Set(cells).size, cells.length, "no ship shares a square");

    for (const ship of ships) {
      const spec = variant.fleet.find((item) => item.id === ship.id);
      assert.ok(spec);
      assert.equal(ship.cells.length, spec.length);
      const rows = ship.cells.map((cell) => Math.floor(cell / variant.size));
      const cols = ship.cells.map((cell) => cell % variant.size);
      const oneLine = rows.every((row) => row === rows[0]) || cols.every((col) => col === cols[0]);
      assert.ok(oneLine, `${ship.id} is in one line`);
      assert.ok(ship.cells.every((cell) => cell >= 0 && cell < variant.size * variant.size));
    }
  });
}

test("the computer takes a legal checkers move", () => {
  const state = newCheckers();
  const move = botCheckersMove(state, seeded(4));
  assert.ok(move);

  const legal = checkersLegal(state).some(
    (item) => item.from === move.from && item.to === move.to
  );
  assert.ok(legal);
  assert.ok(checkersApply(state, "w", move).ok);
});

test("the computer takes a free jump in checkers", () => {
  const board = Array(64).fill(null);
  board[18] = "w";
  board[9] = "b";
  const state = { board, turn: "w", chain: null, idle: 0 };

  const move = botCheckersMove(state, seeded(5));
  assert.deepEqual(move, { from: 18, to: 0, capture: 9 });
});

test("the computer takes a legal chess move", () => {
  const state = newGame();
  const move = botChessMove(toFen(state));
  assert.ok(move);

  const legal = legalMoves(state).find(
    (item) => item.from === move.from && item.to === move.to
  );
  assert.ok(legal);
  assert.doesNotThrow(() => applyMove(parseFen(toFen(state)), legal));
});

test("the computer places a fleet, then fires at open water", () => {
  let state = newBattle("classic");
  const random = seeded(9);

  const place = botBattleAction(state, "w", random);
  assert.equal(place.type, "place");
  const placed = battleAction(state, "w", place);
  assert.ok(placed.ok, placed.error);
  state = placed.state;

  /* The other side is not ready, so the computer waits. */
  assert.equal(botBattleAction(state, "w", random), null);

  for (const colour of ["w", "b"]) {
    if (state[colour].ready) continue;
    const action = botBattleAction(state, colour, random);
    assert.equal(action.type, "place");
    const next = battleAction(state, colour, action);
    assert.ok(next.ok, next.error);
    state = next.state;
  }

  const shot = botBattleAction(state, state.turn, random);
  assert.equal(shot.type, "fire");
  assert.equal(state[state.turn === "w" ? "b" : "w"].shots[shot.square], undefined);
});

test("two computer fleets play a game to the end", () => {
  let state = newBattle("classic");
  const random = seeded(11);

  for (let step = 0; step < 800 && !battleOutcome(state).finished; step += 1) {
    const colour = !state.w.ready ? "w" : !state.b.ready ? "b" : state.turn;
    const action = botBattleAction(state, colour, random);
    assert.ok(action, "the computer always has an action");

    const applied = battleAction(state, colour, action);
    assert.ok(applied.ok, applied.error);
    state = applied.state;
  }

  const outcome = battleOutcome(state);
  assert.ok(outcome.finished, "the game ends");
  assert.ok(outcome.winner === "w" || outcome.winner === "b");
});

for (const level of ["easy", "normal", "hard"]) {
  test(`the ${level} computer plays a legal move in every game`, () => {
    const random = seeded(21);

    const chess = newGame();
    const chessMove = botChessMove(toFen(chess), level);
    assert.ok(chessMove, "the computer has a chess move");
    const legal = legalMoves(chess).some(
      (item) => item.from === chessMove.from && item.to === chessMove.to
    );
    assert.ok(legal, "the chess move is legal");

    const checkers = newCheckers();
    const checkersMove = botCheckersMove(checkers, random, level);
    assert.ok(checkersMove, "the computer has a checkers move");
    assert.ok(checkersApply(checkers, "w", checkersMove).ok, "the checkers move is legal");

    let battle = newBattle("classic");
    for (const colour of ["w", "b"]) {
      const place = botBattleAction(battle, colour, random, level);
      assert.equal(place.type, "place");
      const placed = battleAction(battle, colour, place);
      assert.ok(placed.ok, placed.error);
      battle = placed.state;
    }

    const shot = botBattleAction(battle, battle.turn, random, level);
    assert.equal(shot.type, "fire");
    assert.equal(battle[battle.turn === "w" ? "b" : "w"].shots[shot.square], undefined);
  });
}

for (const id of ["starship", "arcane", "coldwar", "ghost", "alien", "kraken"]) {
  test(`two computer fleets play the ${id} sea to the end`, () => {
    let state = newBattle(id);
    const random = seeded(31);

    for (let step = 0; step < 900 && !battleOutcome(state).finished; step += 1) {
      const colour = !state.w.ready ? "w" : !state.b.ready ? "b" : state.turn;
      const action = botBattleAction(state, colour, random);
      assert.ok(action, "the computer always has an action");
      const applied = battleAction(state, colour, action);
      assert.ok(applied.ok, applied.error);
      state = applied.state;
    }

    assert.ok(battleOutcome(state).finished, "the game ends");
  });
}

/** A Connect Four board with only the discs we name, and a chosen turn. */
function connectBoard(discs, turn = "w") {
  const board = Array(CONNECT_CELLS).fill(null);
  for (const [index, disc] of Object.entries(discs)) board[Number(index)] = disc;
  return { board, turn, plies: Object.keys(discs).length };
}

for (const level of ["easy", "normal", "hard"]) {
  test(`the ${level} computer picks an open Connect Four column`, () => {
    const game = newConnect();
    const col = botConnectMove(game, seeded(5), level);
    assert.notEqual(col, null);
    assert.ok(connectLegalColumns(game).includes(col));
  });
}

test("normal Connect Four takes a win when one is open", () => {
  /* White has the bottom of A, B and C. Column D wins. */
  const game = connectBoard({ 35: "w", 36: "w", 37: "w", 0: "b" });
  assert.equal(botConnectMove(game, seeded(9), "normal"), 3);
  assert.equal(botConnectMove(game, seeded(9), "hard"), 3);
});

test("normal Connect Four blocks the other side's win", () => {
  /* Black has the bottom of A, B and C. Column D is the only place to stop it. */
  const game = connectBoard({ 35: "b", 36: "b", 37: "b" });
  assert.equal(botConnectMove(game, seeded(9), "normal"), 3);
  assert.equal(botConnectMove(game, seeded(9), "hard"), 3);
});

test("the Connect Four computer never picks a full column", () => {
  let state = newConnect();
  /* Fill column A with six discs. */
  for (let step = 0; step < 6; step += 1) {
    const drop = connectDrop(state, state.turn, 0);
    assert.ok(drop.ok);
    state = drop.state;
  }

  for (const level of ["easy", "normal", "hard"]) {
    const col = botConnectMove(state, seeded(13), level);
    assert.notEqual(col, 0);
    assert.ok(connectLegalColumns(state).includes(col));
  }
});

test("the Hustle Squares computer picks a square on every level", () => {
  const cells = Array(9).fill("");
  for (const level of ["easy", "normal", "hard"]) {
    const square = botHustlePick(cells, "w", level, seeded(3));
    assert.ok(Number.isInteger(square) && square >= 0 && square < 9);
  }
  assert.equal(botHustlePick(Array(9).fill("w"), "w", "hard", seeded(3)), null);
});

test("normal and hard Hustle Squares take a win, then block one", () => {
  /* White holds A1 and A2: A3 wins. Black holds B1 and B2: B3 blocks. */
  const win = ["w", "w", "", "b", "b", "", "", "", ""];
  assert.equal(botHustlePick(win, "w", "normal", seeded(1)), 2);
  assert.equal(botHustlePick(win, "w", "hard", seeded(1)), 2);

  const block = ["b", "b", "", "w", "", "", "", "", ""];
  assert.equal(botHustlePick(block, "w", "normal", seeded(1)), 2);
  assert.equal(botHustlePick(block, "w", "hard", seeded(1)), 2);
});

test("the Hustle Squares computer answers more often on a harder level", () => {
  const question = HUSTLE_QUESTIONS[0];
  assert.equal(botHustleAnswer(question.id, "normal", () => 0), question.answer, "a low roll is right");
  assert.equal(botHustleAnswer("missing", "normal", () => 0), null);

  /* A roll of 0.8 is wrong on easy and normal, and right on hard. */
  assert.notEqual(botHustleAnswer(question.id, "easy", () => 0.8), question.answer);
  assert.notEqual(botHustleAnswer(question.id, "normal", () => 0.8), question.answer);
  assert.equal(botHustleAnswer(question.id, "hard", () => 0.8), question.answer);
});

test("two computers play a Connect Four game to the end", () => {
  let state = newConnect();
  const random = seeded(17);

  for (let step = 0; step < 60 && !connectOutcome(state).finished; step += 1) {
    const col = botConnectMove(state, random, step % 2 === 0 ? "normal" : "hard");
    assert.notEqual(col, null, "the computer always has a column");
    const applied = connectDrop(state, state.turn, col);
    assert.ok(applied.ok, applied.error);
    state = applied.state;
  }

  const outcome = connectOutcome(state);
  assert.ok(outcome.finished, "the game ends");
  assert.ok(outcome.winner === "w" || outcome.winner === "b" || outcome.winner === null);
});
