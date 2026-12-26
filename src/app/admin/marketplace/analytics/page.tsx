import Link from "next/link";
import { analyticsProductOptions, getAnalyticsView } from "@/lib/marketplace/analytics";
import { formatMoney, formatShortDate } from "@/lib/marketplace/core";
import { getSettings } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const from = first(sp.from);
  const to = first(sp.to);
  const productId = first(sp.product);
  const [view, products, settings] = await Promise.all([getAnalyticsView({ from, to, productId }), analyticsProductOptions(), getSettings()]);
  const currency = settings.currency;
  const maxDay = Math.max(1, ...view.salesByDay.map((day) => day.cents));
  const labelEvery = Math.max(1, Math.ceil(view.salesByDay.length / 16));

  const kpis = [
    { label: "Gross sales", value: formatMoney(view.grossCents, currency), hint: "Paid orders in range" },
    { label: "Refunds", value: formatMoney(view.refundsCents, currency), hint: `Refund rate ${view.refundRatePercent}% of orders` },
    { label: "Net sales", value: formatMoney(view.netCents, currency), hint: "Gross minus refunds" },
    { label: "Paid orders", value: String(view.paidOrders), hint: `${view.pendingOrders} pending overall` },
    { label: "Average order value", value: formatMoney(view.averageOrderCents, currency), hint: "Gross ÷ paid orders" },
    { label: "Units sold", value: String(view.unitsSold), hint: "Item quantities in paid orders" },
    { label: "Product views", value: String(view.productViews), hint: "Recorded product page views" },
    { label: "New vs returning", value: `${view.newCustomers} / ${view.returningCustomers}`, hint: "Buyers whose first paid order was in / before range" },
  ];

  const th = "px-3 py-2 text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase";
  const td = "px-3 py-2 text-[12.5px] text-slate-600";

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900">Analytics</h1>
      <p className="mt-0.5 text-[13px] text-slate-500">Reports use only recorded data: verified paid orders, refunds, downloads, views and coupon redemptions.</p>

      <form method="get" action="/admin/marketplace/analytics" className="mkt-card mt-4 flex flex-wrap items-end gap-2 p-3">
        <div>
          <label htmlFor="an-from" className="label">From</label>
          <input id="an-from" type="date" name="from" defaultValue={view.range.from} className="field !w-auto !py-2 text-[13px]" />
        </div>
        <div>
          <label htmlFor="an-to" className="label">To</label>
          <input id="an-to" type="date" name="to" defaultValue={view.range.to} className="field !w-auto !py-2 text-[13px]" />
        </div>
        <div className="min-w-48">
          <label htmlFor="an-product" className="label">Product</label>
          <select id="an-product" name="product" defaultValue={productId} className="field !py-2 text-[13px]">
            <option value="">All products</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>{product.title}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]">Apply</button>
        <Link href="/admin/marketplace/analytics" className="btn-secondary !px-4 !py-2 text-[13px]">Last 30 days</Link>
      </form>

      <p className="mt-3 text-[12px] text-slate-500">
        Showing <strong className="text-slate-800">{view.range.from}</strong> to <strong className="text-slate-800">{view.range.to}</strong> (UTC days){productId ? " · filtered to one product" : ""}.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="mkt-card p-4">
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">{kpi.label}</p>
            <p className="mkt-heading mt-1 text-xl font-bold text-slate-900">{kpi.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{kpi.hint}</p>
          </div>
        ))}
      </div>

      <section className="mkt-card mt-4 p-4 sm:p-5">
        <h2 className="mkt-heading text-base font-semibold text-slate-900">Sales over time</h2>
        <div className="mkt-scroll mt-4 flex h-40 min-w-full items-end gap-[3px] overflow-x-auto pb-1" role="img" aria-label="Bar chart of paid sales per day in the selected range">
          {view.salesByDay.map((day, index) => {
            const height = day.cents > 0 ? Math.max(5, Math.round((day.cents / maxDay) * 100)) : 2;
            return (
              <div key={day.day} className="flex h-full min-w-[14px] flex-1 flex-col items-center justify-end gap-1" title={`${day.day}: ${formatMoney(day.cents, currency)} · ${day.orders} order(s)`}>
                <div className={`w-full rounded-t ${day.cents > 0 ? "bg-gradient-to-t from-[#2563eb] to-[#5cc8ff]" : "bg-slate-200/70"}`} style={{ height: `${height}%` }} />
                <span className="text-[9px] whitespace-nowrap text-slate-500">{index % labelEvery === 0 ? day.day.slice(5) : ""}</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="mkt-card overflow-hidden">
          <h2 className="mkt-heading px-4 pt-4 text-base font-semibold text-slate-900 sm:px-5">Top products by revenue</h2>
          {view.topProducts.length === 0 ? (
            <p className="p-5 text-[13px] text-slate-500">No paid sales in this range.</p>
          ) : (
            <table className="mt-3 w-full border-collapse">
              <thead className="border-t border-slate-200/60 bg-slate-50/60">
                <tr><th className={th}>Product</th><th className={th}>Units</th><th className={`${th} text-right`}>Revenue</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {view.topProducts.map((item) => (
                  <tr key={item.productId}>
                    <td className={`${td} max-w-[220px] truncate`} title={item.title}><Link href={`/admin/marketplace/products/${item.productId}`} className="font-medium text-slate-800 hover:text-brand-600">{item.title}</Link></td>
                    <td className={td}>{item.units}</td>
                    <td className={`${td} text-right font-semibold text-slate-800`}>{formatMoney(item.cents, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="mkt-card overflow-hidden">
          <h2 className="mkt-heading px-4 pt-4 text-base font-semibold text-slate-900 sm:px-5">Revenue by category</h2>
          <p className="px-4 text-[11px] text-slate-500 sm:px-5">Each item counts under its primary category only.</p>
          {view.revenueByCategory.length === 0 ? (
            <p className="p-5 text-[13px] text-slate-500">No categorized sales in this range.</p>
          ) : (
            <table className="mt-3 w-full border-collapse">
              <thead className="border-t border-slate-200/60 bg-slate-50/60">
                <tr><th className={th}>Category</th><th className={`${th} text-right`}>Revenue</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {view.revenueByCategory.map((row) => (
                  <tr key={row.categoryId || "none"}>
                    <td className={`${td} font-medium text-slate-800`}>{row.name}</td>
                    <td className={`${td} text-right font-semibold text-slate-800`}>{formatMoney(row.cents, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="mkt-card overflow-hidden">
          <h2 className="mkt-heading px-4 pt-4 text-base font-semibold text-slate-900 sm:px-5">Coupon performance</h2>
          {view.couponPerformance.length === 0 ? (
            <p className="p-5 text-[13px] text-slate-500">No coupon redemptions in this range.</p>
          ) : (
            <table className="mt-3 w-full border-collapse">
              <thead className="border-t border-slate-200/60 bg-slate-50/60">
                <tr><th className={th}>Coupon</th><th className={th}>Uses</th><th className={`${th} text-right`}>Discount given</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {view.couponPerformance.map((row) => (
                  <tr key={row.code}>
                    <td className={`${td} font-mono font-semibold text-slate-800`}>{row.code}</td>
                    <td className={td}>{row.uses}</td>
                    <td className={`${td} text-right font-semibold text-slate-800`}>{formatMoney(row.cents, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="mkt-card overflow-hidden">
          <h2 className="mkt-heading px-4 pt-4 text-base font-semibold text-slate-900 sm:px-5">Recent paid orders in range</h2>
          {view.recentOrders.length === 0 ? (
            <p className="p-5 text-[13px] text-slate-500">No paid orders in this range.</p>
          ) : (
            <table className="mt-3 w-full border-collapse">
              <thead className="border-t border-slate-200/60 bg-slate-50/60">
                <tr><th className={th}>Order</th><th className={th}>Paid</th><th className={`${th} text-right`}>Total</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {view.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className={td}><Link href={`/admin/marketplace/orders/${order.id}`} className="font-semibold text-brand-600 hover:underline">{order.orderNumber}</Link></td>
                    <td className={td}>{formatShortDate(order.paidAt)}</td>
                    <td className={`${td} text-right font-semibold text-slate-800`}>{formatMoney(order.totalCents, order.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
