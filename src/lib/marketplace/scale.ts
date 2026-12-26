import { createHash } from "node:crypto";
import { dbConnect } from "@/lib/mongodb";
import { firstPresent, getPath, normalizeEventName, payloadScalars, type FlatPayload } from "@/lib/webhooks";
import { parsePriceToCents } from "./core";
import { fulfilScalePurchase, refundScaleOrderByReference, type ScaleResult } from "./commerce";
import { MarketplaceProduct } from "./models";

/**
 * ScalePay marketplace fulfilment.
 *
 * The /api/webhooks/scale route serves both membership plans and marketplace
 * products. An admin pastes the ScalePay checkout link or embed code on a
 * product (which gives its campaign ID) and may add the ScalePay product ID.
 * A paid ScalePay sale matched to either ID becomes a fulfilled marketplace
 * order; a refund revokes access.
 */

/** Paid events. Unpaid events such as order_created and failed payments are excluded on purpose. */
const PURCHASE_EVENTS = new Set([
  "order_completed",
  "order_paid",
  "purchase_completed",
  "payment_succeeded",
  "sale_completed",
  "order_succeeded",
  "order_fulfilled",
  "subscription_created",
  "subscription_started",
]);
/** Refund events. refund_requested is only a request, not a refund. */
const REFUND_EVENTS = new Set(["refund_created", "order_refunded", "payment_refunded", "refund_completed", "refund_processed", "charge_refunded"]);

export type ScaleMarketplaceResult = { handled: boolean; status?: ScaleResult["status"]; message?: string; orderNumber?: string };

/** Scale app events arrive as "scalepay.sale.completed"; the event lists use the short form "sale_completed". */
function eventKey(rawType: string): string {
  return normalizeEventName(rawType).replace(/^scalepay_/, "");
}

/** "purchase" or "refund" for ScalePay sale/refund event names, else "". */
export function scaleEventKind(rawType: string): "purchase" | "refund" | "" {
  const type = eventKey(rawType);
  return PURCHASE_EVENTS.has(type) ? "purchase" : REFUND_EVENTS.has(type) ? "refund" : "";
}

/**
 * Finds the marketplace product linked to any of the given ScalePay IDs
 * (case-insensitive). A product ID match wins over a campaign ID match; a
 * checkout (card) ID is the last resort.
 */
async function findScaleProduct(values: string[]): Promise<{ id: string; title: string } | null> {
  const candidates = [...new Set(values.map((value) => String(value ?? "").trim().slice(0, 200)).filter(Boolean))].slice(0, 100);
  if (!candidates.length) return null;
  await dbConnect();
  const rows = (await MarketplaceProduct.find({
    deletedAt: null,
    $or: [{ scaleProductId: { $in: candidates } }, { scaleCampaignId: { $in: candidates } }, { scaleCardId: { $in: candidates } }],
  })
    .collation({ locale: "en", strength: 2 })
    .select("_id title scaleProductId scaleCampaignId scaleCardId")
    .limit(10)
    .lean()) as { _id: unknown; title?: string; scaleProductId?: string; scaleCampaignId?: string; scaleCardId?: string }[];
  if (!rows.length) return null;
  const known = new Set(candidates.map((value) => value.toLowerCase()));
  const rank = (row: (typeof rows)[number]) =>
    known.has(String(row.scaleProductId ?? "").toLowerCase()) ? 0 : known.has(String(row.scaleCampaignId ?? "").toLowerCase()) ? 1 : 2;
  rows.sort((a, b) => rank(a) - rank(b));
  return { id: String(rows[0]._id), title: String(rows[0].title ?? "") };
}

/** Number of marketplace products linked to ScalePay (shown on the webhook status endpoint). */
export async function countScaleProducts(): Promise<number> {
  try {
    await dbConnect();
    return await MarketplaceProduct.countDocuments({ deletedAt: null, $or: [{ scaleProductId: { $ne: "" } }, { scaleCampaignId: { $ne: "" } }] });
  } catch {
    return 0;
  }
}

/** Reads the amount reported by ScalePay into cents, or null when absent or unclear. Informational only. */
function parseScaleAmountCents(flat: FlatPayload): number | null {
  const centsRaw = firstPresent(flat, ["amount_cents", "total_cents", "price_cents"]);
  if (centsRaw && /^\d+(\.0+)?$/.test(centsRaw.trim())) return Math.round(Number(centsRaw));
  const raw = firstPresent(flat, ["amount", "total", "total_amount", "order_total", "amount_paid", "price"]);
  if (!raw) return null;
  return parsePriceToCents(raw.trim().replace(/^[A-Z]{3}\s*/i, ""));
}

/**
 * Handles one verified ScalePay webhook payload for marketplace products.
 * Returns handled=false when the event is not a product sale/refund or no
 * marketplace product matches an ID in the payload (the plan logic then runs).
 */
export async function handleScaleMarketplaceEvent(input: {
  rawType: string;
  flat: FlatPayload;
  data: unknown;
  raw: string;
  email: string;
  orderId: string;
}): Promise<ScaleMarketplaceResult> {
  const type = eventKey(input.rawType);
  const kind = scaleEventKind(input.rawType);
  const isPurchase = kind === "purchase";
  const isRefund = kind === "refund";
  if (!isPurchase && !isRefund) return { handled: false };

  const product = await findScaleProduct(payloadScalars(input.data));
  if (isPurchase && !product) return { handled: false };

  const email = String(input.email ?? "").trim().toLowerCase().slice(0, 254);
  const name =
    firstPresent(input.flat, ["customer_name", "buyer_name", "customer_full_name", "full_name"]) ||
    getPath(input.data, ["data", "customer", "name"]) ||
    getPath(input.data, ["data", "sale", "customer", "name"]) ||
    getPath(input.data, ["customer", "name"]) ||
    getPath(input.data, ["sale", "customer", "name"]) ||
    getPath(input.data, ["data", "buyer", "name"]) ||
    getPath(input.data, ["buyer", "name"]);

  if (isPurchase && product) {
    const orderRef = String(input.orderId ?? "").trim().slice(0, 280);
    /* Fallback reference for payloads without an order id: stable hash of the event. */
    const reference = orderRef || `s-${createHash("sha256").update(`scale:${type}:${product.id}:${email}:${input.raw}`).digest("hex").slice(0, 24)}`;
    const result = await fulfilScalePurchase({
      rawType: type,
      productId: product.id,
      email,
      name,
      reference,
      amountCents: parseScaleAmountCents(input.flat),
    });
    return { handled: true, status: result.status, message: result.message, orderNumber: result.orderNumber };
  }

  /* Refund: try every order/sale reference the payload carries, then fall back to buyer email + product. */
  const refs = [
    ...new Set(
      [
        input.orderId,
        input.flat.order_id,
        input.flat.orderid,
        input.flat.sale_id,
        input.flat.saleid,
        input.flat.payment_id,
        input.flat.paymentid,
        input.flat.transaction_id,
        input.flat.transactionid,
        input.flat.subscription_id,
      ]
        .map((value) => String(value ?? "").trim())
        .filter(Boolean)
    ),
  ];
  let last: ScaleResult = { ok: false, status: "ignored", message: "No marketplace order matches this ScalePay refund." };
  for (const reference of refs) {
    last = await refundScaleOrderByReference({ reference, productId: product?.id, email, rawType: type });
    if (last.ok || last.status === "error") break;
  }
  if (!last.ok && last.status === "ignored" && product && email) {
    last = await refundScaleOrderByReference({ reference: "", productId: product.id, email, rawType: type });
  }
  /* No marketplace order matched: let the plan logic handle a plan refund. */
  if (last.status === "ignored") return { handled: false };
  return { handled: true, status: last.status, message: last.message, orderNumber: last.orderNumber };
}
