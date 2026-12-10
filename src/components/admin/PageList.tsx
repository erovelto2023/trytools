"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Eye, EyeOff, LayoutTemplate, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { ErrorNote } from "@/components/tools/ui";
import { PAGE_TEMPLATES, type AdminPage } from "@/lib/pages";

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export default function PageList({ initialPages }: { initialPages: AdminPage[] }) {
  const router = useRouter();
  const [pages, setPages] = useState(initialPages);
  const [creating, setCreating] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function create(templateId: string) {
    setCreating(templateId);
    setError("");
    try {
      const response = await fetch("/api/admin/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template: templateId }),
      });
      const data = (await response.json().catch(() => ({}))) as { page?: AdminPage; error?: string };
      if (!response.ok || !data.page) {
        setError(data.error ?? "Could not create the page.");
        return;
      }
      router.push(`/admin/pages/${data.page.id}`);
    } catch {
      setError("Network error while creating the page.");
    } finally {
      setCreating(null);
    }
  }

  async function toggleStatus(page: AdminPage) {
    setBusyId(page.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/pages/${page.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: page.status === "published" ? "draft" : "published" }),
      });
      const data = (await response.json().catch(() => ({}))) as { page?: AdminPage; error?: string };
      if (!response.ok || !data.page) {
        setError(data.error ?? "Could not update the page.");
        return;
      }
      setPages((list) => list.map((item) => (item.id === data.page!.id ? data.page! : item)));
      router.refresh();
    } catch {
      setError("Network error while updating the page.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(page: AdminPage) {
    setBusyId(page.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/pages/${page.id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Could not delete the page.");
        return;
      }
      setPages((list) => list.filter((item) => item.id !== page.id));
      setConfirmDelete(null);
      router.refresh();
    } catch {
      setError("Network error while deleting the page.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mt-6 space-y-8">
      {error && <ErrorNote message={error} />}

      <section>
        <div className="flex items-center gap-2">
          <LayoutTemplate className="h-4 w-4 text-brand-500" />
          <h2 className="text-sm font-semibold text-slate-900">Start from a template</h2>
        </div>
        <p className="mt-1 text-[12px] text-slate-500">
          Each template is a working page you can edit. Everything is a draft until you publish it.
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {PAGE_TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              disabled={creating !== null}
              onClick={() => create(template.id)}
              className="card group flex flex-col items-start gap-1.5 p-4 text-left transition hover:border-brand-300 hover:shadow-sm disabled:opacity-60"
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-slate-900">{template.name}</span>
                {creating === template.id ? (
                  <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
                ) : (
                  <Plus className="h-4 w-4 text-slate-300 group-hover:text-brand-500" />
                )}
              </span>
              <span className="text-[11.5px] leading-5 text-slate-500">{template.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-900">Your pages</h2>

        {pages.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">No pages yet</p>
            <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-6 text-slate-500">
              Pick a template above to create your first sales page. It goes live at{" "}
              <span className="font-mono text-slate-600">trytools.cloud/your-slug</span>.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {pages.map((page) => (
              <li key={page.id} className="card flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/pages/${page.id}`} className="truncate text-[13px] font-semibold text-slate-900 hover:text-brand-600">
                      {page.title || "Untitled page"}
                    </Link>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        page.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {page.status === "published" ? "Published" : "Draft"}
                    </span>
                    <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200 ring-inset">
                      {page.mode === "html" ? "Raw HTML" : "Builder"}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11.5px] text-slate-400">/{page.slug}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {page.views} {page.views === 1 ? "view" : "views"} · updated {formatDate(page.updatedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1">
                  <Link
                    href={`/${page.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
                  >
                    <span className="flex items-center gap-1">
                      View <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === page.id}
                    onClick={() => toggleStatus(page)}
                    className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                  >
                    {page.status === "published" ? (
                      <>
                        <EyeOff className="h-3 w-3" /> Unpublish
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" /> Publish
                      </>
                    )}
                  </button>
                  <Link
                    href={`/admin/pages/${page.id}`}
                    aria-label={`Edit ${page.title || page.slug}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Link>

                  {confirmDelete === page.id ? (
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => remove(page)}
                        className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(null)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-[10px] text-slate-500"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(page.id)}
                      aria-label={`Delete ${page.title || page.slug}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
