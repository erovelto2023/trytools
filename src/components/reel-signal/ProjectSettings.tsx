"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Trash2 } from "lucide-react";

export default function ProjectSettings({
  projectId,
  title,
  goal,
  notes,
}: {
  projectId: string;
  title: string;
  goal: string;
  notes: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(title);
  const [aim, setAim] = useState(goal);
  const [context, setContext] = useState(notes);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus("");

    try {
      const response = await fetch(`/api/reel-signal/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: name, goal: aim, notes: context }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not save the project.");
      setStatus("Saved.");
      router.refresh();
    } catch (cause) {
      setStatus(cause instanceof Error ? cause.message : "Could not save the project.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (deleting) return;
    if (!window.confirm("Delete this project and its video list?")) return;
    setDeleting(true);
    setStatus("");

    try {
      const response = await fetch(`/api/reel-signal/projects/${projectId}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not delete the project.");
      router.push("/reel-signal/projects");
      router.refresh();
    } catch (cause) {
      setStatus(cause instanceof Error ? cause.message : "Could not delete the project.");
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={submit} className="card p-4">
      <h2 className="text-sm font-semibold text-slate-900">Project settings</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        The goal and notes go into the AI prompt.
      </p>

      <label htmlFor="project-title" className="mt-4 block text-[11px] font-semibold text-slate-500 uppercase">
        Name
      </label>
      <input
        id="project-title"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
        maxLength={120}
        className="field mt-1.5 h-9 text-sm"
      />

      <label htmlFor="project-aim" className="mt-3 block text-[11px] font-semibold text-slate-500 uppercase">
        Goal
      </label>
      <textarea
        id="project-aim"
        value={aim}
        onChange={(event) => setAim(event.target.value)}
        maxLength={500}
        rows={2}
        className="field mt-1.5 h-auto py-2 text-sm"
      />

      <label htmlFor="project-notes" className="mt-3 block text-[11px] font-semibold text-slate-500 uppercase">
        Notes
      </label>
      <textarea
        id="project-notes"
        value={context}
        onChange={(event) => setContext(event.target.value)}
        maxLength={2000}
        rows={4}
        placeholder="Audience, voice, claims to avoid…"
        className="field mt-1.5 h-auto py-2 text-sm"
      />

      <button type="submit" disabled={busy || !name.trim()} className="btn-secondary mt-3 w-full">
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Save className="h-4 w-4" aria-hidden="true" />
        )}
        {busy ? "Saving…" : "Save settings"}
      </button>
      <button
        type="button"
        onClick={() => void remove()}
        disabled={deleting}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
      >
        {deleting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {deleting ? "Deleting…" : "Delete project"}
      </button>
      {status && <p className="mt-2 text-xs text-slate-500">{status}</p>}
    </form>
  );
}
