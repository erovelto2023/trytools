"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, BarChart3, FolderTree, Layers, LayoutDashboard, MessageSquare, Package, ReceiptText, Settings, Ticket, Users } from "lucide-react";

const ITEMS = [
  { href: "/admin/marketplace", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/marketplace/products", label: "Products", icon: Package, exact: false },
  { href: "/admin/marketplace/categories", label: "Categories", icon: FolderTree, exact: false },
  { href: "/admin/marketplace/orders", label: "Orders", icon: ReceiptText, exact: false },
  { href: "/admin/marketplace/customers", label: "Customers", icon: Users, exact: false },
  { href: "/admin/marketplace/coupons", label: "Coupons", icon: Ticket, exact: false },
  { href: "/admin/marketplace/reviews", label: "Reviews", icon: MessageSquare, exact: false },
  { href: "/admin/marketplace/bundles", label: "Bundles", icon: Layers, exact: false },
  { href: "/admin/marketplace/analytics", label: "Analytics", icon: BarChart3, exact: false },
  { href: "/admin/marketplace/settings", label: "Settings", icon: Settings, exact: false },
];

export default function MarketplaceAdminNav() {
  const pathname = usePathname();
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="flex items-center gap-2.5 px-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[#0077c8] via-[#2563eb] to-[#6d28d9] text-[10px] font-bold text-white">MK</span>
        <div>
          <p className="mkt-heading text-[13px] font-bold text-slate-900">Marketplace</p>
          <p className="text-[10px] text-slate-500">Administration</p>
        </div>
      </div>
      <nav aria-label="Marketplace administration" className="no-scrollbar mt-4 flex gap-1 overflow-x-auto lg:flex-col">
        {ITEMS.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                active ? "tt-grad-btn" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4 border-t border-slate-200 pt-3">
        <Link href="/admin" className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-500 hover:text-brand-600">
          <ArrowLeft className="h-3.5 w-3.5" /> Main admin
        </Link>
        <Link href="/marketplace" className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-500 hover:text-brand-600">
          View storefront
        </Link>
      </div>
    </aside>
  );
}
