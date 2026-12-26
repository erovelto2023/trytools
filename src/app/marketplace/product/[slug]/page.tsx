import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronRight, Clock, ExternalLink, FileText, FolderOpen, Layers, RefreshCw, ShieldCheck, Zap } from "lucide-react";
import ProductActions from "@/components/marketplace/ProductActions";
import ProductGallery from "@/components/marketplace/ProductGallery";
import ProductCard from "@/components/marketplace/ProductCard";
import ReviewForm from "@/components/marketplace/ReviewForm";
import Stars from "@/components/marketplace/Stars";
import WishlistButton from "@/components/marketplace/WishlistButton";
import { formatBytes, formatShortDate, htmlToText, sanitizeHtml } from "@/lib/marketplace/core";
import { getWishlistIds, listApprovedReviews, reviewEligibility, viewerOwnsProduct } from "@/lib/marketplace/commerce";
import { getPublicProduct, getRelatedProducts } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProduct(slug, { countView: false }).catch(() => null);
  if (!product) return { title: "Product not found" };
  const title = product.seoTitle || product.title;
  const description = product.seoDescription || product.shortDescription || htmlToText(product.description).slice(0, 155) || `Buy ${product.title} in the TryTools Marketplace.`;
  const url = `/marketplace/product/${product.slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: product.image ? [{ url: product.image, alt: product.title }] : undefined,
    },
    twitter: { card: "summary_large_image", title, description, images: product.image ? [product.image] : undefined },
  };
}

export default async function ProductDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await getPublicProduct(slug);
  if (!product) notFound();

  const [reviews, eligibility, wishIds, owned, related] = await Promise.all([
    listApprovedReviews(product.id),
    reviewEligibility(product.id),
    getWishlistIds(),
    viewerOwnsProduct(product.id),
    getRelatedProducts({ id: product.id, categorySlugs: product.categorySlugs }),
  ]);

  const images = [product.image, ...product.gallery].filter(Boolean);
  const percent = product.priceCents > 0 && product.finalPriceCents < product.priceCents ? Math.round(((product.priceCents - product.finalPriceCents) / product.priceCents) * 100) : 0;
  const descriptionHtml = sanitizeHtml(product.description || "");
  const actionProduct = {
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
  };

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.seoDescription || product.shortDescription || htmlToText(product.description).slice(0, 300),
    ...(images.length ? { image: images.map((src) => (src.startsWith("http") ? src : `${siteUrl}${src}`)) } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    brand: { "@type": "Brand", name: product.vendor },
    category: product.categoryNames[0],
    offers: {
      "@type": "Offer",
      price: (product.finalPriceCents / 100).toFixed(2),
      priceCurrency: product.currency,
      availability: "https://schema.org/InStock",
      url: `${siteUrl}/marketplace/product/${product.slug}`,
    },
    ...(product.ratingCount > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.ratingCount } } : {}),
  };

  const averageRating = reviews.length ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10 : 0;

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1 text-[12px] text-slate-500">
        <Link href="/marketplace" className="hover:text-slate-900">
          Marketplace
        </Link>
        <ChevronRight className="h-3 w-3" />
        {product.primaryCategorySlug ? (
          <Link href={`/marketplace/category/${product.primaryCategorySlug}`} className="hover:text-slate-900">
            {product.categoryNames[0] || "Category"}
          </Link>
        ) : (
          <span>Products</span>
        )}
        <ChevronRight className="h-3 w-3" />
        <span className="truncate text-slate-700">{product.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <ProductGallery images={images} title={product.title} />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            {product.categorySlugs.map((catSlug, index) => (
              <Link key={catSlug} href={`/marketplace/category/${catSlug}`} className="mkt-chip hover:brightness-110">
                {product.categoryNames[index]}
              </Link>
            ))}
            <span className="mkt-chip !bg-transparent">{product.typeLabel}</span>
            {product.featured && <span className="rounded-full bg-[#ffb547] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#1a1300] uppercase">Featured</span>}
            {product.bestseller && <span className="rounded-full bg-[#7c3aed] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">Bestseller</span>}
          </div>

          <h1 className="mkt-heading mt-3 text-3xl leading-tight font-bold text-slate-900 sm:text-4xl">{product.title}</h1>
          {product.shortDescription && <p className="mt-2 text-[15px] leading-7 text-slate-600">{product.shortDescription}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] text-slate-500">
            {product.ratingCount > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <Stars rating={product.rating} count={product.ratingCount} /> · {product.ratingCount} verified {product.ratingCount === 1 ? "review" : "reviews"}
              </span>
            ) : (
              <span>No reviews yet</span>
            )}
            <span>By {product.vendor}</span>
            {product.salesMode === "external" && <span>{product.scalePay ? "Checkout on ScalePay" : "Sold on the creator's site"}</span>}
          </div>

          <div className="mkt-card mt-5 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span className="mkt-heading text-3xl font-bold text-slate-900">{product.free ? "Free" : `${(product.finalPriceCents / 100).toFixed(2)} ${product.currency}`}</span>
                {percent > 0 && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {(product.priceCents / 100).toFixed(2)} {product.currency}
                    </span>
                    <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">Save {percent}%</span>
                  </>
                )}
              </div>
              <span className="rounded-full bg-[#ffb547]/15 px-2.5 py-1 text-[11px] font-semibold text-[#ffb547]">One-time payment</span>
            </div>

            <div className="mt-4">
              <ProductActions product={actionProduct} owned={owned} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <WishlistButton productId={product.id} initialSaved={wishIds.includes(product.id)} withLabel />
              <Link href={`/marketplace/product/${product.slug}/sales`} className="btn-secondary !px-4 !py-2 text-[13px]">
                View full sales page <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>

            <ul className="mt-4 grid gap-2 border-t border-slate-200/60 pt-4 text-[12.5px] text-slate-600 sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#ffb547]" /> {product.free ? "Free instant delivery" : "Access right after payment is verified"}
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#5cc8ff]" /> {product.accessDays > 0 ? `${product.accessDays} days of access` : "Lifetime access"}
              </li>
              <li className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-[#5cc8ff]" /> {product.files.length > 0 ? `${product.files.length} private ${product.files.length === 1 ? "file" : "files"}` : product.externalDeliveryUrl ? "External access link" : "Digital delivery"}
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Secure server-verified checkout
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          {descriptionHtml && (
            <section className="mkt-card p-6">
              <h2 className="mkt-heading text-xl font-bold text-slate-900">About this product</h2>
              <div className="mkt-article mt-4" dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
            </section>
          )}

          {product.bundleItems.length > 0 && (
            <section className="mkt-card p-6">
              <h2 className="mkt-heading flex items-center gap-2 text-xl font-bold text-slate-900">
                <Layers className="h-5 w-5 text-[#5cc8ff]" /> What&apos;s inside this bundle
              </h2>
              <ul className="mt-4 space-y-2">
                {product.bundleItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/60 px-3 py-2.5">
                    <Link href={`/marketplace/product/${item.slug}`} className="flex min-w-0 items-center gap-3 text-[14px] font-medium text-slate-800 hover:text-brand-600">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" className="h-10 w-14 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="mkt-hero block h-10 w-14 shrink-0 rounded-lg" />
                      )}
                      <span className="truncate">{item.title}</span>
                    </Link>
                    <span className="shrink-0 text-[12px] font-semibold text-slate-500">{item.finalPriceCents === 0 ? "Free" : `${(item.finalPriceCents / 100).toFixed(2)} ${product.currency}`}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] text-slate-500">Every product above is added to your account automatically after purchase. Products you already own are not duplicated.</p>
            </section>
          )}

          {product.previewImages.length > 0 && (
            <section className="mkt-card p-6">
              <h2 className="mkt-heading text-xl font-bold text-slate-900">Previews</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {product.previewImages.map((src) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={src} alt={`${product.title} preview`} loading="lazy" className="w-full rounded-xl border border-slate-200/60 object-cover" />
                ))}
              </div>
            </section>
          )}

          {product.files.length > 0 && (
            <section className="mkt-card p-6">
              <h2 className="mkt-heading flex items-center gap-2 text-xl font-bold text-slate-900">
                <FileText className="h-5 w-5 text-[#5cc8ff]" /> Files in this product
              </h2>
              <ul className="mt-4 divide-y divide-slate-200/60">
                {product.files.map((file) => (
                  <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]">
                    <span className="flex min-w-0 items-center gap-2 text-slate-700">
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="truncate font-medium">{file.filename}</span>
                    </span>
                    <span className="text-[12px] text-slate-500">
                      v{file.version} · {formatBytes(file.size)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-center gap-1.5 text-[12px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5" /> Files are stored privately. Download links are unique to your purchase, expire after 10 minutes and can be revoked.
              </p>
            </section>
          )}

          <section id="reviews" className="mkt-card p-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="mkt-heading text-xl font-bold text-slate-900">Customer reviews</h2>
              {product.ratingCount > 0 && (
                <span className="flex items-center gap-2 text-[13px] text-slate-500">
                  <Stars rating={product.rating} size="md" /> {product.rating.toFixed(1)} from {product.ratingCount} verified {product.ratingCount === 1 ? "buyer" : "buyers"}
                </span>
              )}
            </div>
            <p className="mt-2 text-[12px] text-slate-500">Only customers who bought this product can write a review. Reviews appear after moderation.</p>

            <div className="mt-5">
              <ReviewForm productId={product.id} productTitle={product.title} eligibility={{ eligible: eligibility.eligible, reason: eligibility.reason, message: eligibility.message }} />
            </div>

            {reviews.length > 0 && (
              <div className="mt-6 space-y-4" aria-label="Approved reviews">
                <p className="text-[12px] text-slate-500">Approved review average: {averageRating.toFixed(1)} / 5</p>
                {reviews.map((review) => (
                  <article key={review.id} className="rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Stars rating={review.rating} />
                        <span className="text-[13px] font-semibold text-slate-800">{review.name}</span>
                        {review.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                            <Check className="h-3 w-3" /> Verified purchase
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500">{formatShortDate(review.createdAt)}</span>
                    </div>
                    {review.title && <h3 className="mkt-heading mt-2 text-[15px] font-semibold text-slate-900">{review.title}</h3>}
                    <p className="mt-1 text-[13.5px] leading-6 whitespace-pre-line text-slate-600">{review.body}</p>
                    {review.images.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {review.images.map((src) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={src} src={src} alt="Review image" loading="lazy" className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />
                        ))}
                      </div>
                    )}
                    {review.adminResponse && (
                      <div className="mt-3 rounded-xl border border-slate-200/70 bg-white/70 px-3.5 py-2.5 text-[13px] text-slate-600">
                        <span className="font-semibold text-slate-800">Store reply: </span>
                        {review.adminResponse}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="mkt-card h-fit p-5 lg:sticky lg:top-36">
            <h2 className="mkt-heading text-base font-semibold text-slate-900">Product details</h2>
            <dl className="mt-3 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Type</dt>
                <dd className="text-right font-medium text-slate-800">{product.typeLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Category</dt>
                <dd className="text-right font-medium text-slate-800">{product.categoryNames[0] || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Creator</dt>
                <dd className="text-right font-medium text-slate-800">{product.vendor}</dd>
              </div>
              {product.sku && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">SKU</dt>
                  <dd className="text-right font-medium text-slate-800">{product.sku}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Access</dt>
                <dd className="text-right font-medium text-slate-800">{product.accessDays > 0 ? `${product.accessDays} days` : "Lifetime"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Download limit</dt>
                <dd className="text-right font-medium text-slate-800">{product.downloadLimit > 0 ? `${product.downloadLimit} downloads` : "Unlimited"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Updated</dt>
                <dd className="text-right font-medium text-slate-800">{formatShortDate(product.updatedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Checkout</dt>
                <dd className="text-right font-medium text-slate-800">{product.scalePay ? "ScalePay secure checkout" : product.salesMode === "external" ? "Creator's sales page" : "Secure TryTools checkout"}</dd>
              </div>
            </dl>
            {product.tags.length > 0 && (
              <div className="mt-4 border-t border-slate-200/60 pt-3.5">
                <p className="label">Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {product.tags.map((tag) => (
                    <Link key={tag} href={`/marketplace/search?q=${encodeURIComponent(tag)}`} className="chip hover:border-slate-300">
                      {tag}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <Link href={`/marketplace/product/${product.slug}/sales`} className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-600 hover:underline">
              <RefreshCw className="h-3.5 w-3.5" /> Open the full sales page
            </Link>
          </section>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-12" aria-labelledby="related-title">
          <h2 id="related-title" className="mkt-heading mb-4 text-2xl font-bold text-slate-900">
            You may also like
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} wishlisted={wishIds.includes(item.id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
