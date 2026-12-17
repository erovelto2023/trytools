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
