import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Share2 } from "lucide-react";
import NetworkMap from "@/components/blog/NetworkMap";
import { getNetworkPosts } from "@/lib/blog";
import { buildNetworkEdges, networkNeighbors, type NetworkNode } from "@/lib/blog-network";
import { normalizeTag } from "@/lib/blog-query";

export const dynamic = "force-dynamic";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Blog topic map",
  description:
    "See how TryTools blog posts connect. Jump between guides on tools, images, PDF, habits and more.",
  alternates: { canonical: "/blog/network" },
};

/** A public hub that shows how the blog posts link to each other. */
export default async function BlogNetworkPage() {
  const posts = await getNetworkPosts();
  const nodes: NetworkNode[] = posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    tags: post.tags,
    toolSlugs: post.toolSlugs,
    series: post.series,
    connectedSlugs: post.connectedSlugs,
    createdAt: post.createdAt,
  }));
  const edges = buildNetworkEdges(nodes);
  const bySlug = new Map(posts.map((post) => [post.slug, post]));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "TryTools blog topic map",
    url: `${siteUrl}/blog/network`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: posts.map((post, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: post.title,
        url: `${siteUrl}/blog/${post.slug}`,
      })),
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Link
        href="/blog"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All articles
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-brand-600 uppercase">
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Blog network
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Blog topic map
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-slate-600">
            Follow the lines between posts. Strong lines are links the editors made by hand. Thin
            lines are posts that share a series, a tool or a tag.
          </p>
        </div>
        <Link href="/tools" className="btn-secondary">
          Browse tools <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {posts.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-900">The map is empty for now</h2>
          <p className="mt-1.5 text-sm text-slate-500">Publish posts to see them linked here.</p>
          <Link href="/blog" className="btn-secondary mt-5">
            Back to the blog
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-8">
            <NetworkMap
              nodes={posts.map((post) => ({ slug: post.slug, title: post.title }))}
              edges={edges}
            />
          </div>

          <div className="mt-10 space-y-4">
            {posts.map((post) => {
              const neighbors = networkNeighbors(post.slug, nodes);
              const connected = neighbors.filter((item) => item.kinds.includes("connected"));
              const related = neighbors.filter((item) => !item.kinds.includes("connected")).slice(0, 4);
              return (
                <article
                  key={post.slug}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 max-w-2xl">
                      <div className="flex flex-wrap gap-1.5">
                        {post.membersOnly && (
                          <span className="rounded-full bg-slate-900 px-2.5 py-1 text-[10.5px] font-semibold text-white">
                            Members only
                          </span>
                        )}
                        {post.series && (
                          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10.5px] font-semibold text-brand-700 ring-1 ring-brand-100 ring-inset">
                            {post.series}
                            {post.seriesOrder > 0 ? ` · Part ${post.seriesOrder}` : ""}
                          </span>
                        )}
                        {post.tags.slice(0, 3).map((tag) => (
                          <Link
                            key={tag}
                            href={`/blog/tag/${normalizeTag(tag)}`}
                            className="rounded-full bg-white px-2.5 py-1 text-[10.5px] font-medium text-brand-700 ring-1 ring-brand-100 ring-inset hover:bg-brand-50"
                          >
                            {tag}
                          </Link>
                        ))}
                      </div>
                      <h2 className="mt-2 text-lg font-semibold tracking-tight text-slate-900">
                        <Link href={`/blog/${post.slug}`} className="hover:text-brand-700">
                          {post.title}
                        </Link>
                      </h2>
                      {post.excerpt && (
                        <p className="mt-1 text-[13px] leading-6 text-slate-600">{post.excerpt}</p>
                      )}
                      <Link
                        href={`/blog/${post.slug}`}
                        className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600 hover:underline"
                      >
                        Read post <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="w-full max-w-xs space-y-3 text-[12px] lg:w-64">
                      {connected.length > 0 && (
                        <div>
                          <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                            Connected posts
                          </p>
                          <ul className="mt-1.5 space-y-1">
                            {connected.map((item) => (
                              <li key={item.slug}>
                                <Link
                                  href={`/blog/${item.slug}`}
                                  className="font-medium text-brand-700 hover:underline"
                                >
                                  {bySlug.get(item.slug)?.title ?? item.slug}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {related.length > 0 && (
                        <div>
                          <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                            Related posts
                          </p>
                          <ul className="mt-1.5 space-y-1">
                            {related.map((item) => (
                              <li key={item.slug}>
                                <Link
                                  href={`/blog/${item.slug}`}
                                  className="text-slate-600 hover:text-brand-700 hover:underline"
                                >
                                  {bySlug.get(item.slug)?.title ?? item.slug}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {connected.length === 0 && related.length === 0 && (
                        <p className="text-slate-400">No links to other posts yet.</p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50/60 px-5 py-4 text-center text-[12.5px] text-slate-600">
            Want a path to a tool?{" "}
            <Link href="/tools" className="font-semibold text-brand-600 hover:underline">
              Browse all TryTools tools
            </Link>
            .
          </div>
        </>
      )}
    </div>
  );
}
