import test from "node:test";
import assert from "node:assert/strict";
import {
  REFERRAL_DAYS,
  newReferralCode,
  normalizeReferralCode,
  rewardPlan,
} from "../src/lib/referrals.ts";
import { originFromHeaders } from "../src/lib/site-url.ts";

const DAY = 86_400_000;
const now = new Date("2026-12-13T12:00:00Z");

test("a free account gets a Pro trial", () => {
  const next = rewardPlan({ plan: "free", planStatus: "active", planRenewsAt: null }, { now });
  assert.equal(next.plan, "pro");
  assert.equal(next.planStatus, "trialing");
  assert.equal(next.planRenewsAt.getTime(), now.getTime() + REFERRAL_DAYS * DAY);
});

test("a paid plan with time left is extended, not replaced", () => {
  const end = new Date(now.getTime() + 10 * DAY);
  const next = rewardPlan({ plan: "premium", planStatus: "active", planRenewsAt: end }, { now });
  assert.equal(next.plan, "premium");
  assert.equal(next.planStatus, "active");
  assert.equal(next.planRenewsAt.getTime(), end.getTime() + REFERRAL_DAYS * DAY);
});

test("a lapsed plan starts a fresh trial", () => {
  const past = new Date(now.getTime() - 2 * DAY);
  const next = rewardPlan({ plan: "pro", planStatus: "active", planRenewsAt: past }, { now });
  assert.equal(next.plan, "pro");
  assert.equal(next.planStatus, "trialing");
  assert.equal(next.planRenewsAt.getTime(), now.getTime() + REFERRAL_DAYS * DAY);
});

test("an open-ended paid plan is left as it is", () => {
  const current = { plan: "premium", planStatus: "active", planRenewsAt: null };
  const next = rewardPlan(current, { now });
  assert.deepEqual(next, current);
});

test("a canceled plan with time left is turned back on", () => {
  const end = new Date(now.getTime() + 3 * DAY);
  const next = rewardPlan({ plan: "pro", planStatus: "canceled", planRenewsAt: end }, { now });
  assert.equal(next.planStatus, "active");
  assert.equal(next.planRenewsAt.getTime(), end.getTime() + REFERRAL_DAYS * DAY);
});

test("a code is short, lowercase and has no confusing letters", () => {
  const code = newReferralCode();
  assert.match(code, /^[a-hj-km-np-z2-9]{8}$/);
  assert.equal(normalizeReferralCode(`  ${code.toUpperCase()} `), code);
});

function fakeHeaders(values) {
  return { get: (name) => values[name.toLowerCase()] ?? null };
}

test("the invite origin follows the request host", () => {
  assert.equal(
    originFromHeaders(fakeHeaders({ host: "trytools.cloud" }), "http://localhost:3000"),
    "http://trytools.cloud"
  );
  assert.equal(
    originFromHeaders(
      fakeHeaders({ "x-forwarded-host": "www.trytools.cloud", "x-forwarded-proto": "https" }),
      "http://localhost:3000"
    ),
    "https://www.trytools.cloud"
  );
  assert.equal(
    originFromHeaders(
      fakeHeaders({ "x-forwarded-host": "try.example.com, proxy.internal", "x-forwarded-proto": "https, http" }),
      "http://localhost:3000"
    ),
    "https://try.example.com"
  );
});

test("a strange host falls back to the setting", () => {
  assert.equal(
    originFromHeaders(fakeHeaders({ host: "bad host/<script>" }), "https://trytools.cloud/"),
    "https://trytools.cloud"
  );
  assert.equal(originFromHeaders(fakeHeaders({}), "https://trytools.cloud"), "https://trytools.cloud");
});

test("a badly shaped code is ignored", () => {
  assert.equal(normalizeReferralCode(""), "");
  assert.equal(normalizeReferralCode("ab"), "");
  assert.equal(normalizeReferralCode("!!!"), "");
  assert.equal(normalizeReferralCode("a".repeat(20)), "");
});
