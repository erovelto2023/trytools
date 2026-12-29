"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download, Heart, KeyRound, LayoutDashboard, Package, ReceiptText } from "lucide-react";

const ITEMS = [
  { href: "/account/marketplace", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/account/purchases", label: "My Purchases", icon: Package, exact: false },
  { href: "/account/licenses", label: "Licenses & devices", icon: KeyRound, exact: false },
  { href: "/account/downloads", label: "Downloads", icon: Download, exact: false },
  { href: "/account/orders", label: "Orders & receipts", icon: ReceiptText, exact: false },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart, exact: false },
];

export default function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Marketplace account" className="mkt-scroll flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
              active ? "tt-grad-btn" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
