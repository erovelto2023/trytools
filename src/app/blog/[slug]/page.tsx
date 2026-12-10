import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye } from "lucide-react";
import AffiliateCard from "@/components/AffiliateCard";
import AdvertisementCard from "@/components/AdvertisementCard";
import PostCard from "@/components/PostCard";
import { getInlineAffiliate, getPostBySlug, getPublishedPosts, registerPostView } from "@/lib/blog";
import { getInlineAdvertisement } from "@/lib/ads";
import { readingTime, renderMarkdown } from "@/lib/markdown";
import { popularTools } from "@/lib/tools";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Post not found" };

  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      images: post.coverImage ? [post.coverImage] : undefined,
      publishedTime: post.createdAt,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  await registerPostView(slug);

  const [affiliate, advertisement, allPosts] = await Promise.all([
    getInlineAffiliate(post.affiliateId),
    getInlineAdvertisement(),
    getPublishedPosts(4),
  ]);

  const html = renderMarkdown(post.content);
  const related = allPosts.filter((item) => item.slug !== post.slug).slice(0, 3);
  const date = new Date(post.createdAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <article>
      <header className="border-b border-slate-100 bg-slate-50/60">
        <div className="mx-auto max-w-3xl px-5 py-10 sm:px-6">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600">
            <ArrowLeft className="h-3.5 w-3.5" /> All articles
          </Link>

          <div className="mt-5 flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-brand-700 ring-1 ring-brand-100 ring-inset">
                {tag}
              </span>
            ))}
          </div>

          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-[40px] sm:leading-[1.15]">
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="mt-3 text-[16px] leading-7 text-slate-600">{post.excerpt}</p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
            <span className="font-medium text-slate-700">{post.author}</span>
            <span>{date}</span>
            <span>{readingTime(post.content)}</span>
            <span className="flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" /> {post.views.toLocaleString()} views
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-6">
        {post.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImage}
            alt={post.title}
            className="mb-8 w-full rounded-2xl border border-slate-200 object-cover"
          />
        )}

        <div className="article" dangerouslySetInnerHTML={{ __html: html }} />

        {advertisement && <AdvertisementCard advertisement={advertisement} />}
        {affiliate && <AffiliateCard affiliate={affiliate} />}

        <div className="mt-12 rounded-2xl bg-slate-900 p-6">
          <h2 className="text-lg font-semibold text-white">Try it for yourself</h2>
          <p className="mt-1 text-[13px] leading-6 text-slate-300">
            Every tool runs in your browser. Free tools need no sign-up; paid tools come with a
            membership. No uploads.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {popularTools().slice(0, 3).map((tool) => (
              <Link
                key={tool.slug}
                href={`/tools/${tool.slug}`}
                className="rounded-lg bg-white/10 px-3 py-2 text-[12px] font-medium text-white transition hover:bg-white/20"
              >
                {tool.name}
              </Link>
            ))}
            <Link
              href="/tools"
              className="flex items-center gap-1 rounded-lg bg-white px-3 py-2 text-[12px] font-semibold text-slate-900 transition hover:bg-slate-100"
            >
              All tools <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-6">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">Keep reading</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {related.map((item) => (
              <PostCard key={item.id} post={item} />
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
