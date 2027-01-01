import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, Layers } from "lucide-react";
import { listPublishedTerms, type GlossaryTermRecord } from "@/lib/glossary";
import {
  SITE_URL,
  breadcrumbJsonLd,
  glossaryCategorySlug,
  jsonLdString,
  primaryGlossaryCategory,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

type CategoryGroup = { slug: string; name: string; terms: GlossaryTermRecord[] };

async function loadGroups(): Promise<CategoryGroup[]> {
  let terms: GlossaryTermRecord[] = [];
  try {
    terms = await listPublishedTerms();
  } catch (error) {
    console.error("[glossary] could not load terms", error);
  }
  const groups = new Map<string, CategoryGroup>();
  for (const term of terms) {
    const name = primaryGlossaryCategory(term.category);
    const slug = glossaryCategorySlug(term.category);
    const entry = groups.get(slug) ?? { slug, name, terms: [] };
    entry.terms.push(term);
    groups.set(slug, entry);
  }
  return [...groups.values()].sort((a, b) => b.terms.length - a.terms.length || a.name.localeCompare(b.name));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const groups = await loadGroups();
  const group = groups.find((item) => item.slug === category);
  if (!group) return { title: "Category not found" };

  const description = `${group.name} terms explained in plain English. ${group.terms.length} ${
    group.terms.length === 1 ? "term" : "terms"
  } with short definitions, examples and links to related ideas.`;
  return {
    title: `${group.name} terms — glossary`,
    description,
    alternates: { canonical: `/glossary/category/${group.slug}` },
    openGraph: {
      type: "website",
      siteName: "TryTools",
      url: `${SITE_URL}/glossary/category/${group.slug}`,
      title: `${group.name} terms — TryTools glossary`,
      description,
      images: ["/og.jpg"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${group.name} terms — TryTools glossary`,
      description,
      images: ["/og.jpg"],
    },
  };
}

export default async function GlossaryCategoryPage({ params }: Props) {
  const { category } = await params;
  const groups = await loadGroups();
  const group = groups.find((item) => item.slug === category);
  if (!group) notFound();

  const pageUrl = `${SITE_URL}/glossary/category/${group.slug}`;
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Glossary", url: `${SITE_URL}/glossary` },
    { name: group.name, url: pageUrl },
  ]);
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${group.name} terms`,
    numberOfItems: group.terms.length,
    itemListElement: group.terms.map((term, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: term.term,
      url: `${SITE_URL}/glossary/${term.slug}`,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(itemList) }} />

      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="hover:text-brand-700">
            Home
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
          <Link href="/glossary" className="hover:text-brand-700">
            Glossary
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
          <span className="font-semibold text-slate-800">{group.name}</span>
        </nav>

        <div className="mt-5 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Category
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            {group.name} terms
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-slate-600">
            {group.terms.length} {group.terms.length === 1 ? "term" : "terms"} in {group.name},
            each with a plain-English definition and a full guide.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {group.terms.map((term) => (
            <Link
              key={term.slug}
              href={`/glossary/${term.slug}`}
              className="card group flex flex-col justify-between p-5 transition hover:border-brand-300 hover:shadow-md"
            >
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900 group-hover:text-brand-700">
                  {term.term}
                </h2>
                <p className="mt-1.5 line-clamp-3 text-[13px] leading-6 text-slate-500">
                  {term.aeoSummary || term.shortDefinition || term.definition}
                </p>
              </div>
              <span className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                Read the guide
                <ArrowRight
                  className="h-4 w-4 text-brand-500 transition group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/glossary" className="btn-secondary">
            All glossary terms
          </Link>
          {groups.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {groups
                .filter((item) => item.slug !== group.slug)
                .map((item) => (
                  <Link
                    key={item.slug}
                    href={`/glossary/category/${item.slug}`}
                    className="chip hover:border-brand-300 hover:text-brand-700"
                  >
                    {item.name}
                  </Link>
                ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
