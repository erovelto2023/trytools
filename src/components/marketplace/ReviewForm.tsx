"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, Star } from "lucide-react";
import { postJson } from "@/lib/marketplace/client";

export type ReviewEligibilityView = {
  eligible: boolean;
  reason: "ok" | "signin" | "not_purchased" | "already";
  message: string;
};

export default function ReviewForm({ productId, productTitle, eligibility }: { productId: string; productTitle: string; eligibility: ReviewEligibilityView }) {
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  if (done) {
    return <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-[13px] text-emerald-500">{done}</div>;
  }

  if (!eligibility.eligible) {
    return (
      <div className="rounded-xl border border-slate-200/70 bg-slate-50/60 px-4 py-3 text-[13px] text-slate-600">
        {eligibility.message}
        {eligibility.reason === "signin" && (
          <>
            {" "}
            <Link href={`/login?next=${encodeURIComponent(`/marketplace/product/${productId}`)}`} className="font-medium text-brand-600 underline">
              Sign in
            </Link>
          </>
        )}
      </div>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (body.trim().length < 10) {
      setError("Write at least 10 characters about the product.");
      return;
    }
    setBusy(true);
    const res = await postJson<{ message?: string }>("/api/marketplace/reviews", { productId, rating, title, body });
    setBusy(false);
    if (!res.ok) {
      setError(res.data.error || "Could not submit your review.");
      return;
    }
    setDone(res.data.message || "Thank you. Your review was sent for approval.");
  }

  return (
    <form onSubmit={submit} className="mkt-card space-y-3 p-5">
      <h3 className="mkt-heading text-base font-semibold text-slate-900">Review {productTitle}</h3>
      <p className="text-[12px] text-slate-500">You bought this product, so your review gets a verified buyer badge after approval.</p>
      <fieldset>
        <legend className="label">Your rating</legend>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              aria-pressed={rating === n}
              className="rounded-md p-0.5 transition hover:scale-110"
            >
              <Star className={`h-6 w-6 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="review-title" className="label">
          Review title
        </label>
        <input id="review-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Short summary" className="field" />
      </div>
      <div>
        <label htmlFor="review-body" className="label">
          Your review
        </label>
        <textarea id="review-body" value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} rows={4} required placeholder="What did you like? Who would it help?" className="field" />
      </div>
      {error && <p className="text-[12px] text-rose-500">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Submit review
      </button>
    </form>
  );
}
