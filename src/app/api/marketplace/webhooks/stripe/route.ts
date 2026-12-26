import { NextResponse } from "next/server";
import { handleStripeEvent, verifyStripeSignature } from "@/lib/marketplace/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook endpoint. Configure it in Stripe as:
 *   https://your-domain/api/marketplace/webhooks/stripe
 * with events checkout.session.completed, checkout.session.async_payment_succeeded,
 * checkout.session.async_payment_failed, checkout.session.expired,
 * payment_intent.payment_failed and charge.refunded.
 * Signatures are verified with STRIPE_WEBHOOK_SECRET before anything happens.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || "";
  if (!secret) return NextResponse.json({ error: "Stripe webhook is not configured." }, { status: 503 });
  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");
  const event = verifyStripeSignature(rawBody, signature, secret);
  if (!event) return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, handled: result.handled, note: result.note ?? "" });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
