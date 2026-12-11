"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  FileText,
  FolderKanban,
  Hash,
  LayoutDashboard,
  MessageCircle,
  Play,
  TrendingUp,
  Users,
} from "lucide-react";

const tabs = [
  { href: "/reel-signal", label: "Overview", Icon: LayoutDashboard, exact: true },
  { href: "/reel-signal/projects", label: "Projects", Icon: FolderKanban },
  { href: "/reel-signal/keywords", label: "Keywords", Icon: Hash },
  { href: "/reel-signal/videos", label: "Videos", Icon: Play },
  { href: "/reel-signal/channels", label: "Channels", Icon: Users },
  { href: "/reel-signal/trends", label: "Trending", Icon: TrendingUp },
  { href: "/reel-signal/comments", label: "Comments", Icon: MessageCircle },
  { href: "/reel-signal/brief", label: "Brief", Icon: FileText },
  { href: "/reel-signal/saved", label: "Saved", Icon: Bookmark },
];

export default function AppNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="ReelSignal sections"
      className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200"
    >
      {tabs.map(({ href, label, Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "flex shrink-0 items-center gap-2 border-b-2 border-brand-600 px-3 py-2.5 text-sm font-semibold text-brand-700"
                : "flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
            }
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
