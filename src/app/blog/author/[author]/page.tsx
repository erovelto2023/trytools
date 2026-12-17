import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Share2 } from "lucide-react";
import PostCard from "@/components/PostCard";
import { getAllLivePosts, getPostBySlug } from "@/lib/blog";
import { authorSlug, normalizeTag } from "@/lib/blog-query";

export const dynamic = "force-dynamic";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

type AuthorData = {
  slug: string;
  name: string;
  bio: string;
  posts: Awaited<ReturnType<typeof getAllLivePosts>>;
};

async function loadAuthor(authorParam: string): Promise<AuthorData | null> {
  const slug = normalizeTag(authorParam);
  if (!slug) return null;
  const allPosts = await getAllLivePosts();
  const posts = allPosts.filter((post) => authorSlug(post.author) === slug);
  if (posts.length === 0) return null;

  const name = posts[0].author || "TryTools Team";
  let bio = "";
  for (const post of posts.slice(0, 5)) {
    const detail = await getPostBySlug(post.slug);
    if (detail?.authorBio?.trim()) {
      bio = detail.authorBio.trim();
      break;
    }
  }

  return { slug, name, bio: bio || "Writes guides and tool notes for TryTools.", posts };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ author: string }>;
}): Promise<Metadata> {
  const { author } = await params;
  const data = await loadAuthor(author);
  if (!data) return { title: "Author not found" };

  return {
    title: `Posts by ${data.name}`,
    description: `${data.bio} ${data.posts.length} ${data.posts.length === 1 ? "post" : "posts"} on the TryTools blog.`,
    alternates: { canonical: `/blog/author/${data.slug}` },
  };
}

export default async function BlogAuthorPage({
  params,
}: {
  params: Promise<{ author: string }>;
}) {
  const { author } = await params;
  const data = await loadAuthor(author);
  if (!data) notFound();

  const { slug, name, bio, posts } = data;
  const profileUrl = `${siteUrl}/blog/author/${slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    description: bio,
    url: profileUrl,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All articles
        </Link>

        <header className="mt-6 flex flex-col gap-5 rounded-3xl border border-slate-200 bg-slate-50/60 p-6 sm:flex-row sm:items-center sm:p-8">
          <span
            aria-hidden="true"
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-brand-500 to-indigo-600 text-2xl font-semibold text-white shadow-sm"
          >
            {name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Author</p>
            <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-900">{name}</h1>
            <p className="mt-2 max-w-2xl text-[14.5px] leading-7 text-slate-600">{bio}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" /> {posts.length}{" "}
                {posts.length === 1 ? "post" : "posts"}
              </span>
              <Link
                href="/blog/network"
                className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-brand-700"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Explore the topic map
              </Link>
            </div>
          </div>
        </header>

        <h2 className="mt-10 text-lg font-semibold tracking-tight text-slate-900">Posts by {name}</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      </div>
    </>
  );
}
