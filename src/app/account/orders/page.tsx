import Link from "next/link";
import { redirect } from "next/navigation";
import { formatMoney, formatShortDate, paymentProviderLabel } from "@/lib/marketplace/core";
import { getCurrentUser } from "@/lib/auth";
import { listOrdersForCustomer } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export const metadata = { title: "Orders & receipts" };

export default async function AccountOrdersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/orders");
  const orders = await listOrdersForCustomer(user.id, user.email);

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">Orders &amp; receipts</h1>
      <p className="mt-1 mb-5 text-sm text-slate-500">Every order on this account, with its items, totals, payment status and refunds.</p>

      {orders.length === 0 ? (
        <div className="mkt-card p-8 text-center">
          <p className="text-sm text-slate-500">No orders yet. Your receipts will be listed here after your first checkout.</p>
          <Link href="/marketplace/all" className="btn-primary mt-3">
            Browse products
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article key={order.id} className="mkt-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="mkt-heading text-base font-semibold text-slate-900">Order {order.orderNumber}</h2>
                  <p className="mt-0.5 text-[12px] text-slate-500">
                    {formatShortDate(order.createdAt)} · {order.totalCents === 0 ? "Free order" : paymentProviderLabel(order.provider)}
                    {order.paidAt ? ` · Paid ${formatShortDate(order.paidAt)}` : ""}
                    {order.transactionRef ? ` · Ref ${order.transactionRef}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mkt-chip capitalize">{order.orderStatus.replace(/_/g, " ")}</span>
                  <span className="mkt-chip capitalize">{order.paymentStatus.replace(/_/g, " ")}</span>
                </div>
              </div>

              <ul className="mt-4 divide-y divide-slate-200/60 text-[13px]">
                {order.items.map((item) => (
                  <li key={item.productId} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <Link href={`/marketplace/product/${item.slug}`} className="block truncate font-medium text-slate-800 hover:text-brand-600">
                        {item.title}
                      </Link>
                      <span className="text-[11px] text-slate-500">Qty {item.quantity}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-slate-800">{formatMoney(item.unitPriceCents * item.quantity, order.currency)}</span>
                  </li>
                ))}
              </ul>

              <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-200/60 pt-3 text-[13px]">
                <div className="flex gap-1.5">
                  <dt className="text-slate-500">Subtotal</dt>
                  <dd className="font-medium text-slate-800">{formatMoney(order.subtotalCents, order.currency)}</dd>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex gap-1.5 text-emerald-500">
                    <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                    <dd>−{formatMoney(order.discountCents, order.currency)}</dd>
                  </div>
                )}
                {order.taxCents > 0 && (
                  <div className="flex gap-1.5">
                    <dt className="text-slate-500">Tax</dt>
                    <dd className="font-medium text-slate-800">{formatMoney(order.taxCents, order.currency)}</dd>
                  </div>
                )}
                {order.refundedCents > 0 && (
                  <div className="flex gap-1.5 text-amber-500">
                    <dt>Refunded</dt>
                    <dd>−{formatMoney(order.refundedCents, order.currency)}</dd>
                  </div>
                )}
                <div className="ml-auto flex items-baseline gap-2">
                  <dt className="mkt-heading font-semibold text-slate-900">Total</dt>
                  <dd className="mkt-heading text-lg font-bold text-slate-900">{formatMoney(order.totalCents, order.currency)}</dd>
                </div>
              </dl>

              <div className="mt-3 flex flex-wrap gap-3 text-[12px]">
                {order.paidAt && order.fulfillmentStatus !== "revoked" && (
                  <Link href="/account/purchases" className="font-semibold text-brand-600 hover:underline">
                    Open downloads
                  </Link>
                )}
                <Link href={`/marketplace/order-confirmation?order=${encodeURIComponent(order.orderNumber)}`} className="font-medium text-slate-500 hover:text-slate-900">
                  View receipt page
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
