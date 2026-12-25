import test from "node:test";
import assert from "node:assert/strict";
import {
  FURNITURE_PRESETS,
  MONTHS,
  PLANTS,
  SNAP_STEP,
  addItem,
  bedSummary,
  createBed,
  createStarterLayout,
  findOverlaps,
  formatArea,
  formatLength,
  itemsOverlap,
  layoutSummary,
  monthSchedule,
  monthsLabel,
  moveItem,
  placeItem,
  plantById,
  plantCounts,
  presetById,
  resizeBed,
  rotateItem,
  setCell,
  snapTo,
  starterBed,
} from "../src/lib/plan-tools.ts";

const room = { width: 4, depth: 3.5 };

/* ---------------- Room layout ---------------- */

test("furniture presets include the expected items with sensible sizes", () => {
  for (const id of ["sofa", "armchair", "coffee-table", "tv-unit", "bookshelf", "rug", "dining-table", "double-bed", "wardrobe", "desk", "piano"]) {
    const preset = presetById(id);
    assert.ok(preset, `missing preset ${id}`);
    assert.ok(preset.width > 0 && preset.depth > 0);
  }
  assert.equal(FURNITURE_PRESETS.length >= 16, true);
});

test("snap and unit formatting", () => {
  assert.equal(snapTo(0.26), 0.3);
  assert.equal(snapTo(0.24), 0.2);
  assert.equal(snapTo(1.04), 1);
  assert.equal(formatLength(2.1, "m"), "2.1 m");
  assert.equal(formatLength(3.048, "ft"), "10 ft");
  assert.equal(formatArea(10, "m"), "10 m²");
  assert.equal(formatArea(10, "ft"), "108 ft²");
});

test("addItem centres a new item and keeps it inside the room", () => {
  const sofa = presetById("sofa");
  const item = addItem(sofa, room, "a1");
  assert.equal(item.x, 0.9);
  assert.equal(item.y, 1.3);
  assert.equal(item.floor, false);
  const rug = addItem(presetById("rug"), room, "r1", { x: 50, y: -5 });
  assert.equal(rug.floor, true);
  assert.equal(rug.x, 2);
  assert.equal(rug.y, 0);
});

test("moveItem snaps to the grid and clamps inside the room", () => {
  const item = addItem(presetById("sofa"), room, "a1");
  const moved = moveItem(item, room, 0.44, 9);
  assert.equal(moved.x, 0.4);
  assert.equal(moved.y, 2.6);
  const left = moveItem(item, room, -3, -4);
  assert.equal(left.x, 0);
  assert.equal(left.y, 0);
  assert.equal(SNAP_STEP, 0.1);
});

test("an item larger than the room is shrunk to fit", () => {
  const big = placeItem(
    { ...addItem(presetById("piano"), room, "p1"), width: 9, depth: 9 },
    { width: 1.5, depth: 1.2 }
  );
  assert.equal(big.width, 1.5);
  assert.equal(big.depth, 1.2);
  assert.equal(big.x, 0);
  assert.equal(big.y, 0);
});

test("rotateItem swaps width and depth and stays in the room", () => {
  const bed = addItem(presetById("double-bed"), room, "b1", { x: 2.3, y: 0 });
  assert.equal(bed.width, 1.6);
  assert.equal(bed.depth, 2);
  const turned = rotateItem(bed, room);
  assert.equal(turned.width, 2);
  assert.equal(turned.depth, 1.6);
  assert.ok(turned.x >= 0 && turned.x + turned.width <= room.width + 1e-9);
  assert.ok(turned.y >= 0 && turned.y + turned.depth <= room.depth + 1e-9);
  // Turning it back returns the original size.
  const back = rotateItem(turned, room);
  assert.equal(back.width, 1.6);
  assert.equal(back.depth, 2);
});

test("itemsOverlap detects touches as separate but real overlaps as overlaps", () => {
  const a = { ...addItem(presetById("sofa"), room, "a", { x: 0, y: 0 }) };
  const touch = { ...addItem(presetById("armchair"), room, "b", { x: 2.1, y: 0 }) };
  const onTop = { ...addItem(presetById("armchair"), room, "c", { x: 1.5, y: 0.2 }) };
  assert.equal(itemsOverlap(a, touch), false);
  assert.equal(itemsOverlap(a, onTop), true);
});

test("findOverlaps lists blocking pairs and ignores rugs", () => {
  const sofa = addItem(presetById("sofa"), room, "a", { x: 0, y: 0 });
  const table = addItem(presetById("coffee-table"), room, "b", { x: 0.5, y: 0.3 });
  const rug = addItem(presetById("rug"), room, "c", { x: 0, y: 0 });
  const pairs = findOverlaps([sofa, table, rug]);
  assert.equal(pairs.length, 1);
  assert.deepEqual([pairs[0][0].id, pairs[0][1].id], ["a", "b"]);
});

test("layoutSummary reports areas and the used percent", () => {
  const sofa = addItem(presetById("sofa"), room, "a", { x: 0, y: 0 }); // 1.89 m²
  const items = [sofa];
  const summary = layoutSummary(items, room);
  assert.equal(summary.roomArea, 14);
  assert.equal(summary.usedArea, 1.89);
  assert.equal(summary.freeArea, 12.11);
  assert.equal(summary.usedPercent, 13.5);
  // A rug does not change the used area.
  const withRug = layoutSummary([sofa, addItem(presetById("rug"), room, "r", { x: 0, y: 0 })], room);
  assert.equal(withRug.usedArea, 1.89);
});

test("the starter layout fits the default room and has no overlaps", () => {
  const items = createStarterLayout();
  assert.ok(items.length >= 5);
  for (const item of items) {
    assert.ok(item.x >= 0 && item.y >= 0);
    assert.ok(item.x + item.width <= room.width + 1e-9);
    assert.ok(item.y + item.depth <= room.depth + 1e-9);
  }
  assert.equal(findOverlaps(items).length, 0);
});

/* ---------------- Garden planner ---------------- */

test("plant data is valid: known months, at least one harvest month", () => {
  assert.equal(PLANTS.length >= 12, true);
  const ids = new Set();
  for (const plant of PLANTS) {
    assert.equal(ids.has(plant.id), false, `duplicate plant id ${plant.id}`);
    ids.add(plant.id);
    for (const list of [plant.sow, plant.plantOut, plant.harvest]) {
      for (const month of list) {
        assert.ok(Number.isInteger(month) && month >= 1 && month <= 12, `${plant.id} month ${month}`);
      }
    }
    assert.ok(plant.harvest.length > 0, `${plant.id} needs a harvest month`);
    assert.ok(plant.sow.length > 0, `${plant.id} needs a sow month`);
  }
  assert.equal(plantById("tomato").name, "Tomato");
  assert.equal(plantById("nope"), undefined);
  assert.equal(plantById(null), undefined);
});

test("createBed and setCell build a grid and reject unknown plants or out-of-range cells", () => {
  let bed = createBed(2, 3);
  assert.equal(bed.length, 2);
  assert.equal(bed[0].length, 3);
  assert.equal(bed.flat().every((value) => value === null), true);
  bed = setCell(bed, 1, 2, "tomato");
  assert.equal(bed[1][2], "tomato");
  assert.equal(bed[0][2], null);
  // A second call does not change the first bed.
  const before = bed[1][2];
  const other = setCell(bed, 0, 0, "basil");
  assert.equal(bed[1][2], before);
  assert.equal(other[0][0], "basil");
  // Unknown plant clears the cell.
  assert.equal(setCell(other, 0, 0, "not-a-plant")[0][0], null);
  // Out-of-range leaves the bed unchanged.
  assert.equal(setCell(bed, 5, 5, "tomato"), bed);
  assert.equal(setCell(bed, -1, 0, "tomato"), bed);
});

test("resizeBed keeps plants that still fit and fills new cells with null", () => {
  let bed = createBed(2, 2);
  bed = setCell(bed, 0, 1, "lettuce");
  bed = setCell(bed, 1, 1, "carrot");
  const smaller = resizeBed(bed, 1, 1);
  assert.deepEqual(smaller, [[null]]);
  const wider = resizeBed(bed, 3, 4);
  assert.equal(wider[0][1], "lettuce");
  assert.equal(wider[1][1], "carrot");
  assert.equal(wider[2][3], null);
  assert.equal(wider.length, 3);
  assert.equal(wider[0].length, 4);
});

test("plantCounts and bedSummary count cells", () => {
  let bed = createBed(2, 3);
  bed = setCell(bed, 0, 0, "tomato");
  bed = setCell(bed, 0, 1, "tomato");
  bed = setCell(bed, 1, 2, "basil");
  const counts = plantCounts(bed);
  assert.equal(counts.length, 2);
  assert.equal(counts.find((entry) => entry.id === "tomato").count, 2);
  assert.equal(counts.find((entry) => entry.id === "basil").count, 1);
  const summary = bedSummary(bed);
  assert.deepEqual(summary, { cells: 6, used: 3, free: 3, kinds: 2 });
});

test("monthSchedule lists tasks only for the plants in the bed", () => {
  let bed = createBed(1, 2);
  const empty = monthSchedule(bed);
  assert.equal(empty.length, 12);
  assert.equal(empty.every((month) => month.tasks.length === 0), true);
  bed = setCell(bed, 0, 0, "tomato");
  const plan = monthSchedule(bed);
  assert.equal(plan.length, 12);
  assert.equal(MONTHS[0], "Jan");
  // May is month 5: tomato goes out to the bed.
  const may = plan.find((month) => month.month === 5);
  assert.deepEqual(may.tasks.map((task) => task.name), ["Tomato"]);
  assert.deepEqual(may.tasks[0].tasks, ["Plant out"]);
  // July is month 7: harvest.
  const july = plan.find((month) => month.month === 7);
  assert.deepEqual(july.tasks[0].tasks, ["Harvest"]);
  // December has nothing for tomato.
  assert.equal(plan.find((month) => month.month === 12).tasks.length, 0);
});

test("monthsLabel turns month lists into readable ranges", () => {
  assert.equal(monthsLabel([2, 3, 4]), "Feb–Apr");
  assert.equal(monthsLabel([3, 4, 5, 8, 9]), "Mar–May, Aug–Sep");
  assert.equal(monthsLabel([5]), "May");
  assert.equal(monthsLabel([12, 1]), "Jan, Dec");
  assert.equal(monthsLabel([]), "—");
  assert.equal(monthsLabel([0, 13, 4]), "Apr");
});

test("starterBed is valid for the default 4 x 8 bed", () => {
  const bed = starterBed();
  assert.equal(bed.length, 4);
  assert.equal(bed[0].length, 8);
  const summary = bedSummary(bed);
  assert.ok(summary.used >= 8);
  for (const row of bed) {
    for (const value of row) {
      if (value !== null) assert.ok(plantById(value), `unknown plant ${value}`);
    }
  }
});
