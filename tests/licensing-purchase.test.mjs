import test from "node:test";
import assert from "node:assert/strict";
import { withPurchaseFixture } from "./helpers/licensing-order.mjs";

/*
 * Integration test for the paid purchase-to-key flow.
 * It needs the dev server and MongoDB to be running. Start the server with
 * `npm run dev` (test payments are on by default outside production), then run
 * `npm run test:licensing-purchase`.
 */

test("paid order with test payment issues a purchase license and shows the key in the receipt email", async (t) => {
  await withPurchaseFixture(t, async ({ db, fixture }) => {
    const purchase = await fixture.buy();
    if (purchase.testPaymentsDisabled) {
      return "Test payments are disabled on this server. Set MARKETPLACE_TEST_PAYMENTS=1 and run the test again.";
    }
    const { order, license } = purchase;

    assert.equal(order.paymentStatus, "paid");
    assert.equal(order.provider, "test");
    assert.equal(order.totalCents, 2500);
    assert.equal(order.fulfillmentStatus, "fulfilled");

    /* The linked license app must get a key with source "purchase". */
    assert.equal(license.source, "purchase");
    assert.equal(license.appId, fixture.created.appId);
    assert.equal(license.orderId, String(order._id));
    assert.equal(license.orderNumber, order.orderNumber);
    assert.equal(license.buyerUserId, fixture.buyer.id);
    assert.equal(license.customerEmail, fixture.created.buyerEmail);
    assert.equal(license.plan, "Standard");
    assert.ok(license.key.startsWith(`${fixture.prefix}-`), `key ${license.key} uses the app prefix`);
    assert.ok(license.expiresAt instanceof Date && license.expiresAt.getTime() > Date.now(), "expiry follows the product access days");

    /* The receipt email log must contain the new license key. */
    const emailLog = await db.collection("marketplaceemaillogs").findOne({
      orderId: String(order._id),
      kind: "receipt",
    });
    assert.ok(emailLog, "a receipt email log entry was written");
    assert.equal(emailLog.to, fixture.created.buyerEmail);
    assert.ok(emailLog.text.includes("License keys:"), "the receipt has a license keys section");
    assert.ok(emailLog.text.includes(`- ${fixture.appName}: ${license.key}`), "the receipt lists the app and its license key");
    assert.ok(emailLog.text.includes("/account/licenses"), "the receipt points to the licenses page");
    return "";
  });
});
