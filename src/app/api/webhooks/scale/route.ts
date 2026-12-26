import { NextResponse } from "next/server";
import { applyBillingEvent, mappedProductCount, type BillingEventType } from "@/lib/subscriptions";
import { alertScaleFailure, alertScaleUnmatched } from "@/lib/marketplace/alerts";
import { countScaleProducts, handleScaleMarketplaceEvent, scaleEventKind } from "@/lib/marketplace/scale";
import {
  findEmail,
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
  sale_completed: "purchase",
  order_succeeded: "purchase",
  order_fulfilled: "purchase",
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
  refund_processed: "refund",
  refund_completed: "refund",
  charge_refunded: "refund",
};

function classify(rawType: string): BillingEventType {
  if (!rawType) return "purchase";
  /* Scale app events arrive as "scalepay.subscription.created"; the table uses the short form. */
  const key = normalizeEventName(rawType).replace(/^scalepay_/, "");
  return EVENT_TYPES[key] ?? "ignore";
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "scale",
    usage:
      "Register this URL as a ScalePay webhook endpoint; sign requests with SCALE_WEBHOOK_SECRET (HMAC-SHA256 of the raw body). Marketplace products are matched by the campaign or product ID saved on the product; plan events use SCALE_PRODUCT_PRO / SCALE_PRODUCT_PREMIUM. Sale/refund event names such as sale_completed, scalepay.sale.completed, order_paid, refund_processed and order_refunded are accepted.",
    secretConfigured: Boolean(process.env.SCALE_WEBHOOK_SECRET?.trim()),
    productsMapped: mappedProductCount("scale"),
    marketplaceProductsMapped: await countScaleProducts(),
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

  const rawType = firstPresent(flat, ["event_type", "eventtype", "type", "event", "name", "topic"]) || request.headers.get("x-scale-event") || "";

  const email = findEmail(data) || firstPresent(flat, ["email", "buyer_email", "customer_email", "email_address"]);

  const productId =
    getPath(data, ["data", "product", "id"]) ||
    getPath(data, ["product", "id"]) ||
    getPath(data, ["data", "offer", "product_id"]) ||
    firstPresent(flat, ["product_id", "productid", "offer_id", "plan_id"]);

  /* Sale/order reference: nested order, sale, purchase... objects first; the event id is the last resort. */
  const orderId =
    getPath(data, ["data", "order", "id"]) ||
    getPath(data, ["data", "sale", "id"]) ||
    getPath(data, ["data", "purchase", "id"]) ||
    getPath(data, ["data", "payment", "id"]) ||
    getPath(data, ["data", "transaction", "id"]) ||
    getPath(data, ["data", "subscription", "id"]) ||
    getPath(data, ["order", "id"]) ||
    getPath(data, ["sale", "id"]) ||
    getPath(data, ["purchase", "id"]) ||
    getPath(data, ["payment", "id"]) ||
    getPath(data, ["subscription", "id"]) ||
    getPath(data, ["data", "id"]) ||
    firstPresent(flat, ["order_id", "orderid", "sale_id", "saleid", "purchase_id", "purchaseid", "subscription_id", "subscriptionid", "invoice_id", "invoiceid", "payment_id", "paymentid", "transaction_id", "transactionid"]) ||
    getPath(data, ["id"]) ||
    firstPresent(flat, ["id"]);

  const renewsAt = parseDate(
    getPath(data, ["data", "subscription", "current_period_end"]) ||
      getPath(data, ["subscription", "current_period_end"]) ||
      getPath(data, ["data", "subscription", "renews_at"]) ||
      firstPresent(flat, ["current_period_end", "renews_at", "renewal_date", "expires_at"])
  );

  const type = classify(rawType);
  const resolvedEventId =
    getPath(data, ["id"]) || firstPresent(flat, ["event_id", "eventid", "delivery_id"]) || orderId;

  /* Marketplace products first: a ScalePay campaign ID or product ID saved on a product fulfils that product. */
  try {
    const marketplace = await handleScaleMarketplaceEvent({ rawType, flat, data, raw, email, orderId });
    if (marketplace.handled) return NextResponse.json({ ok: true, ...marketplace });
  } catch (error) {
    console.error("[webhooks/scale] marketplace", error);
    await alertScaleFailure(error instanceof Error ? error.message.slice(0, 200) : "Unexpected marketplace webhook error", { rawType, email, reference: orderId }).catch(() => {});
    return NextResponse.json({ error: "Could not process this marketplace event." }, { status: 500 });
  }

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

    /* A paid ScalePay event that neither a marketplace product nor a plan fulfilled: tell the owner. */
    if ((result.status === "ignored" || result.status === "error") && scaleEventKind(rawType) === "purchase") {
      await alertScaleUnmatched({ rawType, email, reference: orderId, detail: result.message }).catch(() => {});
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[webhooks/scale]", error);
    return NextResponse.json({ error: "Could not process this event." }, { status: 500 });
  }
}
