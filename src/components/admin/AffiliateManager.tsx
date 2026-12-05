"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ExternalLink,
  Loader2,
  Megaphone,
  MousePointerClick,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { ErrorNote, Input, Select, TextArea } from "@/components/tools/ui";
import type { AdminAffiliate } from "@/lib/serialize";

type FormState = {
  name: string;
  url: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  placement: string;
  priority: string;
  active: boolean;
};

const emptyForm: FormState = {
  name: "",
  url: "",
  description: "",
  imageUrl: "",
  ctaText: "Learn more",
  placement: "both",
  priority: "0",
  active: true,
};

const placementLabels: Record<string, string> = {
  floating: "Floating card",
  inline: "Blog posts",
  both: "Floating + blog",
};

export default function AffiliateManager({ initialAffiliates }: { initialAffiliates: AdminAffiliate[] }) {
  const router = useRouter();
  const [affiliates, setAffiliates] = useState(initialAffiliates);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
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
      ctaText: affiliate.ctaText,
      placement: affiliate.placement,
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

        <Input
          label="Image URL (optional)"
          value={form.imageUrl}
          onChange={(event) => update("imageUrl", event.target.value)}
          placeholder="https://…/logo.png"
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

        <Select
          label="Show as"
          value={form.placement}
          onChange={(event) => update("placement", event.target.value)}
          options={[
            { value: "both", label: "Floating card + blog posts" },
            { value: "floating", label: "Floating card on tool pages" },
            { value: "inline", label: "Featured card in blog posts only" },
          ]}
        />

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
        {affiliates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
              <Megaphone className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">No affiliates yet</h2>
            <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-slate-500">
              Add your first partner product. Floating cards appear on tool pages and featured
              offers show inside blog posts.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {affiliates.map((affiliate) => (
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
                      <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200 ring-inset">
                        {placementLabels[affiliate.placement]}
                      </span>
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
        )}
      </div>
    </div>
  );
}
