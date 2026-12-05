"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { ErrorNote } from "@/components/tools/ui";
import { PLAN_IDS, plans, type PlanId } from "@/lib/plans";

export default function NewUserForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState<PlanId>("free");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, plan, role }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error ?? "Could not create this account.");
        setSaving(false);
        return;
      }

      router.push("/admin/users");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      {error && <ErrorNote message={error} />}

      <div>
        <label className="label" htmlFor="name">
          Name
        </label>
        <input
          id="name"
          className="field"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={2}
        />
      </div>

      <div>
        <label className="label" htmlFor="new-email">
          Email
        </label>
        <input
          id="new-email"
          type="email"
          className="field"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>

      <div>
        <label className="label" htmlFor="new-password">
          Temporary password
        </label>
        <input
          id="new-password"
          type="text"
          className="field font-mono"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          minLength={8}
          required
        />
        <p className="mt-1.5 text-[11px] text-slate-400">
          At least 8 characters. Share it with the member and ask them to change it after signing in.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="new-plan">
            Membership
          </label>
          <select
            id="new-plan"
            className="field"
            value={plan}
            onChange={(event) => setPlan(event.target.value as PlanId)}
          >
            {PLAN_IDS.map((id) => (
              <option key={id} value={id}>
                {plans[id].name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="new-role">
            Role
          </label>
          <select
            id="new-role"
            className="field"
            value={role}
            onChange={(event) => setRole(event.target.value as "user" | "admin")}
          >
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>

      <button type="submit" disabled={saving} className="btn-primary w-full">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
        {saving ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}
