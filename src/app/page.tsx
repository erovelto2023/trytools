import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";
import HeroSearch from "@/components/HeroSearch";
import DailyStreakBadge from "@/components/word-guess/DailyStreakBadge";
import DailyChallengeCarousel from "@/components/daily/DailyChallengeCarousel";
import ToolCard from "@/components/ToolCard";
import ToolLetterNav from "@/components/ToolLetterNav";
import PostCard from "@/components/PostCard";
import RecentlyUsedTools from "@/components/RecentlyUsedTools";
import { categories, popularTools, suggestedTools, tools } from "@/lib/tools";
import { letterCounts } from "@/lib/tool-letter";
import { getPublishedPosts } from "@/lib/blog";
import { dailyChallenges } from "@/lib/daily-challenges";

/* The suggestion row is picked again on each visit. */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const posts = await getPublishedPosts(3);
  const popular = popularTools();
  const suggested = suggestedTools(8);
  const counts = letterCounts(tools);
  const dailies = dailyChallenges();

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-100">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand-200/40 blur-[120px]" />

        <div className="relative mx-auto max-w-6xl px-5 pt-10 pb-16 text-center sm:px-6 sm:pt-14">
          <Image
            src="/trytools-header.webp"
            alt="TryTools cloud mascot in a glowing blue ring, with icons for images, documents, video, PDF and tools"
            width={1600}
            height={686}
            priority
            sizes="(max-width: 1152px) 100vw, 1104px"
            className="mx-auto mb-8 h-auto w-full max-w-4xl rounded-2xl shadow-xl shadow-slate-900/10"
          />

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/word-guess/play/daily"
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3.5 py-1.5 text-[12px] font-medium text-white shadow-xs transition hover:bg-slate-800"
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              New: play today&apos;s word puzzle
            </Link>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white/80 px-3.5 py-1.5 text-[12px] font-medium text-brand-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {tools.length} tools · free and paid
            </span>
          </div>

          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-[56px] sm:leading-[1.05]">
            Every little tool you need,
            <br className="hidden sm:block" />{" "}
            <span className="bg-linear-to-r from-brand-600 via-indigo-500 to-violet-500 bg-clip-text text-transparent">
              right in your browser.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-7 text-slate-600">
            Convert, clean, compress, calculate and print without installing anything. Your files
            never leave your device.
          </p>

          <HeroSearch toolCount={tools.length} />

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-slate-500">Popular:</span>
            {popular.slice(0, 4).map((tool) => (
              <Link
                key={tool.slug}
                href={`/tools/${tool.slug}`}
                className="chip transition hover:border-brand-200 hover:text-brand-700"
              >
                {tool.name}
              </Link>
            ))}
          </div>

          <div className="mt-5 flex flex-col items-center gap-2">
            <span className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
              Browse by letter
            </span>
            <ToolLetterNav counts={counts} hrefFor={(letter) => (letter ? `/tools?letter=${letter}` : "/tools")} />
          </div>
        </div>
      </section>

      <RecentlyUsedTools framed />

      <section aria-labelledby="daily-challenges-heading" className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">
              Daily challenges
            </p>
            <h2
              id="daily-challenges-heading"
              className="mt-2 text-2xl font-semibold tracking-tight text-slate-900"
            >
              One new challenge in every game, every day
            </h2>
            <p className="mt-1.5 text-[13px] leading-6 text-slate-500">
              Everyone starts with the same word, cards, maze or board. A new challenge opens in
              each game at 00:00 UTC.
            </p>
          </div>
          <Link href="/daily" className="btn-secondary">
            Today&apos;s boards <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7">
          <DailyChallengeCarousel items={dailies} />
        </div>
      </section>

      <section
        aria-labelledby="daily-heading"
        className="relative overflow-hidden border-b border-slate-100 bg-slate-950"
      >
        <div className="pointer-events-none absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:py-20">
          <Image
            src="/daily-word-guess.webp"
            alt="Daily Word Guess: six tries, one word and a fresh puzzle every day"
            width={1600}
            height={1600}
            sizes="(max-width: 1024px) 90vw, 420px"
            className="mx-auto w-full max-w-md rounded-3xl shadow-2xl shadow-black/50 ring-1 ring-white/15"
          />

          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-sky-300/30 bg-sky-400/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-sky-200 uppercase">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Play every day
            </p>
            <h2
              id="daily-heading"
              className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl"
            >
              One word. Six tries.
              <span className="block bg-linear-to-r from-sky-300 to-amber-300 bg-clip-text text-transparent">
                A fresh puzzle every day.
              </span>
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-7 text-slate-300">
              Guess today&apos;s hidden five-letter word. Every player gets the same word on the UTC
              date, and the answer stays hidden until your round ends. Come back tomorrow for a new
              one.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/word-guess/play/daily"
                className="inline-flex items-center gap-2 rounded-xl bg-[#f8fafc] px-5 py-3 text-sm font-semibold text-[#0b1324] transition hover:bg-[#e2e8f0]"
              >
                Play today&apos;s puzzle <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/word-guess"
                className="inline-flex items-center gap-2 rounded-xl border border-[#ffffff33] px-5 py-3 text-sm font-semibold text-[#ffffff] transition hover:bg-[#ffffff1a]"
              >
                How the daily works
              </Link>
            </div>

            <DailyStreakBadge />

            <dl className="mt-7 grid gap-5 sm:grid-cols-3">
              {[
                { term: "New every day", detail: "A new answer at UTC midnight." },
                { term: "Same for everyone", detail: "Every player gets the same word." },
                { term: "No account", detail: "Start playing in one click." },
              ].map((fact) => (
                <div key={fact.term}>
                  <dt className="text-[13px] font-semibold text-white">{fact.term}</dt>
                  <dd className="mt-1 text-[12px] leading-5 text-slate-400">{fact.detail}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-9 border-t border-white/10 pt-6">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                More to play
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {[
                  {
                    href: "/word-guess/play/custom",
                    title: "Your own word lists",
                    note: "Play private rounds as often as you like.",
                  },
                  {
                    href: "/tools/adventure-game-studio",
                    title: "Adventure games",
                    note: "Build a point-and-click game or play a template.",
                  },
                  {
                    href: "/categories/puzzles",
                    title: "Puzzles to print",
                    note: "Word, number and logic puzzles for any day.",
                  },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group rounded-xl border border-[#ffffff1f] bg-[#ffffff0d] p-4 transition hover:border-[#ffffff40] hover:bg-[#ffffff1a]"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-[13px] font-semibold text-white">{item.title}</span>
                      <ArrowUpRight
                        className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-white"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-1 block text-[11.5px] leading-5 text-slate-400">
                      {item.note}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Suggested tools</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Popular tools
            </h2>
            <p className="mt-1.5 text-[13px] text-slate-500">
              A fresh mix of popular tools each time you visit.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/tools" className="btn-secondary">
              All {tools.length} tools A–Z <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/#categories" className="btn-secondary">
              Browse {categories.length} categories <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {suggested.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      {posts.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pb-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">From the blog</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                Guides, tips and tool notes
              </h2>
            </div>
            <Link href="/blog" className="btn-secondary">
              Read the blog <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      )}

      <section id="categories" className="border-y border-slate-100 bg-slate-50/60">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Categories</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Find your way around
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {categories.length} focused collections, from text and PDF to printable puzzles, games
              and eating-habit planners.
            </p>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => {
              const count = tools.filter((tool) => tool.category === category.name).length;
              return (
                <Link
                  key={category.slug}
                  href={`/categories/${category.slug}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
                >
                  <div className="relative aspect-[3/2] overflow-hidden bg-slate-100">
                    <Image
                      src={category.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="text-[15px] font-semibold text-slate-900">{category.name}</h3>
                    <p className="mt-1 text-[12px] leading-5 text-slate-500">{category.description}</p>
                    <p className="mt-3 text-[11px] font-medium text-brand-600">
                      {count} {count === 1 ? "tool" : "tools"}
                    </p>
                  </div>
                </Link>
              );
            })}

            <Link
              href="/tools"
              className="group flex flex-col overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white/60 transition hover:border-brand-300 hover:bg-white"
            >
              <div className="grid aspect-[3/2] place-items-center bg-linear-to-br from-brand-50 to-violet-100 text-brand-600">
                <ArrowRight className="h-8 w-8 transition group-hover:translate-x-1" aria-hidden="true" />
              </div>
              <div className="p-5">
                <h3 className="text-[15px] font-semibold text-slate-900">See everything</h3>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">
                  All {tools.length} tools in one searchable list.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Zap,
              title: "Instant by design",
              body: "Tools run in your browser, so results appear as you type — no queues, no waiting rooms.",
            },
            {
              icon: Lock,
              title: "Private by default",
              body: "Images and text are processed locally. Nothing is uploaded, stored or shared.",
            },
            {
              icon: ShieldCheck,
              title: "Free where it counts",
              body: "The everyday tools cost nothing. Pro and Premium add the heavier tools when you need them.",
            },
          ].map((feature) => (
            <div key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                <feature.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold text-slate-900">{feature.title}</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-slate-500">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-8 pb-16 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 px-8 py-12 sm:px-12">
          <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-md">
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Your tools, in one place
              </h2>
              <p className="mt-2 text-sm leading-6 text-white/70">
                Create a free account to save favourites, keep your recent tools handy and get
                early access to new releases.
              </p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-white/80">
                {["Saved favourites", "Personal dashboard", "Free forever"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-brand-300" /> {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex gap-3">
              <Link href="/register" className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100">
                Create free account
              </Link>
              <Link href="/tools" className="rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                Explore tools
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
