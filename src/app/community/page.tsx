import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, Target, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import {
  WEEKLY_CHALLENGES,
  daysLeftInWeek,
  utcDayKey,
  weekDayKeys,
  weekKeyFor,
  weekRangeLabel,
} from "@/lib/community";
import { getFinishers, getWeekEntries } from "@/lib/community-db";
import ChallengeProgress from "@/components/community/ChallengeProgress";
import ChallengeTalk from "@/components/community/ChallengeTalk";

export const metadata: Metadata = {
  title: "Community",
  description:
    "Join a weekly challenge, use a tool each day and share tips with other people. Weeks run Monday to Sunday (Eastern time).",
};

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const session = await getCurrentUser();
  const todayKey = utcDayKey();
  const weekKey = weekKeyFor(todayKey);
  const weekDays = weekDayKeys(weekKey);
  const left = daysLeftInWeek(weekKey, todayKey);
  const [entries, finishers] = await Promise.all([
    session ? getWeekEntries(session.id, weekKey) : Promise.resolve({} as Record<string, string[]>),
    getFinishers(weekKey),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-6">
      <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Community</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        This week&apos;s challenges
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
        A small goal for the week. Join one, use the tool, and mark each day you do it. Weeks run
        Monday to Sunday (Eastern time). Your days stay private. People who reach the goal show on the list
        for each challenge. Finish a challenge to earn the Week done badge.
      </p>
      <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-slate-400">
        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
        {weekRangeLabel(weekKey)} · {left === 1 ? "1 day left" : `${left} days left`}
      </p>

      {!session && (
        <p className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-600">
          <Link href="/login?next=/community" className="font-semibold text-brand-600 hover:underline">
            Sign in
          </Link>{" "}
          to join a challenge and keep your week. You can still use every tool without an account.
        </p>
      )}

      <div className="mt-6 space-y-5">
        {WEEKLY_CHALLENGES.map((challenge) => {
          const entryDays = entries[challenge.id];
          const joined = entryDays !== undefined;
          const finished = finishers[challenge.id] ?? [];

          return (
            <section
              key={challenge.id}
              id={`challenge-${challenge.id}`}
              aria-labelledby={`challenge-name-${challenge.id}`}
              className="card scroll-mt-24 p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <Target className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h2
                      id={`challenge-name-${challenge.id}`}
                      className="text-lg font-semibold tracking-tight text-slate-900"
                    >
                      {challenge.name}
                    </h2>
                  </div>
                  <p className="mt-2 text-[13.5px] leading-6 text-slate-600">{challenge.blurb}</p>
                  <p className="mt-1 text-[12px] leading-5 text-slate-500">{challenge.how}</p>
                </div>
                <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-brand-700 uppercase">
                  {challenge.goal} days
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link
                  href={`/tools/${challenge.toolSlug}`}
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  {challenge.toolLabel} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {session && (
                <ChallengeProgress
                  challengeId={challenge.id}
                  goal={challenge.goal}
                  joined={joined}
                  days={entryDays ?? []}
                  todayKey={todayKey}
                  weekDays={weekDays}
                />
              )}

              <div className="mt-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  Finished this week
                </p>
                {finished.length === 0 ? (
                  <p className="mt-1 text-[12.5px] text-slate-500">
                    No one has finished yet. You could be first.
                  </p>
                ) : (
                  <p className="mt-1 text-[12.5px] leading-6 text-slate-600">
                    {finished.map((person, index) => (
                      <span key={`${person.name}-${index}`}>
                        {index > 0 && " · "}
                        {person.href ? (
                          <Link
                            href={person.href}
                            className="font-medium text-brand-600 hover:underline"
                          >
                            {person.name}
                          </Link>
                        ) : (
                          person.name
                        )}
                      </span>
                    ))}
                  </p>
                )}
              </div>

              <ChallengeTalk challengeId={challenge.id} signedIn={Boolean(session)} />
            </section>
          );
        })}
      </div>

      <section className="card mt-8 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">
          <Users className="h-4 w-4 text-brand-500" aria-hidden="true" /> Community rules
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-6 text-slate-600">
          <li>Be kind. Share what worked for you.</li>
          <li>
            No medical advice. The challenges are a gentle guide, not medical care.
          </li>
          <li>Do not post personal details, links or ads.</li>
          <li>Every tip waits for a quick check before it shows.</li>
        </ul>
        <p className="mt-3 text-[11.5px] leading-5 text-slate-400">
          Your name shows as a short name, such as Alex B., or as Anonymous when you picked that
          on your profile.
        </p>
      </section>
    </div>
  );
}
