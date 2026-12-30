import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { ToolIcon } from "@/components/ToolIcon";
import { HUBS } from "@/lib/hubs";
import { categories, categorySlug, getTool } from "@/lib/tools";

export const metadata: Metadata = {
  title: "All hubs — find every TryTools tool by topic",
  description:
    "Browse every TryTools hub: wedding tools, eating habits, word and number puzzles, logic and visual puzzles, games, printables, images, writing, developer tools, money, home, business, productivity, rituals and video.",
  alternates: { canonical: "/hubs" },
};

export default function HubsIndexPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand-600 uppercase">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Hubs
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Find every tool by hub
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          {HUBS.length} hubs group the whole toolbox by the job you want to do. Pick a hub to see its
          tools, or jump straight to a tool below. Every tool is free to try and runs in your browser.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/tools" className="btn-secondary">
            All tools A–Z
          </Link>
          <Link href="/#hubs" className="btn-secondary">
            Hubs on the home page
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {HUBS.map((hub) => (
          <Link
            key={hub.slug}
            href={hub.href}
            className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
          >
            <div className="flex items-start justify-between gap-3">
              <span
                className={`grid h-11 w-11 place-items-center rounded-xl bg-linear-to-br ${hub.gradient} text-white shadow-sm shadow-slate-900/10`}
              >
                <ToolIcon name={hub.icon} className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                {hub.slugs.length} {hub.slugs.length === 1 ? "tool" : "tools"}
              </span>
            </div>
            <h2 className="mt-3.5 text-[15px] font-semibold text-slate-900">{hub.name}</h2>
            <p className="mt-1.5 text-[13px] leading-6 text-slate-500">{hub.tagline}</p>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[12px] font-semibold text-brand-600">
              Open hub <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-14 space-y-10">
        {HUBS.map((hub) => {
          const items = hub.slugs
            .map((slug) => getTool(slug))
            .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
          return (
            <section key={hub.slug} aria-labelledby={`hub-${hub.slug}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`hub-${hub.slug}`} className="text-lg font-semibold tracking-tight text-slate-900">
                  {hub.name}
                </h2>
                <Link href={hub.href} className="text-[12px] font-semibold text-brand-600 hover:underline">
                  Open hub
                </Link>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {items.map((tool) => (
                  <li key={tool.slug}>
                    <Link
                      href={`/tools/${tool.slug}`}
                      className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                    >
                      {tool.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <section aria-labelledby="hub-categories" className="mt-14">
        <h2 id="hub-categories" className="text-lg font-semibold tracking-tight text-slate-900">
          Browse by category
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {categories.map((category) => (
            <li key={category.slug}>
              <Link
                href={`/categories/${categorySlug(category.name)}`}
                className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
