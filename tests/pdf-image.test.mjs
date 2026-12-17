/**
 * Checks for the PDF to Images size and file name helpers.
 *
 * The source is TypeScript, which Node cannot load alone. `npm run test:pdf-image`
 * compiles it to `node_modules/.cache/pdf-image` first; run the npm script, not
 * `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  PDF_DPI_OPTIONS,
  pageImageName,
  pdfPagePixels,
} from "../node_modules/.cache/pdf-image/pdfImage.js";

test("an A4 page becomes the right pixel size at each resolution", () => {
  /* A4 is 595.28 x 841.89 points. */
  assert.deepEqual(pdfPagePixels(595.28, 841.89, 72), { width: 595, height: 842 });
  assert.deepEqual(pdfPagePixels(595.28, 841.89, 150), { width: 1240, height: 1754 });
  assert.deepEqual(pdfPagePixels(595.28, 841.89, 300), { width: 2480, height: 3508 });
  assert.deepEqual(
    PDF_DPI_OPTIONS.map((item) => item.id),
    [72, 150, 300],
    "the three offered resolutions"
  );
});

test("a sideways page keeps its shape", () => {
  const landscape = pdfPagePixels(841.89, 595.28, 150);
  assert.equal(landscape.width, 1754);
  assert.equal(landscape.height, 1240);
});

test("a page never gets a zero or negative size", () => {
  const empty = pdfPagePixels(0, 0, 150);
  assert.ok(empty.width >= 1 && empty.height >= 1, "an empty page size still gives pixels");
  assert.deepEqual(pdfPagePixels(100, 100, 0), { width: 100, height: 100 }, "a zero dpi falls back to 72");
  assert.deepEqual(pdfPagePixels(100, 100, -50), { width: 100, height: 100 }, "a negative dpi falls back to 72");
});

test("page file names are clear and sort in page order", () => {
  assert.equal(pageImageName("Report.pdf", 1, 3, "png"), "Report-page-1.png");
  assert.equal(pageImageName("Report.pdf", 2, 3, "jpg"), "Report-page-2.jpg");
  assert.equal(pageImageName("Report.pdf", 3, 12, "png"), "Report-page-03.png");
  assert.equal(pageImageName("my notes.PDF", 10, 12, "jpg"), "my notes-page-10.jpg");
  assert.equal(pageImageName("", 1, 1, "png"), "document-page-1.png");
});
