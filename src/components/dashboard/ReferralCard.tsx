"use client";

import { useState } from "react";
import { Check, Copy, Users } from "lucide-react";

/** The invite link, the number of friends who joined, and the days it gave. */
export default function ReferralCard({
  link,
  count,
  days,
  max,
}: {
  link: string;
  count: number;
  days: number;
  max: number;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copy failed. Select the link and copy it by hand.");
    }
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
            Your invite link
          </p>

          {link ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                readOnly
                value={link}
                aria-label="Your invite link"
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[12px] text-slate-700 outline-none"
              />
              <button type="button" onClick={() => void copy()} className="btn-secondary h-9 px-3 text-xs">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          ) : (
            <p className="mt-1.5 text-sm text-slate-500">
              Your link is not ready. Reload the page.
            </p>
          )}

          <p className="mt-2 text-[11px] leading-4 text-slate-400">
            A friend who joins with this link gives you both {days} days of Pro. The first {max}{" "}
            friends of one account add days.
          </p>
          {error && <p className="mt-1 text-[11px] text-rose-600">{error}</p>}
        </div>

        <div className="grid w-full grid-cols-2 gap-3 sm:w-auto">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center sm:min-w-[110px]">
            <p className="flex items-center justify-center gap-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              <Users className="h-3 w-3" aria-hidden="true" /> Joined
            </p>
            <p className="mt-0.5 text-xl font-semibold text-slate-900">{count}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center sm:min-w-[110px]">
            <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
              Days earned
            </p>
            <p className="mt-0.5 text-xl font-semibold text-slate-900">{count * days}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
