import { User } from "@/lib/models";
import { formatMoney } from "./core";
import { getSettings } from "./data";
import { sendMarketplaceEmail } from "./email";

/**
 * Emails to the store owner about ScalePay activity: each fulfilled sale, each
 * processed refund, each failure and each paid sale that no product matched.
 * Sent to the marketplace support email, or to the admin account email when no
 * support email is set.
 */

/** Public site URL without a trailing slash (also used for receipt links). */
export function siteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.SITE_URL || process.env.APP_URL || "http://127.0.0.1:3000";
  return raw.replace(/\/+$/, "");
}

export type ScaleAlertOrder = {
  orderId: string;
  orderNumber: string;
  buyerEmail: string;
  buyerName?: string;
  productTitle?: string;
  amountCents?: number;
  currency?: string;
  reference?: string;
  rawType?: string;
  accessRevoked?: boolean;
};

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function sendOwnerAlert(subject: string, lines: string[], orderId = ""): Promise<void> {
  const settings = await getSettings();
  const storeName = settings.storeName || "Your store";
  let to = String(settings.supportEmail ?? "").trim();
  if (!isEmail(to)) {
    const admin = (await User.findOne({ role: "admin" }).sort({ createdAt: 1 }).select("email").lean()) as { email?: string } | null;
    to = String(admin?.email ?? "").trim();
  }
  if (!isEmail(to)) return;
  await sendMarketplaceEmail({
    kind: "sale_alert",
    to,
    subject: `[${storeName}] ${subject}`.slice(0, 200),
    text: lines.filter((line) => line !== "").join("\n"),
    orderId,
  });
}

function orderLink(orderId: string): string {
  return `${siteOrigin()}/admin/marketplace/orders${orderId ? `/${orderId}` : ""}`;
}

function money(cents: number | undefined, currency: string | undefined): string {
  return formatMoney(Math.round(Number(cents) || 0), String(currency || "USD"));
}

function eventLines(input: { reference?: string; rawType?: string }): string[] {
  return [input.reference ? `ScalePay reference: ${input.reference}` : "", input.rawType ? `Event: ${input.rawType}` : ""];
}

/** Emails the owner after a ScalePay sale is fulfilled. */
export async function alertScaleSale(order: ScaleAlertOrder): Promise<void> {
  await sendOwnerAlert(
    `ScalePay sale: ${order.orderNumber || order.reference || "new order"}`,
    [
      "ScalePay sale fulfilled.",
      "",
      order.productTitle ? `Product: ${order.productTitle}` : "",
      `Buyer: ${[order.buyerName, order.buyerEmail ? `<${order.buyerEmail}>` : ""].filter(Boolean).join(" ")}`,
      `Amount: ${money(order.amountCents, order.currency)}`,
      order.orderNumber ? `Order: ${order.orderNumber}` : "",
      ...eventLines(order),
      "",
      `Open the order: ${orderLink(order.orderId)}`,
    ],
    order.orderId
  );
}

/** Emails the owner after a ScalePay refund is processed. */
export async function alertScaleRefund(order: ScaleAlertOrder): Promise<void> {
  await sendOwnerAlert(
    `ScalePay refund: ${order.orderNumber || order.reference || "order"}`,
    [
      "ScalePay refund processed.",
      "",
      order.orderNumber ? `Order: ${order.orderNumber}` : "",
      order.productTitle ? `Product: ${order.productTitle}` : "",
      order.buyerEmail ? `Buyer: ${order.buyerEmail}` : "",
      `Refunded: ${money(order.amountCents, order.currency)}`,
      `Access: ${order.accessRevoked ? "revoked" : "still active"}`,
      ...eventLines(order),
      "",
      `Open the order: ${orderLink(order.orderId)}`,
    ],
    order.orderId
  );
}

/** Emails the owner when a ScalePay sale or refund fails to process. */
export async function alertScaleFailure(reason: string, context: { rawType?: string; email?: string; reference?: string } = {}): Promise<void> {
  await sendOwnerAlert(`ScalePay fulfilment failed: ${context.reference || context.email || context.rawType || "event"}`, [
    "A ScalePay event could not be fulfilled or processed. Check it in ScalePay and in the admin.",
    "",
    `Reason: ${reason}`,
    context.email ? `Buyer: ${context.email}` : "",
    ...eventLines(context),
    "",
    `Open orders: ${orderLink("")}`,
  ]);
}

/** Emails the owner when ScalePay reports a paid sale that no marketplace product or plan fulfilled. */
export async function alertScaleUnmatched(input: { rawType: string; email?: string; reference?: string; detail?: string }): Promise<void> {
  await sendOwnerAlert(`ScalePay payment not fulfilled: ${input.reference || input.email || input.rawType}`, [
    "ScalePay reported a paid sale, but no marketplace product or plan fulfilled it. No order was created.",
    "",
    input.email ? `Buyer: ${input.email}` : "Buyer: (no email in the event)",
    input.detail ? `Detail: ${input.detail}` : "",
    ...eventLines(input),
    "",
    "Link the product's ScalePay checkout link or product ID under Admin → Marketplace → Products → Files & delivery, then check the sale in ScalePay.",
    `Open orders: ${orderLink("")}`,
  ]);
}
