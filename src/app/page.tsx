import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";
import HeroSearch from "@/components/HeroSearch";
import ToolCard from "@/components/ToolCard";
import PostCard from "@/components/PostCard";
import { ToolIcon } from "@/components/ToolIcon";
import { categories, popularTools, tools } from "@/lib/tools";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";
import { categoryStyle } from "@/lib/category-style";
import { getPublishedPosts } from "@/lib/blog";

export default async function HomePage() {
  const posts = await getPublishedPosts(3);
  const popular = popularTools();
  const accessMap = await getToolAccessMap();

  const freeToolCount = tools.filter((tool) => accessFor(accessMap, tool.slug).includes("free")).length;
  const stats = [
    { value: String(tools.length), label: "browser tools" },
    { value: String(categories.length), label: "categories" },
    { value: String(freeToolCount), label: "free to use" },
    { value: "0", label: "files uploaded" },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-100">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[460px] w-[900px] -translate-x-1/2 rounded-full bg-brand-200/45 blur-[120px]" />
        <div className="pointer-events-none absolute top-24 -left-24 h-64 w-64 rounded-full bg-cyan-200/40 blur-[100px]" />
        <div className="pointer-events-none absolute top-10 -right-20 h-72 w-72 rounded-full bg-violet-200/40 blur-[110px]" />

        <div className="relative mx-auto max-w-6xl px-5 pt-16 pb-14 text-center sm:px-6 sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-100 bg-white/80 px-3.5 py-1.5 text-[12px] font-medium text-brand-700 shadow-xs backdrop-blur">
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

          <HeroSearch />

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-slate-500">Popular:</span>
            {popular.slice(0, 4).map((tool) => (
              <Link
                key={tool.slug}
                href={`/tools/${tool.slug}`}
                className="chip transition hover:-translate-y-0.5 hover:border-brand-200 hover:text-brand-700 hover:shadow-sm"
              >
                {tool.name}
              </Link>
            ))}
          </div>

          <dl className="mx-auto mt-11 grid max-w-3xl grid-cols-2 gap-2.5 sm:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200/80 bg-white/75 px-3 py-3.5 text-center shadow-xs backdrop-blur transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <dt className="sr-only">{stat.label}</dt>
                <dd className="text-xl font-semibold tracking-tight text-slate-900">{stat.value}</dd>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">{stat.label}</p>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Most used</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Start with the classics
            </h2>
          </div>
          <Link href="/tools" className="btn-secondary">
            Browse all {tools.length} tools <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {popular.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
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

          <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => {
              const style = categoryStyle(category.name);
              const count = tools.filter((tool) => tool.category === category.name).length;

              return (
                <Link
                  key={category.slug}
                  href={`/categories/${category.slug}`}
                  className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white p-5 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5 ${style.border}`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-24 ${style.wash} opacity-80 transition group-hover:opacity-100`}
                  />
                  <span
                    className={`relative grid h-11 w-11 place-items-center rounded-xl bg-linear-to-br ${style.gradient} text-white shadow-sm shadow-slate-900/10 transition duration-200 group-hover:scale-105`}
                  >
                    <ToolIcon name={category.icon} />
                  </span>
                  <h3 className="relative mt-4 flex items-center justify-between gap-2 text-[15px] font-semibold text-slate-900">
                    {category.name}
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-slate-600" />
                  </h3>
                  <p className="relative mt-1 text-[12px] leading-5 text-slate-500">{category.description}</p>
                  <p className={`relative mt-3 text-[11px] font-semibold ${style.text}`}>
                    {count} {count === 1 ? "tool" : "tools"}
                  </p>
                </Link>
              );
            })}

            <Link
              href="/tools"
              className="group flex flex-col justify-between rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5 transition hover:-translate-y-1 hover:border-brand-300 hover:bg-white hover:shadow-lg"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-900 text-white transition group-hover:bg-brand-600">
                <ArrowRight className="h-5 w-5" />
              </span>
              <div className="mt-4">
                <h3 className="text-[15px] font-semibold text-slate-900">See everything</h3>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">
                  All {tools.length} tools in one searchable list.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Zap,
              tint: "bg-amber-50 text-amber-600 ring-amber-100",
              title: "Instant by design",
              body: "Tools run in your browser, so results appear as you type — no queues, no waiting rooms.",
            },
            {
              icon: Lock,
              tint: "bg-emerald-50 text-emerald-600 ring-emerald-100",
              title: "Private by default",
              body: "Images and text are processed locally. Nothing is uploaded, stored or shared.",
            },
            {
              icon: ShieldCheck,
              tint: "bg-indigo-50 text-indigo-600 ring-indigo-100",
              title: "Free where it counts",
              body: "The everyday tools cost nothing. Pro and Premium add the heavier tools when you need them.",
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5"
            >
              <span className={`grid h-10 w-10 place-items-center rounded-xl ring-1 ${feature.tint}`}>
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

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-600 via-indigo-600 to-violet-600 px-8 py-12 sm:px-12">
          <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 -left-10 h-64 w-64 rounded-full bg-fuchsia-400/25 blur-3xl" />

          <div className="relative grid gap-8 md:grid-cols-[1.15fr_.85fr] md:items-center">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-white/70 uppercase">Membership</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Go further with Pro &amp; Premium
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-white/80">
                Free covers the everyday tools. Pro adds the producer toolkit, and Premium adds the
                AI campaign and book studio.
              </p>

              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-white/90">
                {["Producer toolkit", "Adventure Game Studio", "AI campaign studio"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-white" /> {item}
                  </li>
                ))}
              </ul>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/pricing"
                  className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-brand-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50"
                >
                  See plans
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Create free account
                </Link>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-1">
              {[
                { title: "Pro", body: "Image, developer and game tools." },
                { title: "Premium", body: "Everything in Pro, plus the AI studios." },
                { title: "Free", body: "Every free tool, forever." },
              ].map((tier) => (
                <div
                  key={tier.title}
                  className="rounded-xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-sm transition hover:bg-white/15"
                >
                  <p className="text-[12px] font-semibold text-white">{tier.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-5 text-white/75">{tier.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
