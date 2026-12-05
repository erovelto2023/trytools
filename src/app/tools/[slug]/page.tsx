import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Lock, Sparkles, Zap } from "lucide-react";
import ToolRunner from "@/components/tools/ToolRunner";
import ToolCard from "@/components/ToolCard";
import FloatingAd from "@/components/FloatingAd";
import ToolFavorite from "@/components/ToolFavorite";
import { ToolIcon } from "@/components/ToolIcon";
import { categorySlug, getTool, relatedTools } from "@/lib/tools";
import { getFloatingAffiliates } from "@/lib/affiliates";
import { getCurrentUserRecord } from "@/lib/auth";
import { canAccessTool, effectivePlan, minimumPlanFor, plans } from "@/lib/plans";
import PlanGate from "@/components/tools/PlanGate";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return { title: "Tool not found" };

  return {
    title: `${tool.name} — Free online tool`,
    description: tool.description,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: { title: `${tool.name} · TryTools`, description: tool.description },
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  const related = relatedTools(tool);
  const affiliates = await getFloatingAffiliates();

  const viewer = await getCurrentUserRecord();
  const currentPlan = effectivePlan(viewer);
  const requiredPlan = minimumPlanFor(tool.slug);
  const allowed = canAccessTool(currentPlan, tool.slug);

  return (
    <>
      <div className="border-b border-slate-100 bg-slate-50/60">
        <div className="mx-auto max-w-5xl px-5 py-8 sm:px-6">
          <nav className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
            <Link href="/tools" className="hover:text-brand-600">Tools</Link>
            <ChevronRight className="h-3 w-3" />
            <Link href={`/categories/${categorySlug(tool.category)}`} className="hover:text-brand-600">
              {tool.category}
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-700">{tool.name}</span>
          </nav>

          <div className="mt-5 flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
              <ToolIcon name={tool.icon} className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[32px]">
                {tool.name}
              </h1>
              <p className="mt-1.5 max-w-2xl text-[14px] leading-6 text-slate-600">{tool.description}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-slate-500">
                <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-brand-500" /> Instant results</span>
                <span className="flex items-center gap-1"><Lock className="h-3.5 w-3.5 text-brand-500" /> Processed in your browser</span>
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-brand-500" />
                  {requiredPlan === "free" ? "Free tool" : `${plans[requiredPlan].name} members`}
                </span>
              </div>
              <div className="mt-3">
                <ToolFavorite slug={tool.slug} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-6">
        {allowed ? (
          <ToolRunner slug={tool.slug} />
        ) : (
          <PlanGate
            requiredPlan={requiredPlan}
            currentPlan={currentPlan}
            signedIn={Boolean(viewer)}
          />
        )}

        <section className="mt-10 grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">About this tool</h2>
            <p className="mt-2 text-[14px] leading-7 text-slate-700">{tool.about}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-900">Keywords</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tool.keywords.map((keyword) => (
                <span key={keyword} className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200 ring-inset">
                  {keyword}
                </span>
              ))}
            </div>
          </div>
        </section>

        {related.length > 0 && (
          <section className="mt-10">
            <div className="flex items-end justify-between">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">You might also need</h2>
              <Link href="/tools" className="text-[12px] font-semibold text-brand-600 hover:underline">
                All tools →
              </Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <ToolCard key={item.slug} tool={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      <FloatingAd affiliates={affiliates} />
    </>
  );
}
