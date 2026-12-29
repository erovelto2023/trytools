import test from "node:test";
import assert from "node:assert/strict";
import { call, withPurchaseFixture } from "./helpers/licensing-order.mjs";

/*
 * Integration test for the license side of order refunds and access changes.
 * It needs the dev server and MongoDB to be running; see tests/helpers/licensing-order.mjs.
 */

test("full refund revokes the purchase license and restore access makes it active again", async (t) => {
  await withPurchaseFixture(t, async ({ db, fixture }) => {
    const orderAction = (orderId, action) =>
      call("POST", `/api/admin/marketplace/orders/${orderId}`, {
        cookie: fixture.adminCookie,
        body: { action },
      });
    const publicCall = (pathName, body) =>
      call("POST", `/api/licensing/v1/${pathName}`, {
        headers: { "X-App-Key": fixture.appKey },
        body,
      });

    /* ---------- Full refund revokes the purchase license ---------- */
    const refunded = await fixture.buy();
    if (refunded.testPaymentsDisabled) {
      return "Test payments are disabled on this server. Set MARKETPLACE_TEST_PAYMENTS=1 and run the test again.";
    }
    const refundOrderId = String(refunded.order._id);
    assert.equal(refunded.order.paymentStatus, "paid");
    assert.equal(refunded.license.source, "purchase");
    assert.equal(refunded.license.status, "active");

    const device = "refund-test-device-1";
    const activate = await publicCall("activate", {
      licenseKey: refunded.license.key,
      deviceId: device,
      deviceName: "Refund PC",
    });
    assert.equal(activate.status, 200, `activate failed: ${JSON.stringify(activate.data)}`);

    const refund = await orderAction(refundOrderId, "refund");
    assert.equal(refund.status, 200, `refund failed: ${JSON.stringify(refund.data)}`);
    assert.equal(refund.data.order.paymentStatus, "refunded");
    assert.equal(refund.data.order.orderStatus, "refunded");
    assert.equal(refund.data.order.fulfillmentStatus, "revoked");
    assert.equal(refund.data.order.refundedCents, refunded.order.totalCents);

    const revoked = await db.collection("licenses").findOne({ _id: refunded.license._id });
    assert.equal(revoked.status, "revoked", "the full refund revokes the purchase license");
    assert.ok(revoked.revokedAt instanceof Date, "revokedAt is set on the license");
    const validateAfterRefund = await publicCall("validate", { licenseKey: revoked.key, deviceId: device });
    assert.equal(validateAfterRefund.status, 403);
    assert.equal(validateAfterRefund.data.code, "license_revoked");

    /* ---------- Restore access on the refunded order ---------- */
    const restore = await orderAction(refundOrderId, "restore");
    assert.equal(restore.status, 200, `restore failed: ${JSON.stringify(restore.data)}`);
    assert.equal(restore.data.order.fulfillmentStatus, "fulfilled");
    assert.equal(restore.data.order.paymentStatus, "refunded", "the order stays marked as refunded");
    assert.equal(restore.data.order.orderStatus, "refunded");

    const activeAgain = await db.collection("licenses").findOne({ _id: refunded.license._id });
    assert.equal(activeAgain.status, "active", "restoring order access makes the purchase license active again");
    assert.equal(activeAgain.revokedAt, null);
    assert.equal(activeAgain.source, "purchase");
    const validateRestored = await publicCall("validate", { licenseKey: activeAgain.key, deviceId: device });
    assert.equal(validateRestored.status, 200, `validate failed: ${JSON.stringify(validateRestored.data)}`);
    assert.equal(validateRestored.data.valid, true);

    /* Restoring access must not issue a second key for the same order. */
    const licenseCount = await db.collection("licenses").countDocuments({ appId: fixture.created.appId });
    assert.equal(licenseCount, 1, "one license per paid order, also after refund and restore");
    return "";
  });
});
