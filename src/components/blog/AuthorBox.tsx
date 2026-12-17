import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { authorSlug } from "@/lib/blog-query";

/** Short author card with a link to every post by this author. */
export default function AuthorBox({ author, bio }: { author: string; bio?: string }) {
  const name = author.trim() || "TryTools Team";
  const slug = authorSlug(name);
  const about =
    (bio ?? "").trim() || "Writes guides, tips and tool notes for TryTools.";
  const initial = name.charAt(0).toUpperCase();

  return (
    <section
      aria-label="About the author"
      className="mt-10 flex flex-wrap items-start gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 print:hidden"
    >
      <span
        aria-hidden="true"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-100 text-base font-semibold text-brand-700"
      >
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Written by</p>
        <p className="mt-1 text-[14px] font-semibold tracking-tight text-slate-900">{name}</p>
        <p className="mt-1 text-[12.5px] leading-6 text-slate-600">{about}</p>
        {slug && (
          <Link
            href={`/blog/author/${slug}`}
            className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline"
          >
            More posts by {name} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  );
}
