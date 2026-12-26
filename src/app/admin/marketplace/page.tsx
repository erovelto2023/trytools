import Link from "next/link";
import { AlertTriangle, BarChart3, ExternalLink, Plus, ReceiptText, Ticket, FolderPlus } from "lucide-react";
import { getDashboardStats } from "@/lib/marketplace/analytics";
import { formatMoney, formatShortDate } from "@/lib/marketplace/core";
import { getSettings } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export default async function MarketplaceAdminDashboard() {
  const settings = await getSettings();
  const stats = await getDashboardStats(settings.currency);
  const maxDay = Math.max(1, ...stats.salesByDay.map((day) => day.cents));

  const cards = [
    { label: "Total products", value: String(stats.totalProducts), hint: `${stats.publishedProducts} published · ${stats.draftProducts} drafts` },
    { label: "Published products", value: String(stats.publishedProducts), hint: `${stats.scheduledProducts} scheduled · ${stats.archivedProducts} archived` },
    { label: "Total orders", value: String(stats.totalOrders), hint: `${stats.completedOrders} completed` },
    { label: "Pending orders", value: String(stats.pendingOrders), hint: "Pending or awaiting payment" },
    { label: "Gross revenue", value: formatMoney(stats.grossRevenueCents, stats.currency), hint: "Paid orders, before refunds" },
    { label: "Net revenue", value: formatMoney(stats.netRevenueCents, stats.currency), hint: `After ${formatMoney(stats.refundsCents, stats.currency)} refunded` },
    { label: "Customers", value: String(stats.customers), hint: "Distinct order emails" },
    { label: "Products needing attention", value: String(stats.attention.length), hint: "Drafts or incomplete live products" },
  ];

  const quick = [
    { href: "/admin/marketplace/products/new", label: "Add product", icon: Plus },
    { href: "/admin/marketplace/categories", label: "Add category", icon: FolderPlus },
    { href: "/admin/marketplace/coupons", label: "Create coupon", icon: Ticket },
    { href: "/admin/marketplace/orders", label: "View orders", icon: ReceiptText },
    { href: "/admin/marketplace/analytics", label: "View analytics", icon: BarChart3 },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mkt-heading text-2xl font-bold text-slate-900">Marketplace administration</h1>
          <p className="mt-0.5 text-[13px] text-slate-500">Live numbers from the marketplace database. Revenue counts verified paid orders only.</p>
        </div>
        <Link href="/marketplace" target="_blank" className="btn-secondary !px-4 !py-2 text-[12.5px]">
          View storefront <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="mkt-card p-4">
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{card.label}</p>
            <p className="mkt-heading mt-1 text-2xl font-bold text-slate-900">{card.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {quick.map((action) => (
          <Link key={action.href} href={action.href} className="btn-secondary !px-4 !py-2 text-[12.5px]">
            <action.icon className="h-3.5 w-3.5" /> {action.label}
          </Link>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <section className="mkt-card p-4 sm:p-5">
          <h2 className="mkt-heading text-base font-semibold text-slate-900">Sales — last 14 days</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">Paid order totals per day (UTC).</p>
          <div className="mt-4 flex h-36 items-end gap-1.5" role="img" aria-label="Bar chart of paid sales per day for the last 14 days">
            {stats.salesByDay.map((day) => {
              const height = day.cents > 0 ? Math.max(6, Math.round((day.cents / maxDay) * 100)) : 2;
              return (
                <div key={day.day} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${day.day}: ${formatMoney(day.cents, stats.currency)} · ${day.orders} order(s)`}>
                  <div className={`w-full rounded-t-md ${day.cents > 0 ? "bg-gradient-to-t from-[#2563eb] to-[#5cc8ff]" : "bg-slate-200/70"}`} style={{ height: `${height}%` }} />
                  <span className="text-[9px] text-slate-500">{day.day.slice(8)}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-200/60 pt-3 text-[12px] text-slate-500">
            <span>14-day total: <strong className="text-slate-800">{formatMoney(stats.salesByDay.reduce((sum, day) => sum + day.cents, 0), stats.currency)}</strong></span>
            <span>14-day orders: <strong className="text-slate-800">{stats.salesByDay.reduce((sum, day) => sum + day.orders, 0)}</strong></span>
          </div>
        </section>

        <section className="mkt-card p-4 sm:p-5">
          <h2 className="mkt-heading text-base font-semibold text-slate-900">Best-selling products</h2>
          {stats.bestSellers.length === 0 ? (
            <p className="mt-3 text-[13px] text-slate-500">No sales recorded yet. Best sellers appear here after the first paid order.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200/50">
              {stats.bestSellers.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-4 shrink-0 text-[12px] font-bold text-slate-400">{index + 1}</span>
                  <Link href={`/admin/marketplace/products/${item.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 hover:text-brand-600">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" className="h-9 w-12 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="block h-9 w-12 shrink-0 rounded-lg bg-slate-100" />
                    )}
                    <span className="min-w-0 truncate text-[13px] font-medium text-slate-800">{item.title}</span>
                  </Link>
                  <span className="shrink-0 text-right text-[12px] text-slate-600">
                    {item.salesCount} sold
                    <span className="block text-[11px] text-slate-500">{formatMoney(item.salesAmountCents, stats.currency)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="mkt-card overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
            <h2 className="mkt-heading text-base font-semibold text-slate-900">Recent orders</h2>
            <Link href="/admin/marketplace/orders" className="text-[12px] font-semibold text-brand-600 hover:underline">All orders</Link>
          </div>
          {stats.recentOrders.length === 0 ? (
            <p className="p-5 text-[13px] text-slate-500">No orders yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-[12.5px]">
                <thead className="border-t border-slate-200/60 bg-slate-50/60 text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2">Order</th>
                    <th className="px-3 py-2">Customer</th>
                    <th className="px-3 py-2">Total</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50">
                  {stats.recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-4 py-2.5"><Link href={`/admin/marketplace/orders/${order.id}`} className="font-semibold text-brand-600 hover:underline">{order.orderNumber}</Link><span className="block text-[11px] text-slate-500">{formatShortDate(order.createdAt)}</span></td>
                      <td className="max-w-[140px] truncate px-3 py-2.5 text-slate-600">{order.email || "—"}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-800">{formatMoney(order.totalCents, order.currency)}</td>
                      <td className="px-3 py-2.5"><span className="mkt-chip capitalize">{order.orderStatus.replace(/_/g, " ")}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section className="mkt-card p-4 sm:p-5">
            <h2 className="mkt-heading text-base font-semibold text-slate-900">Recent customers</h2>
            {stats.recentCustomers.length === 0 ? (
              <p className="mt-2 text-[13px] text-slate-500">No customers yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200/50 text-[12.5px]">
                {stats.recentCustomers.map((customer) => (
                  <li key={customer.email} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-800">{customer.name || "—"}</span>
                      <span className="block truncate text-[11px] text-slate-500">{customer.email}</span>
                    </span>
                    <span className="shrink-0 text-right text-slate-600">
                      {customer.orders} order(s)
                      <span className="block text-[11px] text-slate-500">{formatMoney(customer.totalSpentCents, stats.currency)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mkt-card p-4 sm:p-5">
            <h2 className="mkt-heading flex items-center gap-2 text-base font-semibold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Products requiring attention
            </h2>
            {stats.attention.length === 0 ? (
              <p className="mt-2 text-[13px] text-slate-500">Everything looks good — all live products have an image, category, description and files.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200/50 text-[12.5px]">
                {stats.attention.map((item) => (
                  <li key={item.id} className="py-2">
                    <Link href={`/admin/marketplace/products/${item.id}`} className="font-semibold text-slate-800 hover:text-brand-600">{item.title || "Untitled product"}</Link>
                    <p className="mt-0.5 text-[11.5px] text-amber-500">{item.issues.join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
