import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

/*
 * Shared setup for licensing + marketplace integration tests.
 * These tests need the dev server and MongoDB. Start the server with
 * `npm run dev` (test payments are on by default outside production).
 */

export const BASE = (process.env.LICENSE_TEST_BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
export const PASSWORD = "LicPurchase!234";
const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(path.join(PROJECT, "package.json"));
const { MongoClient, ObjectId } = require("mongodb");

export { MongoClient, ObjectId };

export function mongoUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  try {
    const raw = readFileSync(path.join(PROJECT, ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const match = /^\s*MONGODB_URI\s*=\s*(.+)\s*$/.exec(line);
      if (match) return match[1].replace(/^["']|["']$/g, "");
    }
  } catch {}
  return "mongodb://127.0.0.1:27017/trytools";
}

export function cookieFrom(res, name) {
  const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  const raw = list.find((item) => item.startsWith(`${name}=`)) || "";
  return raw.split(";")[0];
}

export async function call(method, urlPath, { cookie, body, headers } = {}) {
  const res = await fetch(BASE + urlPath, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(headers || {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, data };
}

export async function serverReachable() {
  return fetch(`${BASE}/api/marketplace/cart`, { signal: AbortSignal.timeout(3000) })
    .then(() => true)
    .catch(() => false);
}

export async function register(email) {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Purchase Tester", email, password: PASSWORD }),
  });
  const data = await res.json().catch(() => ({}));
  assert.equal(res.status, 201, `register failed: ${JSON.stringify(data)}`);
  return { id: data.user.id, cookie: cookieFrom(res, "trytools_session") };
}

export function newPurchaseFixtureState() {
  return { appId: "", productId: "", orderNumbers: [], buyerId: "", buyerEmail: "", adminEmail: "" };
}

/** Creates a buyer, an admin, a license app and a linked paid software product. */
export async function setupPurchaseFixture(db, created) {
  const stamp = Date.now().toString(36);
  const buyerEmail = `lic.purchase.buyer.${stamp}@example.com`;
  const adminEmail = `lic.purchase.admin.${stamp}@example.com`;
  const prefix = `P${stamp.slice(-5).toUpperCase()}`;
  const appName = `Purchase Test App ${stamp}`;
  const productTitle = `Purchase Test Software ${stamp}`;
  created.buyerEmail = buyerEmail;
  created.adminEmail = adminEmail;

  const buyer = await register(buyerEmail);
  created.buyerId = buyer.id;
  const adminUser = await register(adminEmail);
  await db.collection("users").updateOne({ _id: new ObjectId(adminUser.id) }, { $set: { role: "admin" } });

  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: adminEmail, password: PASSWORD }),
  });
  const loginData = await loginRes.json().catch(() => ({}));
  assert.equal(loginRes.status, 200, `admin login failed: ${JSON.stringify(loginData)}`);
  const adminCookie = cookieFrom(loginRes, "trytools_session");

  const appRes = await call("POST", "/api/licensing/apps", {
    cookie: adminCookie,
    body: { name: appName, keyPrefix: prefix, defaultMaxDevices: 2 },
  });
  assert.equal(appRes.status, 201, `app create failed: ${JSON.stringify(appRes.data)}`);
  created.appId = appRes.data.app.id;
  const appKey = appRes.data.appKey;

  const productRes = await call("POST", "/api/admin/marketplace/products", {
    cookie: adminCookie,
    body: {
      title: productTitle,
      productType: "software",
      priceCents: 2500,
      status: "published",
      visibility: "public",
      accessDays: 30,
      shortDescription: "Temporary product for the paid license test.",
      description: "Temporary product for the paid license test.",
    },
  });
  assert.equal(productRes.status, 200, `product create failed: ${JSON.stringify(productRes.data)}`);
  created.productId = productRes.data.id;

  const linkRes = await call("PATCH", `/api/admin/licensing/apps/${created.appId}`, {
    cookie: adminCookie,
    body: { marketplaceProductId: created.productId },
  });
  assert.equal(linkRes.status, 200, `link failed: ${JSON.stringify(linkRes.data)}`);
  assert.equal(linkRes.data.app.marketplaceProductId, created.productId);

  /** Adds the product to the buyer's cart and pays with the test payment method. */
  async function buy() {
    const cartRes = await call("POST", "/api/marketplace/cart", {
      cookie: buyer.cookie,
      body: { action: "add", productId: created.productId },
    });
    assert.equal(cartRes.status, 200, `cart add failed: ${JSON.stringify(cartRes.data)}`);

    const checkout = await call("POST", "/api/marketplace/checkout", {
      cookie: buyer.cookie,
      body: { provider: "test", email: buyerEmail, name: "Purchase Tester" },
    });
    if (checkout.status === 400 && /Test payments are disabled/i.test(String(checkout.data?.error || ""))) {
      return { testPaymentsDisabled: true };
    }
    assert.equal(checkout.status, 200, `checkout failed: ${JSON.stringify(checkout.data)}`);
    assert.equal(checkout.data.paid, true, "checkout marked the order as paid");
    created.orderNumbers.push(checkout.data.orderNumber);
    assert.equal(typeof checkout.data.redirect, "string");

    const order = await db.collection("marketplaceorders").findOne({ orderNumber: checkout.data.orderNumber });
    assert.ok(order, "the order was saved");
    const license = await db.collection("licenses").findOne({ orderId: String(order._id) });
    assert.ok(license, "the paid order issued a license key");
    return { checkout, order, license };
  }

  return { buyer, adminCookie, appKey, prefix, appName, productTitle, created, buy };
}

export async function cleanupPurchaseFixture(db, created) {
  const { appId, productId, orderNumbers, buyerId, buyerEmail, adminEmail } = created;
  const orders = orderNumbers.length
    ? await db.collection("marketplaceorders").find({ orderNumber: { $in: orderNumbers } }).toArray()
    : [];
  const orderObjectIds = orders.map((order) => order._id);
  const orderIds = orderObjectIds.flatMap((id) => [id, String(id)]);
  const orderIdStrings = orderIds.map(String);

  await db.collection("users").deleteMany({ email: { $in: [buyerEmail, adminEmail] } });
  if (appId) {
    await db.collection("licenses").deleteMany({ appId });
    await db.collection("licenseapps").deleteMany({ _id: new ObjectId(appId) });
    await db.collection("licenseplans").deleteMany({ appId });
    await db.collection("licenseevents").deleteMany({ appId });
    await db.collection("licenseapilogs").deleteMany({ appId });
  }
  if (orderObjectIds.length) {
    await db.collection("licenses").deleteMany({ orderId: { $in: orderIdStrings } });
    await db.collection("marketplaceorders").deleteMany({ _id: { $in: orderObjectIds } });
    await db.collection("marketplaceaccesses").deleteMany({ orderId: { $in: orderIds } });
    await db.collection("marketplacetransactions").deleteMany({ orderId: { $in: orderIds } });
    await db.collection("marketplaceemaillogs").deleteMany({ orderId: { $in: orderIdStrings } });
  }
  if (buyerEmail) await db.collection("marketplaceemaillogs").deleteMany({ to: buyerEmail });
  if (productId) await db.collection("marketplaceproducts").deleteMany({ _id: new ObjectId(productId) });
  if (buyerId) await db.collection("marketplacecarts").deleteMany({ userId: buyerId });
  if (adminEmail) await db.collection("marketplaceauditlogs").deleteMany({ adminEmail });

  return {
    users: await db.collection("users").countDocuments({ email: { $in: [buyerEmail, adminEmail] } }),
    apps: appId ? await db.collection("licenseapps").countDocuments({ _id: new ObjectId(appId) }) : 0,
    licenses: appId ? await db.collection("licenses").countDocuments({ appId }) : 0,
    plans: appId ? await db.collection("licenseplans").countDocuments({ appId }) : 0,
    events: appId ? await db.collection("licenseevents").countDocuments({ appId }) : 0,
    apiLogs: appId ? await db.collection("licenseapilogs").countDocuments({ appId }) : 0,
    products: productId ? await db.collection("marketplaceproducts").countDocuments({ _id: new ObjectId(productId) }) : 0,
    orders: orderNumbers.length ? await db.collection("marketplaceorders").countDocuments({ orderNumber: { $in: orderNumbers } }) : 0,
    accesses: orderIds.length ? await db.collection("marketplaceaccesses").countDocuments({ orderId: { $in: orderIds } }) : 0,
    transactions: orderIds.length ? await db.collection("marketplacetransactions").countDocuments({ orderId: { $in: orderIds } }) : 0,
    emailLogs: buyerEmail ? await db.collection("marketplaceemaillogs").countDocuments({ to: buyerEmail }) : 0,
    auditLogs: adminEmail ? await db.collection("marketplaceauditlogs").countDocuments({ adminEmail }) : 0,
    carts: buyerId ? await db.collection("marketplacecarts").countDocuments({ userId: buyerId }) : 0,
  };
}

/**
 * Connects to MongoDB, sets up the fixture, runs `run`, and removes every
 * record afterwards. `run` may return a skip reason string.
 */
export async function withPurchaseFixture(t, run) {
  if (!(await serverReachable())) {
    t.skip(`Server is not running at ${BASE}. Start it with "npm run dev", then run this test again.`);
    return;
  }

  const created = newPurchaseFixtureState();
  let skipReason = "";
  let runError = null;
  const client = new MongoClient(mongoUri());
  await client.connect();
  const db = client.db();

  try {
    const fixture = await setupPurchaseFixture(db, created);
    skipReason = (await run({ db, fixture, created })) || "";
  } catch (error) {
    runError = error;
  } finally {
    try {
      const leftovers = await cleanupPurchaseFixture(db, created);
      const remaining = Object.entries(leftovers).filter(([, count]) => count > 0);
      if (remaining.length && !runError) {
        runError = new Error(`Cleanup left test records: ${JSON.stringify(Object.fromEntries(remaining))}`);
      }
    } catch (cleanupError) {
      if (!runError) runError = cleanupError;
    }
    await client.close();
  }

  if (runError) throw runError;
  if (skipReason) t.skip(skipReason);
}
