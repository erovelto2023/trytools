"use client";

import { useEffect, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

/** Share buttons for a post. Links are built in the browser from the page address. */
export default function ShareButtons({ path, title }: { path: string; title: string }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl(`${window.location.origin}${path}`);
  }, [path]);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const links = [
    { label: "Share on X", text: "X", href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}` },
    { label: "Share on Facebook", text: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { label: "Share on LinkedIn", text: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { label: "Share by email", text: "Email", href: `mailto:?subject=${encodedTitle}&body=${encodedUrl}` },
  ];

  async function copyLink() {
    const target = url || window.location.href;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt("Copy this link:", target);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-500">
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share
      </span>
      <button
        type="button"
        onClick={copyLink}
        className="chip transition hover:border-brand-200 hover:text-brand-700"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {copied ? "Link copied" : "Copy link"}
      </button>
      {links.map((link) =>
        url ? (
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
        ) : (
          <span key={link.label} aria-hidden="true" className="chip opacity-50">
            {link.text}
          </span>
        )
      )}
    </div>
  );
}
