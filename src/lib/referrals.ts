/**
 * The invite rules. A friend who joins with a code gives both accounts a few
 * days of Pro. The plan fields are a pure function, so the reward is the same
 * everywhere and a test can prove it.
 */

import type { PlanId, PlanStatus } from "./plans";

/** Days both people get for one joined friend. */
export const REFERRAL_DAYS = 7;

/** Only the first few friends of one account add days. */
export const REFERRAL_MAX = 20;

const DAY_MS = 86_400_000;
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** A short code for an invite link, such as "k7m2pq" — no confusing letters. */
export function newReferralCode(length = 8): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => ALPHABET[byte % ALPHABET.length]).join("");
}

/** Trims a code from a link and checks its shape. An empty string means "none". */
export function normalizeReferralCode(value: unknown): string {
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  return /^[a-z0-9]{4,16}$/.test(text) ? text : "";
}

export type PlanFields = {
  plan: PlanId;
  planStatus: PlanStatus;
  planRenewsAt: Date | null;
};

export type RewardNow = { now?: Date; days?: number };

/**
 * The plan fields after a reward. A paid or trialing plan that still has time
 * is extended, never replaced. Anything else becomes a Pro trial.
 */
export function rewardPlan(current: PlanFields, reward: RewardNow = {}): PlanFields {
  const now = reward.now ?? new Date();
  const days = reward.days ?? REFERRAL_DAYS;
  const end = current.planRenewsAt ? new Date(current.planRenewsAt).getTime() : null;
  const live =
    current.plan !== "free" &&
    current.planStatus !== "expired" &&
    end !== null &&
    Number.isFinite(end) &&
    end > now.getTime();

  if (live) {
    return {
      plan: current.plan,
      planStatus: current.planStatus === "canceled" ? "active" : current.planStatus,
      planRenewsAt: new Date(end + days * DAY_MS),
    };
  }

  /* A paid plan with no end date already has everything; leave it alone. */
  if (current.plan !== "free" && current.planStatus === "active" && end === null) {
    return current;
  }

  return {
    plan: "pro",
    planStatus: "trialing",
    planRenewsAt: new Date(now.getTime() + days * DAY_MS),
  };
}
