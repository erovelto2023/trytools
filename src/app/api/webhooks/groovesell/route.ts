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

/** GrooveSell fulfilment webhook: Product Funnels → product → Fulfillment. */
const EVENT_TYPES: Record<string, BillingEventType> = {
  sale_completed: "purchase",
  sale: "purchase",
  purchase: "purchase",
  purchase_completed: "purchase",
  order_completed: "purchase",
  order_created: "purchase",
  product_purchased: "purchase",
  new_sale: "purchase",

  sale_rebilled: "renewal",
  rebill: "renewal",
  rebilled: "renewal",
  subscription_renewed: "renewal",
  recurring_payment: "renewal",
  invoice_paid: "renewal",

  sale_refunded: "refund",
  refund: "refund",
  refunded: "refund",
  refund_created: "refund",

  subscription_canceled: "cancel",
  subscription_cancelled: "cancel",
  cancellation: "cancel",
  canceled: "cancel",
  cancelled: "cancel",

  cart_abandoned: "ignore",
  abandoned_cart: "ignore",
};

function classify(rawType: string): BillingEventType {
  if (!rawType) return "purchase";
  return EVENT_TYPES[normalizeEventName(rawType)] ?? "ignore";
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "groovesell",
    usage:
      "Point each GrooveSell product's Fulfillment webhook at this URL with ?secret=<GROOVESELL_WEBHOOK_SECRET>.",
    secretConfigured: Boolean(process.env.GROOVESELL_WEBHOOK_SECRET?.trim()),
    signatureConfigured: Boolean(process.env.GROOVESELL_SIGNING_SECRET?.trim()),
    productsMapped: mappedProductCount("groovesell"),
    supportedEvents: Object.keys(EVENT_TYPES),
  });
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const secret = process.env.GROOVESELL_WEBHOOK_SECRET?.trim();
  const provided = url.searchParams.get("secret") ?? request.headers.get("x-groovesell-secret") ?? "";

  if (secret) {
    if (provided !== secret) {
      return NextResponse.json({ error: "Invalid webhook secret." }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "GROOVESELL_WEBHOOK_SECRET is not configured on the server." },
      { status: 503 }
    );
  }

  const { raw, flat, data } = await readPayload(request);

  const signingSecret = process.env.GROOVESELL_SIGNING_SECRET?.trim();
  if (signingSecret) {
    const signature =
      request.headers.get("x-groovesell-signature") ?? request.headers.get("x-groove-signature");
    if (!verifySignature(raw, signingSecret, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
  }

  const rawType = firstPresent(flat, [
    "event",
    "event_type",
    "eventtype",
    "type",
    "notification_type",
    "notificationtype",
    "trigger",
    "webhook_type",
  ]);

  const email = firstPresent(flat, [
    "buyer_email",
    "customer_email",
    "payer_email",
    "email",
    "email_address",
    "contact_email",
    "buyeremail",
    "customeremail",
  ]);

  const productId =
    getPath(data, ["data", "product", "id"]) ||
    getPath(data, ["product", "id"]) ||
    firstPresent(flat, [
      "product_id",
      "productid",
      "productid",
      "funnel_product_id",
      "item_id",
      "pricepoint_id",
      "product",
    ]);

  const orderId =
    getPath(data, ["data", "order", "id"]) ||
    firstPresent(flat, [
      "order_id",
      "orderid",
      "sale_id",
      "saleid",
      "transaction_id",
      "transactionid",
      "invoice_id",
      "invoiceid",
      "purchase_id",
      "payment_id",
    ]);

  const renewsAt = parseDate(
    firstPresent(flat, [
      "next_rebill_date",
      "next_rebilling_date",
      "next_billing_date",
      "rebill_date",
      "renewal_date",
      "subscription_end",
      "expires_at",
      "expiry_date",
    ])
  );

  const type = classify(rawType);
  const resolvedEventId =
    firstPresent(flat, ["event_id", "eventid", "notification_id", "webhook_id"]) ||
    orderId ||
    "";

  try {
    const result = await applyBillingEvent({
      provider: "groovesell",
      eventId: stableEventId("groovesell", normalizeEventName(rawType) || "sale_completed", resolvedEventId, raw),
      type,
      rawType: normalizeEventName(rawType) || "sale_completed",
      email,
      productId,
      orderId,
      renewsAt,
      raw,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[webhooks/groovesell]", error);
    return NextResponse.json({ error: "Could not process this event." }, { status: 500 });
  }
}
