import test from "node:test";
import assert from "node:assert/strict";
import { createPrivateKey, randomInt } from "node:crypto";
import {
  APP_KEY_PREFIX,
  cleanKeyPrefix,
  generateLicenseKey,
  isValidKeyPrefix,
  normalizeLicenseKey,
  suggestKeyPrefix,
} from "../src/lib/licensing/keys.ts";
import {
  LICENSE_LIMITS,
  activateDevice,
  cleanCustomerEmail,
  deactivateDevice,
  formatDateOnly,
  isValidEmailAddress,
  licenseFailure,
  licenseState,
  parseAppCreate,
  parseAppPatch,
  parseBoundedInt,
  parseExpiryDate,
  parseLicenseBatch,
  parseLicensePatch,
  validateDevice,
} from "../src/lib/licensing/rules.ts";
import {
  createOfflineKeyPair,
  offlineGraceDays,
  offlineLicenseBinding,
  signOfflineToken,
  verifyOfflineToken,
} from "../src/lib/licensing/offline-token.ts";

function sampleLicense(overrides = {}) {
  return {
    status: "active",
    expiresAt: null,
    maxDevices: 2,
    activations: [],
    ...overrides,
  };
}

test("license key generation, prefixes and normalization", () => {
  assert.equal(APP_KEY_PREFIX, "ttl_app_");
  assert.equal(cleanKeyPrefix("my-app!"), "MYAPP");
  assert.equal(cleanKeyPrefix("abcdefghij"), "ABCDEFGH");
  assert.equal(suggestKeyPrefix("My App"), "MYAPP");
  assert.equal(suggestKeyPrefix("A"), "APP");
  assert.equal(isValidKeyPrefix("AB"), true);
  assert.equal(isValidKeyPrefix("A"), false);
  assert.equal(isValidKeyPrefix("A-B"), false);

  const fixed = generateLicenseKey("app", (max) => {
    assert.equal(max, 32);
    return 0;
  });
  assert.equal(fixed, "APP-AAAA-AAAA-AAAA-AAAA");

  const random = generateLicenseKey("my-app", randomInt);
  assert.match(random, /^MYAPP(?:-[A-Z2-9]{4}){4}$/);
  assert.equal(normalizeLicenseKey(`  ${random.toLowerCase().replace(/-/g, "")} `), random.replace(/-/g, ""));
  assert.equal(generateLicenseKey("", () => 0), "APP-AAAA-AAAA-AAAA-AAAA");
});

test("bounded numbers, expiry dates and email checks", () => {
  assert.equal(parseBoundedInt("7", 1, 50), 7);
  assert.equal(parseBoundedInt(5, 1, 50), 5);
  assert.equal(parseBoundedInt(5.5, 1, 50), null);
  assert.equal(parseBoundedInt("0", 1, 50), null);
  assert.equal(parseBoundedInt("", 1, 50), null);
  assert.equal(parseBoundedInt(51, 1, 50), null);

  assert.deepEqual(parseExpiryDate(""), { ok: true, date: null });
  const endOfDay = parseExpiryDate("2026-03-04");
  assert.equal(endOfDay.ok, true);
  assert.equal(endOfDay.date.toISOString(), "2026-03-04T23:59:59.999Z");
  const exact = parseExpiryDate("2026-03-04T12:00:00.000Z");
  assert.equal(exact.ok, true);
  assert.equal(exact.date.toISOString(), "2026-03-04T12:00:00.000Z");
  assert.equal(parseExpiryDate("2026-02-31").ok, false);
  assert.equal(parseExpiryDate("not-a-date").ok, false);
  assert.equal(parseExpiryDate(123).ok, false);

  assert.equal(isValidEmailAddress("sam@example.com"), true);
  assert.equal(isValidEmailAddress("sam@"), false);
  assert.equal(cleanCustomerEmail(" Sam@Example.COM "), "sam@example.com");
  assert.equal(formatDateOnly(new Date("2026-03-04T23:59:59.999Z")), "2026-03-04");
  assert.equal(formatDateOnly(null), "");
});

test("license state checks revoked first, then expiry", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");
  assert.equal(licenseState({ status: "active", expiresAt: null }, now), "active");
  assert.equal(
    licenseState({ status: "active", expiresAt: new Date("2026-06-02T00:00:00.000Z") }, now),
    "active"
  );
  assert.equal(
    licenseState({ status: "active", expiresAt: new Date("2026-06-01T12:00:00.000Z") }, now),
    "expired"
  );
  assert.equal(
    licenseState({ status: "revoked", expiresAt: new Date("2020-01-01T00:00:00.000Z") }, now),
    "revoked"
  );

  assert.equal(licenseFailure(sampleLicense(), now), null);
  const expired = licenseFailure(
    sampleLicense({ expiresAt: new Date("2026-06-01T00:00:00.000Z") }),
    now
  );
  assert.equal(expired.code, "license_expired");
  assert.match(expired.message, /2026-06-01/);
  const revoked = licenseFailure(sampleLicense({ status: "revoked" }), now);
  assert.equal(revoked.code, "license_revoked");
});

test("activate adds a device, reuses it and enforces the device limit", () => {
  const now = new Date("2026-06-01T10:00:00.000Z");
  const license = sampleLicense({ maxDevices: 2 });

  const first = activateDevice(license, { deviceId: " laptop-1 ", deviceName: " Work Laptop " }, now);
  assert.equal(first.ok, true);
  assert.equal(first.reused, false);
  assert.equal(first.activations.length, 1);
  assert.equal(first.activation.deviceId, "laptop-1");
  assert.equal(first.activation.deviceName, "Work Laptop");
  assert.equal(first.activation.activatedAt, now);
  assert.equal(first.activation.lastSeenAt, now);
  assert.equal(license.activations.length, 0);

  const later = new Date("2026-06-02T10:00:00.000Z");
  const again = activateDevice(
    { ...license, activations: first.activations },
    { deviceId: "laptop-1", deviceName: "" },
    later
  );
  assert.equal(again.ok, true);
  assert.equal(again.reused, true);
  assert.equal(again.activations.length, 1);
  assert.equal(again.activation.deviceName, "Work Laptop");
  assert.equal(again.activation.activatedAt, now);
  assert.equal(again.activation.lastSeenAt, later);

  const second = activateDevice(
    { ...license, activations: again.activations },
    { deviceId: "laptop-2", deviceName: "Desk" },
    later
  );
  assert.equal(second.ok, true);
  assert.equal(second.activations.length, 2);

  const blocked = activateDevice(
    { ...license, activations: second.activations },
    { deviceId: "laptop-3" },
    later
  );
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "seat_limit_reached");
  assert.equal(blocked.activationsUsed, 2);
  assert.equal(blocked.activationsLimit, 2);
  assert.match(blocked.message, /all 2 devices/);

  const one = activateDevice(sampleLicense({ maxDevices: 1 }), { deviceId: "phone" }, later);
  assert.equal(one.ok, true);
  const oneBlocked = activateDevice(
    { ...sampleLicense({ maxDevices: 1 }), activations: one.activations },
    { deviceId: "tablet" },
    later
  );
  assert.equal(oneBlocked.ok, false);
  assert.match(oneBlocked.message, /all 1 device\./);

  const blank = activateDevice(license, { deviceId: "   " }, now);
  assert.equal(blank.ok, false);
  assert.equal(blank.code, "invalid_request");

  const revoked = activateDevice(sampleLicense({ status: "revoked" }), { deviceId: "laptop-1" }, now);
  assert.equal(revoked.ok, false);
  assert.equal(revoked.code, "license_revoked");
});

test("validate needs an active device and refreshes last seen", () => {
  const now = new Date("2026-06-03T08:00:00.000Z");
  const activatedAt = new Date("2026-01-01T00:00:00.000Z");
  const license = sampleLicense({
    activations: [
      { deviceId: "laptop-1", deviceName: "Work", activatedAt, lastSeenAt: activatedAt },
    ],
  });

  const checked = validateDevice(license, "laptop-1", now);
  assert.equal(checked.ok, true);
  assert.equal(checked.activation.lastSeenAt, now);
  assert.equal(checked.activation.activatedAt, activatedAt);
  assert.equal(license.activations[0].lastSeenAt, activatedAt);

  const missing = validateDevice(license, "other-device", now);
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "device_not_activated");

  const revoked = validateDevice(sampleLicense({ status: "revoked" }), "laptop-1", now);
  assert.equal(revoked.ok, false);
  assert.equal(revoked.code, "license_revoked");

  const blank = validateDevice(license, "", now);
  assert.equal(blank.code, "invalid_request");
});

test("deactivate frees a seat and ignores an unknown device", () => {
  const license = sampleLicense({
    activations: [
      { deviceId: "a", deviceName: "", activatedAt: new Date(), lastSeenAt: new Date() },
      { deviceId: "b", deviceName: "", activatedAt: new Date(), lastSeenAt: new Date() },
    ],
  });

  const removed = deactivateDevice(license, "a");
  assert.equal(removed.removed, true);
  assert.deepEqual(removed.activations.map((item) => item.deviceId), ["b"]);

  const missing = deactivateDevice(license, "c");
  assert.equal(missing.removed, false);
  assert.equal(missing.activations.length, 2);
});

test("app and license input parsers validate and clean fields", () => {
  assert.equal(LICENSE_LIMITS.maxDevices, 50);
  assert.equal(LICENSE_LIMITS.quantity, 100);

  const app = parseAppCreate({
    name: " My App ",
    defaultMaxDevices: "3",
    keyPrefix: "",
    description: "  Line one  ",
  });
  assert.equal(app.ok, true);
  assert.deepEqual(app.value, {
    name: "My App",
    description: "Line one",
    version: "1.0.0",
    keyPrefix: "MYAPP",
    defaultMaxDevices: 3,
  });

  assert.equal(parseAppCreate({}).ok, false);
  assert.equal(parseAppCreate({ name: "App", defaultMaxDevices: 0 }).ok, false);
  assert.equal(parseAppCreate({ name: "App", defaultMaxDevices: 51 }).ok, false);
  assert.equal(parseAppCreate({ name: "App", keyPrefix: "a" }).ok, false);
  const customPrefix = parseAppCreate({ name: "App", keyPrefix: "my-app" });
  assert.equal(customPrefix.value.keyPrefix, "MYAPP");
  const fallbackPrefix = parseAppCreate({ name: "A" });
  assert.equal(fallbackPrefix.value.keyPrefix, "APP");

  assert.equal(parseAppPatch({}).ok, false);
  assert.equal(parseAppPatch({ version: "" }).ok, false);
  const patch = parseAppPatch({ name: "New Name", defaultMaxDevices: "2" });
  assert.equal(patch.ok, true);
  assert.deepEqual(patch.value, { name: "New Name", defaultMaxDevices: 2 });

  const batch = parseLicenseBatch({});
  assert.equal(batch.ok, true);
  assert.deepEqual(batch.value, {
    quantity: 1,
    plan: "Standard",
    customerName: "",
    customerEmail: "",
    expiresAt: null,
    maxDevices: null,
    notes: "",
    versionLimit: "",
  });

  const filled = parseLicenseBatch({
    quantity: "5",
    plan: " Pro ",
    maxDevices: "4",
    customerEmail: " Buyer@Example.com ",
    expiresAt: "2027-01-31",
    customerName: " Sam Reed ",
    notes: " First order ",
  });
  assert.equal(filled.ok, true);
  assert.equal(filled.value.quantity, 5);
  assert.equal(filled.value.plan, "Pro");
  assert.equal(filled.value.maxDevices, 4);
  assert.equal(filled.value.customerEmail, "buyer@example.com");
  assert.equal(filled.value.customerName, "Sam Reed");
  assert.equal(filled.value.expiresAt.toISOString(), "2027-01-31T23:59:59.999Z");
  assert.equal(filled.value.notes, "First order");

  assert.equal(parseLicenseBatch({ quantity: 0 }).ok, false);
  assert.equal(parseLicenseBatch({ quantity: 101 }).ok, false);
  assert.equal(parseLicenseBatch({ maxDevices: 0 }).ok, false);
  assert.equal(parseLicenseBatch({ customerEmail: "bad" }).ok, false);
  assert.equal(parseLicenseBatch({ expiresAt: "2026-02-30" }).ok, false);

  assert.equal(parseLicensePatch({}).ok, false);
  assert.equal(parseLicensePatch({ status: "paused" }).ok, false);
  assert.equal(parseLicensePatch({ maxDevices: "0" }).ok, false);
  assert.equal(parseLicensePatch({ customerEmail: "bad" }).ok, false);
  assert.deepEqual(parseLicensePatch({ status: "revoked" }).value, { status: "revoked" });
  assert.deepEqual(parseLicensePatch({ expiresAt: "" }).value, { expiresAt: null });
  assert.deepEqual(parseLicensePatch({ customerEmail: "" }).value, { customerEmail: "" });

  const licensePatch = parseLicensePatch({
    maxDevices: 3,
    customerEmail: "BUYER@example.com",
    plan: "",
  });
  assert.equal(licensePatch.ok, true);
  assert.equal(licensePatch.value.maxDevices, 3);
  assert.equal(licensePatch.value.customerEmail, "buyer@example.com");
  assert.equal(licensePatch.value.plan, "Standard");
});

test("offline license tokens are signed, bound to the app, key and device, and expire", () => {
  const pair = createOfflineKeyPair();
  assert.equal(Buffer.from(pair.publicKey, "base64").length, 32);
  const privateKey = createPrivateKey({
    key: Buffer.from(pair.privateKey, "base64"),
    format: "der",
    type: "pkcs8",
  });
  const now = new Date("2026-06-01T12:00:00.000Z");
  const input = {
    licenseId: "lic-1",
    appKeyHash: "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
    licenseKeyNormalized: "APPAAAAAAAAAAAAAAAA",
    deviceId: "device-1",
    plan: "Pro",
    now,
    graceDays: 7,
    licenseExpiresAt: null,
  };

  const signed = signOfflineToken(input, privateKey);
  assert.ok(signed);
  assert.equal(signed.expiresAt, "2026-06-08T12:00:00.000Z");
  const claims = verifyOfflineToken(signed.token, pair.publicKey, now);
  assert.ok(claims);
  assert.equal(claims.sub, "lic-1");
  assert.equal(claims.app, "abcdef0123456789");
  assert.equal(claims.lic, offlineLicenseBinding(input.licenseKeyNormalized));
  assert.equal(claims.did, "device-1");
  assert.equal(claims.plan, "Pro");
  assert.equal(claims.exp, Math.floor(now.getTime() / 1000) + 7 * 86400);

  /* Expired token, tampered payload, wrong key and broken token fail. */
  assert.equal(verifyOfflineToken(signed.token, pair.publicKey, new Date("2026-06-08T12:00:00.000Z")), null);
  const [header, , signature] = signed.token.split(".");
  const badPayload = Buffer.from(JSON.stringify({ ...claims, plan: "Free" }), "utf8").toString("base64url");
  assert.equal(verifyOfflineToken(`${header}.${badPayload}.${signature}`, pair.publicKey, now), null);
  assert.equal(verifyOfflineToken(signed.token, createOfflineKeyPair().publicKey, now), null);
  assert.equal(verifyOfflineToken("not-a-token", pair.publicKey, now), null);
  assert.equal(verifyOfflineToken(signed.token, "short", now), null);

  /* The license expiry caps the token expiry, and an expired license gets no token. */
  const capped = signOfflineToken(
    { ...input, licenseExpiresAt: new Date("2026-06-03T00:00:00.000Z") },
    privateKey
  );
  assert.ok(capped);
  assert.equal(capped.expiresAt, "2026-06-03T00:00:00.000Z");
  assert.equal(signOfflineToken({ ...input, licenseExpiresAt: now }, privateKey), null);

  assert.equal(offlineGraceDays(undefined), 7);
  assert.equal(offlineGraceDays(""), 7);
  assert.equal(offlineGraceDays("0"), 7);
  assert.equal(offlineGraceDays("3"), 3);
  assert.equal(offlineGraceDays("99"), 30);
});
