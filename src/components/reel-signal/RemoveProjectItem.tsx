"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";

export default function RemoveProjectItem({
  projectId,
  kind,
  id,
}: {
  projectId: string;
  kind: "video" | "channel" | "keyword" | "comment";
  id: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `/api/reel-signal/projects/${projectId}/items?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not remove the item.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the item.");
      setBusy(false);
    }
  }

  return (
    <span className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void remove()}
        disabled={busy}
        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
        title="Remove from project"
        aria-label="Remove from project"
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
      {error && <span className="max-w-[140px] text-right text-[10px] text-rose-600">{error}</span>}
    </span>
  );
}
