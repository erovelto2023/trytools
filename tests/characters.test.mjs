/**
 * Cast tests for the studio characters.
 *
 * `npm run test:characters` compiles `src/lib/characters.ts` to
 * `node_modules/.cache/characters`, and this file imports that output.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  CHARACTERS,
  castFor,
  characterById,
  pickCast,
  swapInCast,
} from "../node_modules/.cache/characters/characters.js";

const ids = CHARACTERS.map((person) => person.id);

test("the cast has sixteen different people", () => {
  assert.equal(CHARACTERS.length, 16);
  assert.equal(new Set(ids).size, 16);
  for (const person of CHARACTERS) {
    assert.ok(person.name.length > 2);
    assert.match(person.image, /^\/characters\/[a-z-]+\.webp$/);
    assert.equal(characterById(person.id)?.id, person.id);
  }
  assert.equal(characterById("nobody"), null);
});

test("pickCast gives nine unique people and leaves the seated faces out", () => {
  for (let round = 0; round < 50; round += 1) {
    const cast = pickCast([]);
    assert.equal(cast.length, 9);
    assert.equal(new Set(cast).size, 9);
    for (const id of cast) assert.ok(characterById(id), `${id} is a real character`);
  }

  const seated = ["nex-studio", "raven-cross"];
  for (let round = 0; round < 50; round += 1) {
    const cast = pickCast(seated);
    assert.equal(cast.length, 9);
    assert.equal(new Set(cast).size, 9);
    for (const id of seated) assert.equal(cast.includes(id), false, `${id} stays off the board`);
  }
});

test("swapInCast replaces only the clashing square and keeps all nine unique", () => {
  const cast = pickCast(["nex-studio"]);
  const guest = cast[3];
  const blocked = ["nex-studio", guest];

  const next = swapInCast(cast, guest, blocked);
  assert.equal(next.length, 9);
  assert.equal(new Set(next).size, 9);
  assert.equal(next.includes(guest), false, "the guest is off the board");
  assert.equal(next.includes("nex-studio"), false, "the host stays off the board");

  next.forEach((id, index) => {
    if (index !== 3) assert.equal(id, cast[index], "only the clashing square changes");
    assert.equal(blocked.includes(id), false);
  });
});

test("swapInCast leaves a cast alone when the seat is not on it", () => {
  const cast = pickCast([]);
  const spare = ids.find((id) => !cast.includes(id));
  assert.deepEqual(swapInCast(cast, spare, [spare]), cast);
  assert.deepEqual(swapInCast(cast, "", []), cast);
});

test("a room with no saved cast still gets a full nine-square board", () => {
  for (const code of ["abc123", "zzz999", "hustle", "k7m2pq"]) {
    const board = castFor(code, []);
    assert.equal(board.length, 9, `${code} has nine squares`);
    assert.equal(new Set(board.map((person) => person.id)).size, 9);

    const withSeats = castFor(code, ["nex-studio", "raven-cross"]);
    assert.equal(withSeats.length, 9);
    assert.equal(new Set(withSeats.map((person) => person.id)).size, 9);
    assert.equal(withSeats.some((person) => person.id === "nex-studio"), false);
    assert.equal(withSeats.some((person) => person.id === "raven-cross"), false);
  }
});

test("the same room code gives the same board", () => {
  const first = castFor("p3hs5x", []).map((person) => person.id);
  const second = castFor("p3hs5x", []).map((person) => person.id);
  assert.deepEqual(first, second);
});
