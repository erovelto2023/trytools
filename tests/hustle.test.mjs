/**
 * Rules tests for Hustle Squares.
 *
 * `npm run test:hustle` compiles the engine and the question bank to
 * `node_modules/.cache/hustle`, and this file imports that output.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  HUSTLE_CELLS,
  HUSTLE_LINES,
  hustleAnswer,
  hustleCount,
  hustleFromSave,
  hustleOpenSquares,
  hustleOutcome,
  hustlePick,
  hustleSquareName,
  hustleToSave,
  hustleWinningSquare,
  newHustle,
} from "../node_modules/.cache/hustle/engine.js";
import {
  HUSTLE_CATEGORIES,
  HUSTLE_QUESTIONS,
  hustleDrawQuestion,
  hustleQuestion,
} from "../node_modules/.cache/hustle/questions.js";

const first = HUSTLE_QUESTIONS[0];
const right = (id) => hustleQuestion(id).answer;
const wrong = (id) => (hustleQuestion(id).answer + 1) % 4;

const board = (...cells) => ({ cells, pending: null, used: [] });

test("the question bank is complete", () => {
  assert.equal(HUSTLE_QUESTIONS.length, 60);
  assert.equal(new Set(HUSTLE_QUESTIONS.map((question) => question.id)).size, 60);

  for (const question of HUSTLE_QUESTIONS) {
    assert.equal(question.options.length, 4, `${question.id} has four answers`);
    assert.ok(question.answer >= 0 && question.answer < 4, `${question.id} has a right answer`);
    assert.ok(question.text.length > 8);
    assert.ok(HUSTLE_CATEGORIES.includes(question.category));
  }

  for (const category of HUSTLE_CATEGORIES) {
    assert.ok(
      HUSTLE_QUESTIONS.filter((question) => question.category === category).length >= 10,
      `${category} has enough questions`
    );
  }
});

test("a new board is empty and takes a square", () => {
  const game = newHustle();
  assert.equal(game.cells.length, HUSTLE_CELLS);
  assert.equal(game.cells.every((cell) => cell === ""), true);
  assert.equal(game.pending, null);
  assert.equal(HUSTLE_LINES.length, 8);

  const picked = hustlePick(game, 4, first.id);
  assert.ok(picked.ok);
  assert.equal(picked.state.pending.square, 4);
  assert.equal(picked.state.pending.questionId, first.id);
  assert.equal(picked.state.pending.stage, "ask");
  assert.deepEqual(picked.state.used, [first.id]);
});

test("a pick is refused on a taken square or during a question", () => {
  const game = newHustle();
  const picked = hustlePick(game, 0, first.id);
  assert.ok(picked.ok);
  assert.equal(hustlePick(picked.state, 1, first.id).ok, false, "one question at a time");
  assert.equal(hustlePick(game, 9, first.id).ok, false);
  assert.equal(hustlePick(game, 0, "not-a-question").ok, false);

  const claimed = { cells: ["w", ...Array(8).fill("")], pending: null, used: [] };
  assert.equal(hustlePick(claimed, 0, first.id).ok, false);
});

test("a right answer claims the square for the player", () => {
  const picked = hustlePick(newHustle(), 2, first.id);
  assert.ok(picked.ok);

  const answered = hustleAnswer(picked.state, "w", right(first.id));
  assert.ok(answered.ok);
  assert.equal(answered.correct, true);
  assert.equal(answered.state.cells[2], "w");
  assert.equal(answered.state.pending, null);
  assert.equal(answered.state.used.includes(first.id), true);
});

test("a wrong answer passes the question on, and a wrong steal leaves the square open", () => {
  const picked = hustlePick(newHustle(), 5, first.id);
  assert.ok(picked.ok);

  const missed = hustleAnswer(picked.state, "w", wrong(first.id));
  assert.ok(missed.ok);
  assert.equal(missed.correct, false);
  assert.equal(missed.state.pending.stage, "steal");
  assert.equal(missed.state.cells[5], "");
  assert.equal(missed.stage, "ask");

  /* The other player may still steal it. */
  const stolen = hustleAnswer(missed.state, "b", right(first.id));
  assert.ok(stolen.ok);
  assert.equal(stolen.state.cells[5], "b");
  assert.equal(stolen.state.pending, null);
  assert.equal(stolen.stage, "steal");

  /* Both answers wrong: no one gets the square, but it stays open. */
  const open = hustleAnswer(missed.state, "b", wrong(first.id));
  assert.ok(open.ok);
  assert.equal(open.state.cells[5], "");
  assert.equal(open.state.pending, null);

  const again = hustlePick(open.state, 5, HUSTLE_QUESTIONS[1].id);
  assert.ok(again.ok, "either side can pick the square again");
  assert.equal(again.state.pending.square, 5);
});

test("an answer without a question is refused", () => {
  const game = newHustle();
  assert.equal(hustleAnswer(game, "w", 0).ok, false);
});

test("three in a row wins", () => {
  const across = board("w", "w", "w", "", "b", "", "", "", "b");
  const won = hustleOutcome(across.cells);
  assert.equal(won.finished, true);
  assert.equal(won.winner, "w");
  assert.match(won.result, /White wins with three in a row/);

  const diagonal = board("b", "", "w", "", "b", "", "w", "", "b");
  assert.equal(hustleOutcome(diagonal.cells).winner, "b");
  assert.equal(hustleOutcome(diagonal.cells).finished, true);
});

test("a full board is won on squares", () => {
  const white = board("w", "w", "b", "b", "b", "w", "w", "b", "w");
  const won = hustleOutcome(white.cells);
  assert.equal(won.finished, true);
  assert.equal(won.winner, "w");
  assert.match(won.result, /wins on squares/);
  /* A full board always has a winner now that no square can burn. */
  assert.ok(won.winner, "the full board has a winner");
  assert.doesNotMatch(won.result, /draw/i);
});

test("a running board is not finished", () => {
  const outcome = hustleOutcome(board("w", "", "", "", "b", "", "", "", "").cells);
  assert.equal(outcome.finished, false);
  assert.equal(outcome.winner, null);
});

test("the computer sees a winning square and the open squares", () => {
  const cells = ["w", "w", "", "", "b", "", "", "", ""];
  assert.equal(hustleWinningSquare(cells, "w"), 2);
  assert.equal(hustleWinningSquare(cells, "b"), null);
  assert.deepEqual(hustleOpenSquares(cells), [2, 3, 5, 6, 7, 8]);
  assert.equal(hustleCount(cells, "w"), 2);
});

test("a question is drawn once per board", () => {
  const used = HUSTLE_QUESTIONS.slice(0, 10).map((question) => question.id);
  const drawn = hustleDrawQuestion(used, () => 0);
  assert.ok(drawn);
  assert.equal(used.includes(drawn.id), false);

  const all = HUSTLE_QUESTIONS.map((question) => question.id);
  assert.ok(hustleDrawQuestion(all, () => 0), "a used-up bank still gives a question");
});

test("square names run from A1 to C3", () => {
  assert.equal(hustleSquareName(0), "A1");
  assert.equal(hustleSquareName(4), "B2");
  assert.equal(hustleSquareName(8), "C3");
  assert.equal(hustleSquareName(9), "");
});

test("a saved board loads again in the same shape", () => {
  const picked = hustlePick(newHustle(), 3, first.id);
  assert.ok(picked.ok);
  const saved = JSON.parse(JSON.stringify(hustleToSave(picked.state)));
  assert.deepEqual(hustleFromSave(saved), picked.state);
});

test("an old board with a burned square loads it as open", () => {
  const old = hustleFromSave({ cells: ["burned", ...Array(8).fill("")], pending: null, used: [] });
  assert.ok(old);
  assert.equal(old.cells[0], "");
  assert.deepEqual(hustleOpenSquares(old.cells).length, 9);
});

test("a damaged save is refused", () => {
  const game = newHustle();
  assert.equal(hustleFromSave(null), null);
  assert.equal(hustleFromSave({ cells: [] }), null);
  assert.equal(hustleFromSave({ ...game, cells: game.cells.slice(0, 8) }), null);
  assert.equal(hustleFromSave({ cells: ["x", ...Array(8).fill("")] }), null);
  assert.equal(
    hustleFromSave({ ...game, pending: { square: 0, questionId: "nope", stage: "ask" } }),
    null
  );
  assert.equal(
    hustleFromSave({ ...game, pending: { square: 0, questionId: first.id, stage: "later" } }),
    null
  );
});
