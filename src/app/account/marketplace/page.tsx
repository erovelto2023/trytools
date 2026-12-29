import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Download, Heart, KeyRound, Package, ReceiptText, Store } from "lucide-react";
import AccessCards from "@/components/marketplace/AccessCards";
import { getCurrentUser } from "@/lib/auth";
import { formatMoney, formatShortDate } from "@/lib/marketplace/core";
import { getAccessForUser, getWishlistIds, listOrdersForCustomer } from "@/lib/marketplace/commerce";
import { dbConnect } from "@/lib/mongodb";
import { countBuyerLicenses } from "@/lib/licensing/fulfillment";

export const dynamic = "force-dynamic";

export const metadata = { title: "Marketplace overview" };

export default async function AccountMarketplacePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/marketplace");
  await dbConnect();
  const [accesses, orders, wishIds, licenseCount] = await Promise.all([
    getAccessForUser(user.id, user.email),
    listOrdersForCustomer(user.id, user.email),
    getWishlistIds(),
    countBuyerLicenses(user.id, user.email),
  ]);
  const active = accesses.filter((access) => access.active);
  const downloadCount = active.reduce((sum, access) => sum + access.downloads.length, 0);
  const paidOrders = orders.filter((order) => order.paidAt);
  const totalSpent = paidOrders.reduce((sum, order) => sum + Math.max(0, order.totalCents - order.refundedCents), 0);
  const recentOrders = orders.slice(0, 3);

  const cards = [
    { href: "/account/purchases", label: "My Purchases", value: active.length, hint: "Products you own", icon: Package },
    { href: "/account/licenses", label: "Licenses & devices", value: licenseCount, hint: "Software keys and devices", icon: KeyRound },
    { href: "/account/downloads", label: "Downloads", value: downloadCount, hint: "Files ready to download", icon: Download },
    { href: "/account/orders", label: "Orders & receipts", value: orders.length, hint: "Order history and totals", icon: ReceiptText },
    { href: "/account/wishlist", label: "Wishlist", value: wishIds.length, hint: "Saved products", icon: Heart },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mkt-heading text-3xl font-bold text-slate-900">Welcome back, {user.name.split(" ")[0] || "there"}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {paidOrders.length > 0 ? `You have ${paidOrders.length} paid ${paidOrders.length === 1 ? "order" : "orders"} totalling ${formatMoney(totalSpent)}.` : "Your purchases, downloads and receipts live here."}
          </p>
        </div>
        <Link href="/marketplace" className="btn-primary !px-4 !py-2 text-[13px]">
          <Store className="h-4 w-4" /> Visit marketplace
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="mkt-card mkt-card-hover p-4">
            <span className="flex items-center justify-between">
              <card.icon className="h-4 w-4 text-[#5cc8ff]" />
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </span>
            <p className="mkt-heading mt-3 text-2xl font-bold text-slate-900">{card.value}</p>
            <p className="text-[13px] font-semibold text-slate-800">{card.label}</p>
            <p className="text-[11px] text-slate-500">{card.hint}</p>
          </Link>
        ))}
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="mkt-heading text-xl font-bold text-slate-900">Recent purchases</h2>
          <Link href="/account/purchases" className="text-[12px] font-semibold text-brand-600 hover:underline">
            View all
          </Link>
        </div>
        {active.length > 0 ? (
          <AccessCards accesses={active.slice(0, 2)} />
        ) : (
          <div className="mkt-card p-6 text-center">
            <p className="text-sm text-slate-500">You have not bought anything yet. When you do, your downloads appear here right after payment is verified.</p>
            <Link href="/marketplace/all" className="btn-primary mt-3 !px-4 !py-2 text-[13px]">
              Find your first product
            </Link>
          </div>
        )}
      </section>

      {recentOrders.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="mkt-heading text-xl font-bold text-slate-900">Recent orders</h2>
            <Link href="/account/orders" className="text-[12px] font-semibold text-brand-600 hover:underline">
              All orders
            </Link>
          </div>
          <ul className="mkt-card divide-y divide-slate-200/60">
            {recentOrders.map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]">
                <span className="min-w-0">
                  <span className="block font-semibold text-slate-800">{order.orderNumber}</span>
                  <span className="text-[11px] text-slate-500">
                    {formatShortDate(order.createdAt)} · {order.items.length} {order.items.length === 1 ? "item" : "items"}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-semibold text-slate-800">{formatMoney(order.totalCents, order.currency)}</span>
                  <span className="mkt-chip capitalize">{order.orderStatus.replace(/_/g, " ")}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
