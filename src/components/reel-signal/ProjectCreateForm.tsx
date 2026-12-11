"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

export default function ProjectCreateForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/reel-signal/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, goal }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        project?: { id: string };
        error?: string;
      };
      if (!response.ok || !data.project) {
        throw new Error(data.error || "Could not create the project.");
      }
      router.push(`/reel-signal/projects/${data.project.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the project.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card h-fit p-4">
      <h2 className="text-sm font-semibold text-slate-900">New project</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        Add search results, then run an AI brief on the list.
      </p>

      <label htmlFor="project-name" className="mt-4 block text-[11px] font-semibold text-slate-500 uppercase">
        Name
      </label>
      <input
        id="project-name"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        required
        maxLength={120}
        placeholder="For example: Meal prep channel"
        className="field mt-1.5 h-10 text-sm"
      />

      <label htmlFor="project-goal" className="mt-3 block text-[11px] font-semibold text-slate-500 uppercase">
        Goal (optional)
      </label>
      <textarea
        id="project-goal"
        value={goal}
        onChange={(event) => setGoal(event.target.value)}
        maxLength={500}
        rows={3}
        placeholder="What should the brief help you decide?"
        className="field mt-1.5 h-auto py-2 text-sm"
      />

      <button type="submit" disabled={busy || !title.trim()} className="btn-primary mt-3 w-full">
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Plus className="h-4 w-4" aria-hidden="true" />
        )}
        {busy ? "Creating…" : "Create project"}
      </button>
      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
    </form>
  );
}
