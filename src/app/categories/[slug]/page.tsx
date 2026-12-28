import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PuzzleGroupSections from "@/components/PuzzleGroupSections";
import CardGroupSections from "@/components/CardGroupSections";
import BoardGroupSections from "@/components/BoardGroupSections";
import GameGroupSections from "@/components/GameGroupSections";
import ToolCard from "@/components/ToolCard";
import Pagination from "@/components/Pagination";
import { pageCountFor, pageFromParam } from "@/lib/pagination";
import { categories, getCategoryBySlug, tools } from "@/lib/tools";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";

export function generateStaticParams() {
  return categories.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page = "" } = await searchParams;
  const category = getCategoryBySlug(slug);
  if (!category) return { title: "Category not found" };
  return {
    title: `${category.name} tools`,
    description: category.description,
    alternates: { canonical: `/categories/${slug}` },
    robots: page && page !== "1" ? { index: false, follow: true } : undefined,
  };
}

const PAGE_SIZE = 24;
const GROUPED_CATEGORIES = ["Puzzles", "Cards", "Boards", "Games"];
const PLANNER_GUIDE = [
  {
    slug: "productivity-dashboard",
    name: "Productivity Dashboard",
    text: "Start here. See your tasks, goals, time and habits for today.",
  },
  {
    slug: "goal-tracker",
    name: "Goal Tracker",
    text: "Set goals with steps and target dates. Progress shows on the dashboard.",
  },
  {
    slug: "priority-matrix",
    name: "Priority Matrix",
    text: "Sort tasks by urgent and important. Do-first tasks show on the dashboard.",
  },
  {
    slug: "time-blocking-planner",
    name: "Time-Blocking Planner",
    text: "Plan your week in time blocks. Today's blocks show on the dashboard.",
  },
  {
    slug: "time-tracker",
    name: "Time Tracker & Weekly Time Audit",
    text: "Track your time and review the week. Your total shows on the dashboard.",
  },
];

const SALES_GUIDE = [
  {
    slug: "customer-clarity-map",
    name: "Customer Clarity Map",
    text: "Write the one-page brief first. The other Sales tools can read it.",
  },
  {
    slug: "sales-conversation-planner",
    name: "Sales Conversation Planner",
    text: "Plan the stages, with the brief loaded and stage times set.",
  },
  {
    slug: "objection-rehearsal",
    name: "Objection Rehearsal",
    text: "Practise the objection you expect, or one of your own.",
  },
  {
    slug: "sales-meeting-review",
    name: "Meeting Mirror",
    text: "Review the call, compare it with your plan, and practise the weakest stage.",
  },
  {
    slug: "sales-voice-check",
    name: "Sales Voice Check",
    text: "Check your selling style and how to adapt it for other buyers.",
  },
];

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam = "" } = await searchParams;
  const category = getCategoryBySlug(slug);
  if (!category) notFound();

  const categoryTools = tools
    .filter((tool) => tool.category === category.name && tool.status !== "retired")
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const accessMap = await getToolAccessMap();

  /* Grouped categories fold their groups away, so they need no page controls. */
  const grouped = GROUPED_CATEGORIES.includes(category.name);
  const total = categoryTools.length;
  const pageCount = grouped ? 1 : pageCountFor(total, PAGE_SIZE);
  const page = pageFromParam(pageParam, pageCount);
  const shownTools = grouped
    ? categoryTools
    : categoryTools.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <Link href="/tools" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All tools
      </Link>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
        <Image
          src={category.image}
          alt=""
          width={320}
          height={213}
          priority
          sizes="176px"
          className="h-auto w-full max-w-44 shrink-0 rounded-2xl object-cover shadow-sm ring-1 ring-slate-200"
        />
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{category.name} tools</h1>
          <p className="mt-1.5 max-w-xl text-[15px] leading-7 text-slate-600">{category.description}</p>
        </div>
      </div>

      <p className="mt-6 text-sm text-slate-500">
        {total} {total === 1 ? "tool" : "tools"}
        {pageCount > 1 && ` · page ${page} of ${pageCount}`}
      </p>

      {category.name === "Planner" && (
        <Link
          href="/tools/entrepreneur-os"
          className="card mt-6 flex flex-col gap-3 p-5 transition hover:border-brand-300 hover:shadow-lg hover:shadow-brand-900/10 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
              New tool
            </span>
            <span className="mt-0.5 block text-base font-semibold tracking-tight text-slate-900">
              The Entrepreneur OS
            </span>
            <span className="mt-1 block text-[13px] leading-6 text-slate-600">
              Run your small business with a brand brief, 150 AI prompts, 50 templates, a 30-day plan,
              draft review and a PDF workbook.
            </span>
          </span>
          <span className="btn-secondary shrink-0">Open The Entrepreneur OS</span>
        </Link>
      )}

      {category.name === "Marketing" && (
        <Link
          href="/tools/social-media-content-machine"
          className="card mt-6 flex flex-col gap-3 p-5 transition hover:border-brand-300 hover:shadow-lg hover:shadow-brand-900/10 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
              New tool
            </span>
            <span className="mt-0.5 block text-base font-semibold tracking-tight text-slate-900">
              Social Media Content Machine
            </span>
            <span className="mt-1 block text-[13px] leading-6 text-slate-600">
              Plan a year of social posts with 365 editable captions, 155 hooks, 50 visual prompts, a 28-day
              launch plan and a CSV export. Free, and your work saves in this browser.
            </span>
          </span>
          <span className="btn-secondary shrink-0">Open the Social Media Content Machine</span>
        </Link>
      )}

      {category.name === "Sales" && (
        <section className="card mt-6 p-5" aria-label="How to use the Sales tools together">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">How to use these together</h2>
          <p className="mt-1 text-[13px] leading-6 text-slate-600">
            Each tool saves your work in this browser, so the next step can pick it up.
          </p>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SALES_GUIDE.map((step, index) => (
              <li key={step.slug} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-[11px] font-semibold text-brand-700">Step {index + 1}</p>
                <Link
                  href={`/tools/${step.slug}`}
                  className="mt-0.5 block text-sm font-medium text-slate-900 hover:text-brand-600"
                >
                  {step.name}
                </Link>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {category.name === "Planner" && (
        <section className="card mt-6 p-5" aria-label="How to use the Productivity tools together">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">How to use these together</h2>
          <p className="mt-1 text-[13px] leading-6 text-slate-600">
            The five productivity tools save your work in this browser, and the dashboard reads it all.
          </p>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PLANNER_GUIDE.map((step, index) => (
              <li key={step.slug} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-[11px] font-semibold text-brand-700">Step {index + 1}</p>
                <Link
                  href={`/tools/${step.slug}`}
                  className="mt-0.5 block text-sm font-medium text-slate-900 hover:text-brand-600"
                >
                  {step.name}
                </Link>
                <p className="mt-1 text-[12px] leading-5 text-slate-500">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {category.name === "Puzzles" ? (
        <PuzzleGroupSections tools={categoryTools} accessMap={accessMap} />
      ) : category.name === "Cards" ? (
        <CardGroupSections tools={categoryTools} accessMap={accessMap} />
      ) : category.name === "Boards" ? (
        <BoardGroupSections tools={categoryTools} accessMap={accessMap} />
      ) : category.name === "Games" ? (
        <GameGroupSections tools={categoryTools} accessMap={accessMap} />
      ) : (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shownTools.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
            ))}
          </div>
          <Pagination
            page={page}
            pageCount={pageCount}
            hrefFor={(target) =>
              target === 1 ? `/categories/${slug}` : `/categories/${slug}?page=${target}`
            }
            label={`${category.name} tool pages`}
          />
        </>
      )}
    </div>
  );
}
