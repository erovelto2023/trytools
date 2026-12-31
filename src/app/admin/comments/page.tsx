import Link from "next/link";
import { ArrowLeft, MessageSquare } from "lucide-react";
import CommentActions from "@/components/admin/CommentActions";
import { listAdminComments } from "@/lib/comments";
import { getChallenge } from "@/lib/community";

export const dynamic = "force-dynamic";

export const metadata = { title: "Comments" };

/** Where a comment lives: a blog post, a tool page or a weekly challenge thread. */
function commentTarget(postSlug: string): { href: string; label: string } {
  if (postSlug.startsWith("tool:")) {
    const slug = postSlug.slice(5);
    return { href: `/tools/${slug}`, label: `/tools/${slug}` };
  }
  if (postSlug.startsWith("community:")) {
    const challengeId = postSlug.slice(10).split(":")[0];
    const challenge = getChallenge(challengeId);
    return {
      href: `/community#challenge-${challengeId}`,
      label: `/community · ${challenge?.name ?? "Weekly challenge"}`,
    };
  }
  return { href: `/blog/${postSlug}`, label: `/blog/${postSlug}` };
}

const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-slate-100 text-slate-500",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Waiting",
  approved: "Approved",
  rejected: "Rejected",
};

export default async function AdminCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const status = FILTERS.some((filter) => filter.value === params.status && filter.value !== "all")
    ? params.status
    : undefined;
  const comments = await listAdminComments(status);
  const waiting = status ? 0 : comments.filter((comment) => comment.status === "pending").length;

  return (
    <div>
      <Link
        href="/admin/blog"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Blog posts
      </Link>

      <div className="mt-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Comments</h1>
        <p className="mt-1 text-sm text-slate-500">
          {comments.length} {comments.length === 1 ? "comment" : "comments"} shown
          {waiting > 0 && ` · ${waiting} waiting for approval`}.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1.5">
        {FILTERS.map((filter) => {
          const active = (status ?? "all") === filter.value;
          return (
            <Link
              key={filter.value}
              href={filter.value === "all" ? "/admin/comments" : `/admin/comments?status=${filter.value}`}
              aria-current={active ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700"
              }`}
            >
              {filter.label}
            </Link>
          );
        })}
      </div>

      {comments.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">No comments here yet</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Reader comments on blog posts, tips on tools and tips on weekly challenges show up
            here for review.
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {comments.map((comment) => {
            const target = commentTarget(comment.postSlug);
            return (
            <li key={comment.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900">
                    {comment.name}
                    <span className="ml-2 text-[11px] font-normal text-slate-400">
                      {comment.email}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    On{" "}
                    <Link
                      href={target.href}
                      className="font-medium text-brand-600 hover:underline"
                    >
                      {target.label}
                    </Link>{" "}
                    · {new Date(comment.createdAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    STATUS_STYLES[comment.status] ?? "bg-slate-100 text-slate-500"
                  }`}
                >
                  {STATUS_LABELS[comment.status] ?? comment.status}
                </span>
              </div>
              <p className="mt-3 text-[13px] leading-6 whitespace-pre-line text-slate-700">
                {comment.body}
              </p>
              <div className="mt-3 border-t border-slate-100 pt-3">
                <CommentActions id={comment.id} status={comment.status} />
              </div>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
