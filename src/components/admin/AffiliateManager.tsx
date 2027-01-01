"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ExternalLink,
  Loader2,
  Megaphone,
  MousePointerClick,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ErrorNote, Input, TextArea } from "@/components/tools/ui";
import ImageField from "@/components/admin/ImageField";
import { AFFILIATE_PAGE_LABELS, AFFILIATE_PAGE_TYPES, type AffiliatePageType } from "@/lib/affiliate-pages";
import type { AdminAffiliate } from "@/lib/serialize";

type FormState = {
  name: string;
  url: string;
  description: string;
  imageUrl: string;
  bannerImageUrl: string;
  ctaText: string;
  pages: AffiliatePageType[];
  priority: string;
  active: boolean;
};

const emptyForm: FormState = {
  name: "",
  url: "",
  description: "",
  imageUrl: "",
  bannerImageUrl: "",
  ctaText: "Learn more",
  pages: ["tool"],
  priority: "0",
  active: true,
};

const PAGE_SIZE = 12;

export default function AffiliateManager({ initialAffiliates }: { initialAffiliates: AdminAffiliate[] }) {
  const router = useRouter();
  const [affiliates, setAffiliates] = useState(initialAffiliates);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "paused">("all");
  const [page, setPage] = useState(1);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function togglePage(page: AffiliatePageType) {
    setForm((current) => ({
      ...current,
      pages: current.pages.includes(page)
        ? current.pages.filter((item) => item !== page)
        : AFFILIATE_PAGE_TYPES.filter((item) => item === page || current.pages.includes(item)),
    }));
  }

  function reset() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
  }

  function startEdit(affiliate: AdminAffiliate) {
    setEditingId(affiliate.id);
    setForm({
      name: affiliate.name,
      url: affiliate.url,
      description: affiliate.description,
      imageUrl: affiliate.imageUrl,
      bannerImageUrl: affiliate.bannerImageUrl,
      ctaText: affiliate.ctaText,
      pages: affiliate.pages,
      priority: String(affiliate.priority),
      active: affiliate.active,
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        editingId ? `/api/admin/affiliates/${editingId}` : "/api/admin/affiliates",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, priority: Number(form.priority) || 0 }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Could not save this affiliate.");
        return;
      }

      if (editingId) {
        setAffiliates((list) =>
          list.map((item) => (item.id === data.affiliate.id ? data.affiliate : item))
        );
      } else {
        setAffiliates((list) => [data.affiliate, ...list]);
      }

      reset();
      router.refresh();
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(affiliate: AdminAffiliate) {
    const response = await fetch(`/api/admin/affiliates/${affiliate.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !affiliate.active }),
    });
    if (!response.ok) return;

    const data = await response.json();
    setAffiliates((list) => list.map((item) => (item.id === affiliate.id ? data.affiliate : item)));
  }

  async function remove(id: string) {
    const response = await fetch(`/api/admin/affiliates/${id}`, { method: "DELETE" });
    if (!response.ok) return;
    setAffiliates((list) => list.filter((item) => item.id !== id));
    setConfirmDelete(null);
    if (editingId === id) reset();
    router.refresh();
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return affiliates.filter((affiliate) => {
      const matchesQuery =
        !q ||
        affiliate.name.toLowerCase().includes(q) ||
        affiliate.url.toLowerCase().includes(q) ||
        affiliate.description.toLowerCase().includes(q) ||
        affiliate.ctaText.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" || (statusFilter === "active" ? affiliate.active : !affiliate.active);
      return matchesQuery && matchesStatus;
    });
  }, [affiliates, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const changeQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const changeStatus = (value: "all" | "active" | "paused") => {
    setStatusFilter(value);
    setPage(1);
  };

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
      <form onSubmit={save} className="card h-fit space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            {editingId ? "Edit affiliate" : "Add affiliate"}
          </h2>
          {editingId && (
            <button type="button" onClick={reset} className="text-[11px] text-slate-500 hover:text-slate-800">
              Cancel
            </button>
          )}
        </div>

        {error && <ErrorNote message={error} />}

        <Input
          label="Product name"
          value={form.name}
          onChange={(event) => update("name", event.target.value)}
          placeholder="PixelCrate Pro"
          required
        />

        <Input
          label="Affiliate link"
          value={form.url}
          onChange={(event) => update("url", event.target.value)}
          placeholder="https://partner.example.com/you?id=123"
          required
          hint="Use the full tracked link from the partner."
        />

        <TextArea
          label="Short description"
          rows={2}
          value={form.description}
          onChange={(event) => update("description", event.target.value)}
          placeholder="One line about why it is worth clicking."
        />

        <ImageField
          label="Product image (optional)"
          value={form.imageUrl}
          onChange={(value) => update("imageUrl", value)}
          hint="Small image shown on the card. Upload a file or paste a URL."
        />

        <ImageField
          label="Banner image (optional)"
          value={form.bannerImageUrl}
          onChange={(value) => update("bannerImageUrl", value)}
          hint="Wide image. Shows above the footer on every page and rotates on each page load. Upload a file or paste a URL."
        />

        <div className="grid grid-cols-2 gap-2">
          <Input
            label="Button text"
            value={form.ctaText}
            onChange={(event) => update("ctaText", event.target.value)}
            placeholder="Learn more"
          />
          <Input
            label="Priority"
            type="number"
            value={form.priority}
            onChange={(event) => update("priority", event.target.value)}
            hint="Higher shows first."
          />
        </div>

        <fieldset>
          <legend className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Show as
          </legend>
          <p className="mt-1 text-[11px] leading-4 text-slate-400">
            Pick every page type where the floating card can appear.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {AFFILIATE_PAGE_TYPES.map((page) => {
              const on = form.pages.includes(page);
              return (
                <button
                  key={page}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => togglePage(page)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[12px] font-medium transition ${
                    on
                      ? "border-brand-300 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                      on ? "border-brand-500 bg-brand-500 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {on && <Check className="h-3 w-3" aria-hidden="true" />}
                  </span>
                  {AFFILIATE_PAGE_LABELS[page]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
          <span className="text-[13px] text-slate-700">Active</span>
          <button
            type="button"
            role="switch"
            aria-checked={form.active}
            onClick={() => update("active", !form.active)}
            className={`relative h-5 w-9 rounded-full transition ${form.active ? "bg-emerald-500" : "bg-slate-200"}`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                form.active ? "left-4.5" : "left-0.5"
              }`}
            />
          </button>
        </label>

        {form.bannerImageUrl && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <p className="px-1 pb-1 text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
              Banner preview
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={form.bannerImageUrl}
              alt=""
              className="mx-auto block h-auto max-h-24 w-auto max-w-full rounded-lg"
            />
          </div>
        )}

        {form.name && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">Card preview</p>
            <div className="mt-2 flex items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-linear-to-br from-brand-500 to-violet-600 text-xs font-semibold text-white">
                {form.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-semibold text-slate-800">{form.name}</p>
                <p className="truncate text-[10px] text-slate-500">
                  {form.description || "Your description appears here"}
                </p>
              </div>
            </div>
          </div>
        )}

        <button type="submit" disabled={saving} className="btn-primary w-full">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {saving ? "Saving…" : editingId ? "Save changes" : "Add affiliate"}
        </button>
      </form>

      <div>
        {affiliates.length > 0 && (
          <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_150px] sm:items-end">
            <div>
              <label className="label" htmlFor="affiliate-admin-search">
                Search
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="affiliate-admin-search"
                  value={query}
                  onChange={(event) => changeQuery(event.target.value)}
                  placeholder="Name, link or description..."
                  className="field !pl-10"
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="affiliate-admin-status">
                Status
              </label>
              <select
                id="affiliate-admin-status"
                value={statusFilter}
                onChange={(event) => changeStatus(event.target.value as "all" | "active" | "paused")}
                className="field"
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </select>
            </div>
          </div>
        )}

        {affiliates.length > 0 && (
          <p className="mb-3 text-xs text-slate-500">
            Showing <strong className="text-slate-800">{filtered.length}</strong> of {affiliates.length}{" "}
            affiliates
          </p>
        )}

        {affiliates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
              <Megaphone className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">No affiliates yet</h2>
            <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-slate-500">
              Add your first partner product. Pick page types under Show as, and the floating
              card appears on each one.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">No affiliates match your filters</p>
            <p className="mt-1 text-xs text-slate-500">Change the search or status filter to see more.</p>
          </div>
        ) : (
          <>
            <ul className="space-y-3">
              {pageItems.map((affiliate) => (
              <li key={affiliate.id} className="card p-4">
                <div className="flex flex-wrap items-start gap-3">
                  {affiliate.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={affiliate.imageUrl}
                      alt=""
                      className="h-11 w-11 shrink-0 rounded-xl border border-slate-100 object-cover"
                    />
                  ) : (
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-sm font-semibold text-white">
                      {affiliate.name.charAt(0).toUpperCase()}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-semibold text-slate-900">{affiliate.name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          affiliate.active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {affiliate.active ? "Active" : "Paused"}
                      </span>
                      {affiliate.bannerImageUrl && (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] text-brand-700">
                          Banner
                        </span>
                      )}
                      {affiliate.pages.length === 0 ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                          Not shown
                        </span>
                      ) : (
                        affiliate.pages.map((page) => (
                          <span
                            key={page}
                            className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200 ring-inset"
                          >
                            {AFFILIATE_PAGE_LABELS[page]}
                          </span>
                        ))
                      )}
                    </div>

                    <a
                      href={affiliate.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-400 hover:text-brand-600"
                    >
                      {affiliate.url}
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    </a>

                    {affiliate.description && (
                      <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">{affiliate.description}</p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <MousePointerClick className="h-3 w-3" /> {affiliate.clicks} clicks
                      </span>
                      <span>·</span>
                      <span>Priority {affiliate.priority}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleActive(affiliate)}
                      className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
                    >
                      {affiliate.active ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(affiliate)}
                      aria-label={`Edit ${affiliate.name}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDelete === affiliate.id ? (
                      <span className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => remove(affiliate.id)}
                          className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          aria-label="Cancel delete"
                          className="rounded-md border border-slate-200 p-1 text-slate-500"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(affiliate.id)}
                        aria-label={`Delete ${affiliate.name}`}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(currentPage - 1, 1))}
                  disabled={currentPage === 1}
                  className="btn-secondary !py-2 text-[13px]"
                >
                  Previous
                </button>
                <span className="chip">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(Math.min(currentPage + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="btn-secondary !py-2 text-[13px]"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
