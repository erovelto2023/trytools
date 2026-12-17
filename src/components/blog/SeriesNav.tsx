import Link from "next/link";
import { Layers } from "lucide-react";

export type SeriesPart = { slug: string; title: string; order: number };

/** Shows the parts of a series in order, with the current part marked. */
export default function SeriesNav({
  series,
  current,
  others,
}: {
  series: string;
  current: SeriesPart;
  others: SeriesPart[];
}) {
  if (!series.trim()) return null;

  const parts = [...others.filter((part) => part.slug !== current.slug), current].sort((a, b) => {
    const ao = a.order > 0 ? a.order : 9999;
    const bo = b.order > 0 ? b.order : 9999;
    return ao - bo || a.title.localeCompare(b.title);
  });
  const index = parts.findIndex((part) => part.slug === current.slug);
  const partNumber = current.order > 0 ? current.order : index + 1;
  const total = Math.max(parts.length, partNumber);

  return (
    <nav
      aria-label={`Series: ${series}`}
      className="mb-8 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 print:hidden"
    >
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
        <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Series
      </p>
      <p className="mt-1.5 text-[14px] font-semibold tracking-tight text-slate-900">{series}</p>
      <p className="mt-0.5 text-[11.5px] text-slate-500">
        Part {partNumber} of {total}
      </p>
      <ol className="mt-3 space-y-1.5 text-[13px] leading-6">
        {parts.map((part, i) => {
          const number = part.order > 0 ? part.order : i + 1;
          const isCurrent = part.slug === current.slug;
          return (
            <li key={part.slug} className="flex gap-2">
              <span className={`w-4 shrink-0 ${isCurrent ? "font-semibold text-brand-600" : "text-slate-400"}`}>
                {number}.
              </span>
              {isCurrent ? (
                <span className="font-medium text-slate-900" aria-current="page">
                  {part.title}
                </span>
              ) : (
                <Link
                  href={`/blog/${part.slug}`}
                  className="text-slate-600 hover:text-brand-600 hover:underline"
                >
                  {part.title}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
