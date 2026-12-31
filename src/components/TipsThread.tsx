"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lightbulb, Loader2, MessageSquare, Send } from "lucide-react";

type TipItem = {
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

/**
 * Approved tips for one page (a tool or a weekly challenge) and a form for new ones.
 * A new tip waits for admin approval.
 */
export default function TipsThread({
  variant,
  id,
  heading,
  intro,
  emptyText,
  placeholder,
  signInHref,
  loadUrl,
  postUrl,
  postBody,
  signedIn,
}: {
  /** "card" is its own section; "inline" sits at the end of a card. */
  variant: "card" | "inline";
  /** Used for the heading id and the text area id. */
  id: string;
  heading: string;
  intro?: string;
  emptyText: string;
  placeholder: string;
  signInHref: string;
  loadUrl: string;
  postUrl: string;
  postBody: Record<string, unknown>;
  signedIn: boolean;
}) {
  const [tips, setTips] = useState<TipItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(loadUrl)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { comments?: TipItem[] } | null) => {
        if (alive) setTips(data?.comments ?? []);
      })
      .catch(() => {
        if (alive) setTips([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [loadUrl]);

  async function submit() {
    const text = body.trim();
    if (text.length < 2) {
      setError("Write a tip first.");
      return;
    }
    setSending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...postBody, body: text }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not send your tip. Please try again.");
        return;
      }
      setBody("");
      setMessage(data.message ?? "Your tip is waiting for approval.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const card = variant === "card";
  const Wrapper = card ? "section" : "div";
  const Heading = card ? "h2" : "h3";
  const Icon = card ? Lightbulb : MessageSquare;
  const fieldId = `${id}-body`;

  return (
    <Wrapper
      aria-labelledby={card ? id : undefined}
      className={
        card
          ? "mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 print:hidden"
          : "mt-5 border-t border-slate-100 pt-4"
      }
    >
      <Heading
        id={card ? id : undefined}
        className={`flex items-center gap-2 font-semibold tracking-tight text-slate-900 ${
          card ? "text-base" : "text-sm"
        }`}
      >
        <Icon className="h-4 w-4 text-brand-500" aria-hidden="true" /> {heading}
        {tips.length > 0 && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
            {tips.length}
          </span>
        )}
      </Heading>
      {intro && <p className="mt-1 text-[12px] text-slate-500">{intro}</p>}

      {loading ? (
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Loading tips…
        </p>
      ) : tips.length === 0 ? (
        <p className="mt-3 text-[13px] text-slate-500">{emptyText}</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {tips.map((tip) => (
            <li key={tip.id} className="flex gap-3">
              <span
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-[12px] font-semibold text-brand-700"
              >
                {tip.name.charAt(0).toUpperCase() || "M"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-[13px] font-semibold text-slate-900">{tip.name}</span>
                  <span className="text-[11px] text-slate-400">{formatDate(tip.createdAt)}</span>
                </div>
                <p className="mt-1 text-[13px] leading-6 whitespace-pre-line text-slate-600">
                  {tip.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 border-t border-slate-100 pt-4">
        {signedIn ? (
          <div>
            <label htmlFor={fieldId} className="label">
              Share a tip
            </label>
            <textarea
              id={fieldId}
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                setError("");
              }}
              rows={3}
              maxLength={2000}
              placeholder={placeholder}
              className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-6 text-slate-800 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
            />
            {error && (
              <p role="alert" className="mt-2 text-[12px] text-rose-600">
                {error}
              </p>
            )}
            {message && (
              <p
                role="status"
                className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-700"
              >
                {message}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">Tips appear after a quick check.</p>
              <button
                type="button"
                onClick={submit}
                disabled={sending}
                className="btn-primary !px-4 !py-2 text-[13px]"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {sending ? "Sending…" : "Post tip"}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-slate-500">
            <Link href={signInHref} className="font-medium text-brand-600 hover:underline">
              Sign in to share a tip.
            </Link>
          </p>
        )}
      </div>
    </Wrapper>
  );
}
