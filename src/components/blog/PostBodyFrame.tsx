import type { ReactNode } from "react";
import TableOfContents from "@/components/TableOfContents";
import type { PostLayout } from "@/lib/blog-query";
import type { Heading } from "@/lib/markdown";

export type GuideMeta = {
  author: string;
  date: string;
  readingTime: string;
};

/** Sets the body width and, for the Guide layout, the sticky contents sidebar. */
export default function PostBodyFrame({
  layout,
  headings,
  guideMeta,
  promo,
  children,
}: {
  layout: PostLayout;
  headings: Heading[];
  guideMeta?: GuideMeta;
  promo?: ReactNode;
  children: ReactNode;
}) {
  const toc = headings.length >= 3 ? <TableOfContents headings={headings} /> : null;

  if (layout === "advertorial") {
    return (
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-6">
        {toc && <div className="mb-8 max-w-3xl">{toc}</div>}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
          <div className="min-w-0 max-w-3xl">{children}</div>
          {promo && (
            <>
              <aside className="hidden lg:block">
                <div className="sticky top-24">{promo}</div>
              </aside>
              <div className="lg:hidden">{promo}</div>
            </>
          )}
        </div>
      </div>
    );
  }

  const wide = layout !== "brief" && headings.length >= 3;

  if (layout === "guide" || wide) {
    return (
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            {toc ??
              (guideMeta && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    About this guide
                  </p>
                  <dl className="mt-3 space-y-2 text-[12.5px] text-slate-600">
                    <div>
                      <dt className="text-[11px] text-slate-400">Written by</dt>
                      <dd className="font-medium text-slate-800">{guideMeta.author}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-400">Published</dt>
                      <dd>{guideMeta.date}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-400">Read time</dt>
                      <dd>{guideMeta.readingTime}</dd>
                    </div>
                  </dl>
                </div>
              ))}
          </div>
        </aside>
        <div className="min-w-0 max-w-3xl">
          {toc && <div className="mb-8 lg:hidden">{toc}</div>}
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mx-auto px-5 py-10 sm:px-6 ${layout === "brief" ? "max-w-2xl" : "max-w-3xl"}`}
    >
      {toc && <div className="mb-8">{toc}</div>}
      {children}
    </div>
  );
}
