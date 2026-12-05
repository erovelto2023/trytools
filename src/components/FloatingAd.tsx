"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import type { PublicAffiliate } from "@/lib/affiliates";

const STORAGE_KEY = "trytools-floating-ad-dismissed";

export default function FloatingAd({ affiliates }: { affiliates: PublicAffiliate[] }) {
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (affiliates.length === 0) return;
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === "1") return;
    } catch {
      // Storage can be blocked; showing the ad is still fine.
    }
    const timer = setTimeout(() => setVisible(true), 1200);
    return () => clearTimeout(timer);
  }, [affiliates.length]);

  if (affiliates.length === 0) return null;

  const affiliate = affiliates[index % affiliates.length];

  function dismiss() {
    setVisible(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  }

  if (!visible) return null;

  return (
    <aside className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-sm animate-in sm:inset-x-auto sm:right-5 sm:bottom-5 sm:mx-0">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl shadow-slate-900/15 backdrop-blur">
        <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-brand-500 to-violet-500" />
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss sponsored card"
          className="absolute top-2.5 right-2.5 grid h-7 w-7 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="flex gap-3.5 p-4 pr-10">
          {affiliate.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={affiliate.imageUrl}
              alt=""
              className="h-14 w-14 shrink-0 rounded-xl border border-slate-100 object-cover"
            />
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-lg font-semibold text-white">
              {affiliate.name.charAt(0).toUpperCase()}
            </span>
          )}

          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Sponsored
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{affiliate.name}</p>
            <p className="mt-0.5 line-clamp-2 text-[12px] leading-5 text-slate-500">
              {affiliate.description}
            </p>
            <a
              href={`/go/${affiliate.id}`}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline"
            >
              {affiliate.ctaText}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>

        {affiliates.length > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-1.5">
            <span className="text-[10px] text-slate-400">
              {index + 1} of {affiliates.length}
            </span>
            <button
              type="button"
              onClick={() => setIndex((value) => (value + 1) % affiliates.length)}
              className="text-[10px] font-semibold text-slate-500 hover:text-brand-600"
            >
              Next offer →
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
