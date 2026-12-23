"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { BannerAffiliate } from "@/lib/affiliate-pages";

/**
 * A slim sponsored banner above the footer. The server picks the first banner
 * for each page load, and client-side page changes move to the next one.
 */
export default function BannerAd({
  banners,
  initialIndex = 0,
}: {
  banners: BannerAffiliate[];
  initialIndex?: number;
}) {
  const pathname = usePathname();
  const [step, setStep] = useState(0);
  const firstPath = useRef(true);

  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    setStep((value) => value + 1);
  }, [pathname]);

  if (banners.length === 0) return null;
  if (pathname?.startsWith("/admin")) return null;

  const index = (((initialIndex + step) % banners.length) + banners.length) % banners.length;
  const item = banners[index];
  const href = `/go/${item.id}`;

  return (
    <section aria-label="Sponsored banner" className="mx-auto max-w-5xl px-5 pt-12 sm:px-6 print:hidden">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2">
          <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Sponsored
          </span>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="text-[11px] font-semibold text-brand-600 hover:underline"
          >
            {item.ctaText} →
          </a>
        </div>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          aria-label={item.name}
          className="flex items-center justify-center bg-slate-50 p-2 sm:p-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.bannerImageUrl}
            alt={item.name}
            className="block h-auto max-h-40 w-auto max-w-full rounded-xl"
          />
        </a>
      </div>
    </section>
  );
}
