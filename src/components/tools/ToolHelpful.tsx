"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, ThumbsUp } from "lucide-react";

const keyFor = (slug: string) => `tt-helpful:tool:${slug}`;

/** "Was this tool helpful?" button. One vote per reader, same voter as the blog. */
export default function ToolHelpful({ slug, initialCount }: { slug: string; initialCount: number }) {
  const [count, setCount] = useState(initialCount);
  const [voted, setVoted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      if (window.localStorage.getItem(keyFor(slug))) setVoted(true);
    } catch {
      // Storage can be off. The server still remembers this browser.
    }
  }, [slug]);

  async function send() {
    if (sending || voted) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/tools/helpful", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        counts?: { yes?: number };
      };
      if (!response.ok || typeof data.counts?.yes !== "number") {
        setError(data.error ?? "Could not save your vote. Please try again.");
        return;
      }
      setCount(data.counts.yes);
      setVoted(true);
      try {
        window.localStorage.setItem(keyFor(slug), "1");
      } catch {
        // The vote is saved on the server.
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs print:hidden">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold tracking-tight text-slate-900">
          Was this tool helpful?
        </p>
        <p className="mt-0.5 text-[12px] text-slate-500">
          {voted
            ? "Thanks for your vote."
            : count > 0
              ? `${count} ${count === 1 ? "person" : "people"} found this tool helpful.`
              : "Be the first to say this tool helped."}
        </p>
        {error && (
          <p role="alert" className="mt-1 text-[12px] text-rose-700">
            {error}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => void send()}
        disabled={sending || voted}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition disabled:cursor-default ${
          voted
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700 disabled:opacity-60"
        }`}
      >
        {sending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : voted ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        Helpful{count > 0 && ` · ${count}`}
      </button>
    </div>
  );
}
