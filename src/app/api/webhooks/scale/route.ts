import { NextResponse } from "next/server";
import { applyBillingEvent, mappedProductCount, type BillingEventType } from "@/lib/subscriptions";
import {
  firstPresent,
  getPath,
  normalizeEventName,
  parseDate,
  readPayload,
  stableEventId,
  verifySignature,
} from "@/lib/webhooks";

export const dynamic = "force-dynamic";

/** Scale.gg / ScalePay signed events (order, subscription and refund events). */
const EVENT_TYPES: Record<string, BillingEventType> = {
  order_completed: "purchase",
  order_paid: "purchase",
  order_created: "purchase",
  purchase_completed: "purchase",
  payment_succeeded: "purchase",
  subscription_created: "purchase",
  subscription_started: "purchase",

  subscription_renewed: "renewal",
  subscription_payment_succeeded: "renewal",
  invoice_paid: "renewal",
  order_rebilled: "renewal",

  subscription_canceled: "cancel",
  subscription_cancelled: "cancel",
  subscription_cancellation: "cancel",

  refund_created: "refund",
  order_refunded: "refund",
  payment_refunded: "refund",
};

function classify(rawType: string): BillingEventType {
  if (!rawType) return "purchase";
  return EVENT_TYPES[normalizeEventName(rawType)] ?? "ignore";
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "scale",
    usage:
      "Register this URL as a Scale webhook endpoint; sign requests with SCALE_WEBHOOK_SECRET (HMAC-SHA256 of the raw body).",
    secretConfigured: Boolean(process.env.SCALE_WEBHOOK_SECRET?.trim()),
    productsMapped: mappedProductCount("scale"),
    supportedEvents: Object.keys(EVENT_TYPES),
  });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const secret = process.env.SCALE_WEBHOOK_SECRET?.trim();
  const provided = url.searchParams.get("secret") ?? request.headers.get("x-scale-secret") ?? "";

  const { raw, flat, data } = await readPayload(request);

  if (secret) {
    const signature =
      request.headers.get("x-scale-signature") ?? request.headers.get("x-webhook-signature");
    const authorized = (provided && provided === secret) || verifySignature(raw, secret, signature);
    if (!authorized) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "SCALE_WEBHOOK_SECRET is not configured on the server." },
      { status: 503 }
    );
  }

  const rawType = firstPresent(flat, ["event_type", "eventtype", "type", "event", "name", "topic"]);

  const email =
    getPath(data, ["data", "customer", "email"]) ||
    getPath(data, ["customer", "email"]) ||
    getPath(data, ["data", "buyer", "email"]) ||
    getPath(data, ["buyer", "email"]) ||
    firstPresent(flat, ["email", "buyer_email", "customer_email", "email_address"]);

  const productId =
    getPath(data, ["data", "product", "id"]) ||
    getPath(data, ["product", "id"]) ||
    getPath(data, ["data", "offer", "product_id"]) ||
    firstPresent(flat, ["product_id", "productid", "offer_id", "plan_id"]);

  const orderId =
    getPath(data, ["data", "order", "id"]) ||
    getPath(data, ["data", "id"]) ||
    getPath(data, ["order", "id"]) ||
    firstPresent(flat, ["order_id", "orderid", "subscription_id", "invoice_id", "payment_id", "id"]);

  const renewsAt = parseDate(
    getPath(data, ["data", "subscription", "current_period_end"]) ||
      getPath(data, ["subscription", "current_period_end"]) ||
      getPath(data, ["data", "subscription", "renews_at"]) ||
      firstPresent(flat, ["current_period_end", "renews_at", "renewal_date", "expires_at"])
  );

  const type = classify(rawType);
  const resolvedEventId =
    getPath(data, ["id"]) || firstPresent(flat, ["event_id", "eventid", "delivery_id"]) || orderId;

  try {
    const result = await applyBillingEvent({
      provider: "scale",
      eventId: stableEventId("scale", normalizeEventName(rawType) || "order_completed", resolvedEventId, raw),
      type,
      rawType: normalizeEventName(rawType) || "order_completed",
      email,
      productId,
      orderId,
      renewsAt,
      raw,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[webhooks/scale]", error);
    return NextResponse.json({ error: "Could not process this event." }, { status: 500 });
  }
}
