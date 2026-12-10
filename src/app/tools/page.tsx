import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import ToolLetterDirectory from "@/components/ToolLetterDirectory";
import ToolSearchInput from "@/components/ToolSearchInput";
import { categories, searchTools, tools } from "@/lib/tools";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";

export const metadata: Metadata = {
  title: "All online tools",
  description:
    "Browse every TryTools utility: text formatting, developer converters, image compression, calculators, password and QR code generators.",
};

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { q = "", category = "" } = await searchParams;

  let results = searchTools(q);
  if (category) {
    const match = categories.find((item) => item.slug === category);
    if (match) results = results.filter((tool) => tool.category === match.name);
  }

  const activeCategory = categories.find((item) => item.slug === category);
  const accessMap = await getToolAccessMap();

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Tool library</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          All {tools.length} tools, one search away
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          Filter by category or search by what you need. Every tool is listed alphabetically below and
          runs locally in your browser. Many are free; the rest come with Pro or Premium.
        </p>
      </div>

      <div className="mt-7 flex flex-col gap-4">
        <ToolSearchInput initialQuery={q} category={category} />

        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <Link
            href={q ? `/tools?q=${encodeURIComponent(q)}` : "/tools"}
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
              href={`/tools?${new URLSearchParams({
                ...(q ? { q } : {}),
                category: item.slug,
              }).toString()}`}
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
      </div>

      <div className="mt-6 flex items-center justify-between border-b border-slate-100 pb-3">
        <p className="text-sm text-slate-500">
          {results.length} {results.length === 1 ? "tool" : "tools"}
          {q && (
            <>
              {" "}
              for <span className="font-medium text-slate-800">“{q}”</span>
            </>
          )}
          {activeCategory && !q && <> in {activeCategory.name}</>}
        </p>
        {activeCategory && (
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            <SlidersHorizontal className="h-3.5 w-3.5" /> {activeCategory.description}
          </span>
        )}
      </div>

      {results.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-800">No tools matched your search.</p>
          <p className="mt-1 text-sm text-slate-500">
            Try a broader keyword, or{" "}
            <Link href="/tools" className="font-medium text-brand-600 hover:underline">
              browse every tool
            </Link>
            .
          </p>
        </div>
      ) : (
        <ToolLetterDirectory tools={results} plansFor={(slug) => accessFor(accessMap, slug)} />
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
    </div>
  );
}
