import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PostSummary } from "@/lib/blog";

/** Links to the newer and older post next to this one. */
export default function AdjacentPosts({
  prev,
  next,
}: {
  prev: PostSummary | null;
  next: PostSummary | null;
}) {
  if (!prev && !next) return null;

  return (
    <nav aria-label="More posts" className="mx-auto grid max-w-6xl gap-4 px-5 pt-10 sm:grid-cols-2 sm:px-6 print:hidden">
      {prev ? (
        <Link
          href={`/blog/${prev.slug}`}
          className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-200 hover:shadow-sm"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Previous post
          </span>
          <span className="mt-2 block text-[15px] font-semibold tracking-tight text-slate-900 group-hover:text-brand-700">
            {prev.title}
          </span>
          <span className="mt-1 line-clamp-2 block text-[12.5px] leading-5 text-slate-500">
            {prev.excerpt}
          </span>
        </Link>
      ) : (
        <span aria-hidden="true" className="hidden sm:block" />
      )}
      {next && (
        <Link
          href={`/blog/${next.slug}`}
          className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-200 hover:shadow-sm sm:text-right"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase sm:justify-end">
            Next post <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="mt-2 block text-[15px] font-semibold tracking-tight text-slate-900 group-hover:text-brand-700">
            {next.title}
          </span>
          <span className="mt-1 line-clamp-2 block text-[12.5px] leading-5 text-slate-500">
            {next.excerpt}
          </span>
        </Link>
      )}
    </nav>
  );
}
