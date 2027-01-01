import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  FileText,
  Layers,
  Lock,
  LogIn,
  Package,
  Sparkles,
  Unlock,
  UserPlus,
  Video,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { plans } from "@/lib/plans";
import type { BizBoxBase } from "@/lib/bizbox/calendar";
import { getBizBoxSettings } from "@/lib/bizbox/db";
import {
  calendarDays,
  canOpenBox,
  currentDayNumber,
  formatDayKey,
  isUnlocked,
  latestUnlockedDay,
  nextUnlock,
  requiredPlanLabel,
  unlockDateFor,
} from "@/lib/bizbox/release";
import UnlockCountdown from "@/components/bizbox/UnlockCountdown";

export const metadata: Metadata = {
  title: "Business in a Box — a new niche business every day",
  description:
    "One complete niche business kit unlocks every day at midnight Eastern time: a 17-step guide, 100 blog titles, 100 video ideas, AI prompts, a 30-day plan and files. For members.",
  alternates: { canonical: "/business-in-a-box" },
};

export const dynamic = "force-dynamic";

const INSIDE = [
  {
    icon: BookOpen,
    title: "Step-by-step guide (Steps 1–13)",
    text: "Concept, audience, problem, keywords, 100 blog titles, 100 video ideas, free giveaway, tool idea, product ladder, core offer, startup plan, first 10 clients and delivery system.",
  },
  {
    icon: Video,
    title: "Training video lesson",
    text: "A 15-minute lesson plan with a 6-module map. Watch the uploaded video or record your own version.",
  },
  {
    icon: Layers,
    title: "30-day launch plan (Step 14)",
    text: "One clear task for every day, from your first offer to your first reviews and referrals.",
  },
  {
    icon: Sparkles,
    title: "AI prompts, scripts and swipes (Step 17)",
    text: "13 copy-paste prompts, DM and email scripts, an offer post, a proposal outline, invoice lines and 15 post ideas.",
  },
  {
    icon: FileText,
    title: "PLR kit and 90-day growth (Steps 15–16)",
    text: "Ebook outline, workbook pages, 4 short articles, FAQ, rebranding rights and the 90-day growth plan.",
  },
  {
    icon: Package,
    title: "Files and documentation",
    text: "PDFs, workbooks, spreadsheets, videos and docs added by the TryTools team, ready to download.",
  },
];

export default async function BusinessInABoxPage() {
  const now = new Date();
  const [settings, viewer] = await Promise.all([getBizBoxSettings(), getCurrentUser()]);
  const viewerLike = viewer ? { signedIn: true, plan: viewer.plan, admin: viewer.role === "admin" } : null;
  const canOpen = canOpenBox(viewerLike, settings);
  const admin = viewer?.role === "admin";
  const days = calendarDays(settings.calendar);
  const latest = latestUnlockedDay(settings, now);
  const todayDay = currentDayNumber(settings, now);
  const next = nextUnlock(settings, now);

  const featuredDay = todayDay ?? (latest > 0 ? latest : 1);
  const featured = days[featuredDay - 1];
  const featuredUnlocked = isUnlocked(featuredDay, settings, now);
  const featuredLabel =
    todayDay === featuredDay
      ? "Today's box"
      : latest === 0
        ? "Next box"
        : "Latest box";

  // Months in calendar order, with the open count for each.
  const months: { theme: string; month: string; items: BizBoxBase[] }[] = [];
  for (const item of days) {
    const last = months[months.length - 1];
    if (!last || last.theme !== item.theme) {
      months.push({ theme: item.theme, month: item.month, items: [item] });
    } else {
      last.items.push(item);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
          <Package className="h-3.5 w-3.5" aria-hidden="true" /> Business in a Box
        </span>
        <span className="chip">
          <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" /> 365 days · 12 monthly themes
        </span>
        {canOpen ? (
          <span className="chip">
            <Unlock className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            {admin ? "Admin access" : `${plans[viewer!.plan].name} plan — full access`}
          </span>
        ) : (
          <span className="chip">
            <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" /> {requiredPlanLabel(settings)} only
          </span>
        )}
      </div>

      <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
        A complete niche business, unlocked every day.
      </h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-7 text-slate-600">
        A new Business in a Box opens at <strong>midnight Eastern time</strong> each day. Every box gives you a
        full business to learn and run. Every box uses the same 17-step guide: concept, buyer,
        keywords, 100 blog titles, 100 video ideas, AI prompts, a 30-day launch plan, a PLR kit and files.
        Read it, put your name on it and start.
      </p>

      <div className="mt-7 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              {featuredLabel} · Day {featured.day} of 365
            </p>
            <p className="text-[12px] text-slate-500">{formatDayKey(unlockDateFor(featured.day, settings))}</p>
          </div>

          {featuredUnlocked || admin ? (
            <>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{featured.title}</h2>
              <p className="mt-1.5 text-[13px] text-slate-500">{featured.category ?? featured.theme}</p>
              {featuredUnlocked ? (
                <div className="mt-4 grid gap-2 text-[13px] sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Who pays</p>
                    <p className="mt-0.5 text-slate-700">{featured.whoPays}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Pricing</p>
                    <p className="mt-0.5 text-slate-700">{featured.pricing}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Tool to build</p>
                    <p className="mt-0.5 text-slate-700">{featured.tool}</p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-amber-700">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Not open yet — admin preview
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Link href={`/business-in-a-box/${featured.slug}`} className="btn-primary">
                  {featuredUnlocked ? (canOpen ? "Open the box" : "See what is inside") : "Preview the box"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {featuredUnlocked && !canOpen && (
                  <span className="text-[12px] text-slate-500">
                    {viewer ? "Your plan does not include full boxes yet." : "Sign in to open it."}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-2 flex items-center gap-2 text-2xl font-semibold tracking-tight text-slate-900">
                <Lock className="h-5 w-5 text-slate-400" aria-hidden="true" /> Box {featured.day} opens{" "}
                {formatDayKey(unlockDateFor(featured.day, settings))}
              </h2>
              <p className="mt-2 max-w-lg text-[13px] leading-6 text-slate-600">
                The first business in a box is ready. It opens at midnight Eastern time. Sign in with a member
                account so you can open it as soon as the clock turns.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {viewer ? (
                  <Link href="/pricing" className="btn-primary">
                    See plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link href="/login?next=/business-in-a-box" className="btn-primary">
                      <LogIn className="h-4 w-4" aria-hidden="true" /> Sign in
                    </Link>
                    <Link href="/register?next=/business-in-a-box" className="btn-secondary">
                      <UserPlus className="h-4 w-4" aria-hidden="true" /> Create account
                    </Link>
                  </>
                )}
              </div>
            </>
          )}

          {next && (
            <p className="mt-5 flex items-center gap-1.5 border-t border-slate-100 pt-4 text-[12.5px] text-slate-500">
              <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {next.day === featured.day && !featuredUnlocked ? (
                <>Opens in <strong className="font-semibold text-slate-700"><UnlockCountdown ms={next.ms} /></strong></>
              ) : (
                <>Day {next.day} opens {formatDayKey(next.dateKey)} · in <strong className="font-semibold text-slate-700"><UnlockCountdown ms={next.ms} /></strong></>
              )}
            </p>
          )}
        </section>

        <section className="card p-6">
          <div className="flex items-center gap-2">
            <Unlock className="h-4 w-4 text-brand-500" aria-hidden="true" />
            <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Member access</h2>
          </div>
          {canOpen ? (
            <>
              <p className="mt-3 text-[14px] leading-6 text-slate-700">
                You have full access to every open box. Come back after midnight Eastern time for the next one.
              </p>
              <ul className="mt-3 space-y-1.5 text-[13px] text-slate-600">
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" /> All open boxes and the full archive</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" /> Every guide, prompt, article and template</li>
                <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" /> All files: PDFs, workbooks and videos</li>
              </ul>
            </>
          ) : viewer ? (
            <>
              <p className="mt-3 text-[14px] leading-6 text-slate-700">
                You are signed in on the {plans[viewer.plan].name} plan. Free visitors can see the
                basic info of each open box. Full boxes are for {requiredPlanLabel(settings)}.
              </p>
              <Link href="/pricing" className="btn-primary mt-4">
                See plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <p className="mt-3 text-[14px] leading-6 text-slate-700">
                Free visitors can see the basic info of each open box: the business, who pays and
                the price. Full boxes are for {requiredPlanLabel(settings)}.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/login?next=/business-in-a-box" className="btn-primary">
                  <LogIn className="h-4 w-4" aria-hidden="true" /> Sign in
                </Link>
                <Link href="/pricing" className="btn-secondary">
                  See plans
                </Link>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="mt-10">
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">What is in every box</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {INSIDE.map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <item.icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-[14px] font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-[12.5px] leading-6 text-slate-500">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">The 2027 calendar</h2>
            <p className="mt-1 text-[12.5px] text-slate-500">
              {latest} of 365 boxes are open. Future boxes stay sealed until midnight Eastern time on their day.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {months.map((month) => {
            const openCount = month.items.filter((item) => isUnlocked(item.day, settings, now)).length;
            return (
              <details key={month.theme} className="card overflow-hidden" open={openCount > 0}>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-4 text-[13.5px] font-semibold text-slate-900 marker:text-slate-400">
                  <span>{month.theme}</span>
                  <span className="text-[11.5px] font-medium text-slate-500">
                    {openCount} of {month.items.length} open
                  </span>
                </summary>
                <ul className="grid gap-1 border-t border-slate-100 px-3 py-3 sm:grid-cols-2">
                  {month.items.map((item) => {
                    const open = isUnlocked(item.day, settings, now);
                    if (open || admin) {
                      return (
                        <li key={item.day}>
                          <Link
                            href={`/business-in-a-box/${item.slug}`}
                            className="flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-slate-50"
                          >
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-500">
                              {item.day}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-medium text-slate-800">{item.title}</span>
                              <span className="block text-[11px] text-slate-400">
                                {formatDayKey(item.date)}
                                {item.category ? ` · ${item.category}` : ""}
                                {open ? " · open" : " · not open yet (admin)"}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    }
                    return (
                      <li key={item.day}>
                        <div className="flex items-center gap-3 rounded-xl px-3 py-2">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-300">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[13px] font-medium text-slate-400">Day {item.day} · sealed</span>
                            <span className="block text-[11px] text-slate-400">Opens {formatDayKey(item.date)}</span>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}
