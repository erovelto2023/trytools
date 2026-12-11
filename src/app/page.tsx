import Link from "next/link";
import { ArrowRight, Check, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";
import HeroSearch from "@/components/HeroSearch";
import ToolCard from "@/components/ToolCard";
import ToolAzIndex from "@/components/ToolAzIndex";
import PostCard from "@/components/PostCard";
import { ToolIcon } from "@/components/ToolIcon";
import { categories, popularTools, suggestedTools, tools } from "@/lib/tools";
import { getPublishedPosts } from "@/lib/blog";

/* The suggestion row is picked again on each visit. */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const posts = await getPublishedPosts(3);
  const popular = popularTools();
  const suggested = suggestedTools(8);
  const activeTools = tools.filter((tool) => tool.status !== "retired");

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-100">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand-200/40 blur-[120px]" />

        <div className="relative mx-auto max-w-6xl px-5 pt-16 pb-16 text-center sm:px-6 sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white/80 px-3.5 py-1.5 text-[12px] font-medium text-brand-700 shadow-xs">
            <Sparkles className="h-3.5 w-3.5" />
            {tools.length} tools · free and paid
          </span>

          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-[56px] sm:leading-[1.05]">
            Every little tool you need,
            <br className="hidden sm:block" />{" "}
            <span className="bg-linear-to-r from-brand-600 via-indigo-500 to-violet-500 bg-clip-text text-transparent">
              right in your browser.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-7 text-slate-600">
            Convert, clean, compress and calculate without installing anything. Your files never
            leave your device.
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
            <Link
              href="#all-tools"
              className="chip border-brand-200 text-brand-700 transition hover:bg-brand-50"
            >
              All tools A–Z ↓
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Suggested apps</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Most used
            </h2>
            <p className="mt-1.5 text-[13px] text-slate-500">
              A fresh mix of popular apps each time you visit.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="#all-tools" className="btn-secondary">
              All tools A–Z <ArrowRight className="h-4 w-4 rotate-90" />
            </Link>
            <Link href="/tools" className="btn-secondary">
              Browse all {tools.length} tools <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {suggested.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      </section>

      <section id="categories" className="border-y border-slate-100 bg-slate-50/60">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Categories</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Find your way around
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {categories.length} focused collections, each built around the way you actually work.
            </p>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => {
              const count = tools.filter((tool) => tool.category === category.name).length;
              return (
                <Link
                  key={category.slug}
                  href={`/categories/${category.slug}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-white transition group-hover:bg-brand-600">
                    <ToolIcon name={category.icon} />
                  </span>
                  <h3 className="mt-4 text-[15px] font-semibold text-slate-900">{category.name}</h3>
                  <p className="mt-1 text-[12px] leading-5 text-slate-500">{category.description}</p>
                  <p className="mt-3 text-[11px] font-medium text-brand-600">
                    {count} {count === 1 ? "tool" : "tools"}
                  </p>
                </Link>
              );
            })}

            <Link
              href="/tools"
              className="group flex flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-white/60 p-5 transition hover:border-brand-300 hover:bg-white"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <ArrowRight className="h-5 w-5" />
              </span>
              <div>
                <h3 className="mt-4 text-[15px] font-semibold text-slate-900">See everything</h3>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">
                  All {tools.length} tools in one searchable list.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section id="all-tools" className="border-t border-slate-100 bg-slate-50/40">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Full directory</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                All tools, A to Z
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Every app and utility on TryTools in one place. Pick a letter to jump, then open any
                tool. {activeTools.length} tools are listed.
              </p>
            </div>
            <Link href="/tools" className="btn-secondary">
              Search and filter <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <ToolAzIndex tools={activeTools} />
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

      {posts.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-6">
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

      <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-6">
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
