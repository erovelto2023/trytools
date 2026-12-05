import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import type { PostSummary } from "@/lib/blog";

const gradients = [
  "from-indigo-500 via-violet-500 to-fuchsia-500",
  "from-sky-500 via-blue-500 to-indigo-500",
  "from-emerald-400 via-teal-500 to-cyan-500",
  "from-amber-400 via-orange-500 to-rose-500",
  "from-rose-400 via-pink-500 to-purple-500",
];

function gradientFor(slug: string) {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) hash = (hash + slug.charCodeAt(i)) % gradients.length;
  return gradients[hash];
}

export default function PostCard({ post, large = false }: { post: PostSummary; large?: boolean }) {
  const date = new Date(post.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5"
    >
      <div className={`relative ${large ? "h-56" : "h-40"} overflow-hidden bg-slate-100`}>
        {post.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImage}
            alt={post.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className={`h-full w-full bg-linear-to-br ${gradientFor(post.slug)} opacity-90`}>
            <div className="grid h-full w-full place-items-center">
              <span className="text-4xl font-semibold text-white/25">
                {post.title.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
          {post.tags[0] && (
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-brand-700">{post.tags[0]}</span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" /> {date}
          </span>
        </div>

        <h3 className={`mt-3 font-semibold tracking-tight text-slate-900 ${large ? "text-xl" : "text-[15px]"}`}>
          {post.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-slate-500">{post.excerpt}</p>

        <span className="mt-auto flex items-center gap-1 pt-4 text-[12px] font-semibold text-brand-600">
          Read article
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
