import Link from "next/link";
import { catalogUrl, type CatalogFilters } from "@/lib/marketplace/core";

/** Server-safe pagination links that keep the active filters. */
export default function Pagination({ basePath, filters, page, pageCount }: { basePath: string; filters: CatalogFilters; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(pageCount, page + 2);
  for (let n = start; n <= end; n += 1) pages.push(n);
  const linkClass = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50";
  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 && (
        <Link href={catalogUrl(basePath, { ...filters, page: page - 1 })} className={linkClass} rel="prev">
          ← Previous
        </Link>
      )}
      {start > 1 && (
        <>
          <Link href={catalogUrl(basePath, { ...filters, page: 1 })} className={linkClass}>
            1
          </Link>
          {start > 2 && <span className="px-1 text-slate-400">…</span>}
        </>
      )}
      {pages.map((n) => (
        <Link
          key={n}
          href={catalogUrl(basePath, { ...filters, page: n })}
          aria-current={n === page ? "page" : undefined}
          className={n === page ? "tt-grad-btn inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-[13px] font-semibold" : linkClass}
        >
          {n}
        </Link>
      ))}
      {end < pageCount && (
        <>
          {end < pageCount - 1 && <span className="px-1 text-slate-400">…</span>}
          <Link href={catalogUrl(basePath, { ...filters, page: pageCount })} className={linkClass}>
            {pageCount}
          </Link>
        </>
      )}
      {page < pageCount && (
        <Link href={catalogUrl(basePath, { ...filters, page: page + 1 })} className={linkClass} rel="next">
          Next →
        </Link>
      )}
    </nav>
  );
}
