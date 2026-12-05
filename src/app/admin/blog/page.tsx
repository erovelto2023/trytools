import Link from "next/link";
import { Eye, PenLine, Plus } from "lucide-react";
import DeletePostButton from "@/components/admin/DeletePostButton";
import { safeDb } from "@/lib/mongodb";
import { Post } from "@/lib/models";
import { serializePost } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export default async function AdminBlogPage() {
  const posts = await safeDb(async () => {
    const docs = await Post.find().sort({ updatedAt: -1 }).lean();
    return docs.map(serializePost);
  }, []);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Blog posts</h1>
          <p className="mt-1 text-sm text-slate-500">
            {posts.length} {posts.length === 1 ? "post" : "posts"} · write, edit and publish.
          </p>
        </div>
        <Link href="/admin/blog/new" className="btn-primary">
          <Plus className="h-4 w-4" /> New post
        </Link>
      </div>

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
          <div className="hidden grid-cols-[1fr_110px_90px_80px_130px] gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase sm:grid">
            <span>Title</span>
            <span>Status</span>
            <span>Views</span>
            <span>Updated</span>
            <span className="text-right">Actions</span>
          </div>

          <ul className="divide-y divide-slate-100">
            {posts.map((post) => (
              <li
                key={post.id}
                className="grid grid-cols-1 gap-2 px-4 py-3.5 transition hover:bg-slate-50/60 sm:grid-cols-[1fr_110px_90px_80px_130px] sm:items-center sm:gap-3"
              >
                <div className="min-w-0">
                  <Link
                    href={`/admin/blog/${post.id}`}
                    className="block truncate text-[13px] font-medium text-slate-900 hover:text-brand-600"
                  >
                    {post.title}
                  </Link>
                  <p className="truncate text-[11px] text-slate-400">/blog/{post.slug}</p>
                </div>

                <div>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      post.published
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {post.published ? "Published" : "Draft"}
                  </span>
                </div>

                <div className="flex items-center gap-1 text-[12px] text-slate-500">
                  <Eye className="h-3 w-3" /> {post.views}
                </div>

                <div className="text-[11px] text-slate-400">
                  {new Date(post.updatedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </div>

                <div className="flex items-center gap-1 sm:justify-end">
                  <Link
                    href={`/admin/blog/${post.id}`}
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Edit
                  </Link>
                  <DeletePostButton id={post.id} title={post.title} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
