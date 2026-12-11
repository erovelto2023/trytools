import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, Radio } from "lucide-react";
import AppNav from "@/components/reel-signal/AppNav";

export const metadata: Metadata = {
  title: { default: "ReelSignal — YouTube research", template: "%s · ReelSignal" },
  description:
    "Research YouTube with official data: search up to 500 videos, compare channels, find keywords and hashtags, read comments and export every table to CSV.",
};

export default function ReelSignalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/reel-signal" className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-500 text-white shadow-lg shadow-brand-500/25">
            <Radio className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-[10px] font-semibold tracking-[0.2em] text-brand-600 uppercase">
              TryTools
            </span>
            <span className="block text-xl font-semibold tracking-tight text-slate-900">
              ReelSignal
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link href="/reel-signal/saved" className="btn-secondary">
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            Saved
          </Link>
          <Link href="/tools" className="btn-secondary">
            All tools
          </Link>
        </div>
      </header>

      <AppNav />

      <div className="mt-8">{children}</div>
    </div>
  );
}
