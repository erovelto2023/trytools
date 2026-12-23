import type { Metadata } from "next";
import Link from "next/link";
import { Grid3x3 } from "lucide-react";
import WordGuessNav from "@/components/word-guess/WordGuessNav";
import FloatingAd from "@/components/FloatingAd";
import { getFloatingAffiliates } from "@/lib/affiliates";

export const metadata: Metadata = {
  title: { default: "Daily Word Guess", template: "%s · Daily Word Guess" },
  description:
    "Guess a hidden word in six tries. Play the shared daily puzzle or use your own word list. Lists stay in your browser.",
};

export default async function WordGuessLayout({ children }: { children: React.ReactNode }) {
  const affiliates = await getFloatingAffiliates("games");

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/word-guess" className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-emerald-500 text-white shadow-lg shadow-brand-500/20">
            <Grid3x3 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-[10px] font-semibold tracking-[0.2em] text-brand-600 uppercase">
              TryTools
            </span>
            <span className="block text-xl font-semibold tracking-tight text-slate-900">
              Daily Word Guess
            </span>
          </span>
        </Link>
        <Link href="/tools" className="btn-secondary">
          All tools
        </Link>
      </header>

      <WordGuessNav />

      <div className="mt-6">{children}</div>
      <FloatingAd affiliates={affiliates} />
    </div>
  );
}
