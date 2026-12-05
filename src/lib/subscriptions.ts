import type { HydratedDocument } from "mongoose";
import { BillingEvent, User, type BillingEventDoc } from "./models";
import { isPlanId, type PlanId } from "./plans";

export type BillingProvider = "groovesell" | "scale";
export type BillingEventType = "purchase" | "renewal" | "cancel" | "refund" | "ignore";

export type ApplyResult = {
  status: "applied" | "ignored" | "pending_user" | "duplicate" | "error";
  message: string;
  plan?: PlanId | null;
};

export type BillingEventInput = {
  provider: BillingProvider;
  eventId: string;
  type: BillingEventType;
  rawType: string;
  email: string;
  productId: string;
  orderId?: string;
  renewsAt?: Date | null;
  raw?: string;
};

const PLAN_BY_SLOT: PlanId[] = ["pro", "premium"];

/**
 * Product IDs are configured per plan in the environment. Comma or space
 * separated lists are allowed so several checkouts can grant the same plan.
 */
export function productPlanMap(provider: BillingProvider): Record<string, PlanId> {
  const values =
    provider === "groovesell"
      ? [process.env.GROOVESELL_PRODUCT_PRO, process.env.GROOVESELL_PRODUCT_PREMIUM]
      : [process.env.SCALE_PRODUCT_PRO, process.env.SCALE_PRODUCT_PREMIUM];

  const map: Record<string, PlanId> = {};

  values.forEach((value, index) => {
    if (!value) return;
    const plan = PLAN_BY_SLOT[index];
    for (const id of value.split(/[\s,]+/).filter(Boolean)) {
      map[id.trim().toLowerCase()] = plan;
    }
  });

  // Plan names work as product IDs too, which makes local testing trivial.
  map.pro = "pro";
  map["pro-plan"] = "pro";
  map.premium = "premium";
  map["premium-plan"] = "premium";

  return map;
}

export function resolvePlan(provider: BillingProvider, productId: string): PlanId | null {
  if (!productId) return null;
  return productPlanMap(provider)[productId.trim().toLowerCase()] ?? null;
}

export function mappedProductCount(provider: BillingProvider): number {
  return Object.entries(productPlanMap(provider)).filter(([key]) => !["pro", "pro-plan", "premium", "premium-plan"].includes(key)).length;
}

async function finish(
  event: HydratedDocument<BillingEventDoc>,
  status: ApplyResult["status"],
  message: string,
  plan?: PlanId | null
): Promise<ApplyResult> {
  event.status = status === "duplicate" ? "ignored" : status;
  event.message = message;
  if (plan !== undefined) event.plan = plan;
  await event.save();
  return { status, message, plan: plan ?? event.plan ?? null };
}

/** Applies one provider event to the matching account. Idempotent by event id. */
export async function applyBillingEvent(input: BillingEventInput): Promise<ApplyResult> {
  const email = input.email.trim().toLowerCase();
  const eventId = `${input.provider}:${input.eventId}`.slice(0, 280);

  const seen = await BillingEvent.findOne({ eventId }).select("status").lean();
  if (seen) {
    return { status: "duplicate", message: "This event was already processed." };
  }

  let event;
  try {
    event = await BillingEvent.create({
      provider: input.provider,
      eventId,
      type: input.rawType,
      email,
      productId: input.productId,
      plan: null,
      status: "ignored",
      message: "Received",
      raw: (input.raw ?? "").slice(0, 4000),
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return { status: "duplicate", message: "This event was already processed." };
    }
    throw error;
  }

  if (input.type === "ignore") {
    return finish(event, "ignored", `Ignored event "${input.rawType}".`);
  }

  if (!email) {
    return finish(event, "error", "The payload did not include a buyer email.");
  }

  const plan = resolvePlan(input.provider, input.productId);
  if (!plan) {
    return finish(
      event,
      "ignored",
      `Product "${input.productId || "(none)"}" is not mapped to a plan. Add its ID to the environment.`
    );
  }

  const user = await User.findOne({ email }).exec();
  if (!user) {
    return finish(
      event,
      "pending_user",
      `No account for ${email} yet — the plan will apply when they sign in or register.`,
      plan
    );
  }

  if (input.type === "refund") {
    user.plan = "free";
    user.planStatus = "canceled";
    user.planSource = input.provider;
    user.planRenewsAt = null;
    user.cancelAtPeriodEnd = false;
    await user.save();
    return finish(event, "applied", `Refund processed — ${email} is back on Free.`, plan);
  }

  if (input.type === "cancel") {
    const renewsAt = input.renewsAt ?? user.planRenewsAt ?? null;
    const stillTimeLeft = renewsAt ? new Date(renewsAt).getTime() > Date.now() : false;

    user.planSource = input.provider;
    user.cancelAtPeriodEnd = true;
    user.planRenewsAt = renewsAt;

    if (stillTimeLeft) {
      user.planStatus = "active";
      await user.save();
      return finish(
        event,
        "applied",
        `Cancellation recorded — access stays until ${renewsAt?.toISOString().slice(0, 10)}.`,
        plan
      );
    }

    user.plan = "free";
    user.planStatus = "canceled";
    user.planRenewsAt = null;
    await user.save();
    return finish(event, "applied", `Subscription canceled — ${email} is back on Free.`, plan);
  }

  // purchase or renewal
  user.plan = plan;
  user.planStatus = "active";
  user.planSource = input.provider;
  user.planRenewsAt = input.renewsAt ?? null;
  user.cancelAtPeriodEnd = false;
  await user.save();

  return finish(
    event,
    "applied",
    `${input.type === "renewal" ? "Renewed" : "Purchased"} ${plan} for ${email}.`,
    plan
  );
}

/**
 * A buyer can pay before creating an account. Pending events are applied the
 * first time that email signs in or registers.
 */
export async function applyPendingPurchases(email: string): Promise<PlanId | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const events = await BillingEvent.find({ email: normalized, status: "pending_user" })
    .sort({ createdAt: 1 })
    .exec();

  let applied: PlanId | null = null;

  for (const event of events) {
    if (!isPlanId(event.plan)) {
      event.status = "ignored";
      event.message = "Pending event had no plan attached.";
      await event.save();
      continue;
    }

    await User.updateOne(
      { email: normalized },
      {
        $set: {
          plan: event.plan,
          planStatus: "active",
          planSource: event.provider,
          cancelAtPeriodEnd: false,
        },
      }
    );

    event.status = "applied";
    event.message = "Applied automatically when the account signed in.";
    await event.save();
    applied = event.plan;
  }

  return applied;
}
