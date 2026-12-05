"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Loader2, ShieldCheck, Trash2 } from "lucide-react";

export default function UserActions({
  userId,
  email,
  suspended,
  isSelf = false,
}: {
  userId: string;
  email: string;
  suspended: boolean;
  isSelf?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"suspend" | "delete" | "">("");
  const [error, setError] = useState("");

  async function setSuspended(next: boolean) {
    setBusy("suspend");
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspended: next }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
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
    if (!window.confirm(`Delete ${email}? Their account and saved tools are removed permanently.`)) {
      return;
    }
    setBusy("delete");
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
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
    <div className="flex items-center gap-1.5">
      {!isSelf && (
        <>
          <button
            type="button"
            onClick={() => setSuspended(!suspended)}
            disabled={busy !== ""}
            title={suspended ? "Reactivate account" : "Suspend account"}
            className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 disabled:opacity-50"
          >
            {busy === "suspend" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : suspended ? (
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Ban className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={busy !== ""}
            title="Delete account"
            className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
          >
            {busy === "delete" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
          </button>
        </>
      )}
      {error && <span className="text-[10px] text-rose-600">{error}</span>}
    </div>
  );
}
