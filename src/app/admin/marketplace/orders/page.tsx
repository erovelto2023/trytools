import Link from "next/link";
import { formatMoney, formatShortDate, ORDER_STATUS_OPTIONS, paymentProviderLabel } from "@/lib/marketplace/core";
import { listAdminOrders } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = first(sp.q).trim().slice(0, 80);
  const status = first(sp.status);
  const page = Math.max(1, Math.floor(Number(first(sp.page))) || 1);
  const data = await listAdminOrders({ q, status, page, limit: 25 });

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return `/admin/marketplace/orders${qs ? `?${qs}` : ""}`;
  };

  const th = "px-3 py-2.5 text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase";
  const td = "px-3 py-2.5 text-[12.5px] text-slate-600 align-middle";

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900">Orders</h1>
      <p className="mt-0.5 text-[13px] text-slate-500">{data.total} {data.total === 1 ? "order" : "orders"}. Search by order number, email, name, coupon or transaction reference. Open an order to refund, revoke access or resend the receipt.</p>

      <form method="get" action="/admin/marketplace/orders" className="mkt-card mt-4 flex flex-wrap items-end gap-2 p-3">
        <div className="min-w-52 flex-1">
          <label htmlFor="ord-q" className="label">Search orders</label>
          <input id="ord-q" name="q" defaultValue={q} placeholder="TT-2026-…, email, name, reference" className="field !py-2 text-[13px]" />
        </div>
        <div className="w-48">
          <label htmlFor="ord-status" className="label">Status</label>
          <select id="ord-status" name="status" defaultValue={status} className="field !py-2 text-[13px]">
            <option value="">All orders</option>
            <option value="pending">Pending / awaiting payment</option>
            <option value="paid">Paid / processing / completed</option>
            <option value="refunded">Refunded / partially refunded</option>
            {ORDER_STATUS_OPTIONS.filter((entry) => !["pending", "awaiting_payment", "paid", "processing", "completed", "refunded", "partially_refunded"].includes(entry.id)).map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.label}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]">Filter</button>
        {(q || status) && <Link href="/admin/marketplace/orders" className="btn-secondary !px-4 !py-2 text-[13px]">Reset</Link>}
      </form>

      {data.items.length === 0 ? (
        <div className="mkt-card mt-4 p-10 text-center">
          <h2 className="mkt-heading text-lg font-semibold text-slate-900">No orders found</h2>
          <p className="mt-1 text-sm text-slate-500">{q || status ? "No order matches these filters." : "Orders appear here as soon as a customer checks out."}</p>
        </div>
      ) : (
        <div className="mkt-card mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse">
            <thead className="border-b border-slate-200/60">
              <tr>
                <th className={th}>Order</th>
                <th className={th}>Date</th>
                <th className={th}>Customer</th>
                <th className={th}>Items</th>
                <th className={th}>Total</th>
                <th className={th}>Payment</th>
                <th className={th}>Status</th>
                <th className={th}>Fulfillment</th>
                <th className={`${th} text-right`}>Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50">
              {data.items.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/60">
                  <td className={td}>
                    <Link href={`/admin/marketplace/orders/${order.id}`} className="font-semibold text-brand-600 hover:underline">{order.orderNumber}</Link>
                    {order.couponCode && <span className="block text-[11px] text-slate-500">Coupon {order.couponCode}</span>}
                  </td>
                  <td className={td}>{formatShortDate(order.createdAt)}</td>
                  <td className={td}>
                    <span className="block max-w-[170px] truncate font-medium text-slate-800">{order.name || "—"}</span>
                    <span className="block max-w-[170px] truncate text-[11px] text-slate-500">{order.email || "—"}</span>
                  </td>
                  <td className={td}>
                    <span className="block max-w-[180px] truncate" title={order.items.map((item) => item.title).join(", ")}>{order.items[0]?.title || "—"}</span>
                    {order.items.length > 1 && <span className="text-[11px] text-slate-500">+{order.items.length - 1} more</span>}
                  </td>
                  <td className={td}>
                    <span className="font-semibold text-slate-800">{formatMoney(order.totalCents, order.currency)}</span>
                    {order.refundedCents > 0 && <span className="block text-[11px] text-amber-500">−{formatMoney(order.refundedCents, order.currency)} refunded</span>}
                  </td>
                  <td className={td}>
                    {order.totalCents === 0 ? "Free" : paymentProviderLabel(order.provider)}
                    <span className="block text-[11px] text-slate-500 capitalize">{order.paymentStatus.replace(/_/g, " ")}</span>
                  </td>
                  <td className={td}><span className="mkt-chip capitalize">{order.orderStatus.replace(/_/g, " ")}</span></td>
                  <td className={td}><span className="capitalize">{order.fulfillmentStatus}</span></td>
                  <td className={`${td} text-right`}>
                    <Link href={`/admin/marketplace/orders/${order.id}`} className="rounded-lg px-2 py-1 text-[12px] font-semibold text-brand-600 hover:bg-blue-400/10">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.pageCount > 1 && (
        <nav aria-label="Orders pagination" className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[12.5px]">
          {data.page > 1 && <Link href={pageHref(data.page - 1)} className="btn-secondary !px-3.5 !py-1.5 text-[12.5px]">← Previous</Link>}
          <span className="text-slate-500">Page {data.page} of {data.pageCount}</span>
          {data.page < data.pageCount && <Link href={pageHref(data.page + 1)} className="btn-secondary !px-3.5 !py-1.5 text-[12.5px]">Next →</Link>}
        </nav>
      )}
    </div>
  );
}
