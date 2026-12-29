import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, KeyRound, ReceiptText } from "lucide-react";
import AccessCards from "@/components/marketplace/AccessCards";
import CopyKeyButton from "@/components/licensing/CopyKeyButton";
import { listOrderLicenses } from "@/lib/licensing/fulfillment";
import { formatMoney, formatShortDate, paymentProviderLabel } from "@/lib/marketplace/core";
import { getAccessViews, getOrderByNumberForViewer } from "@/lib/marketplace/commerce";
import { toObjectId } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false, follow: false } };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-[12px] text-slate-500">
        <Link href="/marketplace" className="hover:text-slate-900">
          Marketplace
        </Link>
        <span className="mx-1">/</span>
        <span className="text-slate-700">Order confirmation</span>
      </nav>
      {children}
    </div>
  );
}

export default async function OrderConfirmationPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const orderNumber = String(Array.isArray(sp.order) ? sp.order[0] : (sp.order ?? "")).trim();
  const token = String(Array.isArray(sp.token) ? sp.token[0] : (sp.token ?? "")).trim();

  if (!orderNumber) {
    return (
      <Shell>
        <div className="mkt-card p-8 text-center">
          <h1 className="mkt-heading text-2xl font-bold text-slate-900">No order selected</h1>
          <p className="mt-2 text-sm text-slate-500">Open the link from your receipt email, or find your orders and downloads in your account.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/account/orders" className="btn-primary">
              My orders
            </Link>
            <Link href="/marketplace/all" className="btn-secondary">
              Browse products
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  const found = await getOrderByNumberForViewer(orderNumber, token).catch(() => null);
  if (!found) {
    return (
      <Shell>
        <div className="mkt-card p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/10 text-amber-500">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <h1 className="mkt-heading mt-3 text-2xl font-bold text-slate-900">Order not found</h1>
          <p className="mt-2 text-sm text-slate-500">This order link is not valid, or it belongs to another account. Sign in with the account that placed the order to see it.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/login?next=%2Faccount%2Forders" className="btn-primary">
              Sign in
            </Link>
            <Link href="/marketplace" className="btn-secondary">
              Go to marketplace
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  const { order, accessToken } = found;
  const paid = Boolean(order.paidAt) && order.fulfillmentStatus !== "unfulfilled";
  const failed = ["failed", "cancelled"].includes(order.orderStatus);
  const orderOid = toObjectId(order.id);
  const accesses = orderOid && paid ? await getAccessViews({ orderId: orderOid }) : [];
  const orderLicenses = paid
    ? (await listOrderLicenses(order.id).catch(() => [])).filter((item) => item.status !== "revoked")
    : [];
  const selfLink = `/marketplace/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(accessToken)}`;

  return (
    <Shell>
      <div className={`mkt-card p-6 sm:p-8 ${paid ? "!border-emerald-400/30" : failed ? "!border-rose-400/30" : "!border-amber-400/30"}`}>
        <div className="flex items-start gap-4">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${paid ? "bg-emerald-400/15 text-emerald-500" : failed ? "bg-rose-400/15 text-rose-500" : "bg-amber-400/15 text-amber-500"}`}>
            {paid ? <CheckCircle2 className="h-6 w-6" /> : failed ? <AlertTriangle className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold tracking-wide text-slate-500 uppercase">Order {order.orderNumber}</p>
            <h1 className="mkt-heading mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              {paid ? "Payment confirmed — thank you!" : failed ? "This order was not completed" : "Waiting for payment confirmation"}
            </h1>
            {paid ? (
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Your payment is verified and your products are ready. {order.email ? `A receipt was sent to ${order.email}.` : ""} Keep this page link: it is your private access to your downloads.
              </p>
            ) : failed ? (
              <p className="mt-2 text-sm leading-6 text-slate-600">
                No access was granted for this order. If money left your account, contact support with order number {order.orderNumber}. You can start again from your cart.
              </p>
            ) : (
              <p className="mt-2 text-sm leading-6 text-slate-600">
                We have not received a verified payment confirmation yet. Access is granted automatically as soon as the payment provider confirms it — reload this page after a few seconds. Nothing is unlocked by this page alone.
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {!paid && !failed && (
            <Link href={selfLink} className="btn-primary !px-4 !py-2 text-[13px]">
              <Clock className="h-3.5 w-3.5" /> Check payment status again
            </Link>
          )}
          {failed && (
            <Link href="/marketplace/cart" className="btn-primary !px-4 !py-2 text-[13px]">
              Back to cart
            </Link>
          )}
          <Link href="/account/purchases" className="btn-secondary !px-4 !py-2 text-[13px]">
            My Purchases
          </Link>
          <Link href="/account/orders" className="btn-secondary !px-4 !py-2 text-[13px]">
            Orders &amp; receipts
          </Link>
          {paid && (
            <Link href="/account/licenses" className="btn-secondary !px-4 !py-2 text-[13px]">
              <KeyRound className="h-3.5 w-3.5" /> Licenses &amp; devices
            </Link>
          )}
          <Link href="/marketplace/all" className="btn-secondary !px-4 !py-2 text-[13px]">
            Continue shopping
          </Link>
        </div>

        {order.provider === "scale" && order.scaleNote && (
          <div className="mt-5 rounded-xl border border-brand-400/25 bg-brand-400/5 px-4 py-3">
            <p className="text-[11px] font-semibold tracking-wide text-brand-600 uppercase">What you get</p>
            <p className="mt-1 text-sm leading-6 text-slate-700">{order.scaleNote}</p>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          {paid && orderLicenses.length > 0 && (
            <section aria-labelledby="licenses-title" className="mb-6">
              <h2 id="licenses-title" className="mkt-heading mb-1 text-xl font-bold text-slate-900">
                Your software license keys
              </h2>
              <p className="mb-3 text-[13px] leading-5 text-slate-600">
                Enter your key in the software to register it. You can also remove devices and check
                your plan in{" "}
                <Link href="/account/licenses" className="font-semibold text-brand-600 hover:underline">
                  Licenses &amp; devices
                </Link>
                . A copy is in your receipt email.
              </p>
              <div className="space-y-3">
                {orderLicenses.map((item) => (
                  <article key={item.id} className="mkt-card !border-emerald-400/30 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="mkt-heading flex items-center gap-2 text-base font-bold text-slate-900">
                        <KeyRound className="h-4 w-4 text-emerald-600" /> {item.appName}
                      </h3>
                      <span className="mkt-chip">{item.plan}</span>
                    </div>
                    <div className="mt-2.5 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center">
                      <code className="min-w-0 flex-1 font-mono text-[13px] font-semibold break-all text-slate-900 select-all">
                        {item.key}
                      </code>
                      <CopyKeyButton value={item.key} className="self-start sm:self-auto" />
                    </div>
                    <p className="mt-2 text-[11.5px] text-slate-500">
                      {item.expiresAt ? `Expires ${formatShortDate(item.expiresAt)}` : "No expiry"} ·
                      Up to {item.maxDevices} {item.maxDevices === 1 ? "device" : "devices"}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}
          {paid && (
            <section aria-labelledby="access-title">
              <h2 id="access-title" className="mkt-heading mb-3 text-xl font-bold text-slate-900">
                Your products
              </h2>
              <AccessCards accesses={accesses} emptyText="Your payment is confirmed. Access records are being created — reload this page in a moment." />
            </section>
          )}
        </div>

        <aside className="mkt-card h-fit p-5">
          <h2 className="mkt-heading flex items-center gap-2 text-base font-semibold text-slate-900">
            <ReceiptText className="h-4 w-4" /> Receipt
          </h2>
          <dl className="mt-3 space-y-2 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Order</dt>
              <dd className="font-medium text-slate-800">{order.orderNumber}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Date</dt>
              <dd className="font-medium text-slate-800">{formatShortDate(order.createdAt)}</dd>
            </div>
            {order.email && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Email</dt>
                <dd className="truncate font-medium text-slate-800">{order.email}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Payment method</dt>
              <dd className="font-medium text-slate-800">{order.totalCents === 0 ? "Free order" : paymentProviderLabel(order.provider)}</dd>
            </div>
            {order.transactionRef && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Reference</dt>
                <dd className="max-w-[170px] truncate text-right font-mono text-[11px] text-slate-600" title={order.transactionRef}>
                  {order.transactionRef}
                </dd>
              </div>
            )}
          </dl>

          <ul className="mt-4 space-y-2 border-t border-slate-200/60 pt-4 text-[13px]">
            {order.items.map((item) => (
              <li key={item.productId} className="flex justify-between gap-3">
                <span className="min-w-0 text-slate-700">
                  <span className="block truncate font-medium">{item.title}</span>
                  <span className="text-[11px] text-slate-500">Qty {item.quantity}</span>
                </span>
                <span className="shrink-0 font-semibold text-slate-800">{formatMoney(item.unitPriceCents * item.quantity, order.currency)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-slate-200/60 pt-4 text-[13px]">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium text-slate-800">{formatMoney(order.subtotalCents, order.currency)}</dd>
            </div>
            {order.discountCents > 0 && (
              <div className="flex justify-between text-emerald-500">
                <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                <dd>−{formatMoney(order.discountCents, order.currency)}</dd>
              </div>
            )}
            {order.taxCents > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Tax</dt>
                <dd className="font-medium text-slate-800">{formatMoney(order.taxCents, order.currency)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-slate-200/60 pt-3">
              <dt className="mkt-heading font-semibold text-slate-900">Total</dt>
              <dd className="mkt-heading text-xl font-bold text-slate-900">{formatMoney(order.totalCents, order.currency)}</dd>
            </div>
            {order.refundedCents > 0 && (
              <div className="flex justify-between text-amber-500">
                <dt>Refunded</dt>
                <dd>−{formatMoney(order.refundedCents, order.currency)}</dd>
              </div>
            )}
          </dl>
          {order.orderStatus && (
            <p className="mt-3 text-[11px] text-slate-500">
              Status: {order.orderStatus.replace(/_/g, " ")} · Payment: {order.paymentStatus.replace(/_/g, " ")}
            </p>
          )}
        </aside>
      </div>
    </Shell>
  );
}
