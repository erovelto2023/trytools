"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Clock,
  Code2,
  KeyRound,
  Laptop,
  Layers,
  LayoutDashboard,
  Mail,
  Puzzle,
  RefreshCw,
  Settings,
  Tags,
  Users,
  Webhook,
} from "lucide-react";

const items = [
  { href: "/admin/licensing", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/licensing/keys", label: "License keys", icon: KeyRound, exact: false },
  { href: "/admin/licensing/plans", label: "Plans", icon: Layers, exact: false },
  { href: "/admin/licensing/features", label: "Features", icon: Puzzle, exact: false },
  { href: "/admin/licensing/trials", label: "Trials", icon: Clock, exact: false },
  { href: "/admin/licensing/customers", label: "Customers", icon: Users, exact: false },
  { href: "/admin/licensing/devices", label: "Devices", icon: Laptop, exact: false },
  { href: "/admin/licensing/subscriptions", label: "Subscriptions", icon: RefreshCw, exact: false },
  { href: "/admin/licensing/versions", label: "Versions", icon: Tags, exact: false },
  { href: "/admin/licensing/developer", label: "Developer", icon: Code2, exact: false },
  { href: "/admin/licensing/webhooks", label: "Webhooks", icon: Webhook, exact: false },
  { href: "/admin/licensing/emails", label: "Emails", icon: Mail, exact: false },
  { href: "/admin/licensing/activity", label: "Activity", icon: Activity, exact: false },
  { href: "/admin/licensing/reports", label: "Reports", icon: BarChart3, exact: false },
  { href: "/admin/licensing/settings", label: "Settings", icon: Settings, exact: false },
];

export default function LicensingAdminNav() {
  const pathname = usePathname();

  return (
    <nav className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto border-b border-slate-200 px-1 pb-3">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition ${
              active
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
