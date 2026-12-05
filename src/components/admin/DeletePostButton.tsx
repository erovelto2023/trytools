"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";

export default function DeletePostButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/posts/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Delete failed.");
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
        aria-label={`Delete ${title}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    );
  }

  return (
    <span className="flex items-center gap-1.5 text-[11px]">
      {error && <span className="text-rose-600">{error}</span>}
      <button
        type="button"
        onClick={remove}
        disabled={loading}
        className="rounded-md bg-rose-600 px-2 py-1 font-medium text-white hover:bg-rose-700"
      >
        {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Delete"}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-md border border-slate-200 px-2 py-1 font-medium text-slate-500"
      >
        Cancel
      </button>
    </span>
  );
}
