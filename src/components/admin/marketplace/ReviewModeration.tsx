"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, EyeOff, Loader2, MessageSquare, Trash2, X } from "lucide-react";
import { postJson } from "@/lib/marketplace/client";
import { formatShortDate } from "@/lib/marketplace/core";
import type { AdminReview } from "@/lib/marketplace/types";

const FILTERS = [
  { id: "", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "hidden", label: "Hidden" },
  { id: "rejected", label: "Rejected" },
];

export default function ReviewModeration({ initial }: { initial: AdminReview[] }) {
  const [reviews, setReviews] = useState<AdminReview[]>(initial);
  const [filter, setFilter] = useState("");
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const shown = filter ? reviews.filter((review) => review.status === filter) : reviews;
  const pending = reviews.filter((review) => review.status === "pending").length;

  async function act(id: string, action: string, response?: string) {
    if (action === "delete" && !window.confirm("Delete this review permanently?")) return;
    setBusy(`${id}:${action}`);
    setError("");
    setNotice("");
    const res = await postJson<{ reviews?: AdminReview[] }>("/api/admin/marketplace/reviews", { id, action, response });
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not update the review.");
      return;
    }
    if (Array.isArray(res.data.reviews)) setReviews(res.data.reviews);
    const labels: Record<string, string> = { approve: "Review approved and published.", hide: "Review hidden.", reject: "Review rejected.", pending: "Review moved back to pending.", respond: "Response saved.", delete: "Review deleted." };
    setNotice(labels[action] || "Review updated.");
  }

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900">Reviews</h1>
      <p className="mt-0.5 text-[13px] text-slate-500">Only verified purchasers can submit reviews. Approve them to publish; ratings are recalculated from approved reviews only.</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {FILTERS.map((entry) => (
          <button
            key={entry.id || "all"}
            type="button"
            onClick={() => setFilter(entry.id)}
            aria-pressed={filter === entry.id}
            className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${filter === entry.id ? "tt-grad-btn" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            {entry.label}
            {entry.id === "pending" && pending > 0 ? ` (${pending})` : ""}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-500">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-500">{notice}</p>}

      {shown.length === 0 ? (
        <div className="mkt-card mt-4 p-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
            <MessageSquare className="h-5 w-5" />
          </span>
          <h2 className="mkt-heading mt-3 text-lg font-semibold text-slate-900">No reviews here</h2>
          <p className="mt-1 text-sm text-slate-500">{filter === "pending" ? "Nothing is waiting for moderation." : "Reviews from verified buyers will appear here."}</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {shown.map((review) => (
            <article key={review.id} className="mkt-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] text-slate-500">
                    For{" "}
                    <Link href={`/marketplace/product/${review.productSlug}`} className="font-semibold text-brand-600 hover:underline">
                      {review.productTitle}
                    </Link>{" "}
                    · {formatShortDate(review.createdAt)}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="text-amber-400" aria-label={`${review.rating} out of 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                    <span className="text-[13px] font-semibold text-slate-900">{review.name}</span>
                    <span className="text-[11px] text-slate-500">{review.email}</span>
                    {review.verifiedPurchase && <span className="mkt-chip !border-emerald-400/30 !bg-emerald-400/10 !text-emerald-400">Verified buyer</span>}
                  </div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${review.status === "approved" ? "bg-emerald-400/15 text-emerald-500" : review.status === "pending" ? "bg-amber-400/15 text-amber-500" : "bg-slate-400/15 text-slate-500"}`}>
                  {review.status}
                </span>
              </div>

              {review.title && <h2 className="mkt-heading mt-2.5 text-[15px] font-semibold text-slate-900">{review.title}</h2>}
              <p className="mt-1 text-[13.5px] leading-6 whitespace-pre-line text-slate-600">{review.body}</p>
              {review.images.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {review.images.map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src} src={src} alt="Review attachment" className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
                  ))}
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => void act(review.id, "approve")} disabled={busy !== "" || review.status === "approved"} className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[12px] font-semibold text-white hover:brightness-110 disabled:opacity-40">
                  {busy === `${review.id}:approve` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Approve
                </button>
                <button type="button" onClick={() => void act(review.id, "hide")} disabled={busy !== "" || review.status === "hidden"} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                  <EyeOff className="h-3.5 w-3.5" /> Hide
                </button>
                <button type="button" onClick={() => void act(review.id, "reject")} disabled={busy !== "" || review.status === "rejected"} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                  <X className="h-3.5 w-3.5" /> Reject
                </button>
                <button type="button" onClick={() => void act(review.id, "pending")} disabled={busy !== "" || review.status === "pending"} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
                  Move to pending
                </button>
                <button type="button" onClick={() => void act(review.id, "delete")} disabled={busy !== ""} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-rose-500 hover:bg-rose-400/10 disabled:opacity-40">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>

              <div className="mt-3 border-t border-slate-200/60 pt-3">
                <label htmlFor={`resp-${review.id}`} className="label">Store response (shown publicly under the review)</label>
                <textarea
                  id={`resp-${review.id}`}
                  value={responses[review.id] ?? review.adminResponse}
                  onChange={(event) => setResponses((current) => ({ ...current, [review.id]: event.target.value }))}
                  rows={2}
                  maxLength={2000}
                  placeholder="Thank the buyer or answer a question…"
                  className="field text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => void act(review.id, "respond", responses[review.id] ?? review.adminResponse)}
                  disabled={busy !== ""}
                  className="btn-secondary mt-2 !px-3.5 !py-1.5 text-[12px]"
                >
                  {busy === `${review.id}:respond` && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save response
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
