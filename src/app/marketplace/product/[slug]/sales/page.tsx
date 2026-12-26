import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Clock, FileText, ShieldCheck } from "lucide-react";
import ProductActions from "@/components/marketplace/ProductActions";
import SalesSections, { type SalesProductInfo } from "@/components/marketplace/SalesSections";
import WishlistButton from "@/components/marketplace/WishlistButton";
import { formatBytes, htmlToText } from "@/lib/marketplace/core";
import { getWishlistIds, viewerOwnsProduct } from "@/lib/marketplace/commerce";
import { getPublicProduct } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProduct(slug, { countView: false }).catch(() => null);
  if (!product) return { title: "Sales page not found" };
  const title = product.seoTitle || product.title;
  const description = product.seoDescription || product.shortDescription || htmlToText(product.description).slice(0, 155) || `Get ${product.title} in the TryTools Marketplace.`;
  const url = `/marketplace/product/${product.slug}/sales`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", images: product.image ? [{ url: product.image, alt: product.title }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: product.image ? [product.image] : undefined },
  };
}

/** Dedicated conversion page. Its sections are built by the admin in the sales page builder. */
export default async function ProductSalesPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await getPublicProduct(slug);
  if (!product) notFound();
  const [owned, wishIds] = await Promise.all([viewerOwnsProduct(product.id), getWishlistIds()]);

  const info: SalesProductInfo = {
    id: product.id,
    slug: product.slug,
    title: product.title,
    priceCents: product.priceCents,
    salePriceCents: product.salePriceCents,
    finalPriceCents: product.finalPriceCents,
    currency: product.currency,
    free: product.free,
    salesMode: product.salesMode,
    externalUrl: product.externalUrl,
    externalDeliveryUrl: product.externalDeliveryUrl,
    scalePay: product.scalePay,
    scaleDisplay: product.scaleDisplay,
    scaleEmbed: product.scaleEmbed,
    typeLabel: product.typeLabel,
    vendor: product.vendor,
    image: product.image,
    shortDescription: product.shortDescription,
  };

  const percent = product.priceCents > 0 && product.finalPriceCents < product.priceCents ? Math.round(((product.priceCents - product.finalPriceCents) / product.priceCents) * 100) : 0;

  return (
    <div>
      <div className="mx-auto max-w-6xl px-5 pt-5 sm:px-8">
        <Link href={`/marketplace/product/${product.slug}`} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to product details
        </Link>
      </div>

      <SalesSections sections={product.salesSections} product={info} />

      <section id="purchase" className="border-t border-slate-200/60 px-5 py-10 sm:px-8">
        <div className="mkt-card mx-auto grid max-w-4xl gap-6 p-6 sm:grid-cols-[1fr_280px] sm:p-8">
          <div>
            <p className="mkt-chip mb-2">{product.typeLabel}</p>
            <h2 className="mkt-heading text-2xl font-bold text-slate-900">Get {product.title}</h2>
            {product.shortDescription && <p className="mt-2 text-sm leading-6 text-slate-600">{product.shortDescription}</p>}
            <ul className="mt-4 space-y-2 text-[13px] text-slate-700">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-emerald-500" /> {product.free ? "Free download — no payment needed" : "One-time payment, no subscription"}
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-[#5cc8ff]" /> {product.accessDays > 0 ? `${product.accessDays} days of access` : "Lifetime access to your purchase"}
              </li>
              <li className="flex items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-[#5cc8ff]" />{" "}
                {product.files.length > 0
                  ? `${product.files.length} ${product.files.length === 1 ? "file" : "files"} · ${product.files.map((f) => `${f.filename} (v${f.version}, ${formatBytes(f.size)})`).join(", ")}`
                  : product.externalDeliveryUrl
                    ? "Access link delivered after purchase"
                    : "Digital delivery after purchase"}
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" /> Private download links with expiry and download limits
              </li>
            </ul>
            <Link href={`/marketplace/product/${product.slug}`} className="mt-4 inline-block text-[12px] font-medium text-brand-600 hover:underline">
              See product details, files and reviews
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-slate-50/60 p-5">
            <div className="flex items-baseline gap-2">
              <span className="mkt-heading text-3xl font-bold text-slate-900">{product.free ? "Free" : `${(product.finalPriceCents / 100).toFixed(2)} ${product.currency}`}</span>
              {percent > 0 && <span className="text-sm text-slate-400 line-through">{`${(product.priceCents / 100).toFixed(2)} ${product.currency}`}</span>}
            </div>
            {percent > 0 && <p className="mt-1 text-[12px] font-semibold text-emerald-500">Save {percent}% today</p>}
            <div className="mt-4">
              <ProductActions product={info} owned={owned} />
            </div>
            <div className="mt-3">
              <WishlistButton productId={product.id} initialSaved={wishIds.includes(product.id)} withLabel className="w-full" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
