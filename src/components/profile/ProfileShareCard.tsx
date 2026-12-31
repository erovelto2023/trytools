"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Share2 } from "lucide-react";

/** The public profile link, a copy button and share links for the same page. */
export function ProfileShareLinks({
  url,
  title,
  text,
}: {
  url: string;
  title: string;
  text: string;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  async function copyLink() {
    if (!url) return;
    setError("");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copy failed. Select the address and copy it by hand.");
    }
  }

  async function systemShare() {
    if (!canShare) return;
    setError("");
    try {
      await navigator.share({ title, text, url });
    } catch {
      /* The visitor closed the share sheet. Nothing to do. */
    }
  }

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const encodedText = encodeURIComponent(text);
  const links = [
    {
      label: "Share on X",
      text: "X",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`,
    },
    {
      label: "Share on Facebook",
      text: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      label: "Share on LinkedIn",
      text: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      label: "Share by email",
      text: "Email",
      href: `mailto:?subject=${encodedTitle}&body=${encodedText}%0A%0A${encodedUrl}`,
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          readOnly
          value={url}
          aria-label="Your public profile link"
          onFocus={(event) => event.currentTarget.select()}
          className="min-w-0 flex-1 basis-56 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[12px] text-slate-700 outline-none"
        />
        <button
          type="button"
          onClick={() => void copyLink()}
          className="btn-secondary h-9 px-3 text-xs"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy link"}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={() => void systemShare()}
            className="btn-secondary h-9 px-3 text-xs"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share
        </span>
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            target={link.href.startsWith("mailto:") ? undefined : "_blank"}
            rel="noopener noreferrer"
            aria-label={link.label}
            className="chip transition hover:border-brand-200 hover:text-brand-700"
          >
            {link.text}
          </a>
        ))}
      </div>

      {error && <p className="mt-1.5 text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}

/** Dashboard card: the share link when the public profile is on, or how to turn it on. */
export default function ProfileShareCard({
  url,
  title,
  text,
  isPublic,
}: {
  url: string;
  title: string;
  text: string;
  isPublic: boolean;
}) {
  const shareable = Boolean(isPublic && url);

  return (
    <div className="card mt-3 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Share2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Share your record</p>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            {shareable
              ? "This link opens your public profile with your streak, badges, tools used and game results. Your email, phone and billing details never show there."
              : "Your public profile is off. Turn it on to get a link that shows your streak, badges, tools used and game results."}
          </p>
        </div>
      </div>

      {shareable ? (
        <div className="mt-3">
          <ProfileShareLinks url={url} title={title} text={text} />
          <p className="mt-2 text-[11px] leading-4 text-slate-400">
            Want to change what shows?{" "}
            <Link href="/profile#public-profile" className="font-medium text-brand-600 hover:underline">
              Edit your public profile
            </Link>
          </p>
        </div>
      ) : (
        <Link href="/profile#public-profile" className="btn-secondary mt-3 h-9 px-3 text-xs">
          Turn on public profile
        </Link>
      )}
    </div>
  );
}
