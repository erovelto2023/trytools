import test from "node:test";
import assert from "node:assert/strict";
import { generateLevelCells, LEVEL_COUNT, COLS } from "../src/lib/breakout/levels.ts";

const ALL_KINDS = new Set([
  "glass",
  "crystal",
  "ember",
  "mystery",
  "obsidian",
  "float",
  "splitter",
  "frost",
  "spring",
  "solar",
  "steel",
  "mover",
  "boss",
]);

const LEVEL_KINDS = {
  1: new Set(["glass", "crystal", "mystery", "float"]),
  2: new Set(["glass", "crystal", "mystery", "float", "ember", "frost"]),
  3: new Set([
    "glass",
    "crystal",
    "mystery",
    "float",
    "ember",
    "frost",
    "splitter",
    "spring",
    "steel",
  ]),
  4: new Set([
    "glass",
    "crystal",
    "mystery",
    "float",
    "ember",
    "frost",
    "splitter",
    "spring",
    "steel",
    "mover",
    "obsidian",
    "solar",
  ]),
  5: ALL_KINDS,
};

function signature(cells) {
  return cells
    .map((c) => `${c.row}:${c.col}:${c.kind}`)
    .sort()
    .join("|");
}

test("the same seed builds the same board", () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    assert.equal(
      signature(generateLevelCells(level, 42)),
      signature(generateLevelCells(level, 42))
    );
  }
  assert.equal(signature(generateLevelCells(8, 42)), signature(generateLevelCells(8, 42)));
});

test("different seeds build different boards on every level", () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const boards = new Set();
    for (let seed = 1; seed <= 25; seed++) boards.add(signature(generateLevelCells(level, seed)));
    assert.ok(boards.size >= 24, `level ${level} should vary between seeds, got ${boards.size} unique boards`);
  }
});

test("levels in one run do not reuse a board", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const boards = new Set();
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      boards.add(signature(generateLevelCells(level, seed)));
    }
    assert.equal(boards.size, LEVEL_COUNT, `seed ${seed} repeated a board`);
  }
});

test("boards keep bricks inside the grid and give every level enough bricks", () => {
  for (let seed = 1; seed <= 150; seed++) {
    for (let level = 1; level <= LEVEL_COUNT + 5; level++) {
      const cells = generateLevelCells(level, seed);
      assert.ok(cells.length >= 24, `level ${level} seed ${seed} has only ${cells.length} bricks`);
      const seen = new Set();
      for (const cell of cells) {
        assert.ok(ALL_KINDS.has(cell.kind), `unknown kind ${cell.kind}`);
        assert.ok(cell.col >= 0 && cell.col < COLS, `col out of range: ${cell.col}`);
        const rows = level <= 2 ? 5 : 6;
        assert.ok(cell.row >= 0 && cell.row < rows, `row out of range: ${cell.row}`);
        const key = `${cell.row}:${cell.col}`;
        assert.ok(!seen.has(key), `two bricks at ${key}`);
        seen.add(key);
      }
    }
  }
});

test("every level has floating bricks and mystery bricks", () => {
  for (let seed = 1; seed <= 150; seed++) {
    for (let level = 1; level <= LEVEL_COUNT + 3; level++) {
      const kinds = new Set(generateLevelCells(level, seed).map((c) => c.kind));
      assert.ok(kinds.has("float"), `level ${level} seed ${seed} has no floating brick`);
      assert.ok(kinds.has("mystery"), `level ${level} seed ${seed} has no mystery brick`);
    }
  }
});

test("floating and sliding bricks always have an empty cell on each side", () => {
  for (let seed = 1; seed <= 200; seed++) {
    for (let level = 1; level <= LEVEL_COUNT + 3; level++) {
      const cells = generateLevelCells(level, seed);
      const occupied = new Set(cells.map((c) => `${c.row}:${c.col}`));
      for (const cell of cells) {
        if (cell.kind !== "float" && cell.kind !== "mover") continue;
        assert.ok(!occupied.has(`${cell.row}:${cell.col - 1}`), `left neighbor at row ${cell.row} col ${cell.col}`);
        assert.ok(!occupied.has(`${cell.row}:${cell.col + 1}`), `right neighbor at row ${cell.row} col ${cell.col}`);
      }
    }
  }
});

test("brick kinds grow with the level, and all thirteen kinds appear by level five", () => {
  const seenAcrossGame = new Set();
  for (let seed = 1; seed <= 150; seed++) {
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      const cells = generateLevelCells(level, seed);
      const allowed = LEVEL_KINDS[level];
      for (const cell of cells) {
        assert.ok(allowed.has(cell.kind), `level ${level} seed ${seed} has ${cell.kind}`);
        seenAcrossGame.add(cell.kind);
      }
      const kinds = new Set(cells.map((c) => c.kind));
      if (level >= 2) {
        assert.ok(kinds.has("ember"), `level ${level} seed ${seed} has no ember`);
        assert.ok(kinds.has("frost"), `level ${level} seed ${seed} has no frost`);
      }
      if (level >= 3) {
        assert.ok(kinds.has("splitter"), `level ${level} seed ${seed} has no splitter`);
        assert.ok(kinds.has("spring"), `level ${level} seed ${seed} has no spring`);
        assert.ok(kinds.has("steel"), `level ${level} seed ${seed} has no steel`);
      }
      if (level >= 4) {
        assert.ok(kinds.has("obsidian"), `level ${level} seed ${seed} has no obsidian`);
        assert.ok(kinds.has("solar"), `level ${level} seed ${seed} has no solar`);
        assert.ok(kinds.has("mover"), `level ${level} seed ${seed} has no mover`);
      }
      if (level >= 5) {
        assert.ok(kinds.has("boss"), `level ${level} seed ${seed} has no boss`);
      }
    }
  }
  assert.deepEqual([...seenAcrossGame].sort(), [...ALL_KINDS].sort());
});

test("endless levels keep adding movers, steel and bosses", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const cells = generateLevelCells(10, seed);
    const kinds = new Set(cells.map((c) => c.kind));
    for (const kind of ["steel", "mover", "boss", "float", "mystery"]) {
      assert.ok(kinds.has(kind), `endless level 10 seed ${seed} missing ${kind}`);
    }
    const bosses = cells.filter((c) => c.kind === "boss").length;
    assert.ok(bosses >= 2, `endless level 10 seed ${seed} has ${bosses} bosses`);
  }
});
