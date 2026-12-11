"use client";

import { useState } from "react";
import Link from "next/link";
import { FolderPlus, Loader2, Plus, X } from "lucide-react";

type Project = { id: string; title: string; itemCount: number };

export type ProjectItemInput =
  | { kind: "video"; videoId: string; title: string }
  | { kind: "channel"; channelId: string; title: string }
  | { kind: "keyword"; keyword: string; videos: number; views: number }
  | {
      kind: "comment";
      videoId: string;
      videoTitle: string;
      commentId: string;
      author: string;
      text: string;
      likes: number;
      publishedAt: string;
    };

export default function AddToProject({ item }: { item: ProjectItemInput }) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [needAuth, setNeedAuth] = useState(false);

  const label =
    item.kind === "keyword" ? item.keyword : item.kind === "comment" ? item.text : item.title;
  const itemId =
    item.kind === "video"
      ? item.videoId
      : item.kind === "channel"
        ? item.channelId
        : item.kind === "keyword"
          ? item.keyword
          : item.commentId;
  const fieldId = `new-project-${item.kind}-${itemId.replace(/[^a-z0-9_-]/gi, "-").slice(0, 80)}`;

  async function openPanel() {
    setOpen(true);
    setNotice("");
    setError("");
    if (projects) return;

    setLoading(true);
    try {
      const response = await fetch("/api/reel-signal/projects", { cache: "no-store" });
      if (response.status === 401) {
        setNeedAuth(true);
        return;
      }
      const data = (await response.json().catch(() => ({}))) as {
        projects?: Project[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Could not load projects.");
      setProjects(data.projects ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }

  async function add(project: Project) {
    setBusy(project.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/reel-signal/projects/${project.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
      const data = (await response.json().catch(() => ({}))) as {
        added?: boolean;
        counts?: { total?: number };
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || "Could not add this item.");

      setProjects((previous) =>
        previous
          ? previous.map((entry) =>
              entry.id === project.id
                ? { ...entry, itemCount: data.counts?.total ?? entry.itemCount }
                : entry
            )
          : previous
      );
      setNotice(data.added ? `Added to “${project.title}”.` : `Already in “${project.title}”.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add this item.");
    } finally {
      setBusy("");
    }
  }

  async function createAndAdd() {
    const name = newTitle.trim();
    if (!name) return;
    setBusy("new");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/reel-signal/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: name }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        project?: Project;
        error?: string;
      };
      if (!response.ok || !data.project) {
        throw new Error(data.error || "Could not create the project.");
      }
      const project = data.project;
      setProjects((previous) => (previous ? [project, ...previous] : [project]));
      setNewTitle("");
      setBusy("");
      await add(project);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the project.");
      setBusy("");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        className="btn-secondary h-8 shrink-0 px-2.5 text-xs"
        title="Add to a project"
      >
        <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
        Project
      </button>

      {open && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 p-4 pt-16">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default"
            aria-label="Close"
          />
          <div
            className="relative mx-auto w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-label="Add to project"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900">Add to project</h2>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{label}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {needAuth && (
              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                Sign in to keep a project list.
                <Link
                  href="/login?next=/reel-signal/projects"
                  className="mt-2 block font-semibold text-brand-700 hover:underline"
                >
                  Sign in
                </Link>
              </div>
            )}

            {!needAuth && (
              <>
                <div className="mt-3 max-h-64 space-y-1 overflow-y-auto">
                  {loading && (
                    <p className="flex items-center gap-2 p-2 text-xs text-slate-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Loading projects…
                    </p>
                  )}
                  {!loading && projects?.length === 0 && (
                    <p className="p-2 text-xs text-slate-500">No projects yet. Make one below.</p>
                  )}
                  {projects?.map((project) => (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => void add(project)}
                      disabled={Boolean(busy)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50 disabled:opacity-60"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium text-slate-800">
                          {project.title}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {project.itemCount} {project.itemCount === 1 ? "item" : "items"}
                        </span>
                      </span>
                      {busy === project.id ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-slate-400" aria-hidden="true" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="mt-3 border-t border-slate-100 pt-3">
                  <label htmlFor={fieldId} className="text-[11px] font-semibold text-slate-500 uppercase">
                    New project
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id={fieldId}
                      value={newTitle}
                      onChange={(event) => setNewTitle(event.target.value)}
                      placeholder="Name"
                      maxLength={120}
                      className="field h-9 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => void createAndAdd()}
                      disabled={!newTitle.trim() || Boolean(busy)}
                      className="btn-primary h-9 px-3 text-xs"
                    >
                      {busy === "new" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Add
                    </button>
                  </div>
                </div>
              </>
            )}

            {notice && <p className="mt-3 text-xs font-medium text-emerald-700">{notice}</p>}
            {error && <p className="mt-3 text-xs text-rose-600">{error}</p>}
          </div>
        </div>
      )}
    </>
  );
}
