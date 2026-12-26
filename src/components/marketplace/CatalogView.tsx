import Link from "next/link";
import { ChevronRight, SearchX, TrendingUp } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { catalogUrl, parseCatalogFilters, type CatalogFilters } from "@/lib/marketplace/core";
import { getOwnedProductIds, getWishlistIds } from "@/lib/marketplace/commerce";
import { listCategoryViews, listPublicProducts, popularSearches, recordSearch } from "@/lib/marketplace/data";
import type { CategoryView, PublicProduct } from "@/lib/marketplace/types";
import FilterForm from "./FilterForm";
import Pagination from "./Pagination";
import ProductCard from "./ProductCard";

export type CatalogViewProps = {
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
  heading: string;
  intro?: string;
  preset?: Partial<CatalogFilters>;
  lockedCategory?: { slug: string; name: string; description?: string; children?: { name: string; slug: string }[] };
  showFlag?: boolean;
  crumbs?: { label: string; href?: string }[];
};

/** Shared catalog browser used by /all, /search, /category/[slug], /new, /popular, /free and /bundles. */
export default async function CatalogView({ basePath, searchParams, heading, intro, preset, lockedCategory, showFlag = true, crumbs }: CatalogViewProps) {
  const parsed = parseCatalogFilters(searchParams);
  const filters: CatalogFilters = { ...parsed };
  if (preset) {
    if (preset.flag) filters.flag = preset.flag;
    if (preset.type) filters.type = preset.type;
    if (preset.price) filters.price = preset.price;
    if (preset.feature) filters.feature = preset.feature;
    if (preset.sort && !searchParams.sort) filters.sort = preset.sort;
  }
  if (lockedCategory) filters.category = lockedCategory.slug;

  const data = await listPublicProducts(filters);
  if (filters.q && filters.page === 1) void recordSearch(filters.q, data.total).catch(() => {});

  const user = await getCurrentUser();
  const [wishlistIds, ownedIds, tree, popular] = await Promise.all([
    getWishlistIds(),
    user ? getOwnedProductIds(user.id, user.email) : Promise.resolve<string[]>([]),
    listCategoryViews(),
    popularSearches(8),
  ]);

  let suggestions: PublicProduct[] = [];
  if (data.total === 0) {
    const fallback = await listPublicProducts(
      { q: "", category: "", type: "", price: "", rating: "", vendor: "", feature: "", flag: "", sort: "popular", page: 1 },
      { limit: 4 }
    );
    suggestions = fallback.items;
  }

  const hasActiveFilters = Boolean(filters.q || filters.category || filters.type || filters.price || filters.rating || filters.vendor || filters.feature || (showFlag && filters.flag));

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      {crumbs && crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-[12px] text-slate-500">
          <Link href="/marketplace" className="hover:text-slate-900">
            Marketplace
          </Link>
          {crumbs.map((crumb) => (
            <span key={crumb.label} className="flex items-center gap-1">
              <ChevronRight className="h-3 w-3" />
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-slate-900">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-slate-700">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      <header className="mb-6">
        <h1 className="mkt-heading text-3xl font-bold text-slate-900 sm:text-4xl">{lockedCategory ? lockedCategory.name : heading}</h1>
        {(lockedCategory?.description || intro) && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">{lockedCategory?.description || intro}</p>}
        {lockedCategory?.children && lockedCategory.children.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {lockedCategory.children.map((child) => (
              <Link key={child.slug} href={`/marketplace/category/${child.slug}`} className="chip hover:border-slate-300">
                {child.name}
              </Link>
            ))}
          </div>
        )}
      </header>

      <FilterForm
        basePath={basePath}
        filters={filters}
        tree={tree}
        vendors={data.vendors}
        locked={{ category: Boolean(lockedCategory), type: Boolean(preset?.type), price: Boolean(preset?.price), flag: Boolean(preset?.flag) || !showFlag }}
        showFlag={showFlag && !preset?.flag}
        searchPlaceholder={lockedCategory ? `Search in ${lockedCategory.name}…` : "Search products, tags, creators…"}
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-slate-500" role="status">
          {data.total} {data.total === 1 ? "product" : "products"}
          {filters.q ? (
            <>
              {" "}
              for <span className="font-semibold text-slate-800">“{filters.q}”</span>
            </>
          ) : null}
          {data.fuzzy ? " · no exact matches, showing close matches" : ""}
        </p>
        {hasActiveFilters && (
          <Link href={basePath} className="text-[12px] font-medium text-brand-600 hover:underline">
            Clear all filters
          </Link>
        )}
      </div>

      {data.fuzzy && (
        <p className="mt-3 rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-2.5 text-[13px] text-amber-500">
          We could not find an exact match for “{filters.q}”. These products match closely — check the spelling or try a shorter word.
        </p>
      )}

      {data.items.length > 0 ? (
        <>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.items.map((product) => (
              <ProductCard key={product.id} product={product} wishlisted={wishlistIds.includes(product.id)} owned={ownedIds.includes(product.id)} />
            ))}
          </div>
          <Pagination basePath={basePath} filters={filters} page={data.page} pageCount={data.pageCount} />
        </>
      ) : (
        <div className="mt-6">
          <div className="mkt-card p-8 text-center sm:p-10">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
              <SearchX className="h-5 w-5" />
            </span>
            <h2 className="mkt-heading mt-3 text-xl font-semibold text-slate-900">No products found</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {filters.q ? `Nothing matched “${filters.q}” with these filters.` : "Nothing matches these filters yet."} Try fewer filters or another keyword.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link href={basePath} className="btn-primary !px-4 !py-2 text-[13px]">
                Reset filters
              </Link>
              <Link href="/marketplace/all" className="btn-secondary !px-4 !py-2 text-[13px]">
                Browse all products
              </Link>
            </div>
            {popular.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <span className="flex items-center gap-1 text-[12px] text-slate-500">
                  <TrendingUp className="h-3.5 w-3.5" /> Popular searches:
                </span>
                {popular.map((entry) => (
                  <Link key={entry.query} href={`/marketplace/search?q=${encodeURIComponent(entry.query)}`} className="chip hover:border-slate-300">
                    {entry.query}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {suggestions.length > 0 && (
            <section className="mt-8">
              <h2 className="mkt-heading mb-4 text-xl font-semibold text-slate-900">You might like these</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {suggestions.map((product) => (
                  <ProductCard key={product.id} product={product} wishlisted={wishlistIds.includes(product.id)} owned={ownedIds.includes(product.id)} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {data.items.length > 0 && popular.length > 0 && (
        <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-slate-200/60 pt-5">
          <span className="flex items-center gap-1.5 text-[12px] text-slate-500">
            <TrendingUp className="h-3.5 w-3.5" /> Popular searches:
          </span>
          {popular.map((entry) => (
            <Link key={entry.query} href={`/marketplace/search?q=${encodeURIComponent(entry.query)}`} className="chip hover:border-slate-300">
              {entry.query}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function catalogTreeChildren(cat: CategoryView | undefined): { name: string; slug: string }[] {
  return (cat?.children ?? []).map((child) => ({ name: child.name, slug: child.slug }));
}

void catalogUrl;
