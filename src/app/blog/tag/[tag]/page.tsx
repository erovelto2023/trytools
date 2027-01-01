import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import BlogSubscribe from "@/components/BlogSubscribe";
import { getAllLivePosts, queryPublishedPosts } from "@/lib/blog";
import { collectTags, normalizeTag } from "@/lib/blog-query";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 9;

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

async function tagLabel(slug: string): Promise<string> {
  const posts = await getAllLivePosts();
  const match = posts.flatMap((post) => post.tags).find((tag) => normalizeTag(tag) === slug);
  return match ?? slug;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { tag } = await params;
  const { page = "" } = await searchParams;
  const slug = normalizeTag(tag);
  const posts = await getAllLivePosts();
  const match = posts.flatMap((post) => post.tags).find((item) => normalizeTag(item) === slug);
  const label = match ?? slug;
  return {
    title: `Posts tagged “${label}”`,
    description: `TryTools blog posts about ${label}. Guides, tips and tool notes.`,
    alternates: { canonical: `/blog/tag/${slug}` },
    robots:
      !match || Number.parseInt(page || "1", 10) > 1
        ? { index: false, follow: true }
        : undefined,
  };
}

export default async function BlogTagPage({
  params,
  searchParams,
}: {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { tag } = await params;
  const { page: pageParam = "" } = await searchParams;
  const slug = normalizeTag(tag);
  const requestedPage = Math.max(1, Number.parseInt(pageParam || "1", 10) || 1);

  const [result, allPosts] = await Promise.all([
    queryPublishedPosts({ tag: slug, page: requestedPage, pageSize: PAGE_SIZE }),
    getAllLivePosts(),
  ]);

  const label = await tagLabel(slug);
  const tags = collectTags(allPosts).slice(0, 16);
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${siteUrl}/blog` },
      {
        "@type": "ListItem",
        position: 3,
        name: `Posts tagged “${label}”`,
        item: `${siteUrl}/blog/tag/${slug}`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }}
      />
      <Link
        href="/blog"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All articles
      </Link>

      <div className="mt-5 max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Tag</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Posts tagged “{label}”
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          {result.total} {result.total === 1 ? "post" : "posts"} on this topic.
        </p>
      </div>

      {tags.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="font-medium text-slate-500">Tags:</span>
          {tags.map((entry) => {
            const active = entry.slug === slug;
            return (
              <Link
                key={entry.slug}
                href={`/blog/tag/${entry.slug}`}
                aria-current={active ? "true" : undefined}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition ${
                  active
                    ? "bg-slate-900 text-white ring-slate-900"
                    : "bg-white text-brand-700 ring-brand-100 hover:bg-brand-50"
                }`}
              >
                {entry.tag}
              </Link>
            );
          })}
        </div>
      )}

      {result.posts.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-900">No posts with this tag yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">
            Look around the blog for another topic.
          </p>
          <Link href="/blog" className="btn-secondary mt-5">
            Back to the blog
          </Link>
        </div>
      ) : (
        <>
          {result.membersTotal > 0 && (
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {result.membersTotal} members-only {result.membersTotal === 1 ? "post" : "posts"} on the blog
            </p>
          )}

          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>

          <Pagination
            page={result.page}
            pageCount={result.pageCount}
            hrefFor={(target) =>
              target === 1 ? `/blog/tag/${slug}` : `/blog/tag/${slug}?page=${target}`
            }
            label="Tag pages"
          />
        </>
      )}

      <div className="mt-10">
        <BlogSubscribe source={`tag:${slug}`} />
      </div>
    </div>
  );
}
