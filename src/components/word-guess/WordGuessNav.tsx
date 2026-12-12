"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/word-guess", label: "Overview", exact: true },
  { href: "/word-guess/play/daily", label: "Daily" },
  { href: "/word-guess/play/custom", label: "Custom" },
  { href: "/word-guess/lists", label: "My lists" },
  { href: "/word-guess/how-to-play", label: "Rules" },
];

export default function WordGuessNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Daily Word Guess sections" className="mt-5 flex flex-wrap gap-1">
      {LINKS.map((link) => {
        const active = link.exact ? pathname === link.href : pathname?.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition ${
              active
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
