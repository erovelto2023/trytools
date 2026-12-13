/**
 * The invite records. Codes live on the account, and one friend can be counted
 * once. Every write is guarded so a broken invite never blocks a registration.
 */

import { dbConnect } from "./mongodb";
import { User } from "./models";
import {
  REFERRAL_DAYS,
  REFERRAL_MAX,
  newReferralCode,
  normalizeReferralCode,
  rewardPlan,
  type PlanFields,
} from "./referrals";
import { isPlanId, isPlanStatus } from "./plans";

export type ReferralSummary = {
  code: string;
  count: number;
  days: number;
  max: number;
};

/** Reads a code from the link, or false when no account holds it. */
export async function inviteExists(rawCode: unknown): Promise<boolean> {
  const code = normalizeReferralCode(rawCode);
  if (!code) return false;

  try {
    await dbConnect();
    const account = await User.findOne({ referralCode: code, suspended: false })
      .select("_id")
      .lean();
    return Boolean(account);
  } catch {
    return false;
  }
}

/** The account's code, made on first use. */
export async function ensureReferralCode(userId: string): Promise<string> {
  await dbConnect();

  const account = await User.findById(userId).select("referralCode").lean();
  if (!account) return "";
  if (account.referralCode) return account.referralCode;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = newReferralCode();
    const taken = await User.findOne({ referralCode: code }).select("_id").lean();
    if (taken) continue;

    try {
      await User.updateOne({ _id: userId }, { $set: { referralCode: code } });
      return code;
    } catch (cause) {
      /* A unique index can lose a race; try another code. */
      if ((cause as { code?: number }).code !== 11000) throw cause;
    }
  }

  return "";
}

function planFields(account: {
  plan?: unknown;
  planStatus?: unknown;
  planRenewsAt?: Date | null;
}): PlanFields {
  return {
    plan: isPlanId(account.plan) ? account.plan : "free",
    planStatus: isPlanStatus(account.planStatus) ? account.planStatus : "active",
    planRenewsAt: account.planRenewsAt ? new Date(account.planRenewsAt) : null,
  };
}

/**
 * Gives both accounts their days. The friend's account is marked first, so a
 * repeated request cannot pay twice. A failed invite is never an error.
 */
export async function applyReferral(
  newUserId: string,
  rawCode: unknown
): Promise<{ rewarded: boolean; days: number }> {
  const code = normalizeReferralCode(rawCode);
  if (!code) return { rewarded: false, days: 0 };

  try {
    await dbConnect();

    const referrer = await User.findOne({ referralCode: code })
      .select("_id role suspended plan planStatus planRenewsAt")
      .lean();
    if (!referrer || String(referrer._id) === newUserId) return { rewarded: false, days: 0 };
    if (referrer.suspended || referrer.role === "admin") {
      return { rewarded: false, days: 0 };
    }

    const friend = await User.findById(newUserId)
      .select("role plan planStatus planRenewsAt referredBy")
      .lean();
    if (!friend || friend.role === "admin") return { rewarded: false, days: 0 };

    const count = await User.countDocuments({ referredBy: String(referrer._id) });

    const claimed = await User.updateOne(
      {
        _id: newUserId,
        $or: [{ referredBy: { $exists: false } }, { referredBy: null }],
      },
      { $set: { referredBy: String(referrer._id), referredAt: new Date() } }
    );
    if (claimed.modifiedCount === 0) return { rewarded: false, days: 0 };

    const friendNext = rewardPlan(planFields(friend));
    await User.updateOne(
      { _id: newUserId },
      {
        $set: {
          plan: friendNext.plan,
          planStatus: friendNext.planStatus,
          planRenewsAt: friendNext.planRenewsAt,
          planSource: "referral",
        },
      }
    );

    /* Only the first few friends of one account add days. */
    if (count >= REFERRAL_MAX) return { rewarded: true, days: 0 };

    const referrerNext = rewardPlan(planFields(referrer));
    await User.updateOne(
      { _id: referrer._id },
      {
        $set: {
          plan: referrerNext.plan,
          planStatus: referrerNext.planStatus,
          planRenewsAt: referrerNext.planRenewsAt,
          planSource: referrerNext.plan === "free" ? "manual" : "referral",
        },
      }
    );

    return { rewarded: true, days: REFERRAL_DAYS };
  } catch (cause) {
    console.error("[referral] apply failed", cause);
    return { rewarded: false, days: 0 };
  }
}

/** The code, the number of joined friends and the days each one gives. */
export async function referralSummary(userId: string): Promise<ReferralSummary> {
  await dbConnect();

  const code = await ensureReferralCode(userId);
  const count = await User.countDocuments({ referredBy: userId });

  return { code, count, days: REFERRAL_DAYS, max: REFERRAL_MAX };
}
