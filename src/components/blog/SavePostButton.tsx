"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, Check, Loader2 } from "lucide-react";

/** Saves a post to the reader's list, or asks a guest to sign in. */
export default function SavePostButton({
  postSlug,
  signedIn,
  initialSaved,
}: {
  postSlug: string;
  signedIn: boolean;
  initialSaved: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!signedIn) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/blog/${postSlug}`)}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 transition hover:border-brand-200 hover:text-brand-700"
      >
        <Bookmark className="h-3.5 w-3.5" aria-hidden="true" /> Sign in to save
      </Link>
    );
  }

  async function toggle() {
    if (saving) return;
    const next = !saved;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/blog/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: postSlug, saved: next }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save the post. Please try again.");
        return;
      }
      setSaved(next);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={saving}
        aria-pressed={saved}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition disabled:opacity-60 ${
          saved
            ? "border-brand-300 bg-brand-50 text-brand-700"
            : "border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700"
        }`}
      >
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : saved ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {saving ? "Saving…" : saved ? "Saved" : "Save for later"}
      </button>
      {error && (
        <span role="alert" className="text-[11px] text-rose-600">
          {error}
        </span>
      )}
    </span>
  );
}
