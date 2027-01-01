import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight, Tag } from "lucide-react";
import { getActiveDeals, isDealIndexable, type PublicDeal } from "@/lib/affiliates";
import { SITE_URL, breadcrumbJsonLd, jsonLdString } from "@/lib/seo";

export const dynamic = "force-dynamic";

const title = "Deals — tools, courses and partner offers";
const description =
  "Tools, courses and services that help you work faster and grow a business. Each offer has a short summary and a direct link.";

export async function generateMetadata(): Promise<Metadata> {
  const deals = await getActiveDeals();
  const hasIndexable = deals.some(isDealIndexable);
  return {
    title,
    description,
    alternates: { canonical: "/deals" },
    robots: hasIndexable ? undefined : { index: false, follow: true },
    openGraph: {
      type: "website",
      siteName: "TryTools",
      url: `${SITE_URL}/deals`,
      title,
      description,
      images: ["/og.jpg"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og.jpg"],
    },
  };
}

function DealCard({ deal }: { deal: PublicDeal }) {
  return (
    <Link
      href={`/deals/${deal.slug}`}
      className="card group flex h-full flex-col justify-between p-5 transition hover:border-brand-300 hover:shadow-md"
    >
      <div className="flex items-start gap-3.5">
        {deal.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={deal.imageUrl}
            alt=""
            className="h-12 w-12 shrink-0 rounded-xl border border-slate-100 object-cover"
          />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-base font-semibold text-white">
            {deal.name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-slate-900 group-hover:text-brand-700">
            {deal.name}
          </h2>
          <p className="mt-1 line-clamp-3 text-[13px] leading-6 text-slate-500">
            {deal.description || "See the offer details and the link to the partner site."}
          </p>
        </div>
      </div>
      <span className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
        View details and offer
        <ArrowRight
          className="h-4 w-4 text-brand-500 transition group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}

export default async function DealsPage() {
  const deals = await getActiveDeals();
  const pageUrl = `${SITE_URL}/deals`;
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Deals", url: pageUrl },
  ]);
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    numberOfItems: deals.length,
    itemListElement: deals.map((deal, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: deal.name,
      url: `${SITE_URL}/deals/${deal.slug}`,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumbs) }} />
      {deals.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(itemList) }}
        />
      )}
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="hover:text-brand-700">
            Home
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
          <span className="font-semibold text-slate-800">Deals</span>
        </nav>

        <div className="mt-5 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
            <Tag className="h-3.5 w-3.5" aria-hidden="true" /> Deals
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Deals and partner offers
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-slate-600">
            Tools, courses and services that help you work faster and grow a business. Each offer
            has a short summary and a direct link to the partner.
          </p>
          <p className="mt-2 text-[12px] leading-5 text-slate-500">
            TryTools may earn a commission if you buy through a link on these pages. The price you
            pay does not change.
          </p>
        </div>

        {deals.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
              <Tag className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">No public deals yet</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">
              New partner offers are on the way. In the meantime, browse the tools.
            </p>
            <Link href="/tools" className="btn-primary mt-5">
              Browse tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
