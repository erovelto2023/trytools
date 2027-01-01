import type { Metadata } from "next";
import Link from "next/link";
import GlossaryClient from "./GlossaryClient";
import { listPublishedTerms, type GlossaryTermRecord } from "@/lib/glossary";
import {
  SITE_URL,
  breadcrumbJsonLd,
  glossaryCategorySlug,
  jsonLdString,
  primaryGlossaryCategory,
} from "@/lib/seo";

const title = "Glossary — business, marketing and online tools terms";
const description =
  "Simple definitions for business, marketing and online tool terms. Learn the meaning, see examples, take a quiz and save terms to study.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/glossary" },
  openGraph: {
    type: "website",
    siteName: "TryTools",
    url: `${SITE_URL}/glossary`,
    title: "TryTools Glossary — plain answers for business words",
    description,
    images: ["/og.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "TryTools Glossary — plain answers for business words",
    description,
    images: ["/og.jpg"],
  },
};

export const dynamic = "force-dynamic";

export default async function GlossaryPage() {
  let terms: GlossaryTermRecord[] = [];
  try {
    terms = await listPublishedTerms();
  } catch (error) {
    console.error("[glossary] could not load terms", error);
  }

  const categories = [...new Set(terms.map((term) => term.category || "General"))].sort();

  const categoryGroups = new Map<string, { slug: string; name: string; count: number }>();
  for (const term of terms) {
    const name = primaryGlossaryCategory(term.category);
    const slug = glossaryCategorySlug(term.category);
    const entry = categoryGroups.get(slug) ?? { slug, name, count: 0 };
    entry.count += 1;
    categoryGroups.set(slug, entry);
  }
  const categoryLinks = [...categoryGroups.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );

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

      <GlossaryClient initialTerms={terms} categories={categories} />

      {categoryLinks.length > 0 && (
        <section className="mx-auto max-w-6xl border-t border-slate-100 px-5 py-10 sm:px-6">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Browse the glossary by category
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Pick a topic to see every term in it on one page.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {categoryLinks.map((item) => (
              <Link
                key={item.slug}
                href={`/glossary/category/${item.slug}`}
                className="chip hover:border-brand-300 hover:text-brand-700"
              >
                {item.name} <span className="text-slate-400">{item.count}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
