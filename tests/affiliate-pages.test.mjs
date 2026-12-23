/**
 * Checks for affiliate page types, old-record fallback and the landing-page card.
 * Runs from the TypeScript source with `npm run test:affiliates`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  AFFILIATE_PAGE_LABELS,
  AFFILIATE_PAGE_TYPES,
  affiliatePagesFor,
  isAffiliatePageType,
  legacyAffiliatePages,
  nextBannerIndex,
  sanitizeAffiliatePages,
} from "../src/lib/affiliate-pages.ts";
import { renderAffiliateBanner, renderAffiliateCard, renderPage } from "../src/lib/page-render.ts";
import { sanitizePage } from "../src/lib/pages.ts";

test("every requested page type is offered", () => {
  assert.deepEqual(
    [...AFFILIATE_PAGE_TYPES],
    ["home", "tools", "tool", "blog", "post", "landing", "games", "planner"]
  );
  for (const page of AFFILIATE_PAGE_TYPES) {
    assert.ok(AFFILIATE_PAGE_LABELS[page].length > 0);
    assert.equal(isAffiliatePageType(page), true);
  }
  assert.equal(isAffiliatePageType("checkout"), false);
  assert.equal(isAffiliatePageType(null), false);
});

test("page choices drop unknown values, duplicates and keep the standard order", () => {
  assert.deepEqual(sanitizeAffiliatePages(["planner", "home", "planner", "bogus"]), [
    "home",
    "planner",
  ]);
  assert.deepEqual(sanitizeAffiliatePages("home"), []);
  assert.deepEqual(sanitizeAffiliatePages(null), []);
  assert.deepEqual(sanitizeAffiliatePages([]), []);
});

test("old records show on every page type", () => {
  const all = [...AFFILIATE_PAGE_TYPES];
  assert.deepEqual(legacyAffiliatePages("floating"), all);
  assert.deepEqual(legacyAffiliatePages("both"), all);
  assert.deepEqual(legacyAffiliatePages("inline"), all);
  assert.deepEqual(legacyAffiliatePages(undefined), all);
});

test("saved page types win over the old placement", () => {
  const all = [...AFFILIATE_PAGE_TYPES];
  assert.deepEqual(affiliatePagesFor({ pages: [], placement: "both" }), []);
  assert.deepEqual(affiliatePagesFor({ pages: ["home", "blog"], placement: "inline" }), [
    "home",
    "blog",
  ]);
  assert.deepEqual(affiliatePagesFor({ placement: "both" }), all);
  assert.deepEqual(affiliatePagesFor({ placement: "inline" }), all);
});

const offer = {
  id: "64b7f0c2a1b2c3d4e5f60718",
  name: "PixelCrate <Pro>",
  description: "Compress images in one click.",
  imageUrl: "",
  ctaText: "Try it",
};

test("the landing page card is empty when there are no affiliates", () => {
  assert.equal(renderAffiliateCard([]), "");
  assert.equal(renderAffiliateCard(), "");
});

test("the landing page card links through /go and escapes text", () => {
  const html = renderAffiliateCard([offer]);
  assert.match(html, /href="\/go\/64b7f0c2a1b2c3d4e5f60718"/);
  assert.match(html, /PixelCrate &lt;Pro&gt;/);
  assert.match(html, /Compress images in one click\./);
  assert.match(html, /Try it/);
  assert.match(html, /rel="noopener noreferrer sponsored"/);
  assert.doesNotMatch(html, /<button[^>]*data-tt-next/);
  assert.doesNotMatch(html, /of \d/);
});

test("several offers get a next button and an image when set", () => {
  const html = renderAffiliateCard([
    offer,
    { ...offer, id: "64b7f0c2a1b2c3d4e5f60719", name: "Second", imageUrl: "https://example.com/a.png" },
  ]);
  assert.match(html, /data-tt-next/);
  assert.match(html, /of 2/);
  assert.match(html, /<img src="https:\/\/example\.com\/a\.png"/);
});

test("banners rotate in order and wrap around", () => {
  const holder = {};
  assert.equal(nextBannerIndex(3, holder), 0);
  assert.equal(nextBannerIndex(3, holder), 1);
  assert.equal(nextBannerIndex(3, holder), 2);
  assert.equal(nextBannerIndex(3, holder), 0);
  assert.equal(nextBannerIndex(0, holder), 0);
  assert.equal(nextBannerIndex(1, holder), 0);
  assert.equal(nextBannerIndex(1, holder), 0);
});

const banners = [
  { id: "64b7f0c2a1b2c3d4e5f60718", name: "First <banner>", bannerImageUrl: "https://example.com/a.jpg", ctaText: "Shop" },
  { id: "64b7f0c2a1b2c3d4e5f60719", name: "Second", bannerImageUrl: "https://example.com/b.jpg", ctaText: "Try" },
];

test("the banner shows the picked offer and links through /go", () => {
  assert.equal(renderAffiliateBanner([]), "");
  assert.equal(renderAffiliateBanner([{ ...banners[0], bannerImageUrl: "" }]), "");

  const first = renderAffiliateBanner(banners, 0);
  assert.match(first, /https:\/\/example\.com\/a\.jpg/);
  assert.match(first, /href="\/go\/64b7f0c2a1b2c3d4e5f60718"/);
  assert.match(first, /First &lt;banner&gt;/);
  assert.match(first, /rel="noopener noreferrer sponsored"/);
  assert.doesNotMatch(first, /example\.com\/b\.jpg/);

  const second = renderAffiliateBanner(banners, 1);
  assert.match(second, /https:\/\/example\.com\/b\.jpg/);
  assert.match(renderAffiliateBanner(banners, 2), /https:\/\/example\.com\/a\.jpg/);
});

test("renderPage adds the banner to builder pages and custom HTML pages", () => {
  const builder = sanitizePage({
    title: "Deal",
    slug: "deal",
    blocks: [{ type: "hero", headline: "Hello" }],
  });
  const withBanner = renderPage(builder, {
    siteUrl: "https://trytools.cloud",
    banners,
    bannerIndex: 1,
  });
  assert.match(withBanner, /aria-label="Sponsored banner"/);
  assert.match(withBanner, /https:\/\/example\.com\/b\.jpg/);
  assert.match(withBanner, /Sponsored/);
});

test("renderPage adds the card to builder pages and custom HTML pages", () => {
  const builder = sanitizePage({
    title: "Deal",
    slug: "deal",
    blocks: [{ type: "hero", headline: "Hello" }],
  });
  const withCard = renderPage(builder, { siteUrl: "https://trytools.cloud", affiliates: [offer] });
  assert.match(withCard, /id="tt-floating-offer"/);
  assert.match(withCard, /PixelCrate/);

  const withoutCard = renderPage(builder, { siteUrl: "https://trytools.cloud" });
  assert.doesNotMatch(withoutCard, /tt-floating-offer/);

  const htmlPage = sanitizePage({
    mode: "html",
    slug: "custom",
    html: "<!DOCTYPE html><html><head><title>x</title></head><body><p>Hi</p></body></html>",
  });
  const custom = renderPage(htmlPage, { affiliates: [offer] });
  assert.match(custom, /tt-floating-offer/);
  assert.ok(custom.indexOf("tt-floating-offer") < custom.lastIndexOf("</body>"));
});
