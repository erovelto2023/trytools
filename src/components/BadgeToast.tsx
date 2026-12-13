"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { badgeById, type BadgeId } from "@/lib/badges";
import { onBadges } from "@/lib/badges-client";

type Notice = { key: number; id: BadgeId };

/** Shows one small notice for each new badge, then steps away. */
export default function BadgeToast() {
  const [notices, setNotices] = useState<Notice[]>([]);

  useEffect(() => {
    let nextKey = 1;
    const timers: number[] = [];

    const stop = onBadges((ids) => {
      const added = ids.map((id) => ({ key: nextKey++, id }));
      setNotices((current) => [...current, ...added].slice(-3));

      const timer = window.setTimeout(() => {
        setNotices((current) => current.filter((notice) => !added.some((a) => a.key === notice.key)));
      }, 6000);
      timers.push(timer);
    });

    return () => {
      stop();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  if (!notices.length) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[70] flex w-[min(320px,calc(100vw-2rem))] flex-col gap-2"
    >
      {notices.map((notice) => {
        const badge = badgeById(notice.id);
        if (!badge) return null;
        return (
          <div
            key={notice.key}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
          >
            <span aria-hidden="true" className="text-2xl">
              {badge.icon}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-brand-600 uppercase">
                Badge earned
              </p>
              <p className="truncate text-sm font-semibold text-slate-900">{badge.name}</p>
              <Link
                href="/profile#badges"
                className="text-[11px] font-medium text-slate-500 hover:underline"
              >
                See all badges
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
