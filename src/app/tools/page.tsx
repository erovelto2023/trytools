import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import ToolCard from "@/components/ToolCard";
import ToolLetterDirectory from "@/components/ToolLetterDirectory";
import ToolSearchInput from "@/components/ToolSearchInput";
import ToolLetterNav from "@/components/ToolLetterNav";
import Pagination from "@/components/Pagination";
import FloatingAd from "@/components/FloatingAd";
import { pageCountFor, pageFromParam } from "@/lib/pagination";
import { categories, searchTools, sortTools, suggestSearch, tools, type ToolSort } from "@/lib/tools";
import { letterCounts, toolLetter } from "@/lib/tool-letter";
import { accessFor, getToolAccessMap, getToolExportMapCached } from "@/lib/tool-access";
import { exportRuleFor, saveLimitFor } from "@/lib/tool-exports";
import { logSearch } from "@/lib/search-log";
import type { PlanId } from "@/lib/plans";
import { getFloatingAffiliates } from "@/lib/affiliates";

const PAGE_SIZE = 24;

type ToolsSearchParams = {
  q?: string;
  category?: string;
  page?: string;
  plan?: string;
  saving?: string;
  sort?: string;
  letter?: string;
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ToolsSearchParams>;
}): Promise<Metadata> {
  const { q = "", category = "", page = "", plan = "", saving = "", sort = "", letter = "" } = await searchParams;
  /* Only the plain list is indexed. Filters and pages are for people, not search engines. */
  const filtered = Boolean(q || category || plan || saving || sort || page || letter);

  return {
    title: q ? `Tools for “${q}”` : "All online tools",
    description:
      "Browse every TryTools tool: text and developer utilities, image and PDF converters, calculators, QR codes, invoices, slides, printable puzzles, cards and boards, games, planners and eating-habit tools.",
    alternates: { canonical: "/tools" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

const PLAN_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Any plan" },
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "premium", label: "Premium" },
];

const SAVING_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Any saving" },
  { value: "yes", label: "Can save" },
];

const SORT_OPTIONS: { value: ToolSort; label: string }[] = [
  { value: "az", label: "A–Z" },
  { value: "popular", label: "Popular" },
];

function FilterChips({
  label,
  options,
  value,
  hrefFor,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  hrefFor: (value: string) => string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px] font-medium text-slate-400">{label}</span>
      {options.map((option) => (
        <Link
          key={option.value}
          href={hrefFor(option.value)}
          aria-current={value === option.value ? "true" : undefined}
          className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition ${
            value === option.value
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </div>
  );
}

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<ToolsSearchParams>;
}) {
  const {
    q = "",
    category = "",
    page: pageParam = "",
    plan = "",
    saving = "",
    sort: sortParam = "",
    letter: letterParam = "",
  } = await searchParams;

  const requestedLetter = letterParam.trim().toUpperCase();
  const letter = /^[A-Z#]$/.test(requestedLetter) ? requestedLetter : "";

  const sort: ToolSort = sortParam === "popular" ? "popular" : "az";
  const [accessMap, exportMap, affiliates] = await Promise.all([
    getToolAccessMap(),
    getToolExportMapCached(),
    getFloatingAffiliates("tools"),
  ]);

  let results = searchTools(q);
  if (category) {
    const match = categories.find((item) => item.slug === category);
    if (match) results = results.filter((tool) => tool.category === match.name);
  }
  if (plan) {
    results = results.filter((tool) => accessFor(accessMap, tool.slug).includes(plan as PlanId));
  }
  if (saving === "yes") {
    results = results.filter((tool) => saveLimitFor(exportRuleFor(exportMap, tool.slug)) === null);
  }
  if (letter) {
    results = results.filter((tool) => toolLetter(tool.name) === letter);
  }

  /* A search keeps its relevance order. A plain list is sorted by the chosen order. */
  if (!q) results = sortTools(results, sort);

  const activeCategory = categories.find((item) => item.slug === category);
  const total = results.length;
  const pageCount = pageCountFor(total, PAGE_SIZE);
  const page = pageFromParam(pageParam, pageCount);
  const pageTools = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const suggestion = total === 0 && q ? suggestSearch(q) : null;

  /* Count the search after the page is sent, so the visitor waits for nothing. */
  if (q) after(() => logSearch(q, total));

  function hrefWith(overrides: Record<string, string>): string {
    const params = new URLSearchParams();
    const merged: Record<string, string> = { q, category, letter, plan, saving, sort: sort === "popular" ? "popular" : "", ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value) params.set(key, value);
    }
    const query = params.toString();
    return query ? `/tools?${query}` : "/tools";
  }

  function hrefForPage(target: number): string {
    return hrefWith({ page: target > 1 ? String(target) : "" });
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Tool library</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          All {tools.length} tools, one search away
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          Filter by category, plan or saving, or search by what you need. Every tool runs locally in
          your browser. Many are free; the rest come with Pro or Premium.
        </p>
      </div>

      <div className="mt-7 flex flex-col gap-4">
        <ToolSearchInput initialQuery={q} category={category} />

        <div className="flex flex-wrap items-center gap-2">
          <span className="shrink-0 text-[11px] font-medium text-slate-400">A–Z</span>
          <ToolLetterNav
            counts={letterCounts(tools)}
            hrefFor={(next) => hrefWith({ letter: next })}
            active={letter}
            showAll
          />
        </div>

        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <Link
            href={hrefWith({ category: "" })}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition ${
              !category
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            All categories
          </Link>
          {categories.map((item) => (
            <Link
              key={item.slug}
              href={hrefWith({ category: item.slug })}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition ${
                category === item.slug
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {item.name}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <FilterChips
            label="Plan"
            options={PLAN_OPTIONS}
            value={plan}
            hrefFor={(value) => hrefWith({ plan: value })}
          />
          <FilterChips
            label="Saving"
            options={SAVING_OPTIONS}
            value={saving}
            hrefFor={(value) => hrefWith({ saving: value })}
          />
          <FilterChips
            label="Sort"
            options={SORT_OPTIONS}
            value={sort}
            hrefFor={(value) => hrefWith({ sort: value === "popular" ? "popular" : "" })}
          />
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-b border-slate-100 pb-3">
        <p className="text-sm text-slate-500">
          {total} {total === 1 ? "tool" : "tools"}
          {pageCount > 1 && ` · page ${page} of ${pageCount}`}
          {q && (
            <>
              {" "}
              for <span className="font-medium text-slate-800">“{q}”</span>
            </>
          )}
          {activeCategory && !q && <> in {activeCategory.name}</>}
          {letter && <> starting with {letter}</>}
        </p>
        {activeCategory && (
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            <SlidersHorizontal className="h-3.5 w-3.5" /> {activeCategory.description}
          </span>
        )}
      </div>

      {total === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">No tools matched your search.</p>
          {suggestion && (
            <p className="mt-2 text-sm text-slate-600">
              Did you mean{" "}
              <Link
                href={`/tools?q=${encodeURIComponent(suggestion)}`}
                className="font-medium text-brand-600 hover:underline"
              >
                {suggestion}
              </Link>
              ?
            </p>
          )}
          <p className="mt-2 text-sm text-slate-500">
            Try a broader keyword, or{" "}
            <Link href="/tools" className="font-medium text-brand-600 hover:underline">
              browse every tool
            </Link>
            .
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-1.5">
            {categories.slice(0, 8).map((item) => (
              <Link
                key={item.slug}
                href={`/categories/${item.slug}`}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 transition hover:border-slate-300"
              >
                {item.name}
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <>
          {q || sort === "popular" ? (
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pageTools.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
              ))}
            </div>
          ) : (
            <ToolLetterDirectory
              tools={pageTools}
              plansFor={(slug) => accessFor(accessMap, slug)}
              limitsFor={(slug) => saveLimitFor(exportRuleFor(exportMap, slug))}
            />
          )}
          <Pagination page={page} pageCount={pageCount} hrefFor={hrefForPage} label="Tool pages" />
        </>
      )}

      <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 px-6 py-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-slate-900">Missing a tool you need?</p>
          <p className="mt-1 text-[13px] text-slate-500">
            Tell me what to build — requests go straight to my inbox.
          </p>
        </div>
        <Link href="/request-tool" className="btn-primary shrink-0">
          Request a tool <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <FloatingAd affiliates={affiliates} />
    </div>
  );
}
