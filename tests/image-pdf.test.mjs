/**
 * Checks for the Images to PDF page geometry and page reorder helpers.
 *
 * The source is TypeScript, which Node cannot load alone. `npm run test:image-pdf`
 * compiles it to `node_modules/.cache/image-pdf` first; run the npm script, not
 * `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  IMAGE_PDF_PAGES,
  PT_PER_MM,
  fitImageOnPage,
  imagePdfPageSize,
  moveItem,
} from "../node_modules/.cache/image-pdf/imagePdf.js";

/** Compare numbers that come from geometry math. */
function near(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 0.01, `${message}: ${actual} is not near ${expected}`);
}

test("page sizes for A4 and Letter are correct in both orientations", () => {
  const a4 = imagePdfPageSize("a4-portrait", 1200, 600);
  near(a4.width, 595.28, "A4 portrait width");
  near(a4.height, 841.89, "A4 portrait height");

  const a4Land = imagePdfPageSize("a4-landscape", 1200, 600);
  near(a4Land.width, 841.89, "A4 landscape width");
  near(a4Land.height, 595.28, "A4 landscape height");

  const letter = imagePdfPageSize("letter-portrait", 1200, 600);
  near(letter.width, 612, "Letter portrait width");
  near(letter.height, 792, "Letter portrait height");

  const letterLand = imagePdfPageSize("letter-landscape", 1200, 600);
  near(letterLand.width, 792, "Letter landscape width");
  near(letterLand.height, 612, "Letter landscape height");
});

test("a fixed page size does not depend on the image", () => {
  const wide = imagePdfPageSize("a4-portrait", 4000, 200);
  const tall = imagePdfPageSize("a4-portrait", 200, 4000);
  assert.deepEqual(wide, tall);
  assert.equal(IMAGE_PDF_PAGES.length, 5);
});

test("match each image makes the page follow the picture at 96 dpi", () => {
  const portrait = imagePdfPageSize("match-image", 600, 900);
  near(portrait.width, 450, "600 px becomes 450 pt");
  near(portrait.height, 675, "900 px becomes 675 pt");

  const wide = imagePdfPageSize("match-image", 1200, 600);
  near(wide.width, 900, "1200 px becomes 900 pt");
  near(wide.height, 450, "600 px becomes 450 pt");

  const tiny = imagePdfPageSize("match-image", 0, 0);
  assert.ok(tiny.width > 0 && tiny.height > 0, "a page always has a size");
});

test("an unknown page id falls back to A4 portrait", () => {
  const size = imagePdfPageSize("nope", 800, 800);
  near(size.width, 595.28, "fallback width");
  near(size.height, 841.89, "fallback height");
});

test("a wide image fits the page width on A4 portrait", () => {
  const pageW = 595.28;
  const pageH = 841.89;
  const place = fitImageOnPage(pageW, pageH, 1200, 600, 0);

  near(place.w, pageW, "uses the full width");
  near(place.h, pageW / 2, "keeps the 2:1 shape");
  near(place.x, 0, "starts at the left edge");
  near(place.y, (pageH - place.w / 2) / 2, "centred vertically");
  assert.ok(place.y > 0, "white space above and below");
});

test("a tall image fits the page height on A4 portrait", () => {
  const pageW = 595.28;
  const pageH = 841.89;
  const place = fitImageOnPage(pageW, pageH, 600, 900, 0);

  near(place.h, pageH, "uses the full height");
  near(place.w, (600 / 900) * pageH, "keeps the 2:3 shape");
  near(place.y, 0, "starts at the top edge");
  near(place.x, (pageW - place.w) / 2, "centred across");
  assert.ok(place.x > 0, "white space left and right");
});

test("a square image on A4 portrait is centred and inside the page", () => {
  const pageW = 595.28;
  const pageH = 841.89;
  const place = fitImageOnPage(pageW, pageH, 1000, 1000, 0);

  near(place.w, pageW, "width");
  near(place.h, pageW, "height");
  near(place.x, 0, "x");
  near(place.y, (pageH - pageW) / 2, "y");
  assert.ok(place.x >= 0 && place.y >= 0, "starts on the page");
  assert.ok(place.x + place.w <= pageW + 0.01 && place.y + place.h <= pageH + 0.01, "ends on the page");
});

test("the margin shrinks the picture and leaves it centred", () => {
  const pageW = 841.89;
  const pageH = 595.28;
  const marginPt = 10 * PT_PER_MM;
  near(marginPt, 28.346, "10 mm in points");

  const place = fitImageOnPage(pageW, pageH, 600, 900, marginPt);
  near(place.h, pageH - marginPt * 2, "10 mm at top and bottom");
  near(place.w, place.h * (600 / 900), "shape kept");
  near(place.y, marginPt, "top margin");
  near(place.x, (pageW - place.w) / 2, "centred across");
  assert.ok(place.x > marginPt, "left margin is wider than the top margin for a tall image");
});

test("a picture on a page that matches it fills the page with zero margin", () => {
  const size = imagePdfPageSize("match-image", 600, 900);
  const place = fitImageOnPage(size.width, size.height, 600, 900, 0);

  near(place.x, 0, "x");
  near(place.y, 0, "y");
  near(place.w, size.width, "w");
  near(place.h, size.height, "h");
});

test("a margin larger than the page keeps the picture positive and on the page", () => {
  const pageW = 595.28;
  const pageH = 841.89;
  const place = fitImageOnPage(pageW, pageH, 1200, 600, 1000);

  assert.ok(place.w > 0 && place.h > 0, "width and height stay positive");
  near(place.w / place.h, 2, "shape kept");
  assert.ok(place.x >= 0 && place.y >= 0, "starts on the page");
  assert.ok(place.x + place.w <= pageW + 0.01 && place.y + place.h <= pageH + 0.01, "ends on the page");
});

test("moveItem moves a page up and down without changing the input list", () => {
  const original = ["a", "b", "c", "d"];

  assert.deepEqual(moveItem(original, 3, 0), ["d", "a", "b", "c"], "last to first");
  assert.deepEqual(moveItem(original, 0, 3), ["b", "c", "d", "a"], "first to last");
  assert.deepEqual(moveItem(original, 2, 1), ["a", "c", "b", "d"], "one place up");
  assert.deepEqual(moveItem(original, 0, 1), ["b", "a", "c", "d"], "one place down");
  assert.deepEqual(original, ["a", "b", "c", "d"], "input list is not changed");
});

test("moveItem ignores a move that does nothing or points outside the list", () => {
  const original = ["a", "b", "c"];

  assert.equal(moveItem(original, 1, 1), original, "same place returns the list");
  assert.equal(moveItem(original, -1, 0), original, "negative from");
  assert.equal(moveItem(original, 0, -1), original, "negative to");
  assert.equal(moveItem(original, 3, 0), original, "from past the end");
  assert.equal(moveItem(original, 0, 3), original, "to past the end");
  assert.deepEqual(original, ["a", "b", "c"], "input list is still the same");
});
