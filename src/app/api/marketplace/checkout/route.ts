import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { clientIp, jsonError, readJson } from "@/lib/marketplace/api";
import {
  createOrderFromCart,
  createStripeCheckoutSession,
  fulfillOrder,
  siteOrigin,
  stripeConfigured,
  testPaymentsEnabled,
} from "@/lib/marketplace/commerce";
import { MarketplaceOrder } from "@/lib/marketplace/models";
import { overLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Starts checkout for the current cart.
 * Orders are created unpaid. Product access is granted only after the payment
 * is confirmed server-side (Stripe webhook, or the dev-only test payment).
 */
export async function POST(req: Request) {
  if (overLimit(`mkt-checkout:${clientIp(req)}`, 20, 60_000)) return jsonError("Too many checkout attempts. Please wait a moment.", 429);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const provider = String(body.provider ?? "");
  if (provider !== "stripe" && provider !== "test") return jsonError("Choose a payment method.");

  const email = String(body.email ?? "").trim().slice(0, 254);
  const name = String(body.name ?? "").trim().slice(0, 120);
  const notes = String(body.notes ?? "").trim().slice(0, 500);

  if (provider === "test" && !testPaymentsEnabled()) {
    return jsonError("Test payments are disabled. Use Stripe checkout or contact the store owner.", 400);
  }

  const created = await createOrderFromCart({ email, name, notes, provider });
  if (!created.ok || !created.order) return jsonError(created.error || "Could not create your order.", 400);
  const order = created.order;
  const confirmPath = `/marketplace/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(created.accessToken ?? "")}`;

  /* Free order: fulfilled immediately by the server, no payment involved. */
  if (created.paid) return NextResponse.json({ ok: true, redirect: confirmPath, paid: true, orderNumber: order.orderNumber });

  if (provider === "stripe" && !stripeConfigured()) {
    return jsonError("Card payments are not set up yet. Add STRIPE_SECRET_KEY to enable Stripe checkout.", 400);
  }

  if (provider === "test") {
    /* Development / explicit opt-in only: the server marks the payment as received. */
    const done = await fulfillOrder(order.id, {
      provider: "test",
      reference: `test_${order.id.slice(-10)}_${Date.now().toString(36)}`,
      amountCents: order.totalCents,
      note: "Test payment (no real money moved)",
    });
    if (!done.ok) return jsonError(done.error || "Test payment could not be completed.", 400);
    const fresh = await dbConnect().then(() => MarketplaceOrder.findById(order.id).lean());
    const token = fresh?.accessToken ?? created.accessToken ?? "";
    return NextResponse.json({
      ok: true,
      redirect: `/marketplace/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(String(token))}`,
      paid: true,
      orderNumber: order.orderNumber,
    });
  }

  /* Stripe: create a Checkout Session and send the buyer to Stripe's hosted page. */
  await dbConnect();
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "") || (req as unknown as { nextUrl?: URL }).nextUrl?.origin || siteOrigin();
  const rawOrder = (await MarketplaceOrder.findById(order.id).lean()) as Record<string, any> | null;
  if (!rawOrder) return jsonError("Order not found.", 404);
  const session = await createStripeCheckoutSession(rawOrder, origin);
  if (!session.ok || !session.url) {
    await MarketplaceOrder.updateOne(
      { _id: rawOrder._id },
      {
        $set: { orderStatus: "failed", paymentStatus: "failed" },
        $push: { statusHistory: { status: "failed", at: new Date(), note: `Stripe session could not be created: ${(session.error || "unknown error").slice(0, 300)}` } },
      }
    );
    return jsonError(session.error || "Could not start Stripe checkout. Please try again.", 502);
  }
  await MarketplaceOrder.updateOne({ _id: rawOrder._id }, { $set: { paymentRef: session.sessionId || "" } });
  return NextResponse.json({ ok: true, redirect: session.url, provider: "stripe", orderNumber: order.orderNumber });
}
