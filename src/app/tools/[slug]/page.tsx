import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowRight, ChevronRight, Info, Lock, Server, Sparkles, Tag, Zap } from "lucide-react";
import ToolRunner from "@/components/tools/ToolRunner";
import ExportGuard from "@/components/tools/ExportGuard";
import ToolCard from "@/components/ToolCard";
import PostCard from "@/components/PostCard";
import FloatingAd from "@/components/FloatingAd";
import ToolFavorite from "@/components/ToolFavorite";
import { ToolIcon } from "@/components/ToolIcon";
import { categorySlug, getTool, relatedTools } from "@/lib/tools";
import { getPostsForTool } from "@/lib/blog";
import { hubsForTool } from "@/lib/hubs";
import { redirectForTool, redirectPath } from "@/lib/tool-redirects";
import { getFloatingAffiliates } from "@/lib/affiliates";
import { getFloatingAdvertisements } from "@/lib/ads";
import { getCurrentUserRecord } from "@/lib/auth";
import { effectivePlan, planBadgeClass, plans } from "@/lib/plans";
import { accessFor, getToolAccessMap, getToolExportMapCached, lowestPlanFor } from "@/lib/tool-access";
import { blockedFor, exportRuleFor, saveLimitFor, saveLimitLabel } from "@/lib/tool-exports";
import { categoryStyle } from "@/lib/category-style";
import PlanGate from "@/components/tools/PlanGate";
import ToolHelpful from "@/components/tools/ToolHelpful";
import ToolTips from "@/components/tools/ToolTips";
import { getToolHelpfulCount } from "@/lib/helpful";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const target = redirectForTool(slug);
  if (target) return { alternates: { canonical: redirectPath(target) } };

  const tool = getTool(slug);
  if (!tool) return { title: "Tool not found" };

  return {
    title: `${tool.name} — Online tool`,
    description: tool.description,
    alternates: { canonical: `/tools/${tool.slug}` },
    openGraph: { title: `${tool.name} · TryTools`, description: tool.description },
    robots: tool.adminOnly
      ? { index: false, follow: false }
      : tool.status === "retired"
        ? { index: false, follow: true }
        : undefined,
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const target = redirectForTool(slug);
  if (target) permanentRedirect(redirectPath(target));

  const tool = getTool(slug);
  if (!tool) notFound();

  const related = relatedTools(tool);
  const [affiliates, advertisements, guides, helpfulCount] = await Promise.all([
    getFloatingAffiliates("tool"),
    getFloatingAdvertisements(),
    getPostsForTool(tool.slug, 3),
    getToolHelpfulCount(tool.slug),
  ]);

  const viewer = await getCurrentUserRecord();
  const currentPlan = effectivePlan(viewer);
  const [accessMap, exportMap] = await Promise.all([getToolAccessMap(), getToolExportMapCached()]);
  const access = accessFor(accessMap, tool.slug);
  const saveRule = exportRuleFor(exportMap, tool.slug);
  const saveLimit = saveLimitFor(saveRule);
  const saveBlocked = blockedFor(saveRule, currentPlan, Boolean(viewer));
  const requiredPlan = lowestPlanFor(access);
  const isAdmin = viewer?.role === "admin";
  const adminBlocked = Boolean(tool.adminOnly && !isAdmin);
  const allowed = !adminBlocked && requiredPlan !== null && access.includes(currentPlan);
  const style = categoryStyle(tool.category);
  const toolHubs = hubsForTool(tool.slug);
  const group = tool.puzzleGroup ?? tool.cardGroup ?? tool.boardGroup ?? tool.category;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud";
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Tools", item: `${siteUrl}/tools` },
      {
        "@type": "ListItem",
        position: 2,
        name: tool.category,
        item: `${siteUrl}/categories/${categorySlug(tool.category)}`,
      },
      { "@type": "ListItem", position: 3, name: tool.name, item: `${siteUrl}/tools/${tool.slug}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="relative overflow-hidden border-b border-slate-100 bg-slate-50/60">
        {/* Header art: public/headers/<slug>.svg. See public/headers/README.txt. */}
        <img
          src={`/headers/${tool.slug}.svg`}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-r from-slate-50 via-slate-50/85 to-slate-50/30 sm:via-slate-50/60 sm:to-transparent"
        />

        <div className="relative mx-auto max-w-5xl px-5 py-8 sm:px-6">
          <nav className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
            <Link href="/tools" className="transition hover:text-slate-900">
              Tools
            </Link>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <Link
              href={`/categories/${categorySlug(tool.category)}`}
              className={`transition hover:underline ${style.text}`}
            >
              {tool.category}
            </Link>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-700">{tool.name}</span>
          </nav>

          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
            <span
              className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br ${style.gradient} text-white shadow-lg shadow-slate-900/10 sm:h-16 sm:w-16`}
            >
              <ToolIcon name={tool.icon} className="h-6 w-6" />
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase ring-1 ring-inset ${style.pill}`}
                >
                  {group}
                </span>
                {tool.status === "new" && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-emerald-700 uppercase ring-1 ring-emerald-200 ring-inset">
                    New
                  </span>
                )}
                {tool.status === "updated" && (
                  <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-sky-700 uppercase ring-1 ring-sky-200 ring-inset">
                    Updated
                  </span>
                )}
                {tool.status === "retired" && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-amber-700 uppercase ring-1 ring-amber-200 ring-inset">
                    Retired
                  </span>
                )}
                {tool.adminOnly ? (
                  <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-white uppercase ring-1 ring-slate-800 ring-inset">
                    Admin only
                  </span>
                ) : requiredPlan === null ? (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-amber-700 uppercase ring-1 ring-amber-200 ring-inset">
                    Temporarily unavailable
                  </span>
                ) : requiredPlan === "free" ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-emerald-700 uppercase ring-1 ring-emerald-200 ring-inset">
                    Free tool
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase ring-1 ring-inset ${planBadgeClass(requiredPlan)}`}
                  >
                    {plans[requiredPlan].name} members
                  </span>
                )}
                {saveLimit && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-amber-700 uppercase ring-1 ring-amber-200 ring-inset"
                    title="You can use this tool. Saving a PDF or image needs more."
                  >
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    {saveLimitLabel(saveLimit)}
                  </span>
                )}
              </div>

              <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[34px]">
                {tool.name}
              </h1>
              <p className="mt-2 max-w-2xl text-[14.5px] leading-7 text-slate-600">{tool.description}</p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-xs backdrop-blur">
                  <Zap className="h-3.5 w-3.5 text-amber-500" /> Instant results
                </span>
                {tool.processingNote ? (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-xs backdrop-blur"
                    title="This tool uses the TryTools server, not only your browser."
                  >
                    <Server className="h-3.5 w-3.5 text-sky-500" /> {tool.processingNote}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-xs backdrop-blur">
                    <Lock className="h-3.5 w-3.5 text-emerald-500" /> Processed in your browser
                  </span>
                )}
                {requiredPlan === "free" && !tool.signInRequired && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-xs backdrop-blur">
                    <Sparkles className="h-3.5 w-3.5 text-brand-500" /> No sign-up to try
                  </span>
                )}
                {!tool.adminOnly && requiredPlan === "free" && tool.signInRequired && !viewer && (
                  <Link
                    href={`/login?next=/tools/${tool.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-xs backdrop-blur transition hover:border-brand-200 hover:text-brand-700"
                  >
                    <Lock className="h-3.5 w-3.5 text-slate-500" /> Sign in to use
                  </Link>
                )}
                {tool.adminOnly && !viewer && (
                  <Link
                    href={`/login?next=/tools/${tool.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-xs backdrop-blur transition hover:border-brand-200 hover:text-brand-700"
                  >
                    <Lock className="h-3.5 w-3.5 text-slate-500" /> Admin sign in
                  </Link>
                )}
              </div>

              <div className="mt-4">
                <ToolFavorite slug={tool.slug} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-6">
        {adminBlocked ? (
          <div className="card p-8 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200 ring-inset">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">
              This tool is for administrators only
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] leading-6 text-slate-500">
              Only TryTools administrators can create apps and license keys.
              {viewer
                ? " Your account does not have admin access."
                : " Sign in with an administrator account to open it."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {viewer ? (
                <Link href="/account/licenses" className="btn-secondary !px-4 !py-2 text-[13px]">
                  View your licenses
                </Link>
              ) : (
                <Link
                  href={`/login?next=/tools/${tool.slug}`}
                  className="btn-primary !px-4 !py-2 text-[13px]"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        ) : allowed ? (
          <ExportGuard
            allowed={saveBlocked === null}
            blocked={saveBlocked}
            needsPro={!saveRule.free}
            toolName={tool.name}
          >
            <ToolRunner slug={tool.slug} />
          </ExportGuard>
        ) : requiredPlan ? (
          <PlanGate
            requiredPlan={requiredPlan}
            currentPlan={currentPlan}
            signedIn={Boolean(viewer)}
          />
        ) : (
          <div className="card p-8 text-center">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              This tool is temporarily unavailable
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] leading-6 text-slate-500">
              It has been taken offline for now. Try one of the related tools below, or check back soon.
            </p>
          </div>
        )}

        {!adminBlocked && requiredPlan !== null && (
          <ToolHelpful slug={tool.slug} initialCount={helpfulCount} />
        )}

        <section className="mt-10 grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className={`grid h-8 w-8 place-items-center rounded-lg ring-1 ring-inset ${style.pill}`}>
                <Info className="h-4 w-4" />
              </span>
              <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                About this tool
              </h2>
            </div>
            <p className="mt-3 text-[14.5px] leading-7 text-slate-700">{tool.about}</p>
          </div>

          <div className={`rounded-2xl border bg-white p-6 shadow-xs ${style.border}`}>
            <div className="flex items-center gap-2.5">
              <span className={`grid h-8 w-8 place-items-center rounded-lg ring-1 ring-inset ${style.pill}`}>
                <Tag className="h-4 w-4" />
              </span>
              <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Keywords
              </h2>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tool.keywords.map((keyword) => (
                <span
                  key={keyword}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${style.pill}`}
                >
                  {keyword}
                </span>
              ))}
            </div>

            <Link
              href={`/categories/${categorySlug(tool.category)}`}
              className={`mt-5 inline-flex items-center gap-1 text-[11.5px] font-semibold hover:underline ${style.text}`}
            >
              More {tool.category.toLowerCase()} tools <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>

        {!adminBlocked && requiredPlan !== null && (
          <ToolTips slug={tool.slug} signedIn={Boolean(viewer)} />
        )}

        {toolHubs.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              {toolHubs.length > 1 ? "Part of these hubs" : "Part of this hub"}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {toolHubs.map((hub) => (
                <Link
                  key={hub.slug}
                  href={hub.href}
                  className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 transition hover:border-brand-200 hover:bg-white"
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-linear-to-br ${hub.gradient} text-white shadow-sm shadow-slate-900/10`}
                  >
                    <ToolIcon name={hub.icon} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-slate-900">
                      {hub.name}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-5 text-slate-500">
                      {hub.tagline}
                    </span>
                  </span>
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-brand-600 group-hover:underline">
                    Open hub <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {guides.length > 0 && (
          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className={`text-[11px] font-semibold tracking-wider uppercase ${style.text}`}>
                  From the blog
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
                  Guides that use this tool
                </h2>
              </div>
              <Link href="/blog" className="btn-secondary">
                Read the blog <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {guides.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className={`text-[11px] font-semibold tracking-wider uppercase ${style.text}`}>
                  Keep going
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
                  You might also need
                </h2>
              </div>
              <Link href="/tools" className="btn-secondary">
                All tools <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <ToolCard key={item.slug} tool={item} allowedPlans={accessFor(accessMap, item.slug)} />
              ))}
            </div>
          </section>
        )}
      </div>

      <FloatingAd affiliates={affiliates} advertisements={advertisements} />
    </>
  );
}
