import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Heart, Info, Sparkles } from "lucide-react";
import { ToolIcon } from "@/components/ToolIcon";
import { getTool } from "@/lib/tools";
import {
  WEDDING_HUB_SECTIONS,
  WEDDING_HUB_TOOL_SLUGS,
  WEDDING_TOOL_SLUGS,
} from "@/lib/wedding-hub";

export const metadata: Metadata = {
  title: "Wedding tools — invitations, place cards, budget and planner",
  description:
    "Free browser tools for a wedding: make save-the-dates, invitations, place cards, table numbers and welcome signs, work out the budget, and open the AURA Wedding Planner. No sign-up for the public tools.",
  alternates: { canonical: "/wedding" },
};

const PLANNER_POINTS = [
  "Budget tracker with estimates, payments and a buffer for hidden fees",
  "Guest list, RSVP answers, seating and floor plans",
  "Vendors, contracts, timelines and the run sheet for the day",
  "Invitations, food and drink, music, travel and the honeymoon",
];

export default function WeddingHubPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand-600 uppercase">
          <Heart className="h-3.5 w-3.5" aria-hidden="true" />
          Wedding tools
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Plan a wedding with free tools
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          {WEDDING_HUB_TOOL_SLUGS.length} free browser tools make the paper pieces, work out the budget and tidy the
          words. The public tools need no sign-in and nothing is uploaded. When you are ready to track the whole plan,
          open the AURA Wedding Planner.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/planner" className="btn-primary">
            Open the AURA planner <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/tools/wedding-budget-calculator" className="btn-secondary">
            Start with the budget
          </Link>
        </div>
      </div>

      <section
        aria-labelledby="wedding-planner"
        className="mt-8 grid gap-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            The full workspace
          </p>
          <h2 id="wedding-planner" className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
            AURA Wedding Planner
          </h2>
          <p className="mt-2 text-[14px] leading-7 text-slate-600">
            Keep the whole wedding in one place: the budget tracker, guest list, vendors, seating, timeline and the day
            itself. It groups the work into phases, from planning and legal to the registry and the honeymoon.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link href="/planner" className="btn-primary">
              Open the planner <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/tools/wedding-planner" className="btn-secondary">
              About the planner
            </Link>
          </div>
          <p className="mt-3 inline-flex items-start gap-1.5 text-[11.5px] leading-5 text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            The planner needs a free TryTools sign-in and saves your data to your account. The public tools below do
            not.
          </p>
        </div>
        <ul className="grid content-center gap-2.5">
          {PLANNER_POINTS.map((point) => (
            <li key={point} className="flex items-start gap-2 text-[13px] leading-6 text-slate-700">
              <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 space-y-12">
        {WEDDING_HUB_SECTIONS.map((section) => {
          const items = section.slugs
            .map((slug) => getTool(slug))
            .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));

          if (!items.length) return null;

          return (
            <section key={section.id} aria-labelledby={`wedding-${section.id}`}>
              <h2 id={`wedding-${section.id}`} className="text-xl font-semibold tracking-tight text-slate-900">
                {section.title}
              </h2>
              <p className="mt-1 max-w-3xl text-sm text-slate-500">{section.intro}</p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((tool) => (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                        <ToolIcon name={tool.icon} className="h-5 w-5" />
                      </span>
                      {(WEDDING_TOOL_SLUGS as readonly string[]).includes(tool.slug) ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-700 uppercase ring-1 ring-emerald-200 ring-inset">
                          New
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-3.5 text-[15px] font-semibold text-slate-900">{tool.name}</h3>
                    <p className="mt-1.5 flex-1 text-[13px] leading-6 text-slate-500">{tool.description}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">
                      Open tool <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <p className="mt-10 text-[12px] leading-5 text-slate-500">
        Looking for something else?{" "}
        <Link href="/tools" className="font-semibold text-brand-600 hover:underline">
          Browse all tools
        </Link>{" "}
        or{" "}
        <Link href="/categories/cards" className="font-semibold text-brand-600 hover:underline">
          see the wedding cards and signs
        </Link>
        .
      </p>
    </div>
  );
}
