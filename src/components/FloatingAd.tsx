"use client";

import { useState } from "react";
import { ArrowUpRight, X } from "lucide-react";
import type { PublicAffiliate } from "@/lib/affiliates";
import type { PublicAdvertisement } from "@/lib/ads";
import { useAdRotation } from "./useAdRotation";

export default function FloatingAd({
  affiliates,
  advertisements = [],
}: {
  affiliates: PublicAffiliate[];
  advertisements?: PublicAdvertisement[];
}) {
  const [closed, setClosed] = useState(false);
  const items = [
    ...advertisements.map((ad) => ({
      key: `ad-${ad.id}`,
      name: ad.title,
      advertiser: ad.name,
      description: ad.description,
      imageUrl: ad.imageUrl,
      ctaText: ad.ctaText,
      href: `/go/ad/${ad.id}`,
    })),
    ...affiliates.map((affiliate) => ({
      key: `affiliate-${affiliate.id}`,
      name: affiliate.name,
      advertiser: "",
      description: affiliate.description,
      imageUrl: affiliate.imageUrl,
      ctaText: affiliate.ctaText,
      href: `/go/${affiliate.id}`,
    })),
  ];
  const [index, advance] = useAdRotation("floating", items.length);

  if (closed || items.length === 0 || index === null) return null;

  const current = index % items.length;
  const item = items[current];

  return (
    <aside className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-sm animate-in sm:inset-x-auto sm:right-5 sm:bottom-5 sm:mx-0 print:hidden">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl shadow-slate-900/15 backdrop-blur">
        <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-brand-500 to-violet-500" />
        <button
          type="button"
          onClick={() => setClosed(true)}
          aria-label="Dismiss sponsored card"
          className="absolute top-2.5 right-2.5 grid h-7 w-7 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="flex gap-3.5 p-4 pr-10">
          {item.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt=""
              className="h-14 w-14 shrink-0 rounded-xl border border-slate-100 object-cover"
            />
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-lg font-semibold text-white">
              {item.name.charAt(0).toUpperCase()}
            </span>
          )}

          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Sponsored
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{item.name}</p>
            {item.advertiser && (
              <p className="truncate text-[10px] text-slate-400">{item.advertiser}</p>
            )}
            <p className="mt-0.5 line-clamp-2 text-[12px] leading-5 text-slate-500">
              {item.description}
            </p>
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline"
            >
              {item.ctaText}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>

        {items.length > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-1.5">
            <span className="text-[10px] text-slate-400">
              {current + 1} of {items.length}
            </span>
            <button
              type="button"
              onClick={advance}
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
