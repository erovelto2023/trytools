import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, History, ListChecks, Trophy } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { dailyChallenges } from "@/lib/daily-challenges";
import { formatUtcDate, utcDateKey } from "@/lib/word-guess/date";
import DailyBoards from "@/components/daily/DailyBoards";
import DailyGameBoards from "@/components/daily/DailyGameBoards";
import DailyHistory from "@/components/daily/DailyHistory";
import DailyHub from "@/components/daily/DailyHub";
import FloatingAd from "@/components/FloatingAd";
import { getFloatingAffiliates } from "@/lib/affiliates";

export const metadata: Metadata = {
  title: "Daily challenge",
  description:
    "Ten daily challenges: one shared word, card deal, maze or board for every player each Eastern day. Play, compare your result and keep your streak.",
};

export const dynamic = "force-dynamic";

export default async function DailyPage() {
  const day = utcDateKey();
  const session = await getCurrentUser();
  const dailies = dailyChallenges(day);
  const dailyIds = dailies.map((item) => item.id);
  const affiliates = await getFloatingAffiliates("games");

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Daily</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        Today&apos;s challenge
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        Ten daily challenges for everyone, on the same Eastern date. A new challenge opens in each
        game at midnight Eastern time. Finish one, compare your result with the board, or finish all ten for a full
        sweep.
      </p>
      <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-slate-400">
        <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {formatUtcDate(day)} (Eastern)
      </p>

      {!session && (
        <p className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-600">
          <Link href="/login?next=/daily" className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>{" "}
          to save your results online, earn badges and appear on the boards. You can play every
          daily challenge without an account, and this browser keeps your daily streak and history.
        </p>
      )}

      <div className="mt-8 flex items-center gap-2">
        <ListChecks className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          All {dailies.length} daily challenges
        </h2>
      </div>
      <p className="mt-1 max-w-2xl text-[12px] text-slate-400">
        Each card shows the rule for that daily, today&apos;s state in this browser and a direct
        link. A win or a best score is saved for the Eastern day.
      </p>
      <div className="mt-4">
        <DailyHub day={day} items={dailies} />
      </div>

      <div className="mt-10 flex items-center gap-2">
        <Trophy className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          Today&apos;s word and card boards
        </h2>
      </div>
      <p className="mt-1 max-w-2xl text-[12px] text-slate-400">
        Boards show a short name, such as Alex B., not your full name. Choose Anonymous on your
        profile to hide your name. The results reset at midnight Eastern time.
      </p>
      <div className="mt-4">
        <DailyBoards day={day} />
      </div>

      <div className="mt-10 flex items-center gap-2">
        <Trophy className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          More daily boards
        </h2>
      </div>
      <p className="mt-1 max-w-2xl text-[12px] text-slate-400">
        Today&apos;s top five for Maze Runner X, Space Defender and Fluxball 2030. Sign in in the
        game to post your own score.
      </p>
      <div className="mt-4">
        <DailyGameBoards day={day} />
      </div>

      <div className="mt-10 flex items-center gap-2">
        <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          Your daily history
        </h2>
      </div>
      <p className="mt-1 max-w-2xl text-[12px] text-slate-400">
        Your finished daily challenges, streak and full sweeps. Play any daily challenge to add
        today.
      </p>
      <div className="mt-4">
        <DailyHistory ids={dailyIds} />
      </div>

      <FloatingAd affiliates={affiliates} />
    </div>
  );
}
