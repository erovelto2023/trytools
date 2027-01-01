import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight, ExternalLink } from "lucide-react";
import {
  getActiveDealBySlug,
  getActiveDeals,
  isDealIndexable,
  type PublicDeal,
} from "@/lib/affiliates";
import { SITE_URL, breadcrumbJsonLd, jsonLdString } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const deal = await getActiveDealBySlug(slug);
  if (!deal) return { title: "Deal not found" };

  const shortDescription =
    deal.description || `Details and the partner link for ${deal.name}.`;
  const pageTitle = `${deal.name} — deal details and link`;
  const image = deal.imageUrl || "/og.jpg";

  return {
    title: pageTitle,
    description: shortDescription,
    alternates: { canonical: `/deals/${deal.slug}` },
    robots: isDealIndexable(deal) ? undefined : { index: false, follow: true },
    openGraph: {
      type: "website",
      siteName: "TryTools",
      url: `${SITE_URL}/deals/${deal.slug}`,
      title: pageTitle,
      description: shortDescription,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: shortDescription,
      images: [image],
    },
  };
}

function MoreDeals({ deals, currentId }: { deals: PublicDeal[]; currentId: string }) {
  const others = deals.filter((item) => item.id !== currentId).slice(0, 3);
  if (others.length === 0) return null;
  return (
    <section className="mt-14">
      <h2 className="text-lg font-semibold tracking-tight text-slate-900">More deals</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {others.map((item) => (
          <Link
            key={item.id}
            href={`/deals/${item.slug}`}
            className="card group flex items-center justify-between gap-3 p-4 transition hover:border-brand-300 hover:shadow-md"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                {item.name}
              </span>
              <span className="mt-0.5 line-clamp-1 block text-[12px] text-slate-500">
                {item.description || "View the offer details"}
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export default async function DealPage({ params }: Props) {
  const { slug } = await params;
  const deal = await getActiveDealBySlug(slug);
  if (!deal) notFound();

  const allDeals = await getActiveDeals();
  const pageUrl = `${SITE_URL}/deals/${deal.slug}`;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: deal.name,
    description: deal.description || `${deal.name} offer on TryTools.`,
    url: pageUrl,
    ...(deal.imageUrl ? { image: [deal.imageUrl] } : {}),
  };
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Deals", url: `${SITE_URL}/deals` },
    { name: deal.name, url: pageUrl },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(productJsonLd) }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />

      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="hover:text-brand-700">
            Home
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
          <Link href="/deals" className="hover:text-brand-700">
            Deals
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
          <span className="font-semibold text-slate-800">{deal.name}</span>
        </nav>

        <article className="card mt-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-start gap-5">
            {deal.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={deal.imageUrl}
                alt={deal.name}
                className="h-20 w-20 shrink-0 rounded-2xl border border-slate-100 object-cover"
              />
            ) : (
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-violet-600 text-2xl font-semibold text-white">
                {deal.name.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold tracking-wider text-brand-700/70 uppercase">
                Partner offer
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                {deal.name}
              </h1>
              {deal.description && (
                <p className="mt-3 text-[15px] leading-7 text-slate-600">{deal.description}</p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={`/go/${deal.id}`}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="btn-primary"
            >
              {deal.ctaText || "Visit offer"}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link href="/deals" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All deals
            </Link>
          </div>

          <p className="mt-4 text-[12px] leading-5 text-slate-500">
            TryTools may earn a commission if you buy through this link. The price you pay does
            not change. The link opens the partner site in a new tab.
          </p>
        </article>

        <MoreDeals deals={allDeals} currentId={deal.id} />
      </div>
    </>
  );
}
