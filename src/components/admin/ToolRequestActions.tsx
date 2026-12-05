"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw, Trash2 } from "lucide-react";

export default function ToolRequestActions({
  id,
  toolName,
  status,
}: {
  id: string;
  toolName: string;
  status: "new" | "reviewed";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"status" | "delete" | "">("");
  const [error, setError] = useState("");

  async function setStatus(next: "new" | "reviewed") {
    setBusy("status");
    setError("");
    try {
      const response = await fetch(`/api/admin/tool-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Update failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the request “${toolName}”? This cannot be undone.`)) {
      return;
    }
    setBusy("delete");
    setError("");
    try {
      const response = await fetch(`/api/admin/tool-requests/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Delete failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={() => setStatus(status === "new" ? "reviewed" : "new")}
        disabled={busy !== ""}
        title={status === "new" ? "Mark as reviewed" : "Move back to new"}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
      >
        {busy === "status" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : status === "new" ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <RotateCcw className="h-3.5 w-3.5" />
        )}
        {status === "new" ? "Mark reviewed" : "Reopen"}
      </button>
      <button
        type="button"
        onClick={remove}
        disabled={busy !== ""}
        title="Delete request"
        className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
      >
        {busy === "delete" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Trash2 className="h-3.5 w-3.5" />
        )}
      </button>
      {error && <span className="text-[10px] text-rose-600">{error}</span>}
    </div>
  );
}
