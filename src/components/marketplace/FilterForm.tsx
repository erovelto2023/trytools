"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import {
  FEATURE_FILTERS,
  PRICE_RANGES,
  PRODUCT_TYPES,
  SORT_OPTIONS,
  catalogUrl,
  type CatalogFilters,
} from "@/lib/marketplace/core";
import type { CategoryView } from "@/lib/marketplace/types";

function flatten(tree: CategoryView[], depth = 0): { slug: string; name: string; depth: number }[] {
  const out: { slug: string; name: string; depth: number }[] = [];
  for (const node of tree) {
    out.push({ slug: node.slug, name: node.name, depth });
    out.push(...flatten(node.children, depth + 1));
  }
  return out;
}

export default function FilterForm({
  basePath,
  filters,
  tree,
  vendors,
  locked = {},
  showFlag = true,
  showSort = true,
  searchPlaceholder = "Search products…",
}: {
  basePath: string;
  filters: CatalogFilters;
  tree: CategoryView[];
  vendors: string[];
  locked?: { category?: boolean; type?: boolean; price?: boolean; flag?: boolean };
  showFlag?: boolean;
  showSort?: boolean;
  searchPlaceholder?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(filters.q);
  const categories = flatten(tree);

  function go(next: Partial<CatalogFilters>) {
    router.push(catalogUrl(basePath, { ...filters, q, ...next, page: 1 }));
  }

  const selectClass = "field !py-2 text-[13px]";
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        go({});
      }}
      className="mkt-card p-4 sm:p-5"
      role="search"
      aria-label="Filter products"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="mkt-filter-q" className="label">
            Search
          </label>
          <div className="flex gap-2">
            <input
              id="mkt-filter-q"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder={searchPlaceholder}
              className="field !py-2 min-w-0 flex-1 text-[13px]"
            />
            <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]">
              Search
            </button>
          </div>
        </div>

        {showSort && (
          <div className="w-full sm:w-52">
            <label htmlFor="mkt-filter-sort" className="label">
              Sort by
            </label>
            <select
              id="mkt-filter-sort"
              value={filters.sort}
              onChange={(event) => go({ sort: event.target.value as CatalogFilters["sort"] })}
              className={selectClass}
            >
              {SORT_OPTIONS.filter((option) => option.id !== "relevance" || filters.q).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!locked.category && (
          <div>
            <label htmlFor="mkt-filter-category" className="label">
              Category
            </label>
            <select id="mkt-filter-category" value={filters.category} onChange={(event) => go({ category: event.target.value })} className={selectClass}>
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.depth > 0 ? `${"– ".repeat(cat.depth)}` : ""}
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {!locked.type && (
          <div>
            <label htmlFor="mkt-filter-type" className="label">
              Product type
            </label>
            <select id="mkt-filter-type" value={filters.type} onChange={(event) => go({ type: event.target.value })} className={selectClass}>
              <option value="">All types</option>
              {PRODUCT_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {!locked.price && (
          <div>
            <label htmlFor="mkt-filter-price" className="label">
              Price
            </label>
            <select id="mkt-filter-price" value={filters.price} onChange={(event) => go({ price: event.target.value })} className={selectClass}>
              <option value="">Any price</option>
              <option value="free">Free</option>
              {PRICE_RANGES.filter((range) => range.id !== "free").map((range) => (
                <option key={range.id} value={range.id}>
                  {range.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="mkt-filter-rating" className="label">
            Rating
          </label>
          <select id="mkt-filter-rating" value={filters.rating} onChange={(event) => go({ rating: event.target.value })} className={selectClass}>
            <option value="">Any rating</option>
            <option value="4">4 stars and up</option>
            <option value="3">3 stars and up</option>
            <option value="2">2 stars and up</option>
            <option value="1">1 star and up</option>
          </select>
        </div>
        {vendors.length > 0 && (
          <div>
            <label htmlFor="mkt-filter-vendor" className="label">
              Creator
            </label>
            <select id="mkt-filter-vendor" value={filters.vendor} onChange={(event) => go({ vendor: event.target.value })} className={selectClass}>
              <option value="">All creators</option>
              {vendors.map((vendor) => (
                <option key={vendor} value={vendor}>
                  {vendor}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="mkt-filter-feature" className="label">
            Features
          </label>
          <select id="mkt-filter-feature" value={filters.feature} onChange={(event) => go({ feature: event.target.value === "bundled" && !locked.type ? "bundled" : event.target.value })} className={selectClass}>
            <option value="">Any feature</option>
            {FEATURE_FILTERS.map((feature) => (
              <option key={feature.id} value={feature.id}>
                {feature.label}
              </option>
            ))}
          </select>
        </div>
        {showFlag && !locked.flag && (
          <div>
            <label htmlFor="mkt-filter-flag" className="label">
              Collection
            </label>
            <select id="mkt-filter-flag" value={filters.flag} onChange={(event) => go({ flag: event.target.value })} className={selectClass}>
              <option value="">Everything</option>
              <option value="new">New arrivals</option>
              <option value="bestseller">Best sellers</option>
              <option value="featured">Featured</option>
            </select>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-3">
        <p className="flex items-center gap-1.5 text-[12px] text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Filters apply to live products only.
        </p>
        <button
          type="button"
          onClick={() => {
            setQ("");
            router.push(basePath);
          }}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 hover:text-slate-900"
        >
          <X className="h-3.5 w-3.5" /> Reset filters
        </button>
      </div>
    </form>
  );
}
