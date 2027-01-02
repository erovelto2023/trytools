import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Brain,
  CalendarClock,
  ChevronRight,
  Flame,
  Layers,
  Map as MapIcon,
  Sparkles,
  Target,
} from "lucide-react";
import GlossaryClient from "./GlossaryClient";
import SuggestTermBox from "@/components/glossary/SuggestTermBox";
import { listPublishedTerms, type GlossaryTermRecord } from "@/lib/glossary";
import { BUSINESS_GOALS, CATEGORY_INTROS, LEARNING_PATHS } from "@/lib/glossary-hub";
import {
  SITE_URL,
  breadcrumbJsonLd,
  glossaryCategorySlug,
  jsonLdString,
  primaryGlossaryCategory,
} from "@/lib/seo";

const title = "Glossary — business, marketing and creator terms explained simply";
const description =
  "Plain answers for online business, marketing, tools and creator terms. Follow a learning path, browse by goal and open full guides with tools, product ideas and AI prompts.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/glossary" },
  openGraph: {
    type: "website",
    siteName: "TryTools",
    url: `${SITE_URL}/glossary`,
    title: "TryTools Glossary — business and marketing terms, explained simply",
    description,
    images: ["/og.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "TryTools Glossary — business and marketing terms, explained simply",
    description,
    images: ["/og.jpg"],
  },
};

export const dynamic = "force-dynamic";

function formatDate(value: Date | string | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default async function GlossaryPage() {
  let terms: GlossaryTermRecord[] = [];
  try {
    terms = await listPublishedTerms();
  } catch (error) {
    console.error("[glossary] could not load terms", error);
  }

  const categories = [...new Set(terms.map((term) => term.category || "General"))].sort();
  const termBySlug = new Map(terms.map((term) => [term.slug, term]));

  const categoryGroups = new Map<string, { slug: string; name: string; count: number; intro: string }>();
  for (const term of terms) {
    const name = primaryGlossaryCategory(term.category);
    const slug = glossaryCategorySlug(term.category);
    const entry = categoryGroups.get(slug) ?? {
      slug,
      name,
      count: 0,
      intro: CATEGORY_INTROS[slug] || "",
    };
    entry.count += 1;
    categoryGroups.set(slug, entry);
  }
  const categoryLinks = [...categoryGroups.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );

  /* Learning paths: keep only steps that exist in the glossary. */
  const paths = LEARNING_PATHS.map((path) => ({
    title: path.title,
    summary: path.summary,
    steps: path.steps
      .map((step) => {
        const term = termBySlug.get(step.slug);
        return term ? { term, note: step.note } : null;
      })
      .filter((step): step is { term: GlossaryTermRecord; note: string } => Boolean(step)),
  })).filter((path) => path.steps.length > 0);

  /* Goals: keep only terms that exist, and the count of the linked category. */
  const goals = BUSINESS_GOALS.map((goal) => ({
    title: goal.title,
    summary: goal.summary,
    categorySlug: goal.categorySlug,
    categoryName: goal.categoryName,
    categoryCount: categoryGroups.get(goal.categorySlug)?.count ?? 0,
    terms: goal.slugs
      .map((slug) => termBySlug.get(slug))
      .filter((term): term is GlossaryTermRecord => Boolean(term)),
  })).filter((goal) => goal.terms.length > 0);

  const mostRead = [...terms]
    .sort((a, b) => (b.views || 0) - (a.views || 0) || a.term.localeCompare(b.term))
    .slice(0, 6);

  const recentlyUpdated = [...terms]
    .sort((a, b) => {
      const aTime = new Date(a.updatedAt || a.lastUpdated || 0).getTime();
      const bTime = new Date(b.updatedAt || b.lastUpdated || 0).getTime();
      return bTime - aTime || a.term.localeCompare(b.term);
    })
    .slice(0, 6);

  const definedTermSet = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": `${SITE_URL}/glossary#definedtermset`,
    name: "TryTools Glossary",
    url: `${SITE_URL}/glossary`,
    description,
    hasDefinedTerm: terms.slice(0, 250).map((term) => ({
      "@type": "DefinedTerm",
      name: term.term,
      url: `${SITE_URL}/glossary/${term.slug}`,
    })),
  };
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Glossary", url: `${SITE_URL}/glossary` },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(definedTermSet) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />

      <div className="mx-auto max-w-6xl px-5 pt-10 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Glossary
          </span>
          <span className="chip">{terms.length} terms</span>
          <span className="chip">{categories.length} categories</span>
          <Link href="/glossary/quiz" className="chip hover:border-brand-300 hover:text-brand-700">
            <Brain className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> Quiz
          </Link>
          <Link href="/glossary/study" className="chip hover:border-brand-300 hover:text-brand-700">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" /> Study mode
          </Link>
          <Link href="/glossary/bookmarks" className="chip hover:border-brand-300 hover:text-brand-700">
            <Bookmark className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" /> Saved terms
          </Link>
        </div>

        <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Business and marketing terms, explained in plain words.
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-7 text-slate-600">
          Start with a learning path, pick a goal, or search for a word. Each keyword page has a full
          guide, the keywords to use, ways to make money, product ideas, matching TryTools tools,
          partner deals, AI prompts and a short training.
        </p>
      </div>

      <GlossaryClient initialTerms={terms} categories={categories} embedded>
        <div className="mt-8 space-y-12">
          {paths.length > 0 && (
            <section aria-labelledby="start-here">
              <h2
                id="start-here"
                className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900"
              >
                <MapIcon className="h-5 w-5 text-brand-600" aria-hidden="true" /> Start here: learning paths
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Follow a path in order. Each step is a short guide that builds on the one before it.
              </p>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {paths.map((path) => (
                  <div key={path.title} className="card p-5">
                    <h3 className="text-base font-semibold tracking-tight text-slate-900">{path.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{path.summary}</p>
                    <ol className="mt-4 space-y-1.5">
                      {path.steps.map((step, index) => (
                        <li key={step.term.slug}>
                          <Link
                            href={`/glossary/${step.term.slug}`}
                            className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-brand-50/60"
                          >
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
                              {index + 1}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-slate-900">{step.term.term}</span>
                              <span className="block text-xs leading-5 text-slate-500">{step.note}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </section>
          )}

          {goals.length > 0 && (
            <section aria-labelledby="browse-by-goal">
              <h2
                id="browse-by-goal"
                className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900"
              >
                <Target className="h-5 w-5 text-brand-600" aria-hidden="true" /> Browse by goal
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Pick what you want to do now. Each goal links to the guides that help.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {goals.map((goal) => (
                  <div key={goal.title} className="card flex flex-col p-5">
                    <h3 className="text-base font-semibold tracking-tight text-slate-900">{goal.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{goal.summary}</p>
                    <ul className="mt-3 space-y-1.5">
                      {goal.terms.map((term) => (
                        <li key={term.slug}>
                          <Link
                            href={`/glossary/${term.slug}`}
                            className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
                          >
                            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {term.term}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={`/glossary/category/${goal.categorySlug}`}
                      className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-slate-500 hover:text-brand-700"
                    >
                      {goal.categoryCount > 0
                        ? `See all ${goal.categoryCount} ${goal.categoryName} terms`
                        : `See all ${goal.categoryName} terms`}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(mostRead.length > 0 || recentlyUpdated.length > 0) && (
            <div className="grid gap-4 lg:grid-cols-2">
              {mostRead.length > 0 && (
                <section aria-labelledby="most-read" className="card p-5">
                  <h2
                    id="most-read"
                    className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900"
                  >
                    <Flame className="h-4 w-4 text-orange-500" aria-hidden="true" /> Most read
                  </h2>
                  <ol className="mt-3 divide-y divide-slate-100">
                    {mostRead.map((term, index) => (
                      <li key={term.slug} className="flex items-start gap-3 py-2.5">
                        <span className="mt-0.5 w-4 text-xs font-semibold text-slate-400">{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/glossary/${term.slug}`}
                            className="text-sm font-semibold text-slate-900 hover:text-brand-700"
                          >
                            {term.term}
                          </Link>
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                            {term.shortDefinition || term.aeoSummary}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-slate-400">
                          {term.views || 0} views
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {recentlyUpdated.length > 0 && (
                <section aria-labelledby="recently-updated" className="card p-5">
                  <h2
                    id="recently-updated"
                    className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900"
                  >
                    <CalendarClock className="h-4 w-4 text-brand-600" aria-hidden="true" /> Recently updated
                  </h2>
                  <ul className="mt-3 divide-y divide-slate-100">
                    {recentlyUpdated.map((term) => (
                      <li key={term.slug} className="flex items-start gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/glossary/${term.slug}`}
                            className="text-sm font-semibold text-slate-900 hover:text-brand-700"
                          >
                            {term.term}
                          </Link>
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                            {term.shortDefinition || term.aeoSummary}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-slate-400">
                          {formatDate(term.updatedAt || term.lastUpdated)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {categoryLinks.length > 0 && (
            <section aria-labelledby="browse-categories">
              <h2
                id="browse-categories"
                className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900"
              >
                <Layers className="h-5 w-5 text-brand-600" aria-hidden="true" /> Browse by category
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Each category has its own page with every term in it.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categoryLinks.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/glossary/category/${item.slug}`}
                    className="card group flex flex-col p-5 transition hover:border-brand-300 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold tracking-tight text-slate-900 group-hover:text-brand-700">
                        {item.name}
                      </h3>
                      <span className="chip">{item.count}</span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {item.intro || "Plain-English guides on this topic."}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                      Browse {item.count} {item.count === 1 ? "term" : "terms"}
                      <ArrowRight
                        className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <SuggestTermBox />
        </div>
      </GlossaryClient>
    </>
  );
}
