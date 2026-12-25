"use client";

import { ArrowUpRight } from "lucide-react";
import type { PublicAdvertisement } from "@/lib/ads";
import { useAdRotation } from "./useAdRotation";

export default function AdvertisementCard({ advertisements }: { advertisements: PublicAdvertisement[] }) {
  const [index] = useAdRotation("inline", advertisements.length);
  if (index === null) return null;
  const advertisement = advertisements[index % advertisements.length];
  if (!advertisement) return null;

  return (
    <aside className="not-prose my-8 overflow-hidden rounded-2xl border border-amber-100 bg-linear-to-br from-amber-50/70 to-orange-50/50 p-5">
      <div className="flex items-start gap-4">
        {advertisement.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={advertisement.imageUrl}
            alt=""
            className="h-14 w-14 shrink-0 rounded-xl border border-white/70 object-cover"
          />
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-linear-to-br from-amber-500 to-orange-600 text-lg font-semibold text-white">
            {advertisement.name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-wider text-amber-700/70 uppercase">
            Sponsored
          </p>
          <p className="mt-0.5 text-base font-semibold text-slate-900">{advertisement.title}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{advertisement.name}</p>
          {advertisement.description && (
            <p className="mt-1 text-[13px] leading-5 text-slate-600">{advertisement.description}</p>
          )}
          <a
            href={`/go/ad/${advertisement.id}`}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-amber-800 hover:underline"
          >
            {advertisement.ctaText} <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </aside>
  );
}
