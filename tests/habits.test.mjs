/**
 * Checks the shared bad-eating-habits data.
 *
 * The source is TypeScript, which Node cannot load alone. `npm run test:habits`
 * compiles it to `node_modules/.cache/habits` first; run the npm script, not
 * `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  GOOD_HABITS,
  HABITS,
  HABIT_GROUPS,
  groupLabel,
  habitById,
  habitsByGroup,
} from "../node_modules/.cache/habits/habits.js";

test("there are enough habits for the list and the sorter", () => {
  assert.ok(HABITS.length >= 30, `expected 30 or more habits, found ${HABITS.length}`);
  assert.ok(GOOD_HABITS.length >= 12, "there are good habits for the sorter");
});

test("every habit has a clear title, reason, fix, three swaps and a known group", () => {
  const groupIds = HABIT_GROUPS.map((group) => group.id);
  for (const habit of HABITS) {
    assert.ok(habit.id && habit.title.trim(), "a habit has an id and a title");
    assert.ok(groupIds.includes(habit.group), `${habit.id} uses a known group`);
    assert.ok(habit.why.trim().length > 10, `${habit.id} explains why`);
    assert.ok(habit.fix.trim().length > 10, `${habit.id} gives a fix`);
    assert.equal(habit.swaps.length, 3, `${habit.id} has three swaps`);
    for (const swap of habit.swaps) assert.ok(swap.trim(), `${habit.id} swaps are not empty`);
  }
});

test("habit ids are unique", () => {
  const ids = HABITS.map((habit) => habit.id);
  assert.equal(new Set(ids).size, ids.length, "no two habits share an id");
});

test("every group has at least one habit and a label", () => {
  for (const group of HABIT_GROUPS) {
    assert.ok(habitsByGroup(group.id).length > 0, `${group.id} has habits`);
    assert.ok(groupLabel(group.id) === group.label, `${group.id} label matches`);
  }
  assert.equal(groupLabel("unknown"), "unknown", "an unknown group falls back to its id");
});

test("habitById finds a habit and returns undefined for an unknown id", () => {
  assert.equal(habitById("late-night-snacking")?.title, "Late-night snacking");
  assert.equal(habitById("not-a-habit"), undefined);
});
