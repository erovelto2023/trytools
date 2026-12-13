/**
 * Rules tests for the two-player rooms.
 *
 * `play.ts` imports the chess engine without a file extension, which Node
 * cannot resolve alone. `npm run test:play` compiles both files to
 * `node_modules/.cache/play`, and this file imports that output.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  canJoin,
  checkDrawAction,
  checkMove,
  checkRematch,
  cleanMessage,
  colourFor,
  guestColour,
  isPlayCode,
  newPlayCode,
  newRoomPosition,
  recordForPlayer,
  statusLine,
} from "../node_modules/.cache/play/play.js";
import { parseFen, toFen } from "../node_modules/.cache/play/chess/engine.js";

const room = {
  hostId: "host-1",
  guestId: "guest-2",
  hostColour: "w",
};

test("a code is six safe characters", () => {
  assert.equal(newPlayCode(() => 0), "aaaaaa");
  assert.equal(newPlayCode(() => 0).length, 6);
  assert.ok(isPlayCode("k7m2pq"));
  assert.ok(!isPlayCode("abc"));
  assert.ok(!isPlayCode("abcdei"), "i is left out to avoid 1");
  assert.ok(!isPlayCode("ABCDEF"));
});

test("the host keeps a side and the guest gets the other", () => {
  assert.equal(colourFor(room, "host-1"), "w");
  assert.equal(colourFor(room, "guest-2"), "b");
  assert.equal(colourFor(room, "someone"), null);
  assert.equal(guestColour("b"), "w");
});

test("a room only takes one other player", () => {
  assert.ok(canJoin({ ...room, guestId: "", status: "waiting" }, "guest-2"));
  assert.ok(!canJoin({ ...room, guestId: "", status: "waiting" }, "host-1"));
  assert.ok(!canJoin({ ...room, guestId: "guest-2", status: "waiting" }, "guest-3"));
  assert.ok(!canJoin({ ...room, guestId: "", status: "playing" }, "guest-2"));
});

test("a message is cleaned and cut to 300 characters", () => {
  assert.equal(cleanMessage("  good   game \n"), "good game");
  assert.equal(cleanMessage("hi\u0000there"), "hi there");
  assert.equal(cleanMessage("x".repeat(400)).length, 300);
  assert.equal(cleanMessage(""), "");
  assert.equal(cleanMessage(null), "");
});

test("only the player to move can move, and only a legal move", () => {
  const start = newRoomPosition();
  const base = {
    fen: start.fen,
    turn: "w",
    moves: [],
    userId: "host-1",
    move: { from: 12, to: 28 },
  };

  const moved = checkMove({ ...base, playerColour: "w" });
  assert.equal(moved.ok, true);
  assert.deepEqual(moved.moves.map((item) => item.label), ["e4"]);
  assert.equal(moved.turn, "b");
  assert.equal(moved.status, "playing");

  const wrongTurn = checkMove({ ...base, playerColour: "b" });
  assert.equal(wrongTurn.ok, false);
  assert.match(wrongTurn.error, /turn/i);

  const illegal = checkMove({ ...base, move: { from: 12, to: 21 }, playerColour: "w" });
  assert.equal(illegal.ok, false);
  assert.match(illegal.error, /not allowed/i);
});

test("a move that delivers mate finishes the room", () => {
  const start = newRoomPosition();
  const state = parseFen("k7/8/1K6/8/8/8/8/7Q w - - 0 1");
  assert.ok(state);
  const result = checkMove({
    fen: toFen(state),
    playerColour: "w",
    turn: "w",
    moves: [],
    userId: "host-1",
    move: { from: 7, to: 63 },
  });
  assert.equal(result.ok, true);
  assert.equal(result.status, "finished");
  assert.equal(result.wonBy, "w");
  assert.match(result.result, /checkmate/i);
  assert.ok(start.fen.length > 0);
});

test("a stalemate finishes as a draw", () => {
  const state = parseFen("k7/8/2Q5/8/8/8/8/K7 w - - 0 1");
  assert.ok(state);
  const result = checkMove({
    fen: toFen(state),
    playerColour: "w",
    turn: "w",
    moves: [],
    userId: "host-1",
    move: { from: 42, to: 50 },
  });
  assert.equal(result.ok, true);
  assert.equal(result.status, "finished");
  assert.equal(result.wonBy, null);
  assert.match(result.result, /stalemate/i);
});

test("a win, a loss and a draw go to both records the right way", () => {
  const shape = { winnerId: "host-1", moves: 24, startedAt: 1_000, endedAt: 121_000 };
  assert.deepEqual(recordForPlayer(shape, "host-1"), {
    won: true,
    drawn: false,
    moves: 24,
    timeMs: 120_000,
  });
  assert.deepEqual(recordForPlayer(shape, "guest-2"), {
    won: false,
    drawn: false,
    moves: 24,
    timeMs: 120_000,
  });

  const draw = { ...shape, winnerId: "" };
  assert.deepEqual(recordForPlayer(draw, "host-1"), {
    won: false,
    drawn: true,
    moves: 24,
    timeMs: 120_000,
  });
  assert.deepEqual(recordForPlayer(draw, "guest-2"), {
    won: false,
    drawn: true,
    moves: 24,
    timeMs: 120_000,
  });
});

test("a draw offer waits for the other player", () => {
  const base = {
    status: "playing",
    drawOfferBy: "",
    hostId: "host-1",
    guestId: "guest-2",
  };

  assert.deepEqual(
    checkDrawAction({ ...base, userId: "host-1", action: "offer" }),
    { ok: true, start: false }
  );
  assert.equal(
    checkDrawAction({ ...base, drawOfferBy: "host-1", userId: "host-1", action: "offer" }).ok,
    false
  );
  assert.deepEqual(
    checkDrawAction({ ...base, drawOfferBy: "host-1", userId: "guest-2", action: "accept" }),
    { ok: true, start: false }
  );
  assert.equal(
    checkDrawAction({ ...base, drawOfferBy: "host-1", userId: "host-1", action: "accept" }).ok,
    false,
    "the offerer cannot accept their own offer"
  );
  assert.deepEqual(
    checkDrawAction({ ...base, drawOfferBy: "host-1", userId: "guest-2", action: "decline" }),
    { ok: true, start: false }
  );
  assert.equal(
    checkDrawAction({ ...base, userId: "guest-2", action: "decline" }).ok,
    false,
    "there is nothing to decline"
  );
  assert.equal(checkDrawAction({ ...base, userId: "other-3", action: "offer" }).ok, false);
  assert.equal(
    checkDrawAction({ ...base, status: "finished", userId: "host-1", action: "offer" }).ok,
    false
  );
});

test("a rematch starts when both players ask", () => {
  const base = { status: "finished", rematchBy: "", hostId: "host-1", guestId: "guest-2" };

  assert.deepEqual(checkRematch({ ...base, userId: "host-1" }), { ok: true, start: false });
  assert.deepEqual(checkRematch({ ...base, rematchBy: "host-1", userId: "host-1" }), {
    ok: true,
    start: false,
  });
  assert.deepEqual(checkRematch({ ...base, rematchBy: "host-1", userId: "guest-2" }), {
    ok: true,
    start: true,
  });
  assert.equal(checkRematch({ ...base, status: "playing", userId: "host-1" }).ok, false);
  assert.equal(checkRematch({ ...base, userId: "other-3" }).ok, false);
});

test("the room line speaks to the person who is looking", () => {
  assert.equal(statusLine({ status: "waiting", result: "", winnerColour: null, yourColour: "w", turn: "w" }), "Waiting for another player.");
  assert.equal(statusLine({ status: "playing", result: "", winnerColour: null, yourColour: "w", turn: "w" }), "Your turn.");
  assert.equal(statusLine({ status: "playing", result: "", winnerColour: "w", yourColour: "b", turn: "w" }), "Waiting for the other player.");
  assert.equal(
    statusLine({ status: "playing", result: "", winnerColour: null, yourColour: null, turn: "b" }),
    "Black to move.",
    "a watcher sees whose turn it is"
  );
  assert.match(
    statusLine({ status: "finished", result: "White wins by checkmate.", winnerColour: "w", yourColour: "w", turn: "w" }),
    /You win/
  );
  assert.match(
    statusLine({ status: "finished", result: "White wins by checkmate.", winnerColour: "w", yourColour: "b", turn: "w" }),
    /You lost/
  );
});
