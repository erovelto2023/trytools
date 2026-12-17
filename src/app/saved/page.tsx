import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bookmark } from "lucide-react";
import PostCard from "@/components/PostCard";
import { getCurrentUserRecord } from "@/lib/auth";
import { getLivePostsBySlugs } from "@/lib/blog";
import { getSavedPostSlugs } from "@/lib/blog-saved";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Saved posts" };

export default async function SavedPostsPage() {
  const user = await getCurrentUserRecord();
  if (!user) redirect("/login?next=/saved");

  const slugs = await getSavedPostSlugs(user.id);
  const posts = await getLivePostsBySlugs(slugs);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Dashboard
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Reading list</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Saved posts</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {posts.length} {posts.length === 1 ? "post" : "posts"} saved for later.
          </p>
        </div>
        <Link href="/blog" className="btn-secondary">
          Browse the blog
        </Link>
      </div>

      {posts.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">Nothing saved yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">
            Press “Save for later” on any post. It will wait for you here.
          </p>
          <Link href="/blog" className="btn-primary mt-5">
            Find a post to read
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
          <p className="mt-6 text-[11px] leading-5 text-slate-400">
            Posts that were removed or are no longer public do not show here.
          </p>
        </>
      )}
    </div>
  );
}
