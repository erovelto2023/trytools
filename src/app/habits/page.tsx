import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, HeartPulse, Info } from "lucide-react";
import AuthorBook from "@/components/tools/AuthorBook";
import { ToolIcon } from "@/components/ToolIcon";
import { getTool } from "@/lib/tools";
import { HABIT_TOOL_SLUGS, type HabitToolSlug } from "@/lib/habits/tool-slugs";

export const metadata: Metadata = {
  title: "Eating habit tools — quizzes, planners and printables",
  description:
    "Free eating-habit tools you can use in your browser: a bad-habits quiz, a 21-day breaker, a weekly tracker, hunger check-ins, swaps, posters, worksheets and a slide deck. No sign-up. General information only, not medical advice.",
  alternates: { canonical: "/habits" },
};

const SECTIONS: {
  title: string;
  intro: string;
  slugs: HabitToolSlug[];
}[] = [
  {
    title: "Check yourself",
    intro: "Answer a few questions and see where to start.",
    slugs: ["habit-quiz", "hunger-check", "habit-symptom-checker", "habit-risk-snapshot"],
  },
  {
    title: "Plan and track",
    intro: "Pick one habit, make a plan and tick off the days.",
    slugs: [
      "habit-breaker",
      "habit-tracker",
      "habit-swaps",
      "habit-cost-calculator",
      "kids-eating-habits",
      "pregnancy-eating-habits",
      "athletes-eating-habits",
    ],
  },
  {
    title: "Print and share",
    intro: "Make a list, a worksheet, a poster or a slide deck.",
    slugs: ["bad-eating-habits-list", "habit-sorter", "habit-poster", "habit-presentation"],
  },
];

export default function HabitsHubPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand-600 uppercase">
          <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
          Eating habit tools
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Small steps for better eating habits
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          These {HABIT_TOOL_SLUGS.length} tools help you spot an eating habit, pick one fix and keep
          going. Every tool is free and runs in your browser. Nothing is uploaded. No sign-up is
          needed to use them.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/tools/habit-quiz" className="btn-primary">
            Take the habit quiz <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link href="/tools" className="btn-secondary">
            All tools
          </Link>
        </div>
      </div>

      <div className="mt-8 flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-[12.5px] leading-5 text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          General information only. Not medical advice. Talk to a doctor or dietitian about your own
          health.
        </p>
      </div>

      <div className="mt-10 space-y-12">
        {SECTIONS.map((section) => {
          const items = section.slugs
            .map((slug) => getTool(slug))
            .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));

          return (
            <section key={section.title} aria-labelledby={`habits-${section.title.replace(/\s+/g, "-").toLowerCase()}`}>
              <h2
                id={`habits-${section.title.replace(/\s+/g, "-").toLowerCase()}`}
                className="text-xl font-semibold tracking-tight text-slate-900"
              >
                {section.title}
              </h2>
              <p className="mt-1 text-sm text-slate-500">{section.intro}</p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((tool) => (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                      <ToolIcon name={tool.icon} className="h-5 w-5" />
                    </span>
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

      <div className="mt-12">
        <AuthorBook />
      </div>

      <p className="mt-8 text-[12px] leading-5 text-slate-500">
        Looking for something else?{" "}
        <Link href="/tools" className="font-semibold text-brand-600 hover:underline">
          Browse all tools
        </Link>{" "}
        or{" "}
        <Link href="/categories/planners" className="font-semibold text-brand-600 hover:underline">
          see the planners category
        </Link>
        .
      </p>
    </div>
  );
}
