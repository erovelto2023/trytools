import test from "node:test";
import assert from "node:assert/strict";
import {
  areaFromUnit,
  calculateConcrete,
  calculateFlooring,
  calculateMovingCost,
  calculateMulch,
  calculatePaint,
  calculateRenovation,
  calculateTile,
  convertRecipe,
  formatNumber,
  MOVING_CONSTANTS,
  RECIPE_SAMPLE,
} from "../src/lib/home-tools.ts";

const near = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} to be close to ${expected}`);

test("paint: metric room with doors, windows and two coats", () => {
  const result = calculatePaint({
    unit: "m",
    length: 4,
    width: 3,
    height: 2.5,
    coats: 2,
    doors: 1,
    windows: 2,
    coverage: 10,
    wastePercent: 10,
    canSize: 5,
    pricePerCan: 40,
  });
  assert.equal(result.error, "");
  near(result.wallAreaM2, 35);
  near(result.openingAreaM2, 4.5);
  near(result.paintableAreaM2, 30.5);
  near(result.coatAreaM2, 61);
  near(result.litres, 6.71);
  assert.equal(result.cans, 2);
  near(result.leftoverLitres, 3.29);
  near(result.cost, 80);
});

test("paint: imperial room area is right in ft²", () => {
  const result = calculatePaint({
    unit: "ft",
    length: 10,
    width: 20,
    height: 8,
    coats: 1,
    doors: 0,
    windows: 0,
    coverage: 10,
    wastePercent: 0,
    canSize: 5,
    pricePerCan: 0,
  });
  assert.equal(result.error, "");
  near(areaFromUnit(result.wallAreaM2, "ft"), 480, 1e-5);
  assert.equal(result.cans, 1);
  assert.equal(result.cost, 0);
});

test("paint: errors for bad room and openings", () => {
  assert.notEqual(
    calculatePaint({ unit: "m", length: 0, width: 3, height: 2.5, coats: 2, doors: 1, windows: 2, coverage: 10, wastePercent: 10, canSize: 5, pricePerCan: 0 }).error,
    ""
  );
  assert.notEqual(
    calculatePaint({ unit: "m", length: 1, width: 1, height: 0.5, coats: 1, doors: 2, windows: 2, coverage: 10, wastePercent: 10, canSize: 5, pricePerCan: 0 }).error,
    ""
  );
  assert.notEqual(
    calculatePaint({ unit: "m", length: 4, width: 3, height: 2.5, coats: 2, doors: 1, windows: 2, coverage: 10, wastePercent: 150, canSize: 5, pricePerCan: 0 }).error,
    ""
  );
});

test("flooring: exact packs, extra area and cost", () => {
  const exact = calculateFlooring({ unit: "m", length: 5, width: 4, wastePercent: 10, packCoverage: 2.2, pricePerPack: 35 });
  assert.equal(exact.error, "");
  near(exact.areaM2, 20);
  near(exact.areaWithWasteM2, 22);
  assert.equal(exact.packs, 10);
  near(exact.extraAreaM2, 0, 1e-9);
  near(exact.cost, 350);

  const extra = calculateFlooring({ unit: "m", length: 5, width: 4, wastePercent: 0, packCoverage: 2.3, pricePerPack: 0 });
  assert.equal(extra.packs, 9);
  near(extra.extraAreaM2, 0.7);
  assert.equal(extra.cost, 0);
});

test("flooring: imperial area in ft² and rounding up", () => {
  const result = calculateFlooring({ unit: "ft", length: 12, width: 10, wastePercent: 0, packCoverage: 2.2, pricePerPack: 20 });
  assert.equal(result.error, "");
  near(areaFromUnit(result.areaM2, "ft"), 120, 1e-5);
  assert.equal(result.packs, 6);
  near(result.cost, 120);
  assert.notEqual(calculateFlooring({ unit: "m", length: 4, width: 3, wastePercent: 10, packCoverage: 0, pricePerPack: 0 }).error, "");
});

test("tile: grout gap, tiles, boxes and cost", () => {
  const result = calculateTile({
    unit: "m",
    length: 4,
    width: 5,
    tileWidthCm: 30,
    tileHeightCm: 30,
    groutMm: 2,
    wastePercent: 10,
    tilesPerBox: 10,
    pricePerBox: 30,
  });
  assert.equal(result.error, "");
  near(result.areaM2, 20);
  near(result.effectiveWidthCm, 30.2);
  near(result.effectiveHeightCm, 30.2);
  near(result.tileAreaM2, 0.091204);
  assert.equal(result.tiles, 242);
  assert.equal(result.boxes, 25);
  assert.equal(result.tilesCovered, 250);
  near(result.cost, 750);
});

test("tile: no grout and validation errors", () => {
  const result = calculateTile({ unit: "m", length: 2, width: 2, tileWidthCm: 40, tileHeightCm: 40, groutMm: 0, wastePercent: 0, tilesPerBox: 5, pricePerBox: 0 });
  assert.equal(result.tiles, 25);
  assert.equal(result.boxes, 5);
  assert.notEqual(calculateTile({ unit: "m", length: 2, width: 2, tileWidthCm: 0, tileHeightCm: 40, groutMm: 0, wastePercent: 0, tilesPerBox: 5, pricePerBox: 0 }).error, "");
  assert.notEqual(calculateTile({ unit: "m", length: 2, width: 2, tileWidthCm: 40, tileHeightCm: 40, groutMm: 2, wastePercent: 0, tilesPerBox: 0, pricePerBox: 0 }).error, "");
});

test("concrete: slab volume, bag rounding and cubic yards", () => {
  const result = calculateConcrete({ unit: "m", length: 4, width: 3, thickness: 10, wastePercent: 10, bagYieldM3: 0.011, pricePerBag: 8 });
  assert.equal(result.error, "");
  near(result.volumeM3, 1.32);
  assert.equal(result.bags, 120);
  near(result.volumeYd3, 1.32 * 1.30795062);
  near(result.volumeFt3, 1.32 * 35.3146667);
  near(result.cost, 960);
});

test("concrete: imperial thickness in inches", () => {
  const result = calculateConcrete({ unit: "ft", length: 10, width: 10, thickness: 4, wastePercent: 0, bagYieldM3: 0.011, pricePerBag: 0 });
  assert.equal(result.error, "");
  near(result.volumeM3, 3.048 * 3.048 * 0.1016);
  assert.equal(result.bags, 86);
  assert.notEqual(calculateConcrete({ unit: "m", length: 4, width: 3, thickness: 0, wastePercent: 0, bagYieldM3: 0.011, pricePerBag: 0 }).error, "");
});

test("mulch: volume, litres, bags and cubic yards", () => {
  const result = calculateMulch({ unit: "m", length: 5, width: 2, depth: 7, bagSizeL: 50, pricePerBag: 4.5 });
  assert.equal(result.error, "");
  near(result.areaM2, 10);
  near(result.volumeM3, 0.7);
  near(result.litres, 700);
  near(result.cubicYards, 0.7 * 1.30795062);
  assert.equal(result.bags, 14);
  near(result.cost, 63);

  const imperial = calculateMulch({ unit: "ft", length: 10, width: 10, depth: 3, bagSizeL: 50, pricePerBag: 0 });
  assert.equal(imperial.error, "");
  near(imperial.areaM2, 3.048 * 3.048);
  assert.equal(imperial.bags, 15);
});

test("moving: base estimate, packing, stairs and piano", () => {
  const base = calculateMovingCost({ distance: 100, distanceUnit: "mi", size: "2br", packing: false, stairsPickup: 0, stairsDropoff: 0, piano: false });
  assert.equal(base.error, "");
  near(base.miles, 100);
  near(base.transport, 700);
  near(base.labor, 500);
  near(base.total, 1200);
  near(base.low, 1200 * (1 - MOVING_CONSTANTS.rangeSpread));
  near(base.high, 1200 * (1 + MOVING_CONSTANTS.rangeSpread));

  const full = calculateMovingCost({ distance: 100, distanceUnit: "mi", size: "2br", packing: true, stairsPickup: 2, stairsDropoff: 1, piano: true });
  near(full.transport, 700);
  near(full.hours, 7.5);
  near(full.labor, 750);
  near(full.packingSupplies, 190);
  near(full.stairs, 105);
  near(full.pianoFee, 150);
  near(full.total, 700 + 750 + 190 + 105 + 150);
});

test("moving: kilometres convert to miles and bad input is rejected", () => {
  const km = calculateMovingCost({ distance: 100, distanceUnit: "km", size: "2br", packing: false, stairsPickup: 0, stairsDropoff: 0, piano: false });
  near(km.miles, 100 / 1.609344);
  near(km.transport, 500 + 2 * (100 / 1.609344));
  assert.notEqual(calculateMovingCost({ distance: -5, distanceUnit: "mi", size: "2br", packing: false, stairsPickup: 0, stairsDropoff: 0, piano: false }).error, "");
  assert.notEqual(calculateMovingCost({ distance: 10, distanceUnit: "mi", size: "2br", packing: false, stairsPickup: 21, stairsDropoff: 0, piano: false }).error, "");
});

test("renovation: mid-range kitchen and flooring with contingency", () => {
  const result = calculateRenovation({
    quality: "mid",
    contingencyPercent: 10,
    items: [
      { key: "kitchen", quantity: 1 },
      { key: "flooring", quantity: 40 },
      { key: "roofing", quantity: 0 },
    ],
  });
  assert.equal(result.error, "");
  assert.equal(result.rows.length, 2);
  near(result.rows[0].low, 15000);
  near(result.rows[0].high, 30000);
  near(result.rows[1].low, 1600);
  near(result.rows[1].high, 2800);
  near(result.subtotalLow, 16600);
  near(result.subtotalHigh, 32800);
  near(result.contingencyLow, 1660);
  near(result.contingencyHigh, 3280);
  near(result.totalLow, 18260);
  near(result.totalHigh, 36080);
});

test("renovation: quality levels change costs and errors are reported", () => {
  const budget = calculateRenovation({ quality: "budget", contingencyPercent: 0, items: [{ key: "painting", quantity: 20 }] });
  near(budget.totalLow, 160);
  near(budget.totalHigh, 300);
  const premium = calculateRenovation({ quality: "premium", contingencyPercent: 0, items: [{ key: "windows", quantity: 5 }] });
  near(premium.totalLow, 5000);
  near(premium.totalHigh, 9000);
  assert.notEqual(calculateRenovation({ quality: "mid", contingencyPercent: 10, items: [{ key: "kitchen", quantity: 0 }] }).error, "");
  assert.notEqual(calculateRenovation({ quality: "mid", contingencyPercent: 10, items: [{ key: "kitchen", quantity: -1 }] }).error, "");
  assert.notEqual(calculateRenovation({ quality: "mid", contingencyPercent: -1, items: [{ key: "kitchen", quantity: 1 }] }).error, "");
});

test("recipe: sample scales from 4 to 6 servings with units kept", () => {
  const result = convertRecipe(RECIPE_SAMPLE, 4, 6, "keep");
  assert.equal(result.error, "");
  assert.equal(result.factor, 1.5);
  const lines = result.text.split("\n");
  assert.deepEqual(lines, [
    "3 cups flour",
    "0.75 cups sugar",
    "1.5 tsp salt",
    "3 eggs",
    "300 g butter",
    "1.5 cups milk",
  ]);
  assert.equal(result.scaledCount, 6);
  assert.equal(result.manualCount, 0);
});

test("recipe: fractions and mixed numbers parse and scale", () => {
  const text = "1 1/2 cups flour\n½ cup sugar\n1½ tsp salt\n2 1/2 tbsp oil\n3/4 lb beef";
  const doubled = convertRecipe(text, 2, 4, "keep");
  const lines = doubled.text.split("\n");
  assert.equal(lines[0], "3 cups flour");
  assert.equal(lines[1], "1 cup sugar");
  assert.equal(lines[2], "3 tsp salt");
  assert.equal(lines[3], "5 tbsp oil");
  assert.equal(lines[4], "1.5 lb beef");

  const halved = convertRecipe("4 eggs\n1/2 cup milk", 4, 2, "keep");
  assert.deepEqual(halved.text.split("\n"), ["2 eggs", "0.25 cups milk"]);
});

test("recipe: metric output converts cups, spoons, ounces and pounds", () => {
  const text = "1 cup milk\n1 tbsp oil\n1 tsp salt\n8 oz cheese\n1 lb butter\n5 cups water\n200 g sugar\n1 pinch salt";
  const result = convertRecipe(text, 2, 2, "metric");
  const lines = result.text.split("\n");
  assert.equal(lines[0], "240 ml milk");
  assert.equal(lines[1], "15 ml oil");
  assert.equal(lines[2], "5 ml salt");
  assert.equal(lines[3], "225 g cheese");
  assert.equal(lines[4], "455 g butter");
  assert.equal(lines[5], "1.2 L water");
  assert.equal(lines[6], "200 g sugar");
  assert.equal(lines[7], "1 pinch salt");
  assert.equal(result.scaledCount, 8);
});

test("recipe: metric conversion also applies the serving scale", () => {
  const result = convertRecipe("1 cup milk\n1 tsp salt", 4, 8, "metric");
  assert.deepEqual(result.text.split("\n"), ["480 ml milk", "10 ml salt"]);
});

test("recipe: US output converts millilitres, litres and grams", () => {
  const text = "250 ml milk\n1000 ml water\n15 ml vanilla\n500 g flour\n200 g butter\n1 kg flour\n2 l water";
  const result = convertRecipe(text, 2, 2, "us");
  const lines = result.text.split("\n");
  assert.equal(lines[0], "1.04 cups milk");
  assert.equal(lines[1], "4.17 cups water");
  assert.equal(lines[2], "1 tbsp vanilla");
  assert.equal(lines[3], "1.1 lb flour");
  assert.equal(lines[4], "7.05 oz butter");
  assert.equal(lines[5], "2.2 lb flour");
  assert.equal(lines[6], "8.33 cups water");
  assert.equal(result.scaledCount, 7);
});

test("recipe: lines without a number or with unknown measures stay as written", () => {
  const result = convertRecipe("1 can tomatoes\nsalt to taste\n2 eggs", 2, 4, "keep");
  assert.equal(result.text.split("\n")[0], "1 can tomatoes");
  assert.equal(result.text.split("\n")[1], "salt to taste");
  assert.equal(result.text.split("\n")[2], "4 eggs");
  assert.equal(result.manualCount, 2);
  assert.equal(result.scaledCount, 1);
  assert.equal(result.lines[0].manual, true);
});

test("recipe: keep target leaves unchanged lines untouched and rejects bad servings", () => {
  const result = convertRecipe("2 cups flour\n1 egg", 2, 2, "keep");
  assert.equal(result.text, "2 cups flour\n1 egg");
  assert.notEqual(convertRecipe("1 cup flour", 0, 2, "keep").error, "");
  assert.notEqual(convertRecipe("1 cup flour", 2, -1, "keep").error, "");
});

test("formatNumber and areaFromUnit helpers", () => {
  assert.equal(formatNumber(1.5), "1.5");
  assert.equal(formatNumber(1.23456), "1.23");
  assert.equal(formatNumber(2.0000001), "2");
  near(areaFromUnit(1, "ft"), 10.76391042, 1e-6);
  near(areaFromUnit(1, "m"), 1);
});
