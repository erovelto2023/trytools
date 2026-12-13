import test from "node:test";
import assert from "node:assert/strict";
import { boardName } from "../src/lib/board-name.ts";

test("a two-part name keeps the first name and the last initial", () => {
  assert.equal(boardName("Alex Blue"), "Alex B.");
  assert.equal(boardName("alex blue"), "Alex B.");
});

test("three or more parts use only the last initial", () => {
  assert.equal(boardName("Mary Ann Smith"), "Mary S.");
});

test("a single name is kept as it is", () => {
  assert.equal(boardName("  Buff  "), "Buff");
});

test("an empty name becomes a safe label", () => {
  assert.equal(boardName(""), "Player");
  assert.equal(boardName("   "), "Player");
});

test("a very long first name is cut", () => {
  assert.equal(boardName("Abcdefghijklmnopqrstuvwxyz Jones"), "Abcdefghijklmnopqrst J.");
});

test("the initial works for a name with a symbol", () => {
  assert.equal(boardName("Ana María"), "Ana M.");
});
