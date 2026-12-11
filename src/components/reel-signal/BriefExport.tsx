"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";

export default function BriefExport({
  markdown,
  name = "reel-signal-brief.md",
}: {
  markdown: string;
  name?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* The download button still works when the clipboard is blocked. */
    }
  }

  function download() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
          link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={copy} className="btn-secondary">
        {copied ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
        {copied ? "Copied" : "Copy brief"}
      </button>
      <button type="button" onClick={download} className="btn-primary">
        <Download className="h-4 w-4" aria-hidden="true" />
        Download .md
      </button>
    </div>
  );
}
