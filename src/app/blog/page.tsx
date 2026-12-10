import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PenLine } from "lucide-react";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import { pageCountFor, pageFromParam } from "@/lib/pagination";
import { countPublishedPosts, getPublishedPosts } from "@/lib/blog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { page = "" } = await searchParams;
  return {
    title: "Blog — guides, tips and tool notes",
    description:
      "Practical guides on text formatting, image optimisation, developer workflows and getting more done with browser tools.",
    alternates: { canonical: "/blog" },
    robots: page && page !== "1" ? { index: false, follow: true } : undefined,
  };
}

const PAGE_SIZE = 9;

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const total = await countPublishedPosts();
  const pageCount = pageCountFor(total, PAGE_SIZE);
  const page = pageFromParam(pageParam, pageCount);
  const posts = await getPublishedPosts(PAGE_SIZE, (page - 1) * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">The TryTools blog</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Notes from the workshop
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-slate-600">
            Short, useful reads about the tools we build, the workflows they fix and the small
            details that make work feel lighter.
          </p>
        </div>
        <Link href="/tools" className="btn-secondary">
          Browse tools <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {total === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
            <PenLine className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">The first post is on its way</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">
            {`Nothing published yet. Sign in as an admin and create your first post from the admin area.`}
          </p>
          <Link href="/admin/blog" className="btn-primary mt-5">
            Go to the editor
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-8 text-sm text-slate-500">
            {total} {total === 1 ? "post" : "posts"}
            {pageCount > 1 && ` · page ${page} of ${pageCount}`}
          </p>

          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, index) => (
              <PostCard key={post.id} post={post} large={page === 1 && index === 0} />
            ))}
          </div>

          <Pagination
            page={page}
            pageCount={pageCount}
            hrefFor={(target) => (target === 1 ? "/blog" : `/blog?page=${target}`)}
            label="Blog pages"
          />
        </>
      )}
    </div>
  );
}
