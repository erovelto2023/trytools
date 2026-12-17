"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MessageSquare, Send } from "lucide-react";

type CommentItem = {
  id: string;
  name: string;
  body: string;
  createdAt: string;
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Reader comments for a post. New comments wait for admin approval. */
export default function Comments({
  postSlug,
  signedIn,
}: {
  postSlug: string;
  signedIn: boolean;
}) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`/api/blog/comments?slug=${encodeURIComponent(postSlug)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { comments?: CommentItem[] } | null) => {
        if (!alive) return;
        setComments(Array.isArray(data?.comments) ? data!.comments : []);
      })
      .catch(() => {
        if (alive) setComments([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [postSlug]);

  async function submit() {
    const text = body.trim();
    if (text.length < 2) {
      setError("Write a comment first.");
      return;
    }
    setSending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/blog/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postSlug, body: text }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not send your comment. Please try again.");
        return;
      }
      setBody("");
      setMessage(data.message ?? "Your comment is waiting for approval.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="post-comments" className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2
        id="post-comments"
        className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900"
      >
        <MessageSquare className="h-4 w-4 text-brand-500" aria-hidden="true" /> Comments
        {comments.length > 0 && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            {comments.length}
          </span>
        )}
      </h2>

      {loading ? (
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Loading comments…
        </p>
      ) : comments.length === 0 ? (
        <p className="mt-3 text-[13px] text-slate-500">No comments yet.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              <span
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-[12px] font-semibold text-brand-700"
              >
                {comment.name.charAt(0).toUpperCase() || "R"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-[13px] font-semibold text-slate-900">{comment.name}</span>
                  <span className="text-[11px] text-slate-400">{formatDate(comment.createdAt)}</span>
                </div>
                <p className="mt-1 text-[13px] leading-6 whitespace-pre-line text-slate-600">
                  {comment.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 border-t border-slate-100 pt-4">
        {signedIn ? (
          <div>
            <label htmlFor="post-comment-body" className="label">
              Add a comment
            </label>
            <textarea
              id="post-comment-body"
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                setError("");
              }}
              rows={3}
              maxLength={2000}
              placeholder="Share a tip or ask a question…"
              className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-6 text-slate-800 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
            />
            {error && (
              <p role="alert" className="mt-2 text-[12px] text-rose-600">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-700">
                {message}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                Comments appear after a quick check.
              </p>
              <button type="button" onClick={submit} disabled={sending} className="btn-primary !px-4 !py-2 text-[13px]">
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {sending ? "Sending…" : "Post comment"}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-slate-500">
            <Link
              href={`/login?next=${encodeURIComponent(`/blog/${postSlug}`)}`}
              className="font-medium text-brand-600 hover:underline"
            >
              Sign in to join the conversation.
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
