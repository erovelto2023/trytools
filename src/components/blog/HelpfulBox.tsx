"use client";

import { useEffect, useState } from "react";
import { Loader2, ThumbsDown, ThumbsUp } from "lucide-react";

const keyFor = (slug: string) => `tt-helpful:${slug}`;

/** "Was this helpful?" buttons. One answer per reader. */
export default function HelpfulBox({
  slug,
  initialYes,
  initialNo,
}: {
  slug: string;
  initialYes: number;
  initialNo: number;
}) {
  const [yes, setYes] = useState(initialYes);
  const [no, setNo] = useState(initialNo);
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

  async function send(helpful: boolean) {
    if (sending || voted) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/blog/helpful", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, helpful }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        counts?: { yes: number; no: number };
      };
      if (!response.ok || !data.counts) {
        setError(data.error ?? "Could not save your answer. Please try again.");
        return;
      }
      setYes(data.counts.yes);
      setNo(data.counts.no);
      setVoted(true);
      try {
        window.localStorage.setItem(keyFor(slug), "1");
      } catch {
        // The answer is saved on the server.
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Was this helpful?"
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[14px] font-semibold tracking-tight text-slate-900">Was this helpful?</p>
          <p className="mt-0.5 text-[12px] text-slate-500">
            {voted
              ? `Thanks for your answer. ${yes} found this helpful.`
              : "Your answer helps us improve our guides."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => send(true)}
            disabled={sending || voted}
            aria-pressed={voted ? undefined : undefined}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[12px] font-medium text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-default disabled:opacity-60"
          >
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />}
            Yes {yes > 0 && `· ${yes}`}
          </button>
          <button
            type="button"
            onClick={() => send(false)}
            disabled={sending || voted}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[12px] font-medium text-slate-700 transition hover:border-rose-300 hover:text-rose-700 disabled:cursor-default disabled:opacity-60"
          >
            <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
            No {no > 0 && `· ${no}`}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[12px] text-rose-700">
          {error}
        </p>
      )}
    </section>
  );
}
