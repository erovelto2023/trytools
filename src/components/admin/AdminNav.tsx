"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, BookOpen, CreditCard, FileText, Gamepad2, Inbox, KeyRound, LayoutDashboard, LayoutTemplate, Mail, Megaphone, MessageSquare, Package, Share2, Store, TrendingUp, Users, Wrench } from "lucide-react";

const items = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/marketplace", label: "Marketplace", icon: Store, exact: false },
  { href: "/admin/bizbox", label: "Business in a Box", icon: Package, exact: false },
  { href: "/admin/licensing", label: "Licensing", icon: KeyRound, exact: false },
  { href: "/admin/blog", label: "Blog posts", icon: FileText, exact: false },
  { href: "/admin/glossary", label: "Glossary", icon: BookOpen, exact: false },
  { href: "/admin/network", label: "Blog network", icon: Share2, exact: false },
  { href: "/admin/comments", label: "Comments", icon: MessageSquare, exact: false },
  { href: "/admin/subscribers", label: "Email list", icon: Mail, exact: false },
  { href: "/admin/affiliates", label: "Affiliates", icon: Megaphone, exact: false },
  { href: "/admin/ads", label: "Ads", icon: Megaphone, exact: false },
  { href: "/admin/pages", label: "Pages", icon: LayoutTemplate, exact: false },
  { href: "/admin/tools", label: "Tools", icon: Wrench, exact: false },
  { href: "/admin/neonshift", label: "Neon Shift", icon: Gamepad2, exact: false },
  { href: "/admin/insights", label: "Insights", icon: TrendingUp, exact: false },
  { href: "/admin/users", label: "Users", icon: Users, exact: false },
  { href: "/admin/requests", label: "Requests", icon: Inbox, exact: false },
  { href: "/admin/plans", label: "Plans", icon: CreditCard, exact: false },
];

export default function AdminNav() {
  const pathname = usePathname();

  return (
    <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <div className="flex items-center gap-2.5 px-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-900 text-[11px] font-semibold text-white">
          TT
        </span>
        <div>
          <p className="text-[13px] font-semibold text-slate-900">Admin</p>
          <p className="text-[10px] text-slate-400">trytools.cloud</p>
        </div>
      </div>

      <nav className="no-scrollbar mt-4 flex gap-1 overflow-x-auto lg:flex-col">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 border-t border-slate-200 pt-4">
        <Link
          href="/"
          className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-500 hover:text-brand-600"
        >
          View site <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </aside>
  );
}
