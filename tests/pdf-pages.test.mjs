/**
 * Checks for the page range helpers behind the Merge and Split PDF tool.
 *
 * The source is TypeScript, which Node cannot load alone. `npm run test:pdf-pages`
 * compiles it to `node_modules/.cache/pdf-pages` first; run the npm script, not
 * `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  formatPageRanges,
  parsePageRanges,
} from "../node_modules/.cache/pdf-pages/pdfPages.js";

test("a range list becomes sorted 0-based page positions", () => {
  assert.deepEqual(parsePageRanges("1-3, 5", 10), [0, 1, 2, 4]);
  assert.deepEqual(parsePageRanges(" 2 , 4-5 ", 10), [1, 3, 4]);
  assert.deepEqual(parsePageRanges("5, 1-2", 10), [0, 1, 4], "order does not matter");
});

test("ranges accept either dash, reversed ends and overlaps", () => {
  assert.deepEqual(parsePageRanges("2–4", 10), [1, 2, 3], "en dash");
  assert.deepEqual(parsePageRanges("4-2", 10), [1, 2, 3], "reversed ends");
  assert.deepEqual(parsePageRanges("1-3, 2-4", 10), [0, 1, 2, 3], "no duplicates");
  assert.deepEqual(parsePageRanges("3, 3, 3", 10), [2], "one copy of a page");
});

test("empty text gives an empty list", () => {
  assert.deepEqual(parsePageRanges("", 5), []);
  assert.deepEqual(parsePageRanges("   ", 5), []);
  assert.deepEqual(parsePageRanges("", 0), []);
});

test("bad text or a page outside the file gives null", () => {
  assert.equal(parsePageRanges("one", 5), null, "words");
  assert.equal(parsePageRanges("1-", 5), null, "open range");
  assert.equal(parsePageRanges("-3", 5), null, "missing start");
  assert.equal(parsePageRanges("1.5", 5), null, "fraction");
  assert.equal(parsePageRanges("1; 2", 5), null, "wrong separator");
  assert.equal(parsePageRanges("0", 5), null, "page 0 does not exist");
  assert.equal(parsePageRanges("6", 5), null, "past the last page");
  assert.equal(parsePageRanges("3-6", 5), null, "range past the last page");
  assert.equal(parsePageRanges("2", 1), null, "past the only page");
});

test("page positions become a tidy range list", () => {
  assert.equal(formatPageRanges([0, 1, 2, 4]), "1-3, 5");
  assert.equal(formatPageRanges([0]), "1");
  assert.equal(formatPageRanges([]), "");
  assert.equal(formatPageRanges([4, 0, 1, 2, 4]), "1-3, 5", "sorted, one copy of each");
  assert.equal(formatPageRanges([1, 3, 4, 5, 7]), "2, 4-6, 8");
  assert.equal(formatPageRanges([0, 1, 2, 3]), "1-4");
});

test("text that is formatted and parsed again gives the same pages", () => {
  const pages = [0, 2, 3, 4, 8, 9];
  const text = formatPageRanges(pages);
  assert.equal(text, "1, 3-5, 9-10");
  assert.deepEqual(parsePageRanges(text, 10), pages);
});
