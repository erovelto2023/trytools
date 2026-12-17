import Link from "next/link";
import { Eye, Lock, PenLine, Plus, Share2, Upload, Users } from "lucide-react";
import DeletePostButton from "@/components/admin/DeletePostButton";
import SendPostEmail from "@/components/admin/SendPostEmail";
import { safeDb } from "@/lib/mongodb";
import { Post } from "@/lib/models";
import { serializePost } from "@/lib/serialize";
import { getPostStats } from "@/lib/blog";
import { lockLabel } from "@/lib/blog-query";

export const dynamic = "force-dynamic";

const COLUMNS = "sm:grid-cols-[1fr_130px_130px_80px_70px_130px]";

export default async function AdminBlogPage() {
  const now = Date.now();
  const [posts, stats] = await Promise.all([
    safeDb(async () => {
      const docs = await Post.find().sort({ updatedAt: -1 }).lean();
      return docs.map(serializePost);
    }, []),
    getPostStats(30),
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Blog posts</h1>
          <p className="mt-1 text-sm text-slate-500">
            {posts.length} {posts.length === 1 ? "post" : "posts"} · write, edit and publish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/network" className="btn-secondary">
            <Share2 className="h-4 w-4" /> Blog network
          </Link>
          <Link href="/admin/subscribers" className="btn-secondary">
            <Users className="h-4 w-4" /> Email list
          </Link>
          <Link href="/admin/blog/import" className="btn-secondary">
            <Upload className="h-4 w-4" /> Import text files
          </Link>
          <Link href="/admin/blog/new" className="btn-primary">
            <Plus className="h-4 w-4" /> New post
          </Link>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Reads · 30 days
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.total.reads}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Signed-in reads
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.total.signedInReads}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Guest reads
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.total.guestReads}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Locked views
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.total.lockedViews}</p>
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-slate-400">
        A read counts when a reader can see the whole post. Admin views are not counted. Locked
        views are readers who stopped at a members-only card.
      </p>

      {posts.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
            <PenLine className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">No posts yet</h2>
          <p className="mt-1.5 text-sm text-slate-500">Start with a guide, a listicle or a changelog.</p>
          <Link href="/admin/blog/new" className="btn-primary mt-5">
            Write your first post
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div
            className={`hidden ${COLUMNS} gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase sm:grid`}
          >
            <span>Title</span>
            <span>Status</span>
            <span>Reads · 30 days</span>
            <span>Locked</span>
            <span>Views</span>
            <span className="text-right">Actions</span>
          </div>

          <ul className="divide-y divide-slate-100">
            {posts.map((post) => {
              const row = stats.bySlug[post.slug];
              const scheduled =
                post.published && post.scheduledAt && new Date(post.scheduledAt).getTime() > now;
              return (
                <li
                  key={post.id}
                  className={`grid grid-cols-1 gap-2 px-4 py-3.5 transition hover:bg-slate-50/60 ${COLUMNS} sm:items-center sm:gap-3`}
                >
                  <div className="min-w-0">
                    <Link
                      href={`/admin/blog/${post.id}`}
                      className="block truncate text-[13px] font-medium text-slate-900 hover:text-brand-600"
                    >
                      {post.title}
                    </Link>
                    <p className="truncate text-[11px] text-slate-400">/blog/{post.slug}</p>
                    {post.published && (
                      <div className="mt-1.5">
                        <SendPostEmail
                          postId={post.id}
                          postTitle={post.title}
                          emailedAt={post.lastEmailedAt || undefined}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1 sm:flex-col sm:items-start">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        !post.published
                          ? "bg-amber-50 text-amber-700"
                          : scheduled
                            ? "bg-sky-50 text-sky-700"
                            : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {!post.published
                        ? "Draft"
                        : scheduled
                          ? `Scheduled ${new Date(post.scheduledAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                          : "Published"}
                    </span>
                    {post.membersOnly && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <Lock className="h-2.5 w-2.5" aria-hidden="true" /> {lockLabel(post)}
                      </span>
                    )}
                  </div>

                  <div className="text-[12px] text-slate-600">
                    <span className="font-medium text-slate-900">{row?.reads ?? 0}</span> reads
                    <span className="block text-[10px] text-slate-400">
                      {row?.guestReads ?? 0} guest · {row?.signedInReads ?? 0} signed in
                    </span>
                  </div>

                  <div className="text-[12px] text-slate-600">
                    <span className="font-medium text-slate-900">{row?.lockedViews ?? 0}</span>
                  </div>

                  <div className="flex items-center gap-1 text-[12px] text-slate-500">
                    <Eye className="h-3 w-3" aria-hidden="true" /> {post.views.toLocaleString()}
                  </div>

                  <div className="flex items-center gap-1 sm:justify-end">
                    <Link
                      href={`/admin/blog/${post.id}/results`}
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                      title="Poll, rating, survey and quiz results"
                    >
                      Results
                    </Link>
                    <Link
                      href={`/admin/blog/${post.id}`}
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Edit
                    </Link>
                    <DeletePostButton id={post.id} title={post.title} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
