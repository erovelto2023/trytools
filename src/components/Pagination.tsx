import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Page numbers with gaps, e.g. 1 … 4 5 6 … 20. */
function pageItems(page: number, pageCount: number): (number | "gap")[] {
  const numbers = new Set<number>([1, pageCount]);
  for (let n = page - 1; n <= page + 1; n += 1) {
    if (n >= 1 && n <= pageCount) numbers.add(n);
  }

  const sorted = [...numbers].sort((a, b) => a - b);
  const items: (number | "gap")[] = [];

  sorted.forEach((n, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && n - previous > 1) items.push("gap");
    items.push(n);
  });

  return items;
}

const base =
  "inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-full border px-3 text-[12.5px] font-medium transition";

export default function Pagination({
  page,
  pageCount,
  hrefFor,
  label = "Pages",
}: {
  page: number;
  pageCount: number;
  /** Builds the link for a page number. */
  hrefFor: (page: number) => string;
  label?: string;
}) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label={label} className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link
          href={hrefFor(page - 1)}
          rel="prev"
          className={`${base} border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900`}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </Link>
      ) : (
        <span aria-disabled="true" className={`${base} border-slate-200 bg-white text-slate-300`}>
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </span>
      )}

      {pageItems(page, pageCount).map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-[12.5px] text-slate-400">
            …
          </span>
        ) : item === page ? (
          <span
            key={item}
            aria-current="page"
            className={`${base} border-brand-600 bg-brand-600 text-white`}
          >
            {item}
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            aria-label={`Page ${item}`}
            className={`${base} border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900`}
          >
            {item}
          </Link>
        )
      )}

      {page < pageCount ? (
        <Link
          href={hrefFor(page + 1)}
          rel="next"
          className={`${base} border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900`}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true" className={`${base} border-slate-200 bg-white text-slate-300`}>
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
