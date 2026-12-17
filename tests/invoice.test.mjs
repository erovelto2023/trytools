/**
 * Checks for the Invoice Generator money, totals, dates and file names.
 *
 * The source is TypeScript, which Node cannot load alone. `npm run test:invoice`
 * compiles it to `node_modules/.cache/invoice` first; run the npm script, not
 * `node --test` alone, or the build may be stale.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  addDays,
  formatInvoiceDate,
  formatMoney,
  formatQuantity,
  invoiceFileName,
  invoiceTotals,
  lineAmount,
  roundMoney,
  todayIso,
} from "../node_modules/.cache/invoice/invoice.js";

test("a line amount is quantity times price, rounded to cents", () => {
  assert.equal(lineAmount({ description: "Design", quantity: 2, price: 125 }), 250);
  assert.equal(lineAmount({ description: "Hours", quantity: 1.5, price: 80 }), 120);
  assert.equal(lineAmount({ description: "Parts", quantity: 3, price: 0.335 }), 1.01);
  assert.equal(lineAmount({ description: "Bad", quantity: Number.NaN, price: 50 }), 0);
  assert.equal(roundMoney(1.005), 1.01);
});

test("totals add the lines and the tax", () => {
  const lines = [
    { description: "Design", quantity: 2, price: 125 },
    { description: "Hosting", quantity: 1, price: 49.99 },
  ];
  assert.deepEqual(invoiceTotals(lines, 10), { subtotal: 299.99, tax: 30, total: 329.99 });
  assert.deepEqual(invoiceTotals(lines, 0), { subtotal: 299.99, tax: 0, total: 299.99 });
  assert.deepEqual(invoiceTotals([], 20), { subtotal: 0, tax: 0, total: 0 });
});

test("a missing or negative tax rate counts as no tax", () => {
  const lines = [{ description: "Work", quantity: 1, price: 100 }];
  assert.deepEqual(invoiceTotals(lines, -5), { subtotal: 100, tax: 0, total: 100 });
  assert.deepEqual(invoiceTotals(lines, Number.NaN), { subtotal: 100, tax: 0, total: 100 });
});

test("money shows the currency symbol and always two decimals", () => {
  assert.equal(formatMoney(1250, "USD"), "$1,250.00");
  assert.equal(formatMoney(0.5, "EUR"), "€0.50");
  assert.equal(formatMoney(0, "GBP"), "£0.00");
  assert.equal(formatMoney(99.9, "CAD"), "C$99.90");
  assert.equal(formatMoney(-12, "AUD"), "-A$12.00");
  assert.equal(formatMoney(Number.NaN, "USD"), "$0.00");
});

test("quantities drop needless decimals", () => {
  assert.equal(formatQuantity(2), "2");
  assert.equal(formatQuantity(1.5), "1.5");
  assert.equal(formatQuantity(0.25), "0.25");
  assert.equal(formatQuantity(Number.NaN), "0");
});

test("dates read clearly and bad dates stay empty", () => {
  assert.equal(formatInvoiceDate("2026-12-17"), "17 Dec 2026");
  assert.equal(formatInvoiceDate("2026-01-03"), "3 Jan 2026");
  assert.equal(formatInvoiceDate(""), "");
  assert.equal(formatInvoiceDate("17/12/2026"), "");
  assert.equal(formatInvoiceDate("2026-13-01"), "");
});

test("adding days crosses month and year ends", () => {
  assert.equal(addDays("2026-12-17", 14), "2026-12-31");
  assert.equal(addDays("2026-12-25", 14), "2027-01-08");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(addDays("bad", 3), "");
});

test("today is written in local time as YYYY-MM-DD", () => {
  assert.equal(todayIso(new Date(2026, 11, 17, 23, 30)), "2026-12-17");
  assert.equal(todayIso(new Date(2026, 0, 5, 1, 5)), "2026-01-05");
});

test("the invoice file name is safe for every system", () => {
  assert.equal(invoiceFileName("INV-001"), "INV-001.pdf");
  assert.equal(invoiceFileName("INV 001/A"), "INV-001-A.pdf");
  assert.equal(invoiceFileName('  a:b*c?"d"  '), "a-b-c-d.pdf");
  assert.equal(invoiceFileName(""), "invoice.pdf");
  assert.equal(invoiceFileName("///"), "invoice.pdf");
});
