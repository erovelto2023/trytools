"use client";

import { useState } from "react";
import { Loader2, Mail } from "lucide-react";

/** Sends the published post to the email list when an email tool is set. */
export default function SendPostEmail({
  postId,
  postTitle,
  emailedAt,
}: {
  postId: string;
  postTitle: string;
  emailedAt?: string;
}) {
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [lastSent, setLastSent] = useState(emailedAt ?? "");

  async function send() {
    if (sending) return;
    if (!window.confirm(`Send “${postTitle}” to the email list?`)) return;

    setSending(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(`/api/admin/posts/${postId}/email`, { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        sent?: number;
        emailedAt?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not send the email.");
        return;
      }

      setMessage(`Sent to ${data.sent ?? 0} ${(data.sent ?? 0) === 1 ? "reader" : "readers"}.`);
      if (data.emailedAt) setLastSent(data.emailedAt);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const sentDate = lastSent
    ? new Date(lastSent).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";

  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={send}
        disabled={sending}
        className="btn-secondary !px-3 !py-1.5 text-[11px]"
        title="Send this post to the email list"
      >
        {sending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {sending ? "Sending…" : "Email subscribers"}
      </button>
      {message && <p className="mt-1 text-[10.5px] text-emerald-700">{message}</p>}
      {error && (
        <p className="mt-1 text-[10.5px] leading-4 text-rose-700" role="alert">
          {error}
        </p>
      )}
      {sentDate && !message && (
        <p className="mt-1 text-[10.5px] text-slate-400">Last sent {sentDate}</p>
      )}
    </div>
  );
}
