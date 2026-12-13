import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, Trophy } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { dailyDealNumber } from "@/lib/daily";
import { dbConnect } from "@/lib/mongodb";
import { DailyResult } from "@/lib/models";
import { formatUtcDate, utcDateKey } from "@/lib/word-guess/date";
import DailyBoards from "@/components/daily/DailyBoards";

export const metadata: Metadata = {
  title: "Daily challenge",
  description:
    "One shared word and one shared card deal each UTC day. Finish it, compare your result and climb the board.",
};

export const dynamic = "force-dynamic";

type DayRecord = { game: string; won: boolean };

/** The player's own finished rounds for the day, or none when signed out. */
async function readDayRecords(userId: string | null, day: string): Promise<Map<string, boolean>> {
  if (!userId) return new Map();

  try {
    await dbConnect();
    const rows = (await DailyResult.find({
      userId,
      day,
      game: { $in: ["word-guess", "freecell"] },
    })
      .select("game won")
      .lean()) as DayRecord[];

    return new Map(rows.map((row) => [row.game, Boolean(row.won)]));
  } catch (cause) {
    console.error("[daily] records not read", cause);
    return new Map();
  }
}

export default async function DailyPage() {
  const day = utcDateKey();
  const deal = dailyDealNumber(day);
  const session = await getCurrentUser();
  const records = await readDayRecords(session?.id ?? null, day);

  const wordDone = records.get("word-guess");
  const cardDone = records.get("freecell");

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Daily</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        Today&apos;s challenge
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        One word and one card deal for everyone, on the same UTC date. Finish it, then compare your
        result with the board. The first finished round of the day counts.
      </p>
      <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-slate-400">
        <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {formatUtcDate(day)} (UTC)
      </p>

      {!session && (
        <p className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-600">
          <Link href="/login?next=/daily" className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>{" "}
          to save your result, earn badges and appear on the board. You can play both games without
          an account.
        </p>
      )}

      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        <section className="card flex flex-col p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Daily word
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
            Five letters, six tries
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-5 text-slate-500">
            Everyone gets the same hidden word. Fewer tries breaks a tie on the board.
          </p>
          <p className="mt-3 text-[12px] font-medium text-slate-600">
            {wordDone === undefined
              ? "Not finished yet."
              : wordDone
                ? "Finished today. You won."
                : "Finished today. No win this time."}
          </p>
          <Link href="/word-guess/play/daily" className="btn-primary mt-4 self-start">
            {wordDone === undefined ? "Play today's word" : "Open the word game"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>

        <section className="card flex flex-col p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Daily card deal
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
            FreeCell deal {deal}
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-5 text-slate-500">
            The same 52 cards for every player. A faster win with fewer moves ranks higher.
          </p>
          <p className="mt-3 text-[12px] font-medium text-slate-600">
            {cardDone === undefined
              ? "Not finished yet."
              : cardDone
                ? "Finished today. You won."
                : "Finished today. No win this time."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/tools/freecell?deal=${deal}`} className="btn-primary">
              {cardDone === undefined ? "Play today's deal" : "Open the deal"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/tools/freecell" className="btn-secondary">
              Free play
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-8 flex items-center gap-2">
        <Trophy className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          Today&apos;s boards
        </h2>
      </div>
      <p className="mt-1 max-w-2xl text-[12px] text-slate-400">
        Boards show a short name, such as Alex B., not your full name. Choose Anonymous on your
        profile to hide your name. The results reset at midnight UTC.
      </p>

      <div className="mt-4">
        <DailyBoards day={day} />
      </div>
    </div>
  );
}
