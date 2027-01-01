import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight, Award, Bookmark, Gift, Heart, KeyRound, LayoutGrid, Package, Sparkles, Target } from "lucide-react";
import { getCurrentUserRecord } from "@/lib/auth";
import { BADGES } from "@/lib/badges";
import { getPlayerSnapshot } from "@/lib/player-stats";
import { getTool, popularTools, tools, type Tool } from "@/lib/tools";
import ToolCard from "@/components/ToolCard";
import ApiKeysCard from "@/components/dashboard/ApiKeysCard";
import ReferralCard from "@/components/dashboard/ReferralCard";
import { REFERRAL_DAYS, REFERRAL_MAX } from "@/lib/referrals";
import { originFromHeaders } from "@/lib/site-url";
import { referralSummary } from "@/lib/referrals-db";
import RecentlyUsedTools from "@/components/RecentlyUsedTools";
import { plans } from "@/lib/plans";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";
import { listUserKeys } from "@/lib/user-keys";
import { getSavedPostSlugs } from "@/lib/blog-saved";
import ProfileShareCard from "@/components/profile/ProfileShareCard";
import { getWeekEntries } from "@/lib/community-db";
import { utcDayKey, weekKeyFor } from "@/lib/community";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getCurrentUserRecord();
  if (!user) redirect("/login?next=/dashboard");

  const accessMap = await getToolAccessMap();
  const keys = await listUserKeys(user.email);
  const savedPostSlugs = await getSavedPostSlugs(user.id);

  /* A failed read must not break the dashboard, so the card gets a fallback. */
  const referral = await referralSummary(user.id).catch(() => ({
    code: "",
    count: 0,
    days: REFERRAL_DAYS,
    max: REFERRAL_MAX,
  }));
  /* The link follows the address in the browser, so it works on any domain. */
  const siteUrl = originFromHeaders(
    await headers(),
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  );
  const referralLink = referral.code ? `${siteUrl}/register?ref=${referral.code}` : "";
  const snapshot = await getPlayerSnapshot({ id: user.id, name: user.name });
  const earned = new Set(snapshot.badgeIds);
  const nextBadge = BADGES.find((badge) => !earned.has(badge.id)) ?? null;
  const profileUrl = user.publicProfile && user.handle ? `${siteUrl}/u/${user.handle}` : "";
  const shareText = `See my TryTools record: ${snapshot.currentStreak}-day streak, ${earned.size} of ${BADGES.length} badges, ${snapshot.toolsUsed} tools used.`;
  const weekEntries = await getWeekEntries(user.id, weekKeyFor(utcDayKey()));
  const joinedChallenges = Object.keys(weekEntries).length;
  const markedDays = Object.values(weekEntries).reduce((sum, days) => sum + days.length, 0);

  const favorites = user.favorites
    .map((slug) => getTool(slug))
    .filter((tool): tool is Tool => Boolean(tool));

  const suggestions = popularTools()
    .filter((tool) => !user.favorites.includes(tool.slug))
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Dashboard</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            Hey {user.name.split(" ")[0]} 👋
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Your workspace for the tools you use most.
          </p>
        </div>
        <Link href="/tools" className="btn-secondary">
          <LayoutGrid className="h-4 w-4" /> Browse all tools
        </Link>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Saved tools</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{favorites.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Tools available</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{tools.length}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Account</p>
            <Link href="/pricing" className="text-[11px] font-semibold text-brand-600 hover:underline">
              Manage
            </Link>
          </div>
          <p className="mt-1 truncate text-sm font-medium text-slate-800">{user.email}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {user.role === "admin" ? "Administrator" : "Member"} · {plans[user.plan].name} plan
          </p>
        </div>
      </div>

      <section className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                Your record
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Your streak and badges follow this account on every device.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/daily" className="btn-secondary h-9 px-3 text-xs">
              Daily boards
            </Link>
            <Link href="/profile#badges" className="btn-secondary h-9 px-3 text-xs">
              All badges
            </Link>
          </div>
        </div>

        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card p-5">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Streak
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {snapshot.currentStreak}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Best {snapshot.bestStreak} · days in a row
            </p>
          </div>
          <div className="card p-5">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Active days
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{snapshot.daysUsed}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">all time</p>
          </div>
          <div className="card p-5">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Tools used
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{snapshot.toolsUsed}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">different tools</p>
          </div>
          <div className="card p-5">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Badges
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {earned.size}
              <span className="text-sm font-normal text-slate-400"> / {BADGES.length}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">earned so far</p>
          </div>
        </div>

        <ProfileShareCard
          isPublic={user.publicProfile}
          url={profileUrl}
          title={`${user.name} on TryTools`}
          text={shareText}
        />

        {nextBadge ? (
          <div className="card mt-3 flex flex-wrap items-center gap-3 p-4">
            <span aria-hidden="true" className="text-2xl">
              {nextBadge.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Next badge
              </p>
              <p className="text-sm font-medium text-slate-900">{nextBadge.name}</p>
              <p className="text-xs text-slate-500">{nextBadge.how}</p>
            </div>
            <Link href="/profile#badges" className="text-xs font-semibold text-brand-600">
              See all badges
            </Link>
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            You have earned every badge. A new one will arrive with the next feature.
          </p>
        )}
      </section>

      <section className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                Weekly challenges
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {joinedChallenges === 0
                ? "Join a 7-day self-care streak, 3 calm days or a 5-day planner. Weeks run Monday to Sunday."
                : `You are in ${joinedChallenges} of 3 challenges this week, with ${markedDays} ${markedDays === 1 ? "day" : "days"} marked.`}
            </p>
          </div>
          <Link href="/community" className="btn-secondary h-9 px-3 text-xs">
            Open community <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      <section className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                Business in a Box
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              A new niche business opens every day at midnight Eastern time: a 17-step guide, 100
              blog titles, 100 video ideas, AI prompts, a 30-day plan and files.
            </p>
          </div>
          <Link href="/business-in-a-box" className="btn-secondary h-9 px-3 text-xs">
            Open today&apos;s box <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      <section className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
                Saved posts
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {savedPostSlugs.length === 0
                ? "Posts you save from the blog wait for you here."
                : `${savedPostSlugs.length} ${savedPostSlugs.length === 1 ? "post" : "posts"} on your reading list.`}
            </p>
          </div>
          <Link href="/saved" className="btn-secondary h-9 px-3 text-xs">
            Open saved posts <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      <section className="mt-9">
        <div className="flex items-center gap-2">
          <Gift className="h-4 w-4 text-brand-500" />
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            Invite friends
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          You and a friend both get {REFERRAL_DAYS} days of Pro when they join with your link.
        </p>
        <div className="mt-3">
          <ReferralCard
            link={referralLink}
            count={referral.count}
            days={referral.days}
            max={referral.max}
          />
        </div>
      </section>

      <section className="mt-9">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            AI keys
          </h2>
        </div>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Add your own keys for AI features. Keys are encrypted and stay on your account.
        </p>
        <div className="mt-3">
          <ApiKeysCard initialKeys={keys} />
        </div>
      </section>

      <div className="mt-9 space-y-9">
        <RecentlyUsedTools />

        <section>
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-rose-400" />
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Your favourites
            </h2>
          </div>

          {favorites.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-800">Nothing saved yet.</p>
              <p className="mt-1 text-sm text-slate-500">
                Open any tool and press “Save tool” to pin it here.
              </p>
              <Link href="/tools" className="btn-primary mt-4">
                Find a tool <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {favorites.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-500" />
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Worth a try
            </h2>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {suggestions.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
