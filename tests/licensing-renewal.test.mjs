import test from "node:test";
import assert from "node:assert/strict";
import { call, withPurchaseFixture } from "./helpers/licensing-order.mjs";

/*
 * Integration test for buying a license renewal.
 * It needs the dev server and MongoDB to be running; see tests/helpers/licensing-order.mjs.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

test("buying a renewal extends the license expiry and shows the new expiry in the receipt and account page", async (t) => {
  await withPurchaseFixture(t, async ({ db, fixture, created }) => {
    const purchase = await fixture.buy();
    if (purchase.testPaymentsDisabled) {
      return "Test payments are disabled on this server. Set MARKETPLACE_TEST_PAYMENTS=1 and run the test again.";
    }
    const license = purchase.license;
    const licenseId = String(license._id);
    const originalExpiry = new Date(license.expiresAt).getTime();
    assert.ok(originalExpiry > Date.now() + 29 * DAY_MS, "the purchase key expires in about 30 days");

    const renew = async () => {
      const res = await call("POST", `/api/account/licenses/${licenseId}/renew`, {
        cookie: fixture.buyer.cookie,
        body: { provider: "test" },
      });
      assert.equal(res.status, 200, `renew failed: ${JSON.stringify(res.data)}`);
      assert.equal(res.data.ok, true);
      assert.equal(res.data.paid, true);
      created.orderNumbers.push(res.data.orderNumber);
      return res.data;
    };

    /* First renewal adds 30 days to the current expiry. */
    const first = await renew();
    const expectedFirst = originalExpiry + 30 * DAY_MS;
    assert.ok(Math.abs(new Date(first.expiresAt).getTime() - expectedFirst) < 5000, "first renewal extends from the current expiry");
    const afterFirst = await db.collection("licenses").findOne({ _id: license._id });
    assert.equal(new Date(afterFirst.expiresAt).getTime(), new Date(first.expiresAt).getTime());
    assert.equal(afterFirst.status, "active");
    assert.equal(afterFirst.source, "purchase");

    const orderDoc = await db.collection("marketplaceorders").findOne({ orderNumber: first.orderNumber });
    assert.ok(orderDoc, "the renewal order was saved");
    assert.equal(orderDoc.paymentStatus, "paid");
    assert.equal(orderDoc.fulfillmentStatus, "fulfilled");
    assert.equal(orderDoc.renewal.licenseId, licenseId);
    assert.equal(orderDoc.renewal.appId, fixture.created.appId);
    assert.equal(orderDoc.renewal.appName, fixture.appName);
    assert.equal(orderDoc.renewal.days, 30);
    assert.equal(new Date(orderDoc.renewal.previousExpiresAt).getTime(), originalExpiry);
    assert.equal(new Date(orderDoc.renewal.newExpiresAt).getTime(), new Date(first.expiresAt).getTime());
    assert.equal(orderDoc.items.length, 1);
    assert.equal(orderDoc.items[0].productType, "renewal");
    assert.ok(String(orderDoc.items[0].title).includes("License renewal"));

    /* A renewal must not issue a new key. */
    assert.equal(await db.collection("licenses").countDocuments({ appId: fixture.created.appId }), 1);

    /* The receipt email shows the new expiry. */
    const newExpiryDate = new Date(first.expiresAt).toISOString().slice(0, 10);
    const receipt = await db.collection("marketplaceemaillogs").findOne({
      orderId: String(orderDoc._id),
      kind: "receipt",
    });
    assert.ok(receipt, "a receipt email log entry was written for the renewal");
    assert.equal(receipt.to, fixture.created.buyerEmail);
    assert.ok(receipt.text.includes("License renewal:"), "the receipt has a license renewal section");
    assert.ok(receipt.text.includes(`- ${fixture.appName}: extended by 30 days.`), "the receipt lists the app and the extension");
    assert.ok(receipt.text.includes(`New expiry: ${newExpiryDate}`), "the receipt shows the new expiry date");
    assert.ok(receipt.text.includes("/account/licenses"), "the receipt links to the licenses page");

    /* The account licenses page shows the new expiry date. */
    const baseUrl = (process.env.LICENSE_TEST_BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
    const pageRes = await fetch(`${baseUrl}/account/licenses`, { headers: { Cookie: fixture.buyer.cookie } });
    assert.equal(pageRes.status, 200);
    const html = await pageRes.text();
    const newLocaleDate = new Date(first.expiresAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    assert.ok(html.includes(newExpiryDate) || html.includes(newLocaleDate), "the account licenses page shows the new expiry date");
    const oldLocaleDate = new Date(originalExpiry).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    if (oldLocaleDate !== newLocaleDate) {
      assert.ok(!html.includes(oldLocaleDate), "the account licenses page no longer shows the old expiry date");
    }

    /* A second renewal stacks on the new expiry. */
    const second = await renew();
    assert.ok(
      Math.abs(new Date(second.expiresAt).getTime() - (expectedFirst + 30 * DAY_MS)) < 5000,
      "second renewal extends from the new expiry"
    );
    const afterSecond = await db.collection("licenses").findOne({ _id: license._id });
    assert.equal(new Date(afterSecond.expiresAt).getTime(), new Date(second.expiresAt).getTime());

    /* An expired key renews from today. */
    await db.collection("licenses").updateOne({ _id: license._id }, { $set: { expiresAt: new Date(Date.now() - 5 * DAY_MS) } });
    const expiredRenewal = await renew();
    assert.ok(
      Math.abs(new Date(expiredRenewal.expiresAt).getTime() - (Date.now() + 30 * DAY_MS)) < 10000,
      "an expired key renews from today"
    );

    /* A revoked key cannot be renewed. */
    await db.collection("licenses").updateOne({ _id: license._id }, { $set: { status: "revoked", revokedAt: new Date() } });
    const refused = await call("POST", `/api/account/licenses/${licenseId}/renew`, {
      cookie: fixture.buyer.cookie,
      body: { provider: "test" },
    });
    assert.equal(refused.status, 400);
    assert.match(String(refused.data?.error || ""), /revoked/i);
    return "";
  });
});
