"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, LogIn } from "lucide-react";

type Kind = "video" | "channel";

export default function SaveButton({
  kind,
  youtubeId,
  title,
  subtitle,
  thumbnail,
  initialSaved,
  signedIn,
  next,
}: {
  kind: Kind;
  youtubeId: string;
  title: string;
  subtitle?: string;
  thumbnail?: string;
  initialSaved: boolean;
  signedIn: boolean;
  next: string;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!signedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn-secondary">
        <LogIn className="h-4 w-4" aria-hidden="true" />
        Sign in to save
      </Link>
    );
  }

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      const response = saved
        ? await fetch(`/api/reel-signal/saves?kind=${kind}&id=${encodeURIComponent(youtubeId)}`, {
            method: "DELETE",
          })
        : await fetch("/api/reel-signal/saves", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind, youtubeId, title, subtitle, thumbnail }),
          });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Could not save this item.");
      }

      setSaved(!saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this item.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={saved}
        className={saved ? "btn-primary" : "btn-secondary"}
      >
        {saved ? (
          <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Bookmark className="h-4 w-4" aria-hidden="true" />
        )}
        {busy ? "Saving…" : saved ? "Saved" : "Save"}
      </button>
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </span>
  );
}
