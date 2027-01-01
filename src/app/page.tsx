import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  Check,
  Compass,
  Gift,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import HeroSearch from "@/components/HeroSearch";
import DailyStreakBadge from "@/components/word-guess/DailyStreakBadge";
import DailyChallengeCarousel from "@/components/daily/DailyChallengeCarousel";
import ToolCard from "@/components/ToolCard";
import ToolLetterNav from "@/components/ToolLetterNav";
import PostCard from "@/components/PostCard";
import RecentlyUsedTools from "@/components/RecentlyUsedTools";
import FloatingAd from "@/components/FloatingAd";
import { ToolIcon } from "@/components/ToolIcon";
import { categories, categorySlug, popularTools, suggestedTools, tools } from "@/lib/tools";
import { HUBS } from "@/lib/hubs";
import { letterCounts } from "@/lib/tool-letter";
import { getPublishedPosts } from "@/lib/blog";
import { dailyChallenges } from "@/lib/daily-challenges";
import { getFloatingAffiliates } from "@/lib/affiliates";

/* The suggestion row is picked again on each visit. */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [posts, affiliates] = await Promise.all([getPublishedPosts(3), getFloatingAffiliates("home")]);
  const popular = popularTools();
  const suggested = suggestedTools(8);
  const counts = letterCounts(tools);
  const dailies = dailyChallenges();

  return (
    <>
      {/* Hero: one clear search box, short message, artwork on the right. */}
      <section className="relative overflow-hidden border-b border-slate-200/70">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
        <div className="pointer-events-none absolute -top-32 -left-24 h-[420px] w-[520px] rounded-full bg-cyan-400/20 blur-[120px]" />
        <div className="pointer-events-none absolute -top-40 right-0 h-[460px] w-[560px] rounded-full bg-violet-500/20 blur-[130px]" />

        <div className="relative mx-auto max-w-7xl px-5 pt-10 pb-12 sm:px-8 sm:pt-14 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,430px)]">
            <div className="text-center lg:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                <Link
                  href="/wedding"
                  className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[12px] font-medium text-brand-700 transition hover:border-brand-300"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  New: wedding invitations, place cards &amp; planner
                </Link>
                <Link
                  href="/word-guess/play/daily"
                  className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[12px] font-medium text-brand-700 transition hover:border-brand-300"
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  New: play today&apos;s word puzzle
                </Link>
                <Link
                  href="/tools/entrepreneur-os"
                  className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[12px] font-medium text-brand-700 transition hover:border-brand-300"
                >
                  <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                  New: The Entrepreneur OS for small business
                </Link>
                <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3.5 py-1.5 text-[12px] font-medium text-slate-600">
                  <Zap className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                  {tools.length} tools. Zero installs.
                </span>
              </div>

              <h1 className="mx-auto mt-5 max-w-2xl text-4xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-5xl lg:mx-0 lg:text-6xl">
                One cloud. Every tool.{" "}
                <span className="tt-grad-text block sm:inline">Endless possibilities.</span>
              </h1>

              <p className="mx-auto mt-4 max-w-xl text-[16px] leading-7 text-slate-600 lg:mx-0">
                Create, convert, calculate, organize, solve and play — all from one toolbox that runs in
                your browser. Search for a tool, or start with one of {HUBS.length} hubs.
              </p>

              <HeroSearch toolCount={tools.length} />

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                <span className="text-xs text-slate-500">Trending:</span>
                {popular.slice(0, 5).map((tool) => (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="chip transition hover:border-brand-300 hover:text-brand-700"
                  >
                    {tool.name}
                  </Link>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link href="/#hubs" className="btn-primary">
                  Browse the hubs <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/tools" className="btn-secondary">
                  All {tools.length} tools A–Z
                </Link>
              </div>
            </div>

            <div className="relative mx-auto hidden w-full max-w-md lg:block">
              <div className="pointer-events-none absolute -inset-6 rounded-[2.5rem] bg-linear-to-br from-cyan-400/25 via-brand-500/20 to-violet-500/25 blur-2xl" />
              <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 shadow-2xl shadow-slate-900/40">
                <Image
                  src="/trytools-header.webp"
                  alt="TryTools cloud mascot in a glowing blue ring, with icons for images, documents, video, PDF and tools"
                  width={1600}
                  height={686}
                  priority
                  sizes="(max-width: 1024px) 0px, 430px"
                  className="h-auto w-full"
                />
              </div>
            </div>
          </div>

          <div className="tt-glass mt-10 grid gap-2 rounded-2xl p-2.5 sm:grid-cols-3 sm:p-3">
            {[
              { icon: Zap, title: "Instant results", body: "Tools open and run right in your browser." },
              { icon: ShieldCheck, title: "Private by design", body: "Your files and text stay on your device." },
              { icon: Gift, title: "Free everyday tools", body: "No sign-up needed for the daily essentials." },
            ].map((feature) => (
              <div key={feature.title} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <feature.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold text-slate-900">{feature.title}</span>
                  <span className="block text-[12px] text-slate-500">{feature.body}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hubs: the main way to get around. Every tool lives in one hub. */}
      <section id="hubs" className="relative border-b border-slate-200/70 bg-slate-50/60">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-brand-600 uppercase">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" /> Browse by hub
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                Pick a hub, find your tools
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {HUBS.length} hubs group all {tools.length} tools by the job you want to do — from
                weddings and puzzles to money, home, business and video.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/hubs" className="btn-secondary">
                See all hubs <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/tools" className="btn-secondary">
                All tools A–Z
              </Link>
            </div>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {HUBS.map((hub) => (
              <Link
                key={hub.slug}
                href={hub.href}
                className="group relative flex items-start gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/8 sm:p-5"
              >
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-linear-to-br ${hub.gradient} text-white shadow-sm shadow-slate-900/10 transition duration-200 group-hover:scale-105`}
                >
                  <ToolIcon name={hub.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="block text-[15px] font-semibold tracking-tight text-slate-900 group-hover:text-brand-700">
                      {hub.name}
                    </span>
                    <span className="mt-0.5 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 transition group-hover:bg-brand-50 group-hover:text-brand-700">
                      {hub.slugs.length} {hub.slugs.length === 1 ? "tool" : "tools"}
                    </span>
                  </span>
                  <span className="mt-1 block text-[12.5px] leading-5 text-slate-500">{hub.tagline}</span>
                  <span className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-600">
                    Open hub <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white/70 px-4 py-4 sm:flex-row sm:items-center">
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Or browse by category
            </span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((category) => (
                <Link
                  key={category.slug}
                  href={`/categories/${categorySlug(category.name)}`}
                  className="chip transition hover:border-brand-300 hover:text-brand-700"
                >
                  {category.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <RecentlyUsedTools framed />

      {/* Popular tools with a fresh mix on each visit. */}
      <section aria-labelledby="popular-heading" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-brand-600 uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Popular tools
            </p>
            <h2 id="popular-heading" className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Pick up a useful tool
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">A fresh mix of popular tools each time you visit.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/tools" className="btn-secondary">
              All {tools.length} tools A–Z <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/hubs" className="btn-secondary">
              Browse {HUBS.length} hubs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {suggested.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>

        <div className="mt-8 flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-4 sm:flex-row sm:items-center">
          <span className="text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase">
            Browse by letter
          </span>
          <ToolLetterNav counts={counts} hrefFor={(letter) => (letter ? `/tools?letter=${letter}` : "/tools")} />
        </div>
      </section>

      {/* Daily challenges as the featured break. */}
      <section
        aria-labelledby="daily-heading"
        className="relative overflow-hidden border-y border-slate-200/70 bg-slate-950"
      >
        <div className="pointer-events-none absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-sky-300/30 bg-sky-400/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-sky-200 uppercase">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Take a break
              </p>
              <h2 id="daily-heading" className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Daily challenges
                <span className="block bg-linear-to-r from-sky-300 via-blue-300 to-violet-300 bg-clip-text text-transparent">
                  A fresh challenge in every game.
                </span>
              </h2>
              <p className="mt-4 max-w-xl text-[15px] leading-7 text-slate-300">
                Everyone starts with the same word, cards, maze or board. A new challenge opens in
                each game at midnight Eastern time. Pick one and play today&apos;s round, then come back
                tomorrow for the next.
              </p>
            </div>

            <div className="flex flex-col items-start gap-3 sm:items-end">
              <Link
                href="/daily"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Today&apos;s boards <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <DailyStreakBadge />
            </div>
          </div>

          <div className="mt-10">
            <DailyChallengeCarousel items={dailies} />
          </div>
        </div>
      </section>

      {/* Why TryTools. */}
      <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="max-w-xl">
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Why TryTools</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Fast, private and free to start
          </h2>
        </div>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Zap,
              title: "Instant by design",
              body: "Tools run in your browser, so results appear as you type — no queues, no waiting rooms.",
            },
            {
              icon: ShieldCheck,
              title: "Private by default",
              body: "Images and text are processed locally. Nothing is uploaded, stored or shared.",
            },
            {
              icon: Gift,
              title: "Free where it counts",
              body: "The everyday tools cost nothing. Pro and Premium add the heavier tools when you need them.",
            },
          ].map((feature) => (
            <div key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-linear-to-br from-cyan-500/15 to-violet-500/15 text-brand-600 ring-1 ring-brand-200">
                <feature.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-slate-900">{feature.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-6 text-slate-500">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      {posts.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pb-14 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">From the blog</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                Guides, tips and tool notes
              </h2>
            </div>
            <Link href="/blog" className="btn-secondary">
              Read the blog <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      )}

      {/* Free account invitation. */}
      <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-slate-900 px-8 py-12 sm:px-12">
          <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-cyan-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-violet-500/25 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-md">
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Your tools, in one place
              </h2>
              <p className="mt-2 text-sm leading-6 text-white/70">
                Create a free account to save favourites, keep your recent tools handy and get
                early access to new releases.
              </p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-white/80">
                {["Saved favourites", "Personal dashboard", "Free forever"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" /> {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className="tt-grad-btn rounded-xl px-5 py-3 text-sm font-semibold transition">
                Create free account
              </Link>
              <Link
                href="/hubs"
                className="rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Explore the hubs
              </Link>
            </div>
          </div>
        </div>
      </section>

      <FloatingAd affiliates={affiliates} />
    </>
  );
}
