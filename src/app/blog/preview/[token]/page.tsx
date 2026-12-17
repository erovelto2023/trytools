import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import PostHeader from "@/components/blog/PostHeader";
import PostBodyFrame from "@/components/blog/PostBodyFrame";
import AdvertorialPromo from "@/components/blog/AdvertorialPromo";
import PostVideo from "@/components/blog/PostVideo";
import EngagementWidget from "@/components/blog/EngagementWidget";
import KeyPoints from "@/components/blog/KeyPoints";
import FaqSection from "@/components/blog/FaqSection";
import { stripQuizAnswers } from "@/lib/engagement";
import { getPostByPreviewToken } from "@/lib/blog";
import { clampPostLayout, POST_LAYOUTS } from "@/lib/blog-query";
import { extractHeadings, readingTime, renderMarkdown } from "@/lib/markdown";
import { getTool, type Tool } from "@/lib/tools";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Post preview",
  robots: { index: false, follow: false },
};

/** A private link for admins to check a post before it goes live. */
export default async function PostPreviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const post = await getPostByPreviewToken(token);
  if (!post) notFound();

  const html = renderMarkdown(post.content);
  const headings = extractHeadings(post.content);
  const layout = clampPostLayout(post.layout);
  const layoutName = POST_LAYOUTS.find((item) => item.id === layout)?.label ?? "Classic";
  const publicEngagements = stripQuizAnswers(post.engagements);
  const promoTools = post.toolSlugs
    .map((toolSlug) => getTool(toolSlug))
    .filter((tool): tool is Tool => tool !== undefined && tool.status !== "retired")
    .slice(0, 4)
    .map((tool) => ({ slug: tool.slug, name: tool.name, description: tool.description }));
  const date = new Date(post.createdAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const updatedDate = new Date(post.updatedAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <>
      <div className="mx-auto max-w-6xl px-5 pt-6 sm:px-6">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] leading-5 text-amber-900">
          <p className="flex items-center gap-1.5 font-semibold">
            <Eye className="h-4 w-4" aria-hidden="true" /> Private preview · {layoutName} layout
          </p>
          <p className="mt-1">
            This is how the post will look. It is not listed on the blog and search engines skip
            this page. Do not share this link in public.
            {post.membersOnly &&
              " Members-only post: readers see only the free preview until they sign in with the right plan."}
          </p>
        </div>
      </div>

      <PostHeader
        post={post}
        layout={layout}
        date={date}
        updatedDate={updatedDate}
        backHref="/admin/blog"
        backLabel="Back to admin"
      />

      <PostBodyFrame
        layout={layout}
        headings={headings}
        guideMeta={{ author: post.author, date, readingTime: readingTime(post.content) }}
        promo={layout === "advertorial" ? <AdvertorialPromo tools={promoTools} /> : undefined}
      >
        {post.videoUrl && (
          <div className="mb-8">
            <PostVideo url={post.videoUrl} title={post.title} />
          </div>
        )}
        <KeyPoints points={post.keyPoints} />
        <div className="article" dangerouslySetInnerHTML={{ __html: html }} />
        <FaqSection faqs={post.faqs} />
        {publicEngagements.length > 0 && (
          <EngagementWidget postSlug={post.slug} engagements={publicEngagements} preview />
        )}
      </PostBodyFrame>

      <div className="mx-auto max-w-3xl px-5 pb-12 sm:px-6">
        <Link
          href="/admin/blog"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to admin
        </Link>
      </div>
    </>
  );
}
