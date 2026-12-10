import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PuzzleGroupSections from "@/components/PuzzleGroupSections";
import CardGroupSections from "@/components/CardGroupSections";
import BoardGroupSections from "@/components/BoardGroupSections";
import ToolCard from "@/components/ToolCard";
import { ToolIcon } from "@/components/ToolIcon";
import { categories, getCategoryBySlug, tools } from "@/lib/tools";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";

export function generateStaticParams() {
  return categories.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) return { title: "Category not found" };
  return {
    title: `${category.name} tools`,
    description: category.description,
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) notFound();

  const categoryTools = tools.filter((tool) => tool.category === category.name);
  const accessMap = await getToolAccessMap();

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <Link href="/tools" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All tools
      </Link>

      <div className="mt-6 flex items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-600 text-white shadow-lg shadow-brand-500/20">
          <ToolIcon name={category.icon} className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{category.name} tools</h1>
          <p className="mt-1.5 max-w-xl text-[15px] leading-7 text-slate-600">{category.description}</p>
        </div>
      </div>

      {category.name === "Puzzles" ? (
        <PuzzleGroupSections tools={categoryTools} accessMap={accessMap} />
      ) : category.name === "Cards" ? (
        <CardGroupSections tools={categoryTools} accessMap={accessMap} />
      ) : category.name === "Boards" ? (
        <BoardGroupSections tools={categoryTools} accessMap={accessMap} />
      ) : (
        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categoryTools.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
          ))}
        </div>
      )}
    </div>
  );
}
