import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock, PenLine, Search, Share2, Tag } from "lucide-react";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import BlogSubscribe from "@/components/BlogSubscribe";
import FloatingAd from "@/components/FloatingAd";
import { ToolIcon } from "@/components/ToolIcon";
import { getAllLivePosts, queryPublishedPosts } from "@/lib/blog";
import { collectTags, normalizeTag, type PostAccessFilter } from "@/lib/blog-query";
import { popularTools, tools, type Tool } from "@/lib/tools";
import { getFloatingAffiliates } from "@/lib/affiliates";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 9;

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

type BlogParams = { page?: string; q?: string; tag?: string; access?: string };

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<BlogParams>;
}): Promise<Metadata> {
  const { page = "", q = "" } = await searchParams;
  const hidden = Number.parseInt(page || "1", 10) > 1 || Boolean(q.trim());
  return {
    title: "Blog — guides, tips and tool notes",
    description:
      "Practical guides on text formatting, image optimisation, developer workflows and getting more done with browser tools.",
    alternates: { canonical: "/blog" },
    robots: hidden ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      siteName: "TryTools",
      url: `${siteUrl}/blog`,
      title: "TryTools Blog — guides, tips and tool notes",
      description:
        "Practical guides on text formatting, image optimisation, developer workflows and getting more done with browser tools.",
      images: ["/og.jpg"],
    },
    twitter: {
      card: "summary_large_image",
      title: "TryTools Blog — guides, tips and tool notes",
      description:
        "Practical guides on text formatting, image optimisation, developer workflows and getting more done with browser tools.",
      images: ["/og.jpg"],
    },
  };
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<BlogParams> }) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const tagSlug = normalizeTag(params.tag ?? "");
  const access: PostAccessFilter =
    params.access === "members" ? "members" : params.access === "free" ? "free" : "all";
  const requestedPage = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const [result, allPosts, affiliates] = await Promise.all([
    queryPublishedPosts({ q, tag: tagSlug, access, page: requestedPage, pageSize: PAGE_SIZE }),
    getAllLivePosts(),
    getFloatingAffiliates("blog"),
  ]);
  const tags = collectTags(allPosts).slice(0, 12);
  const filtering = Boolean(q || tagSlug || access !== "all");
  const page = result.page;
  const pageCount = result.pageCount;

  const queryWords = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matchedTools: Tool[] = q
    ? tools
        .filter((tool) => {
          if (tool.status === "retired") return false;
          const haystack =
            `${tool.name} ${tool.description} ${tool.keywords.join(" ")}`.toLowerCase();
          return queryWords.every((word) => haystack.includes(word));
        })
        .slice(0, 4)
    : [];
  const suggestedTools = matchedTools.length > 0 ? matchedTools : popularTools().slice(0, 4);

  const suggestions = [
    ...allPosts.slice(0, 60).map((post) => ({ key: `post-${post.slug}`, value: post.title })),
    ...tags.map((tag) => ({ key: `tag-${tag.slug}`, value: tag.tag })),
  ];

  function listHref(next: { page?: number; access?: PostAccessFilter }) {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (tagSlug) search.set("tag", tagSlug);
    const nextAccess = next.access ?? access;
    if (nextAccess !== "all") search.set("access", nextAccess);
    if (next.page && next.page > 1) search.set("page", String(next.page));
    const query = search.toString();
    return query ? `/blog?${query}` : "/blog";
  }

  const listJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "TryTools Blog",
    url: `${siteUrl}/blog`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: result.posts.map((post, index) => ({
        "@type": "ListItem",
        position: (page - 1) * PAGE_SIZE + index + 1,
        name: post.title,
        url: `${siteUrl}/blog/${post.slug}`,
      })),
    },
  };

  const accessOptions: { value: PostAccessFilter; label: string }[] = [
    { value: "all", label: "All posts" },
    { value: "free", label: "Free to read" },
    { value: "members", label: "Members only" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(listJsonLd).replace(/</g, "\\u003c") }}
      />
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
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/blog/network" className="btn-secondary">
            <Share2 className="h-4 w-4" aria-hidden="true" /> Topic map
          </Link>
          <Link href="/tools" className="btn-secondary">
            Browse tools <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {result.liveTotal === 0 ? (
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
          <div className="mt-8">
            <BlogSubscribe source="blog-index" />
          </div>

          <div className="mt-8 space-y-4">
            <form action="/blog" method="get" role="search" className="flex flex-wrap items-center gap-2">
              {tagSlug && <input type="hidden" name="tag" value={tagSlug} />}
              {access !== "all" && <input type="hidden" name="access" value={access} />}
              <label htmlFor="blog-search" className="sr-only">
                Search posts
              </label>
              <div className="relative min-w-0 flex-1 sm:max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="blog-search"
                  type="search"
                  name="q"
                  defaultValue={q}
                  list="blog-search-suggestions"
                  autoComplete="off"
                  placeholder="Search posts…"
                  className="field pl-9"
                />
                <datalist id="blog-search-suggestions">
                  {suggestions.map((item) => (
                    <option key={item.key} value={item.value} />
                  ))}
                </datalist>
              </div>
              <button type="submit" className="btn-secondary">
                Search
              </button>
              {filtering && (
                <Link href="/blog" className="text-[12px] font-medium text-slate-500 hover:text-brand-600">
                  Clear filters
                </Link>
              )}
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {accessOptions.map((option) => {
                const active = access === option.value;
                return (
                  <Link
                    key={option.value}
                    href={listHref({ access: option.value, page: 1 })}
                    aria-current={active ? "true" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700"
                    }`}
                  >
                    {option.value === "members" && <Lock className="h-3 w-3" aria-hidden="true" />}
                    {option.label}
                    {option.value === "members" && result.membersTotal > 0 && ` (${result.membersTotal})`}
                  </Link>
                );
              })}
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" /> Popular tags:
                </span>
                {tags.map((tag) => (
                  <Link
                    key={tag.slug}
                    href={`/blog/tag/${tag.slug}`}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-brand-700 ring-1 ring-brand-100 ring-inset transition hover:bg-brand-50"
                  >
                    {tag.tag}
                    <span className="text-brand-400">{tag.count}</span>
                  </Link>
                ))}
                <Link
                  href="/blog/network"
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-brand-700"
                >
                  <Share2 className="h-3 w-3" aria-hidden="true" /> Explore the topic map
                </Link>
              </div>
            )}
          </div>

          <p className="mt-6 text-sm text-slate-500" aria-live="polite">
            {result.total} {result.total === 1 ? "post" : "posts"}
            {q ? ` for “${q}”` : ""}
            {access === "members" ? " · Members only" : ""}
            {access === "free" ? " · Free to read" : ""}
            {pageCount > 1 && ` · page ${page} of ${pageCount}`}
          </p>

          {result.posts.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12">
              <div className="text-center">
                <h2 className="text-base font-semibold text-slate-900">No posts match your search</h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">
                  Try another word, clear the filters, or use one of the tools below.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Link href="/blog" className="btn-secondary">
                    Clear filters
                  </Link>
                  <Link href="/blog/network" className="btn-secondary">
                    <Share2 className="h-4 w-4" aria-hidden="true" /> Topic map
                  </Link>
                </div>
              </div>

              {suggestedTools.length > 0 && (
                <div className="mx-auto mt-8 max-w-3xl">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    {matchedTools.length > 0 ? "Tools that may help" : "Popular tools"}
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {suggestedTools.map((tool) => (
                      <Link
                        key={tool.slug}
                        href={`/tools/${tool.slug}`}
                        className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-sm"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                          <ToolIcon name={tool.icon} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13.5px] font-semibold text-slate-900 group-hover:text-brand-700">
                            {tool.name}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block text-[12px] leading-5 text-slate-500">
                            {tool.description}
                          </span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {result.posts.map((post, index) => (
                  <PostCard key={post.id} post={post} large={page === 1 && index === 0 && !filtering} />
                ))}
              </div>

              <Pagination
                page={page}
                pageCount={pageCount}
                hrefFor={(target) => listHref({ page: target })}
                label="Blog pages"
              />
            </>
          )}
        </>
      )}

      <FloatingAd affiliates={affiliates} />
    </div>
  );
}
