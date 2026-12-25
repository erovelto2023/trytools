import test from "node:test";
import assert from "node:assert/strict";
import {
  autoMapColumns,
  buildShopifyCsv,
  csvRow,
  detectDelimiter,
  ebayFeeResult,
  estimateShipping,
  generateAmazonListing,
  generateProductDescription,
  generateSkus,
  inventoryMetrics,
  inventoryTotals,
  marginResult,
  parseDelimited,
  parseTable,
  priceForMargin,
  priceForMarkup,
  slugifyHandle,
  splitList,
  tableFromMatrix,
  wholesaleTiers,
} from "../src/lib/seller-tools.ts";

test("margin result computes profit, margin, markup and break-even", () => {
  const result = marginResult({ cost: 8, price: 24.99, fees: 1.5, shippingCost: 3 });
  assert.equal(result.totalCost, 12.5);
  assert.equal(result.profit, 12.49);
  assert.equal(result.marginPct, 49.98);
  assert.equal(result.markupPct, 99.92);
  assert.equal(result.breakEvenPrice, 12.5);
  assert.equal(marginResult({ cost: 10, price: 0 }).marginPct, 0);
});

test("price helpers solve for margin and markup", () => {
  assert.equal(priceForMargin(8, 40, 4.5), 20.83);
  assert.equal(priceForMargin(8, 100), null);
  assert.equal(priceForMarkup(10, 100, 2), 24);
});

test("wholesale tiers add each markup in order and use MSRP when set", () => {
  const tiers = wholesaleTiers({
    unitCost: 10,
    wholesaleMarkupPct: 50,
    distributorMarkupPct: 25,
    dealerMarkupPct: 35,
    retailMarkupPct: 100,
  });
  assert.deepEqual(
    tiers.map((tier) => [tier.key, tier.price]),
    [
      ["wholesale", 15],
      ["distributor", 18.75],
      ["dealer", 25.31],
      ["retail", 50.63],
    ]
  );
  assert.equal(tiers[0].profit, 5);
  assert.equal(tiers[0].marginPct, 33.33);

  const withMsrp = wholesaleTiers({
    unitCost: 10,
    wholesaleMarkupPct: 50,
    distributorMarkupPct: 25,
    dealerMarkupPct: 35,
    retailMarkupPct: 100,
    msrp: 39.99,
  });
  assert.equal(withMsrp[3].price, 39.99);
  assert.equal(withMsrp[3].profit, 14.68);
});

test("SKU generator builds consistent codes and sanitises parts", () => {
  const skus = generateSkus({
    prefix: "sh",
    category: "app-arel",
    color: "black",
    size: "m",
    separator: "-",
    sequenceStart: 8,
    padding: 4,
    count: 3,
  });
  assert.deepEqual(skus, ["SH-APPAREL-BLACK-M-0008", "SH-APPAREL-BLACK-M-0009", "SH-APPAREL-BLACK-M-0010"]);
  assert.deepEqual(generateSkus({ prefix: "AB", count: 1 }), ["AB-001"]);
  assert.equal(generateSkus({ prefix: "AB", count: 999 }).length, 500);
});

test("shipping estimate uses dimensional weight and rounds billable weight", () => {
  const result = estimateShipping({
    weight: 1.2,
    weightUnit: "kg",
    length: 30,
    width: 20,
    height: 10,
    dimUnit: "cm",
    zone: "domestic",
    service: "standard",
    fuelSurchargePct: 10,
  });
  assert.equal(result.actualWeightKg, 1.2);
  assert.equal(result.dimensionalWeightKg, 1.2);
  assert.equal(result.billableWeightKg, 1.5);
  assert.equal(result.lines[0].amount, 6.3);
  assert.equal(result.total, 6.93);

  const imperial = estimateShipping({
    weight: 16,
    weightUnit: "oz",
    zone: "international",
    service: "express",
    residential: true,
  });
  assert.equal(imperial.actualWeightKg, 0.454);
  assert.equal(imperial.billableWeightKg, 0.5);
  assert.equal(imperial.total > 0, true);
});

test("eBay fee result deducts final value fee, fixed fee and ad fee", () => {
  const result = ebayFeeResult({
    salePrice: 50,
    shippingCharged: 5,
    itemCost: 20,
    finalValueFeePct: 13,
    fixedFee: 0.3,
    adRatePct: 2,
    otherFees: 1,
  });
  assert.equal(result.gross, 55);
  assert.equal(result.finalValueFee, 7.15);
  assert.equal(result.adFee, 1);
  assert.equal(result.totalFees, 9.45);
  assert.equal(result.netProfit, 25.55);
  assert.equal(result.marginPct, 46.45);
});

test("inventory metrics calculate reorder point, days left and status", () => {
  const row = { id: "1", name: "Mug", sku: "M1", onHand: 40, unitCost: 4.5, dailySales: 3, leadTimeDays: 10, safetyStockDays: 7 };
  const metrics = inventoryMetrics(row);
  assert.equal(metrics.leadTimeDemand, 30);
  assert.equal(metrics.safetyStock, 21);
  assert.equal(metrics.reorderPoint, 51);
  assert.equal(metrics.daysLeft, 13.3);
  assert.equal(metrics.status, "reorder");
  assert.equal(metrics.suggestedOrder, 62);
  assert.equal(metrics.stockValue, 180);

  assert.equal(inventoryMetrics({ ...row, onHand: 0 }).status, "out");
  assert.equal(inventoryMetrics({ ...row, onHand: 100 }).status, "ok");

  const totals = inventoryTotals([row, { ...row, id: "2", onHand: 0, unitCost: 2 }]);
  assert.equal(totals.stockValue, 180);
  assert.equal(totals.reorderCount, 1);
  assert.equal(totals.outCount, 1);
  assert.equal(totals.units, 40);
});

test("splitList handles lines, bullets and arrays", () => {
  assert.deepEqual(splitList("one\ntwo; • three\n- four"), ["one", "two", "three", "four"]);
  assert.deepEqual(splitList([" a ", ""]), ["a"]);
});

test("product description generator uses name, features, specs and tone", () => {
  const result = generateProductDescription({
    name: "Ceramic Mug",
    brand: "Northwind",
    category: "coffee mug",
    audience: "home baristas",
    features: "Dishwasher safe\nHolds 400 ml",
    specs: "Material: ceramic\nWeight: 300 g",
    keywords: "coffee mug, ceramic cup",
    tone: "friendly",
  });
  assert.equal(result.title, "Northwind Ceramic Mug");
  assert.match(result.description, /Northwind/);
  assert.match(result.description, /home baristas/);
  assert.match(result.description, /dishwasher safe/);
  assert.match(result.description, /Specifications: Material: ceramic; Weight: 300 g\./);
  assert.match(result.description, /coffee mug and ceramic cup/);
  assert.deepEqual(result.bullets, ["Dishwasher safe.", "Holds 400 ml."]);
  assert.equal(generateProductDescription({ name: "" }).description, "");
});

test("Amazon listing generator keeps limits and removes title words from search terms", () => {
  const result = generateAmazonListing({
    name: "Insulated Water Bottle",
    brand: "Northwind",
    audience: "commuters",
    features: "Keeps drinks cold for 24 hours\nLeak-proof lid\nBPA-free steel",
    specs: "Capacity: 750 ml",
    keywords: "insulated bottle, gym flask, leak proof bottle, gym flask",
  });
  assert.ok(result.title.length <= 200);
  assert.match(result.title, /Northwind - Insulated Water Bottle/);
  assert.equal(result.bullets.length, 5);
  assert.ok(result.bullets.every((bullet) => bullet.length <= 250));
  assert.match(result.description, /Capacity: 750 ml/);
  assert.ok(result.searchTerms.length <= 250);
  assert.match(result.searchTerms, /gym flask/);
  assert.equal((result.searchTerms.match(/gym flask/g) ?? []).length, 1);
  assert.equal(result.searchTerms.includes("leak"), false);
  assert.equal(generateAmazonListing({ name: "" }).title, "");
});

test("CSV parser handles quotes, delimiters and BOM", () => {
  assert.equal(detectDelimiter("a;b;c\n1;2;3"), ";");
  assert.equal(detectDelimiter("a\tb\n1\t2"), "\t");
  const rows = parseDelimited('\uFEFFname,desc\r\nMug,"A "great" mug, 400 ml"\r\nCup,"Line one\nLine two"');
  assert.deepEqual(rows, [
    ["name", "desc"],
    ["Mug", 'A "great" mug, 400 ml'],
    ["Cup", "Line one\nLine two"],
  ]);
  const table = parseTable("Name,Price\nMug,12.5\nBottle,9");
  assert.deepEqual(table.headers, ["Name", "Price"]);
  assert.deepEqual(table.rows, [["Mug", "12.5"], ["Bottle", "9"]]);
  assert.deepEqual(tableFromMatrix([["A", "B"], ["1"], ["", ""]]), {
    headers: ["A", "B"],
    rows: [["1", ""]],
  });
});

test("auto mapping recognises supplier headings", () => {
  const mapping = autoMapColumns(["Product Name", "Item Code", "Retail Price", "Qty", "Brand", "Image URL"]);
  assert.equal(mapping.title, 0);
  assert.equal(mapping.sku, 1);
  assert.equal(mapping.price, 2);
  assert.equal(mapping.quantity, 3);
  assert.equal(mapping.vendor, 4);
  assert.equal(mapping.image, 5);
});

test("Shopify CSV has the full header, escaped HTML and unique handles", () => {
  const table = parseTable(
    "Product Name,SKU,Price,Stock,Description,Weight (g),Image URL\n" +
      "Ceramic Mug <Large>,MUG-1,14.99,25,\"Handmade mug\nGift ready\",350,https://example.com/mug.jpg\n" +
      "Ceramic Mug <Large>,MUG-2,19.5,3,Second variant,0,\n" +
      ",ORPHAN-1,5,1,Only SKU,0,\n"
  );
  const mapping = autoMapColumns(table.headers);
  mapping.compareAt = -1;
  const csv = buildShopifyCsv(table, mapping, { status: "active" });
  const lines = csv.split("\n");
  assert.match(lines[0], /^Handle,Title,Body \(HTML\)/);
  assert.match(lines[0], /,Status$/);
  const header = parseDelimited(lines[0])[0];
  assert.equal(header.length, 47);
  assert.equal(parseDelimited(csv).length >= 3, true);
  assert.match(csv, /ceramic-mug-large/);
  assert.match(csv, /ceramic-mug-large-2/);
  assert.match(csv, /Ceramic Mug <Large>/);
  assert.match(csv, /<p>Handmade mug<\/p>/);
  const htmlTable = parseTable('Name,Description\nMug,"<b>Bold</b> & bright"');
  assert.match(buildShopifyCsv(htmlTable, autoMapColumns(htmlTable.headers)), /&lt;b&gt;Bold&lt;\/b&gt; &amp; bright/);
  assert.match(csv, /,350,shopify,25,/);
  assert.match(csv, /,TRUE,TRUE,,,https:\/\/example\.com\/mug\.jpg,1,/);
  assert.match(csv, /ORPHAN-1/);

  const draft = buildShopifyCsv(table, mapping, { status: "draft" });
  assert.match(draft, /,FALSE,/);
  assert.match(draft, /,draft$/m);
});

test("Shopify CSV skips rows without title mapping and escapes cells", () => {
  const table = parseTable("Name,Price\nMug,10");
  assert.equal(buildShopifyCsv(table, {}).split("\n").length, 1);
  assert.equal(csvRow(["a,b", 'c"d', "plain"]), '"a,b","c""d",plain');
  assert.equal(slugifyHandle("Café & Co. — Mug!"), "cafe-and-co-mug");
});
