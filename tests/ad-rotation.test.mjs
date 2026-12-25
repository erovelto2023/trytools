/**
 * Checks for sponsored offer rotation helpers and the landing-page card script.
 * Runs from the TypeScript source with `npm run test:ad-rotation`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  AD_ROTATION_KEY_PREFIX,
  adRotationKey,
  nextAdIndex,
  parseLastShownIndex,
} from "../src/lib/ad-rotation.ts";
import { renderAffiliateCard } from "../src/lib/page-render.ts";

test("each ad slot has its own browser storage key", () => {
  assert.equal(AD_ROTATION_KEY_PREFIX, "trytools-ad-rotation-");
  assert.equal(adRotationKey("floating"), "trytools-ad-rotation-floating");
  assert.equal(adRotationKey("inline"), "trytools-ad-rotation-inline");
});

test("saved positions are read only when they are whole numbers", () => {
  assert.equal(parseLastShownIndex(null), null);
  assert.equal(parseLastShownIndex(undefined), null);
  assert.equal(parseLastShownIndex(""), null);
  assert.equal(parseLastShownIndex("2"), 2);
  assert.equal(parseLastShownIndex(" 4 "), 4);
  assert.equal(parseLastShownIndex("-1"), -1);
  assert.equal(parseLastShownIndex("1.5"), null);
  assert.equal(parseLastShownIndex("abc"), null);
});

test("the first load starts at the first offer and each later load moves one step", () => {
  assert.equal(nextAdIndex(null, 3), 0);
  assert.equal(nextAdIndex(0, 3), 1);
  assert.equal(nextAdIndex(1, 3), 2);
  assert.equal(nextAdIndex(2, 3), 0);
  assert.equal(nextAdIndex(7, 3), 2);
  assert.equal(nextAdIndex(0, 1), 0);
  assert.equal(nextAdIndex(null, 0), 0);
  assert.equal(nextAdIndex(1, 0), 0);
  assert.equal(nextAdIndex(1, -2), 0);
});

const offer = {
  id: "64b7f0c2a1b2c3d4e5f60718",
  name: "First",
  description: "One",
  imageUrl: "",
  ctaText: "Try",
};
const second = { ...offer, id: "64b7f0c2a1b2c3d4e5f60719", name: "Second" };

test("the landing page card rotates to the next offer on each load", () => {
  const html = renderAffiliateCard([offer, second]);
  assert.match(html, /trytools-ad-rotation-floating/);
  assert.match(html, /localStorage\.getItem\(key\)/);
  assert.match(html, /localStorage\.setItem\(key,String\(i\)\)/);
  assert.match(html, /data-tt-next/);
});
