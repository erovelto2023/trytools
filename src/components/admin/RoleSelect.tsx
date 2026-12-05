"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function RoleSelect({
  userId,
  role,
  disabled = false,
}: {
  userId: string;
  role: "user" | "admin";
  disabled?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(role);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function change(nextRole: string) {
    if (nextRole === value) return;
    setSaving(true);
    setError("");
    setValue(nextRole as "user" | "admin");

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Update failed.");
        setValue(role);
        return;
      }

      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        disabled={disabled || saving}
        onChange={(event) => change(event.target.value)}
        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 disabled:opacity-50"
        aria-label="User role"
      >
        <option value="user">User</option>
        <option value="admin">Admin</option>
      </select>
      {saving && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
      {error && <span className="text-[10px] text-rose-600">{error}</span>}
    </div>
  );
}
