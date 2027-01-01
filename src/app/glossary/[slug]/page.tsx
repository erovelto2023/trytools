import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  Clock,
  DollarSign,
  ExternalLink,
  Globe,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Lightbulb,
  ListChecks,
  Newspaper,
  Package,
  PlayCircle,
  Quote,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Wrench,
  XCircle,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { renderMarkdown } from "@/lib/markdown";
import { autoLinkContentHTML } from "@/lib/glossary-utils";
import { getReadingTimeEstimate } from "@/lib/reading-time";
import { getActiveDeals } from "@/lib/affiliates";
import { getAllLivePosts } from "@/lib/blog";
import { matchDealsForTerm, matchPostsForTerm, matchToolsForTerm } from "@/lib/glossary-related";
import {
  getGlossaryTermBySlug,
  incrementGlossaryView,
  isGlossaryTermIndexable,
  listGlossaryTermsForGraph,
  type GlossaryTermRecord,
} from "@/lib/glossary";
import { glossaryCategorySlug } from "@/lib/seo";
import GlossaryTermStructuredData from "@/components/glossary/StructuredData";
import HierarchyBreadcrumbs from "@/components/glossary/HierarchyBreadcrumbs";
import AIPromptsSection from "@/components/glossary/AIPromptsSection";
import GlossaryActions from "@/components/glossary/GlossaryActions";
import GlossaryProgressTracker from "@/components/glossary/GlossaryProgressTracker";
import RelatedTerms from "@/components/glossary/RelatedTerms";
import ConceptGraph from "@/components/glossary/ConceptGraph";
import BacklinksWidget from "@/components/glossary/BacklinksWidget";
import CiteTermWidget from "@/components/glossary/CiteTermWidget";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  let term: GlossaryTermRecord | null = null;
  try {
    term = await getGlossaryTermBySlug(slug);
  } catch {
    term = null;
  }
  if (!term) return { title: "Term not found" };

  const description =
    term.metaDescription ||
    term.aeoSummary ||
    term.shortDefinition ||
    `Learn what ${term.term} means, with examples and related terms.`;

  const pageTitle = term.metaTitle || `${term.term} — definition and guide`;
  const indexable = isGlossaryTermIndexable(term);
  return {
    title: pageTitle,
    description,
    keywords: [...(term.keywords || []), term.term, term.category || ""].filter(Boolean),
    alternates: { canonical: `/glossary/${term.slug}` },
    robots: indexable ? undefined : { index: false, follow: true },
    openGraph: {
      title: pageTitle,
      description,
      url: `${siteUrl}/glossary/${term.slug}`,
      type: "article",
      images: ["/og.jpg"],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
      images: ["/og.jpg"],
    },
  };
}

/* Link other glossary terms inside the rendered text, but never inside tags. */
function formatGlossaryHtml(rawText: string | undefined, termMap: Map<string, string>): string {
  if (!rawText) return "";
  const html = renderMarkdown(rawText);
  if (termMap.size === 0) return html;
  return html.replace(/>([^<>]+)</g, (full, text: string) => {
    return `>${autoLinkContentHTML(text, termMap)}<`;
  });
}

function getYouTubeEmbedUrl(videoUrl: string | undefined): string | null {
  if (!videoUrl) return null;
  if (videoUrl.includes("youtube.com/watch?v=")) {
    const id = videoUrl.split("v=")[1]?.split("&")[0];
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (videoUrl.includes("youtu.be/")) {
    const id = videoUrl.split("youtu.be/")[1]?.split("?")[0];
    return id ? `https://www.youtube.com/embed/${id}` : null;
  }
  return null;
}

function linkList(
  items: GlossaryTermRecord["websitesRanking"] | undefined,
  title: string,
  requireUrl = false
) {
  if (!items || items.length === 0) return null;
  const rows = items
    .map((item) =>
      typeof item === "string"
        ? { name: item as string, url: "" }
        : { name: item?.name || "", url: item?.url || "" }
    )
    .filter((item) => item.name && (!requireUrl || (item.url && item.url !== "#")));
  if (rows.length === 0) return null;

  return (
    <div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
        {rows.map((item, index) => (
          <li key={index} className="flex items-start gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-medium text-brand-700 hover:underline"
              >
                {item.name}
              </a>
            ) : (
              <span>{item.name}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function GlossaryTermPage({ params }: Props) {
  const { slug } = await params;

  let term: GlossaryTermRecord | null = null;
  let allTerms: GlossaryTermRecord[] = [];
  try {
    [term, allTerms] = await Promise.all([
      getGlossaryTermBySlug(slug),
      listGlossaryTermsForGraph(),
    ]);
  } catch (error) {
    console.error("[glossary] could not load term", error);
  }
  if (!term) notFound();

  const user = await getCurrentUser();
  const signedIn = Boolean(user);
  const isAdmin = user?.role === "admin";
  const verified = term as GlossaryTermRecord;

  void incrementGlossaryView(slug);

  const termMap = new Map<string, string>();
  allTerms.forEach((item) => {
    if (item.slug === slug) return;
    termMap.set(item.term.toLowerCase(), item.slug);
    (item.synonyms || []).forEach((synonym) => {
      if (synonym) termMap.set(synonym.toLowerCase(), item.slug);
    });
  });

  const primaryCategory = String(verified.category || "General").split(",")[0].trim() || "General";
  const updatedDate = verified.lastUpdated
    ? new Date(verified.lastUpdated).toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : "";
  const readingTime = getReadingTimeEstimate(verified);
  const youtubeEmbedUrl = getYouTubeEmbedUrl(verified.videoUrl);

  const verifiedParent = verified.parentTermSlug
    ? allTerms.find((item) => item.slug === verified.parentTermSlug)
    : undefined;
  const verifiedChildren = (verified.childTermSlugs || [])
    .map((childSlug) => allTerms.find((item) => item.slug === childSlug))
    .filter(Boolean) as GlossaryTermRecord[];
  const verifiedRelated = allTerms.filter(
    (item) =>
      item.slug !== slug &&
      item.category === primaryCategory &&
      ((verified.relatedTermIds || []).includes(item.id) ||
        (verified.relatedTermIds || []).includes(item.slug))
  );

  const hasAnyPrompt =
    Boolean(verified.imagePrompt || verified.productPrompt || verified.socialPrompt) ||
    verified.term.length > 0;

  const faqs = verified.faqs || [];
  const questionVariations = verified.questionVariations || [];
  const takeawayList = verified.takeaways || [];
  const checklist = verified.gettingStartedChecklist || [];
  const scenario = verified.realWorldScenario;

  const bodyHtml = formatGlossaryHtml(
    verified.articleContent || verified.definition,
    termMap
  );
  const aeoHtml = formatGlossaryHtml(
    verified.aeoSummary || verified.shortDefinition || verified.definition,
    termMap
  );

  const hasRichContent =
    verified.expandedExplanation ||
    verified.whyItMatters ||
    verified.howItWorks ||
    verified.howItMakesMoney ||
    verified.origin ||
    verified.traditionalMeaning ||
    verified.modernUsage ||
    verified.beginnerExplanation;

  /* Blocks that work on the same keyword, matched from the site database. */
  const [liveDeals, livePosts] = await Promise.all([getActiveDeals(), getAllLivePosts()]);
  const relatedTools = matchToolsForTerm(verified, 6);
  const relatedDeals = matchDealsForTerm(verified, liveDeals, 4);
  const relatedPosts = matchPostsForTerm(verified, livePosts, 4);

  const keywordList = [...new Set((verified.keywords || []).filter(Boolean))];
  const phraseList = [...new Set((verified.keywordPhrases || []).filter(Boolean))];
  const moneyIdeas = Array.isArray(verified.moneyIdeas) ? verified.moneyIdeas : [];
  const productIdeas = Array.isArray(verified.productIdeas) ? verified.productIdeas : [];
  const trainingSteps = Array.isArray(verified.trainingSteps) ? verified.trainingSteps : [];
  const videoLinks = Array.isArray(verified.videos) ? verified.videos : [];
  const extraPrompts = Array.isArray(verified.aiPrompts) ? verified.aiPrompts : [];

  const showHowTo =
    takeawayList.length > 0 ||
    checklist.length > 0 ||
    Boolean(
      verified.bestFor || verified.useCases || verified.commonPractices || verified.whoUsesIt || verified.realExamples
    );

  const tocItems: { id: string; label: string }[] = [
    { id: "article", label: `What is ${verified.term}?` },
  ];
  if (hasRichContent) tocItems.push({ id: "more", label: `More about ${verified.term}` });
  if (keywordList.length > 0 || phraseList.length > 0) tocItems.push({ id: "keywords", label: "Keywords to use" });
  if (showHowTo) tocItems.push({ id: "how-to", label: "How to use it" });
  if (verified.howItMakesMoney || moneyIdeas.length > 0) tocItems.push({ id: "make-money", label: "How to make money" });
  if (productIdeas.length > 0) tocItems.push({ id: "product-ideas", label: "Product ideas" });
  if (trainingSteps.length > 0) tocItems.push({ id: "training", label: "Mini training" });
  if (verified.videoUrl || videoLinks.length > 0) tocItems.push({ id: "videos", label: "Watch and learn" });
  if (relatedTools.length > 0) tocItems.push({ id: "tools", label: "Tools on TryTools" });
  if (relatedDeals.length > 0) tocItems.push({ id: "deals", label: "Deals for this topic" });
  if (faqs.length > 0) tocItems.push({ id: "faq", label: "FAQ" });
  if (relatedPosts.length > 0) tocItems.push({ id: "reading", label: "Related reading" });

  return (
    <>
      <GlossaryTermStructuredData term={verified} baseUrl={siteUrl} />
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <Link href="/glossary" className="hover:text-brand-700">
              Glossary
            </Link>
            <span className="text-slate-300">/</span>
            <Link
              href={`/glossary/category/${glossaryCategorySlug(primaryCategory)}`}
              className="hover:text-brand-700"
            >
              {primaryCategory}
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-slate-800">{verified.term}</span>
          </nav>
          {isAdmin && (
            <Link
              href={`/admin/glossary?edit=${encodeURIComponent(verified.id)}`}
              className="btn-secondary !py-2 text-[12px]"
            >
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Edit term
            </Link>
          )}
        </div>

        <Link
          href="/glossary"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to the glossary
        </Link>

        <div className="mt-4">
          <HierarchyBreadcrumbs
            category={primaryCategory}
            subCategory={verified.subCategory}
            entityType={verified.entityType}
            term={verified.term}
            slug={verified.slug}
          />
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <main className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/glossary?category=${encodeURIComponent(primaryCategory)}`}
                className="rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset"
              >
                {primaryCategory}
              </Link>
              {verified.subCategory && (
                <span className="chip">{verified.subCategory}</span>
              )}
              {verified.entityType && <span className="chip">{verified.entityType}</span>}
              {verified.contentLevel && <span className="chip">{verified.contentLevel}</span>}
              {verified.lowPhysicalEffort && (
                <span className="chip text-emerald-700">Low physical effort</span>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              {verified.term}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {readingTime}
              </span>
              {updatedDate && <span>Updated {updatedDate}</span>}
              <span className="inline-flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> {verified.views || 0} views
              </span>
            </div>

            {/* Direct answer for search engines and AI tools. */}
            <section className="card mt-6 border-brand-200 bg-brand-50/40 p-6">
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Direct answer
              </div>
              <div
                className="article mt-2"
                data-aeo-summary
                data-direct-answer
                dangerouslySetInnerHTML={{ __html: aeoHtml }}
              />
            </section>

            {tocItems.length > 1 && (
              <nav aria-label="On this page" className="card mt-5 p-5">
                <p className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <ListChecks className="h-4 w-4 text-brand-600" aria-hidden="true" /> On this page
                </p>
                <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`} className="text-slate-600 hover:text-brand-700 hover:underline">
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            {(verified.videoUrl || videoLinks.length > 0) && (
              <section id="videos" className="card mt-5 scroll-mt-24 p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                  <PlayCircle className="h-5 w-5 text-brand-600" aria-hidden="true" /> Watch and learn
                </h2>
                {youtubeEmbedUrl ? (
                  <div className="mt-3 aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    <iframe
                      width="100%"
                      height="100%"
                      src={youtubeEmbedUrl}
                      title={`Video about ${verified.term}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <a
                    href={verified.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary mt-3"
                  >
                    Watch the video <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                {videoLinks.length > 0 && (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {videoLinks.map((video, index) => (
                      <li key={index} className="py-2 text-sm">
                        <a
                          href={video.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-brand-700 hover:underline"
                        >
                          {video.title}
                        </a>
                        {video.source ? <span className="ml-2 text-xs text-slate-500">{video.source}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <article id="article" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                {verified.articleTitle || `What is ${verified.term}?`}
              </h2>
              <div className="article mt-4" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
              <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
                Author:{" "}
                <span className="font-semibold text-slate-700">
                  {verified.authorOrReviewer || "TryTools Editorial Team"}
                </span>
                {updatedDate ? ` · Last checked ${updatedDate}` : ""}
              </p>
            </article>

            {hasRichContent && (
              <section id="more" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  More about {verified.term}
                </h2>
                <div className="mt-4 space-y-5">
                  {[
                    ["Why it matters", verified.whyItMatters],
                    ["How it works", verified.howItWorks],
                    ["In simple words", verified.beginnerExplanation],
                    ["Background", verified.origin],
                    ["Old meaning", verified.traditionalMeaning],
                    ["Modern use", verified.modernUsage],
                    ["For advanced readers", verified.advancedPerspective],
                  ]
                    .filter(([, value]) => Boolean(value))
                    .map(([label, value]) => (
                      <div key={String(label)}>
                        <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
                        <div
                          className="article mt-1"
                          dangerouslySetInnerHTML={{
                            __html: formatGlossaryHtml(String(value), termMap),
                          }}
                        />
                      </div>
                    ))}
                </div>
              </section>
            )}

            {(scenario?.context || scenario?.stepByStep?.length || questionVariations.length > 0) && (
              <section className="card mt-5 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <HelpCircle className="h-5 w-5 text-brand-600" aria-hidden="true" /> Questions
                  people ask
                </h2>
                <div className="mt-4 divide-y divide-slate-100">
                  {questionVariations.map((variation, index) => (
                    <details key={index} className="group py-3" open={index === 0}>
                      <summary className="cursor-pointer list-none text-sm font-semibold text-slate-800 group-open:text-brand-700">
                        {variation.question}
                      </summary>
                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        {variation.targetAnswer}
                      </p>
                    </details>
                  ))}
                  {scenario?.context && (
                    <details className="group py-3">
                      <summary className="cursor-pointer list-none text-sm font-semibold text-slate-800 group-open:text-brand-700">
                        Example: {scenario.context}
                      </summary>
                      <div className="mt-2 space-y-2 text-sm leading-6 text-slate-600">
                        {scenario.stepByStep?.length ? (
                          <ol className="list-decimal space-y-1 pl-5">
                            {scenario.stepByStep.map((step, index) => (
                              <li key={index}>{step}</li>
                            ))}
                          </ol>
                        ) : null}
                        {scenario.citableMetric && (
                          <p>
                            <strong className="text-slate-800">Key number:</strong>{" "}
                            {scenario.citableMetric}
                          </p>
                        )}
                        {scenario.outcome && (
                          <p>
                            <strong className="text-slate-800">Result:</strong> {scenario.outcome}
                          </p>
                        )}
                      </div>
                    </details>
                  )}
                </div>
              </section>
            )}

            {showHowTo && (
              <section id="how-to" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  How to use it
                </h2>

                {verified.bestFor && (
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    <strong className="text-slate-800">Best for:</strong> {verified.bestFor}
                  </p>
                )}
                {verified.whoUsesIt && (
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    <strong className="text-slate-800">Who uses it:</strong> {verified.whoUsesIt}
                  </p>
                )}
                {verified.useCases && (
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    <strong className="text-slate-800">Use cases:</strong> {verified.useCases}
                  </p>
                )}
                {verified.commonPractices && (
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    <strong className="text-slate-800">Common practice:</strong>{" "}
                    {verified.commonPractices}
                  </p>
                )}
                {verified.realExamples && (
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    <strong className="text-slate-800">Real examples:</strong>{" "}
                    {verified.realExamples}
                  </p>
                )}

                {takeawayList.length > 0 && (
                  <div className="mt-5">
                    <h3 className="text-sm font-semibold text-slate-900">Key points</h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                      {takeawayList.map((item, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {checklist.length > 0 && (
                  <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <CheckSquare className="h-4 w-4 text-brand-600" aria-hidden="true" />
                      Getting started checklist
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                      {checklist.map((item, index) => (
                        <li key={index}>☐ {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {(keywordList.length > 0 || phraseList.length > 0 || verified.synonyms?.length) && (
              <section id="keywords" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <KeyRound className="h-5 w-5 text-brand-600" aria-hidden="true" /> Keywords to use
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Put these words in your titles, tags, captions and page copy. This helps the right people find your work.
                </p>
                {keywordList.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold text-slate-900">Main keywords</h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {keywordList.map((keyword) => (
                        <span
                          key={keyword}
                          className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 ring-inset"
                        >
                          {keyword}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {phraseList.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold text-slate-900">Search phrases people use</h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {phraseList.map((phrase) => (
                        <span key={phrase} className="chip">
                          {phrase}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {verified.synonyms?.length ? (
                  <p className="mt-4 text-sm text-slate-600">
                    <strong className="text-slate-800">Also called:</strong> {verified.synonyms.join(", ")}
                  </p>
                ) : null}
              </section>
            )}

            {(verified.howItMakesMoney || moneyIdeas.length > 0) && (
              <section id="make-money" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <DollarSign className="h-5 w-5 text-emerald-600" aria-hidden="true" /> How to make money with {verified.term}
                </h2>
                {verified.howItMakesMoney && (
                  <div
                    className="article mt-3"
                    dangerouslySetInnerHTML={{ __html: formatGlossaryHtml(verified.howItMakesMoney, termMap) }}
                  />
                )}
                {moneyIdeas.length > 0 && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {moneyIdeas.map((idea, index) => (
                      <div key={index} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <h3 className="text-sm font-semibold text-slate-900">{idea.title}</h3>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{idea.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {productIdeas.length > 0 && (
              <section id="product-ideas" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <Package className="h-5 w-5 text-brand-600" aria-hidden="true" /> Product ideas to create
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Turn {verified.term} into something you can sell. Start small, then add depth.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {productIdeas.map((idea, index) => (
                    <div key={index} className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{idea.title}</h3>
                        {idea.format ? <span className="chip">{idea.format}</span> : null}
                        {idea.price ? <span className="chip text-emerald-700">{idea.price}</span> : null}
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{idea.description}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {trainingSteps.length > 0 && (
              <section id="training" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <GraduationCap className="h-5 w-5 text-brand-600" aria-hidden="true" /> Mini training
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Follow these steps in order. Each one takes you closer to your first result.
                </p>
                <ol className="mt-4 space-y-4">
                  {trainingSteps.map((step, index) => (
                    <li key={index} className="flex gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                        {index + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{step.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {relatedTools.length > 0 && (
              <section id="tools" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <Wrench className="h-5 w-5 text-brand-600" aria-hidden="true" /> Tools on TryTools for {verified.term}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">Free tools you can use right now.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {relatedTools.map((tool) => (
                    <Link
                      key={tool.slug}
                      href={`/tools/${tool.slug}`}
                      className="rounded-2xl border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50/40"
                    >
                      <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{tool.category}</p>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">{tool.name}</h3>
                      <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-600">{tool.description}</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {relatedDeals.length > 0 && (
              <section id="deals" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                    <ShoppingBag className="h-5 w-5 text-brand-600" aria-hidden="true" /> Deals and products for {verified.term}
                  </h2>
                  <Link href="/deals" className="text-xs font-semibold text-brand-700 hover:underline">
                    See all deals
                  </Link>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {relatedDeals.map((deal) => (
                    <div key={deal.id} className="rounded-2xl border border-slate-200 p-4">
                      <h3 className="text-sm font-semibold text-slate-900">{deal.name}</h3>
                      {deal.description ? (
                        <p className="mt-1 line-clamp-3 text-sm leading-6 text-slate-600">{deal.description}</p>
                      ) : null}
                      <Link
                        href={`/deals/${deal.slug}`}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                      >
                        View deal <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(verified.misconceptions || verified.commonMistakes || verified.benefits || verified.warningsOrNotes) && (
              <section id="mistakes" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" /> Mistakes
                  and tips
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {(verified.misconceptions || verified.commonMistakes) && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
                      <p className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-rose-700 uppercase">
                        <XCircle className="h-4 w-4" aria-hidden="true" /> Common mistakes
                      </p>
                      <p className="mt-2 text-sm leading-6 text-slate-700">
                        {verified.misconceptions || verified.commonMistakes}
                      </p>
                    </div>
                  )}
                  {(verified.benefits || verified.warningsOrNotes) && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                      <p className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
                        <Check className="h-4 w-4" aria-hidden="true" /> Good to know
                      </p>
                      <p className="mt-2 text-sm leading-6 text-slate-700">
                        {verified.benefits || verified.warningsOrNotes}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {faqs.length > 0 && (
              <section id="faq" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <Quote className="h-5 w-5 text-brand-600" aria-hidden="true" /> Frequently
                  asked questions
                </h2>
                <div className="mt-3 divide-y divide-slate-100">
                  {faqs.map((faq, index) => (
                    <details key={index} className="group py-3" open={index === 0}>
                      <summary className="cursor-pointer list-none text-sm font-semibold text-slate-800 group-open:text-brand-700">
                        {faq.question}
                      </summary>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{faq.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}

            {(verified.websitesRanking?.length ||
              verified.podcastsRanking?.length ||
              verified.amazonProducts?.length ||
              verified.caseStudies?.length) && (
              <section className="card mt-5 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <Globe className="h-5 w-5 text-brand-600" aria-hidden="true" /> Resources
                </h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  {linkList(verified.websitesRanking, "Websites")}
                  {linkList(verified.podcastsRanking, "Podcasts")}
                  {linkList(verified.amazonProducts, "Products", true)}
                  {verified.caseStudies?.length ? (
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">Case studies</h3>
                      <ul className="mt-2 space-y-2 text-sm text-slate-600">
                        {verified.caseStudies.map((study, index) => (
                          <li key={index}>
                            <span className="font-medium text-slate-800">{study.title}</span>
                            <p>{study.description}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              </section>
            )}

            {hasAnyPrompt && (
              <div id="prompts" className="scroll-mt-24">
                <AIPromptsSection
                  term={verified.term}
                  imagePrompt={verified.imagePrompt}
                  productPrompt={verified.productPrompt}
                  socialPrompt={verified.socialPrompt}
                  prompts={extraPrompts}
                />
              </div>
            )}

            {verified.tags?.length ? (
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <Tag className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {verified.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/glossary?tag=${encodeURIComponent(tag)}`}
                    className="chip hover:border-brand-300 hover:text-brand-700"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            ) : null}

            {(verifiedParent || verifiedChildren.length > 0) && (
              <section className="card mt-5 p-6">
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <BookOpen className="h-4 w-4 text-brand-600" aria-hidden="true" /> Related terms
                  in the map
                </h2>
                {verifiedParent && (
                  <p className="mt-2 text-sm text-slate-600">
                    Parent:{" "}
                    <Link
                      href={`/glossary/${verifiedParent.slug}`}
                      className="font-semibold text-brand-700 hover:underline"
                    >
                      {verifiedParent.term}
                    </Link>
                  </p>
                )}
                {verifiedChildren.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {verifiedChildren.map((child) => (
                      <Link
                        key={child.slug}
                        href={`/glossary/${child.slug}`}
                        className="chip hover:border-brand-300 hover:text-brand-700"
                      >
                        {child.term}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            <div id="related" className="mt-5 scroll-mt-24">
              <ConceptGraph
                currentTerm={verified.term}
                currentSlug={verified.slug}
                category={primaryCategory}
                parentTermSlug={verifiedParent?.slug}
                parentTermName={verifiedParent?.term}
                relatedTerms={verifiedRelated.map((item) => ({
                  term: item.term,
                  slug: item.slug,
                  category: item.category,
                }))}
              />
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <RelatedTerms
                currentTerm={{
                  slug: verified.slug,
                  category: verified.category,
                  tags: verified.tags,
                  relatedTermIds: verified.relatedTermIds,
                }}
                allTerms={allTerms.map((item) => ({
                  slug: item.slug,
                  term: item.term,
                  shortDefinition: item.shortDefinition,
                  category: item.category,
                  tags: item.tags,
                }))}
              />
              <BacklinksWidget
                currentTerm={verified.term}
                currentSlug={verified.slug}
                allTerms={allTerms.map((item) => ({
                  term: item.term,
                  slug: item.slug,
                  category: item.category,
                  definition: item.definition,
                  shortDefinition: item.shortDefinition,
                  aeoSummary: item.aeoSummary,
                }))}
              />
            </div>

            {relatedPosts.length > 0 && (
              <section id="reading" className="card mt-5 scroll-mt-24 p-6 sm:p-8">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
                  <Newspaper className="h-5 w-5 text-brand-600" aria-hidden="true" /> Read more about {verified.term}
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {relatedPosts.map((post) => (
                    <Link
                      key={post.slug}
                      href={`/blog/${post.slug}`}
                      className="rounded-2xl border border-slate-200 p-4 transition hover:border-brand-300 hover:bg-brand-50/40"
                    >
                      <h3 className="text-sm font-semibold text-slate-900">{post.title}</h3>
                      {post.excerpt ? (
                        <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-600">{post.excerpt}</p>
                      ) : null}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </main>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="card p-5">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Quick facts
              </p>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Category</dt>
                  <dd className="text-right font-medium text-slate-800">{primaryCategory}</dd>
                </div>
                {verified.skillRequired && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Skill level</dt>
                    <dd className="text-right font-medium text-slate-800">{verified.skillRequired}</dd>
                  </div>
                )}
                {verified.startupCost && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Startup cost</dt>
                    <dd className="text-right font-medium text-slate-800">{verified.startupCost}</dd>
                  </div>
                )}
                {verified.timeToFirstDollar && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Time to start</dt>
                    <dd className="text-right font-medium text-slate-800">
                      {verified.timeToFirstDollar}
                    </dd>
                  </div>
                )}
                {verified.platformPreference && (
                  <div>
                    <dt className="text-slate-500">Tools and places</dt>
                    <dd className="mt-0.5 font-medium text-slate-800">
                      {verified.platformPreference}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <GlossaryActions slug={verified.slug} term={verified.term} signedIn={signedIn} />
            <GlossaryProgressTracker slug={verified.slug} term={verified.term} signedIn={signedIn} />
            <CiteTermWidget
              term={verified.term}
              slug={verified.slug}
              lastUpdated={verified.lastUpdated ? new Date(verified.lastUpdated).toISOString() : undefined}
            />
            {verified.sources && (
              <div className="card p-5">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" /> Sources
                </p>
                <p className="mt-2 text-xs leading-6 text-slate-600">{verified.sources}</p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
