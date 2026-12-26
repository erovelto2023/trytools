import test from "node:test";
import assert from "node:assert/strict";
import {
  slugify,
  uniqueSlug,
  parseList,
  parsePriceToCents,
  effectivePriceCents,
  discountPercent,
  couponDiscountCents,
  calculateTotals,
  sanitizeHtml,
  htmlToText,
  safeHref,
  safeImageSrc,
  escapeHtml,
  levenshtein,
  fuzzyMatches,
  parseCatalogFilters,
  catalogUrl,
  parseCsv,
  toCsv,
  createSalesSection,
  defaultSalesSections,
  sanitizeSalesSections,
  formatBytes,
  formatMoney,
  isProductType,
  isProductStatus,
  parseDateTimeInput,
  makeOrderNumber,
  productTypeLabel,
  orderStatusLabel,
  paymentProviderLabel,
} from "../src/lib/marketplace/core.ts";
import { buildScaleCheckoutUrl, parseScaleCode } from "../src/lib/marketplace/scale-code.ts";
import { findEmail, payloadScalars } from "../src/lib/webhooks.ts";

test("slugify makes URL-safe slugs", () => {
  assert.equal(slugify("Digital Business Blueprint"), "digital-business-blueprint");
  assert.equal(slugify("Café & Crème!"), "cafe-and-creme");
  assert.equal(slugify("---Hello   World---"), "hello-world");
  assert.equal(slugify("<script>"), "script");
  assert.ok(slugify("x".repeat(200)).length <= 80);
});

test("uniqueSlug adds a numeric suffix when taken", () => {
  assert.equal(uniqueSlug("Planner", []), "planner");
  assert.equal(uniqueSlug("Planner", ["planner"]), "planner-2");
  assert.equal(uniqueSlug("Planner", ["planner", "planner-2"]), "planner-3");
  assert.equal(uniqueSlug("!!!", []), "item");
});

test("parseList splits, trims and removes duplicates", () => {
  assert.deepEqual(parseList("AI, prompts\n ai , , Design"), ["AI", "prompts", "Design"]);
  assert.equal(parseList("a,b,c,d", 2).length, 2);
});

test("parsePriceToCents accepts only clean non-negative prices", () => {
  assert.equal(parsePriceToCents("27"), 2700);
  assert.equal(parsePriceToCents("27.5"), 2750);
  assert.equal(parsePriceToCents("$1,299.99"), 129999);
  assert.equal(parsePriceToCents("0"), 0);
  assert.equal(parsePriceToCents(""), null);
  assert.equal(parsePriceToCents("-5"), null);
  assert.equal(parsePriceToCents("12.345"), null);
  assert.equal(parsePriceToCents("abc"), null);
  assert.equal(parsePriceToCents("1e5"), null);
});

test("effective price and discount percent", () => {
  assert.equal(effectivePriceCents(5000, null), 5000);
  assert.equal(effectivePriceCents(5000, 3900), 3900);
  assert.equal(effectivePriceCents(5000, 6000), 5000, "a sale price above regular price is ignored");
  assert.equal(effectivePriceCents(5000, 0), 0);
  assert.equal(discountPercent(5000, 3900), 22);
  assert.equal(discountPercent(5000, 5000), 0);
  assert.equal(discountPercent(0, 0), 0);
});

const baseRule = { type: "percent", value: 20, appliesTo: "all", productIds: [], categoryIds: [], minOrderCents: 0 };
const lineA = { productId: "p1", categoryIds: ["c1"], unitPriceCents: 5000, quantity: 1 };
const lineB = { productId: "p2", categoryIds: ["c2"], unitPriceCents: 2000, quantity: 1 };

test("coupon: percent and fixed over the whole order", () => {
  assert.equal(couponDiscountCents(baseRule, [lineA, lineB], 7000), 1400);
  assert.equal(couponDiscountCents({ ...baseRule, type: "fixed", value: 1500 }, [lineA, lineB], 7000), 1500);
  assert.equal(couponDiscountCents({ ...baseRule, type: "fixed", value: 99999 }, [lineA, lineB], 7000), 7000, "never exceeds subtotal");
  assert.equal(couponDiscountCents({ ...baseRule, value: 250 }, [lineA], 5000), 5000, "percent above 100 is clamped");
});

test("coupon: minimum order and scoping", () => {
  assert.equal(couponDiscountCents({ ...baseRule, minOrderCents: 8000 }, [lineA, lineB], 7000), 0);
  assert.equal(couponDiscountCents({ ...baseRule, appliesTo: "products", productIds: ["p2"] }, [lineA, lineB], 7000), 400);
  assert.equal(couponDiscountCents({ ...baseRule, appliesTo: "products", productIds: ["nope"] }, [lineA, lineB], 7000), 0);
  assert.equal(couponDiscountCents({ ...baseRule, appliesTo: "categories", categoryIds: ["c1"] }, [lineA, lineB], 7000), 1000);
  assert.equal(couponDiscountCents(baseRule, [], 0), 0);
});

test("calculateTotals with discount and tax", () => {
  assert.deepEqual(calculateTotals({ lines: [lineA, lineB] }), { subtotalCents: 7000, discountCents: 0, taxCents: 0, totalCents: 7000 });
  assert.deepEqual(calculateTotals({ lines: [lineA, lineB], discountCents: 1000, taxEnabled: true, taxRatePercent: 10 }), {
    subtotalCents: 7000,
    discountCents: 1000,
    taxCents: 600,
    totalCents: 6600,
  });
  assert.equal(calculateTotals({ lines: [lineA], discountCents: 99999 }).totalCents, 0, "discount stops at subtotal");
  assert.equal(calculateTotals({ lines: [lineA], taxRatePercent: 10, taxEnabled: false }).taxCents, 0);
  assert.equal(calculateTotals({ lines: [{ ...lineA, quantity: 3 }] }).subtotalCents, 15000);
});

test("sanitizeHtml removes scripts and dangerous attributes", () => {
  assert.equal(sanitizeHtml("<script>alert(1)</script>"), "");
  assert.equal(sanitizeHtml("<p>Hello</p>"), "<p>Hello</p>");
  assert.equal(sanitizeHtml('<p onclick="alert(1)">Hi</p>'), "<p>Hi</p>");
  assert.equal(sanitizeHtml('<a href="javascript:alert(1)">x</a>'), "<a>x</a>");
  assert.equal(sanitizeHtml('<a href="JaVaScRiPt:alert(1)">x</a>'), "<a>x</a>");
  assert.equal(sanitizeHtml('<a href="&#106;avascript:alert(1)">x</a>'), "<a>x</a>");
  assert.equal(sanitizeHtml('<a href="java\tscript:alert(1)">x</a>'), "<a>x</a>");
  const good = sanitizeHtml('<a href="https://example.com/a?b=1" target="_blank">Go</a>');
  assert.ok(good.includes('href="https://example.com/a?b=1"'));
  assert.ok(good.includes('rel="noopener noreferrer nofollow"'));
  assert.ok(!good.includes("target="));
  assert.equal(sanitizeHtml('<img src="/x.png" onerror="alert(1)">'), '<img src="/x.png">');
  assert.equal(sanitizeHtml("<img src=x onerror=alert(1)>"), "<img>");
  assert.equal(sanitizeHtml("<iframe src=\"https://evil.test\"></iframe>"), "");
  assert.equal(sanitizeHtml("<svg onload=alert(1)></svg>"), "");
  assert.equal(sanitizeHtml("<!-- hidden --><p>ok</p>"), "<p>ok</p>");
  assert.equal(sanitizeHtml("<p>5 < 6 & 7 > 2</p>"), "<p>5 &lt; 6 &amp; 7 &gt; 2</p>");
  assert.equal(sanitizeHtml("<form action=\"x\"><input name=\"a\"></form>"), "");
  assert.ok(sanitizeHtml('<a href="/marketplace/product/x">x</a>').includes('href="/marketplace/product/x"'));
  assert.equal(sanitizeHtml('<a href="//evil.test">x</a>'), "<a>x</a>", "protocol-relative links are rejected");
});

test("safeHref and safeImageSrc allow only expected targets", () => {
  assert.equal(safeHref("https://trytools.cloud/x"), "https://trytools.cloud/x");
  assert.equal(safeHref("mailto:a@b.co"), "mailto:a@b.co");
  assert.equal(safeHref("/marketplace"), "/marketplace");
  assert.equal(safeHref("#faq"), "#faq");
  assert.equal(safeHref("javascript:alert(1)"), "");
  assert.equal(safeHref("data:text/html,<script>"), "");
  assert.equal(safeHref("//evil.test"), "");
  assert.equal(safeImageSrc("https://cdn.test/a.png"), "https://cdn.test/a.png");
  assert.equal(safeImageSrc("/uploads/a.png"), "/uploads/a.png");
  assert.equal(safeImageSrc("data:image/svg+xml,<svg>"), "");
  assert.equal(safeImageSrc("javascript:x"), "");
  assert.equal(escapeHtml("<a>&\"'"), "&lt;a&gt;&amp;&quot;&#39;");
});

test("htmlToText removes tags and decodes entities", () => {
  assert.equal(htmlToText("<p>Hello <strong>world</strong> &amp; more</p>"), "Hello world & more");
  assert.equal(htmlToText("<ul><li>One</li><li>Two</li></ul>"), "One Two");
});

test("levenshtein and fuzzyMatches are typo tolerant", () => {
  assert.equal(levenshtein("kitten", "sitting"), 3);
  assert.equal(levenshtein("abc", "abc"), 0);
  assert.ok(fuzzyMatches("markting", "Digital Marketing Kit"));
  assert.ok(fuzzyMatches("busines plan", "Business Planner Pro"));
  assert.equal(fuzzyMatches("zzqqxx", "Business Planner"), false);
  assert.equal(fuzzyMatches("", "anything"), false);
  assert.equal(fuzzyMatches("course", ""), false);
});

test("parseCatalogFilters drops invalid input", () => {
  const filters = parseCatalogFilters({ q: "  planner  ", category: "Templates & Docs", type: "ebook", price: "10-25", rating: "4", sort: "price-asc", page: "3", flag: "new", feature: "lifetime" });
  assert.equal(filters.q, "planner");
  assert.equal(filters.category, "templates-and-docs");
  assert.equal(filters.type, "ebook");
  assert.equal(filters.price, "10-25");
  assert.equal(filters.rating, "4");
  assert.equal(filters.sort, "price-asc");
  assert.equal(filters.page, 3);
  assert.equal(filters.flag, "new");
  assert.equal(filters.feature, "lifetime");

  const bad = parseCatalogFilters({ type: "virus", price: "0", rating: "9", sort: "hack", page: "-4", flag: "x", feature: "y" });
  assert.equal(bad.type, "");
  assert.equal(bad.price, "");
  assert.equal(bad.rating, "");
  assert.equal(bad.sort, "relevance");
  assert.equal(bad.page, 1);
  assert.equal(bad.flag, "");
  assert.equal(bad.feature, "");
});

test("catalogUrl omits defaults and encodes values", () => {
  assert.equal(catalogUrl("/marketplace/all", {}), "/marketplace/all");
  assert.equal(catalogUrl("/marketplace/all", { sort: "relevance", page: 1 }), "/marketplace/all");
  assert.equal(catalogUrl("/marketplace/all", { q: "ai tools", sort: "newest", page: 2 }), "/marketplace/all?q=ai+tools&sort=newest&page=2");
});

test("parseCsv and toCsv handle quotes, commas and newlines", () => {
  const rows = parseCsv('\uFEFFtitle,price\r\n"Hello, world","27.50"\r\n"Say ""hi""",free\n');
  assert.deepEqual(rows, [
    ["title", "price"],
    ["Hello, world", "27.50"],
    ['Say "hi"', "free"],
  ]);
  const csv = toCsv(["title", "note"], [{ title: "A, B", note: 'say "hi"' }, { title: "plain", note: "" }]);
  assert.equal(csv, 'title,note\n"A, B","say ""hi"""\nplain,');
  assert.deepEqual(parseCsv(csv), [
    ["title", "note"],
    ["A, B", 'say "hi"'],
    ["plain", ""],
  ]);
  assert.equal(csvCellSafe("=cmd"), "=cmd");
});

function csvCellSafe(value) {
  return parseCsv(toCsv(["h"], [{ h: value }]))[1][0];
}

test("sales sections: create, defaults and sanitize", () => {
  const hero = createSalesSection("hero");
  assert.equal(hero.type, "hero");
  assert.ok(hero.id.length >= 6);
  assert.equal(hero.ctaLabel, "Buy now");
  assert.ok(createSalesSection("faq").items.length > 0);
  assert.equal(createSalesSection("bogus").type, "bogus");

  const defaults = defaultSalesSections({
    title: "My Ebook",
    shortDescription: "Short",
    description: "<p>Full</p>",
    image: "/a.png",
    gallery: ["/a.png", "/b.png", "/c.png"],
    typeLabel: "Ebook",
  });
  assert.deepEqual(defaults.map((s) => s.type), ["hero", "intro", "previews", "included", "cta"]);
  assert.equal(defaults[0].heading, "My Ebook");
  assert.equal(defaults.find((s) => s.type === "previews").items.length, 3);

  const cleaned = sanitizeSalesSections([
    { type: "intro", heading: "Hi", body: '<p>ok</p><script>alert(1)</script>', image: "javascript:alert(1)", videoUrl: "javascript:x", ctaUrl: "javascript:alert(1)" },
    { type: "hero", body: "", image: "https://cdn.test/a.png", videoUrl: "https://video.test/v.mp4", ctaUrl: "https://shop.test/buy" },
    { type: "not-a-section" },
    null,
    "text",
    { type: "faq", items: Array.from({ length: 50 }, (_, i) => ({ title: `Q${i}`, text: "<b>A</b>" })) },
  ]);
  assert.equal(cleaned.length, 3);
  assert.equal(cleaned[0].body, "<p>ok</p>");
  assert.equal(cleaned[0].image, "");
  assert.equal(cleaned[0].videoUrl, "");
  assert.equal(cleaned[0].ctaUrl, "");
  assert.equal(cleaned[1].image, "https://cdn.test/a.png");
  assert.equal(cleaned[1].videoUrl, "https://video.test/v.mp4");
  assert.equal(cleaned[1].ctaUrl, "https://shop.test/buy");
  assert.equal(cleaned[2].items.length, 30);
  assert.deepEqual(sanitizeSalesSections("nope"), []);
});

test("formatBytes and formatMoney", () => {
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(900), "900 B");
  assert.equal(formatBytes(2048), "2.0 KB");
  assert.equal(formatBytes(500 * 1024), "500 KB");
  assert.equal(formatBytes(1536 * 1024), "1.5 MB");
  assert.equal(formatBytes(2 * 1024 * 1024 * 1024), "2.00 GB");
  assert.equal(formatMoney(2700, "USD"), "$27.00");
  assert.equal(formatMoney(123456, "EUR"), "€1,234.56");
  assert.equal(formatMoney(100, "bad"), "$1.00");
});

test("type guards, labels and helpers", () => {
  assert.equal(isProductType("ebook"), true);
  assert.equal(isProductType("virus"), false);
  assert.equal(isProductStatus("scheduled"), true);
  assert.equal(isProductStatus("live"), false);
  assert.equal(productTypeLabel("template"), "Template");
  assert.equal(productTypeLabel("???"), "Digital product");
  assert.equal(orderStatusLabel("awaiting_payment"), "Awaiting payment");
  assert.equal(orderStatusLabel("custom"), "custom");
  assert.equal(paymentProviderLabel("scale"), "ScalePay");
  assert.equal(paymentProviderLabel("stripe"), "Stripe");
  assert.equal(paymentProviderLabel("other"), "other");
  assert.equal(parseDateTimeInput("2026-01-02T03:04:00Z"), "2026-01-02T03:04:00.000Z");
  assert.equal(parseDateTimeInput("not a date"), "");
  assert.equal(parseDateTimeInput(""), "");
  assert.match(makeOrderNumber(new Date("2026-05-01T00:00:00Z")), /^TT-2026-[A-HJ-NP-Z2-9]{6}$/);
});

const SCALE_LINK = "https://scalepay.gg/checkout/a725cf45-c573-4d36-966f-dfa244d44840?flowId=fa71702a-517e-411b-9d1c-eba08ea29c25&cardId=70be19b3-0756-4487-bb63-00b6df4c4d96";
const SCALE_EMBED = `<div data-scalegg-checkout data-campaign="a725cf45-c573-4d36-966f-dfa244d44840" data-flow="fa71702a-517e-411b-9d1c-eba08ea29c25" data-card="70be19b3-0756-4487-bb63-00b6df4c4d96"></div>\n<script async src="https://scalepay.gg/embed/checkout.js"></script>`;
const SCALE_IFRAME = `<iframe src="https://scalepay.gg/checkout/a725cf45-c573-4d36-966f-dfa244d44840?flowId=fa71702a-517e-411b-9d1c-eba08ea29c25&amp;cardId=70be19b3-0756-4487-bb63-00b6df4c4d96&amp;embed=true" title="Checkout" width="100%" height="900" frameborder="0"></iframe>`;

test("ScalePay checkout link is read into campaign, flow and card IDs", () => {
  const parsed = parseScaleCode(SCALE_LINK);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.code.campaignId, "a725cf45-c573-4d36-966f-dfa244d44840");
  assert.equal(parsed.code.flowId, "fa71702a-517e-411b-9d1c-eba08ea29c25");
  assert.equal(parsed.code.cardId, "70be19b3-0756-4487-bb63-00b6df4c4d96");
  assert.equal(parsed.code.checkoutUrl, SCALE_LINK);
  /* Extra options such as coupon=CODE are kept on a plain link. */
  const coupon = parseScaleCode(`${SCALE_LINK}&coupon=SAVE10`);
  assert.equal(coupon.ok && coupon.code.checkoutUrl, `${SCALE_LINK}&coupon=SAVE10`);
  assert.equal(coupon.ok && coupon.code.campaignId, "a725cf45-c573-4d36-966f-dfa244d44840");
});

test("ScalePay embed code and iframe code are read into the same IDs", () => {
  const embed = parseScaleCode(SCALE_EMBED);
  assert.equal(embed.ok, true);
  if (embed.ok) {
    assert.equal(embed.code.campaignId, "a725cf45-c573-4d36-966f-dfa244d44840");
    assert.equal(embed.code.flowId, "fa71702a-517e-411b-9d1c-eba08ea29c25");
    assert.equal(embed.code.cardId, "70be19b3-0756-4487-bb63-00b6df4c4d96");
    assert.equal(embed.code.checkoutUrl, SCALE_LINK);
  }
  const iframe = parseScaleCode(SCALE_IFRAME);
  assert.equal(iframe.ok, true);
  if (iframe.ok) {
    assert.equal(iframe.code.campaignId, "a725cf45-c573-4d36-966f-dfa244d44840");
    assert.equal(iframe.code.flowId, "fa71702a-517e-411b-9d1c-eba08ea29c25");
    assert.equal(iframe.code.cardId, "70be19b3-0756-4487-bb63-00b6df4c4d96");
    assert.equal(iframe.code.checkoutUrl, SCALE_LINK);
  }
  assert.equal(buildScaleCheckoutUrl("a725cf45-c573-4d36-966f-dfa244d44840", "fa71702a-517e-411b-9d1c-eba08ea29c25", "70be19b3-0756-4487-bb63-00b6df4c4d96"), SCALE_LINK);
});

test("ScalePay code parser rejects unrelated text", () => {
  assert.equal(parseScaleCode("").ok, false);
  assert.equal(parseScaleCode("hello world").ok, false);
  assert.equal(parseScaleCode("https://example.com/checkout/abc12345").ok, false);
  assert.equal(parseScaleCode("javascript:alert(1)").ok, false);
  assert.equal(parseScaleCode("http://scalepay.gg/checkout/a725cf45-c573-4d36-966f-dfa244d44840").ok, false);
  assert.equal(parseScaleCode("<div data-campaign=\"\"></div>").ok, false);
  assert.equal(parseScaleCode("<iframe></iframe>").ok, false);
});

test("payloadScalars collects IDs from any payload shape", () => {
  const envelope = {
    id: "evt_1",
    type: "scalepay.sale.completed",
    data: { sale: { id: "sale_9", product: { id: "prod-1" }, campaign_id: "camp-1" }, items: [{ offer_id: "off-1" }] },
  };
  const values = payloadScalars(envelope);
  for (const expected of ["evt_1", "sale_9", "prod-1", "camp-1", "off-1"]) assert.ok(values.includes(expected), expected);
  assert.equal(payloadScalars({ a: true, b: null, c: { d: "   " } }).length, 0);
  assert.equal(payloadScalars({ list: Array.from({ length: 300 }, (_, i) => `v${i}`) }, 50).length, 50);
});

test("findEmail prefers the buyer email in any payload shape", () => {
  assert.equal(findEmail({ customer: { email: "buyer@example.com" } }), "buyer@example.com");
  assert.equal(findEmail({ data: { sale: { customer: { email: "Deep@Example.com" } } } }), "Deep@Example.com");
  /* An affiliate email listed before the customer email must not win. */
  assert.equal(findEmail({ affiliate: { email: "aff@example.com" }, customer: { email: "buyer@example.com" } }), "buyer@example.com");
  assert.equal(findEmail({ affiliate_email: "aff@example.com", customer_email: "buyer@example.com" }), "buyer@example.com");
  assert.equal(findEmail({ email: "flat@example.com" }), "flat@example.com");
  assert.equal(findEmail({ customer: { email: "not-an-email" }, support_email: "support@example.com" }), "support@example.com");
  assert.equal(findEmail({ note: "support@example.com" }), "");
  assert.equal(findEmail({ customer: { name: "No Email" } }), "");
});
