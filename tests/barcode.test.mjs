import test from "node:test";
import assert from "node:assert/strict";
import {
  code39Modules,
  createBarcode,
  ean13CheckDigit,
  ean13Modules,
  isValidEan13,
  isValidUpcA,
  normalizeEan13,
  normalizeUpcA,
  upcCheckDigit,
} from "../src/lib/barcode.ts";

test("EAN-13 check digit and validation", () => {
  assert.equal(ean13CheckDigit("590123412345"), 7);
  assert.equal(isValidEan13("5901234123457"), true);
  assert.equal(isValidEan13("5901234123458"), false);
  assert.equal(normalizeEan13("590123412345").ok, true);
  assert.equal(normalizeEan13("590123412345").code, "5901234123457");
  assert.equal(normalizeEan13("5901234123458").ok, false);
  assert.equal(normalizeEan13("12345").ok, false);
});

test("UPC-A check digit and validation", () => {
  assert.equal(upcCheckDigit("03600029145"), 2);
  assert.equal(isValidUpcA("036000291452"), true);
  assert.equal(normalizeUpcA("03600029145").code, "036000291452");
  assert.equal(normalizeUpcA("036000291453").ok, false);
});

test("EAN-13 modules are 95 bits with guards", () => {
  const modules = ean13Modules("5901234123457");
  assert.equal(modules.length, 95);
  assert.equal(modules.startsWith("101"), true);
  assert.equal(modules.slice(45, 50), "01010");
  assert.equal(modules.endsWith("101"), true);
  assert.match(modules, /^[01]+$/);
});

test("Code 39 accepts allowed characters and rejects others", () => {
  const ok = code39Modules("TRY-001");
  assert.equal(ok.ok, true);
  assert.equal(ok.modules.length > 0, true);
  assert.equal(code39Modules("abc!").ok, false);
  assert.equal(code39Modules("").ok, false);
  const start = code39Modules("A");
  assert.equal(start.ok, true);
  /* start *, A, stop * = 3 characters × 10 elements (9 + gap). */
  assert.equal(start.modules.length, 30);
});

test("createBarcode returns printable SVG for each symbology", () => {
  const ean = createBarcode("ean13", "590123412345");
  assert.equal(ean.ok, true);
  assert.match(ean.svg, /^<svg /);
  assert.match(ean.svg, /5901234123457/);
  assert.match(ean.svg, /<rect/);

  const upc = createBarcode("upca", "03600029145");
  assert.equal(upc.ok, true);
  assert.match(upc.svg, /036000291452/);

  const code39 = createBarcode("code39", "sku-42");
  assert.equal(code39.ok, true);
  assert.equal(code39.displayValue, "SKU-42");

  const noText = createBarcode("ean13", "5901234123457", { showText: false });
  assert.equal(noText.ok, true);
  assert.equal(noText.svg.includes("<text"), false);

  const bad = createBarcode("ean13", "123");
  assert.equal(bad.ok, false);
  assert.match(bad.error, /12 digits/);
});
