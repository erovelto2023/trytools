import Link from "next/link";
import { ArrowRight, BadgeCheck, Download, Search, Sparkles, Tag, Zap } from "lucide-react";
import { CategoryIcon } from "@/components/marketplace/CategoryIcon";
import ProductCard from "@/components/marketplace/ProductCard";
import { getCurrentUser } from "@/lib/auth";
import { getOwnedProductIds, getWishlistIds } from "@/lib/marketplace/commerce";
import { getHomeSections, getSettings } from "@/lib/marketplace/data";
import type { PublicProduct } from "@/lib/marketplace/types";

export const dynamic = "force-dynamic";

type ShelfProps = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  products: PublicProduct[];
  wishIds: string[];
  ownedIds: string[];
  columns?: string;
};

function Shelf({ id, title, subtitle, href, products, wishIds, ownedIds, columns = "sm:grid-cols-2 lg:grid-cols-4" }: ShelfProps) {
  if (!products.length) return null;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id={`${id}-title`} className="mkt-heading text-2xl font-bold text-slate-900">
            {title}
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">{subtitle}</p>
        </div>
        <Link href={href} className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-600 hover:underline">
          View all <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className={`grid grid-cols-1 gap-4 ${columns}`}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} wishlisted={wishIds.includes(product.id)} owned={ownedIds.includes(product.id)} />
        ))}
      </div>
    </section>
  );
}

export default async function MarketplaceHomePage() {
  let data: Awaited<ReturnType<typeof getHomeSections>> | null = null;
  let settings: Awaited<ReturnType<typeof getSettings>> | null = null;
  try {
    [data, settings] = await Promise.all([getHomeSections(), getSettings()]);
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <h1 className="mkt-heading text-3xl font-bold text-slate-900">The marketplace is taking a short break</h1>
        <p className="mt-2 text-sm text-slate-500">We could not load products right now. Please try again in a moment.</p>
        <Link href="/marketplace" className="btn-primary mt-5">
          Try again
        </Link>
      </div>
    );
  }

  const user = await getCurrentUser();
  const [wishIds, ownedIds] = await Promise.all([getWishlistIds(), user ? getOwnedProductIds(user.id, user.email) : Promise.resolve<string[]>([])]);
  const topCategories = data.tree.slice().sort((a, b) => Number(b.featured) - Number(a.featured) || b.productCount - a.productCount).slice(0, 8);
  const hasAnyProduct = data.popular.length > 0 || data.newArrivals.length > 0 || data.recommended.length > 0;
  const banner = settings && settings.bannerEnabled && settings.bannerTitle ? settings : null;

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      {/* Hero with global search */}
      <section className="mkt-hero relative overflow-hidden rounded-[2rem] border border-slate-200/50 px-6 py-12 sm:px-12 sm:py-16">
        <div className="relative z-10 mx-auto max-w-3xl text-center">
          <p className="mkt-chip mb-4">
            <Sparkles className="h-3.5 w-3.5" /> {settings?.storeName ?? "TryTools Marketplace"}
          </p>
          <h1 className="mkt-heading text-4xl leading-[1.05] font-bold sm:text-6xl">
            <span className="tt-grad-text">Discover. Download.</span>
            <br />
            <span className="text-slate-900">Create. Grow.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600">
            {settings?.tagline || "Digital products for creators, entrepreneurs, businesses and everyday users."}
          </p>

          <form action="/marketplace/search" method="get" role="search" className="mx-auto mt-7 flex max-w-xl items-center gap-2 rounded-full border border-slate-200 bg-white/90 p-1.5 shadow-xl shadow-blue-900/10 backdrop-blur">
            <Search className="ml-3 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input name="q" type="search" placeholder="Search digital products…" aria-label="Search digital products" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400" />
            <button type="submit" className="tt-grad-btn shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold">
              Search
            </button>
          </form>

          {topCategories.length > 0 && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {topCategories.slice(0, 6).map((cat) => (
                <Link key={cat.id} href={`/marketplace/category/${cat.slug}`} className="chip bg-white/70 hover:border-slate-300">
                  {cat.name}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[12px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-[#ffb547]" /> Instant access after payment
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" /> Secure server-verified checkout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5 text-[#5cc8ff]" /> Private, expiring download links
            </span>
          </div>
        </div>
      </section>

      {banner && (
        <section className="mkt-card mt-6 flex flex-col items-start justify-between gap-4 border-[#ffb547]/30 p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#ffb547]/15 text-[#ffb547]">
              <Tag className="h-5 w-5" />
            </span>
            <div>
              <h2 className="mkt-heading text-lg font-semibold text-slate-900">{banner.bannerTitle}</h2>
              {banner.bannerText && <p className="mt-0.5 text-sm text-slate-500">{banner.bannerText}</p>}
            </div>
          </div>
          {banner.bannerLink && (
            <Link href={banner.bannerLink} className="btn-primary shrink-0">
              {banner.bannerLabel || "Explore"} <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </section>
      )}

      {/* Featured categories */}
      {data.featuredCategories.length > 0 && (
        <section id="categories" aria-labelledby="categories-title" className="mt-12">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="categories-title" className="mkt-heading text-2xl font-bold text-slate-900">
                Browse by category
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">Find the right product for the job you need to do today.</p>
            </div>
            <Link href="/marketplace/all" className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-600 hover:underline">
              All products <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.featuredCategories.map((cat) => (
              <Link key={cat.id} href={`/marketplace/category/${cat.slug}`} className="mkt-card mkt-card-hover flex items-center gap-3 p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-[#5cc8ff]">
                  <CategoryIcon name={cat.icon || cat.slug} />
                </span>
                <span className="min-w-0">
                  <span className="mkt-heading block truncate text-[14px] font-semibold text-slate-900">{cat.name}</span>
                  <span className="block text-[11px] text-slate-500">{cat.productCount} {cat.productCount === 1 ? "product" : "products"}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!hasAnyProduct && (
        <section className="mkt-card mt-12 p-10 text-center">
          <h2 className="mkt-heading text-xl font-semibold text-slate-900">New products are on the way</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">The store is being stocked right now. Check back soon for ebooks, templates, courses and bundles.</p>
          <Link href="/marketplace/all" className="btn-secondary mt-4">
            See what is live
          </Link>
        </section>
      )}

      <Shelf id="featured" title="Featured products" subtitle="Hand-picked by the TryTools team." href="/marketplace/all?flag=featured" products={data.featured} wishIds={wishIds} ownedIds={ownedIds} />

      {/* Promo strip */}
      <section className="mkt-hero mt-12 grid gap-4 rounded-3xl border border-slate-200/50 p-6 sm:grid-cols-3 sm:p-8">
        <div>
          <h2 className="mkt-heading text-2xl font-bold text-slate-900">Free downloads to get you started</h2>
          <p className="mt-1 text-sm text-slate-600">Try a free template, planner or guide. No payment needed.</p>
          <Link href="/marketplace/free" className="btn-primary mt-4 !px-4 !py-2 text-[13px]">
            Browse free products
          </Link>
        </div>
        <div>
          <h2 className="mkt-heading text-2xl font-bold text-slate-900">Save more with bundles</h2>
          <p className="mt-1 text-sm text-slate-600">Several products in one purchase, at a lower price than buying them separately.</p>
          <Link href="/marketplace/bundles" className="btn-secondary mt-4 !px-4 !py-2 text-[13px]">
            Explore bundles
          </Link>
        </div>
        <div>
          <h2 className="mkt-heading text-2xl font-bold text-slate-900">Fresh this month</h2>
          <p className="mt-1 text-sm text-slate-600">See the newest arrivals in the marketplace.</p>
          <Link href="/marketplace/new" className="btn-secondary mt-4 !px-4 !py-2 text-[13px]">
            See new arrivals
          </Link>
        </div>
      </section>

      <Shelf id="popular" title="Popular products" subtitle="What customers are buying and downloading most." href="/marketplace/popular" products={data.popular} wishIds={wishIds} ownedIds={ownedIds} />
      <Shelf id="new-arrivals" title="New arrivals" subtitle="Recently published products, fresh in the store." href="/marketplace/new" products={data.newArrivals} wishIds={wishIds} ownedIds={ownedIds} />
      <Shelf id="best-sellers" title="Best sellers" subtitle="Proven products with a track record." href="/marketplace/popular" products={data.bestsellers} wishIds={wishIds} ownedIds={ownedIds} />
      <Shelf id="free" title="Free downloads" subtitle="Zero-cost resources you can download right now." href="/marketplace/free" products={data.free} wishIds={wishIds} ownedIds={ownedIds} />
      <Shelf id="bundles" title="Product bundles" subtitle="Buy several products together and save." href="/marketplace/bundles" products={data.bundles} wishIds={wishIds} ownedIds={ownedIds} />
      <Shelf id="recommended" title="Recommended for you" subtitle="Top-rated products worth a closer look." href="/marketplace/all?sort=rating" products={data.recommended} wishIds={wishIds} ownedIds={ownedIds} />
      <Shelf id="recently-added" title="Recently added" subtitle="The latest products added to the catalog." href="/marketplace/all?sort=newest" products={data.newArrivals} wishIds={wishIds} ownedIds={ownedIds} />
    </div>
  );
}
