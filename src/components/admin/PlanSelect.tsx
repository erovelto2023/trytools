"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { PLAN_IDS, plans, type PlanId } from "@/lib/plans";

export default function PlanSelect({
  userId,
  plan,
  disabled = false,
}: {
  userId: string;
  plan: PlanId;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState<PlanId>(plan);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function change(nextPlan: string) {
    if (nextPlan === value) return;
    setSaving(true);
    setError("");
    const previous = value;
    setValue(nextPlan as PlanId);

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: nextPlan }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Update failed.");
        setValue(previous);
        return;
      }

      router.refresh();
    } catch {
      setError("Network error.");
      setValue(previous);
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
        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 disabled:opacity-50"
        aria-label="Membership plan"
      >
        {PLAN_IDS.map((id) => (
          <option key={id} value={id}>
            {plans[id].name}
          </option>
        ))}
      </select>
      {saving && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
      {error && <span className="text-[10px] text-rose-600">{error}</span>}
    </div>
  );
}
