"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, FolderPlus, Loader2, Pencil, Trash2 } from "lucide-react";
import ImageField from "@/components/admin/ImageField";
import { CategoryIcon } from "@/components/marketplace/CategoryIcon";
import { postJson } from "@/lib/marketplace/client";
import type { CategoryView } from "@/lib/marketplace/types";

type FlatCategory = { id: string; name: string; depth: number };

type FormState = {
  id: string;
  name: string;
  slug: string;
  parentId: string;
  icon: string;
  description: string;
  image: string;
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
};

const EMPTY: FormState = { id: "", name: "", slug: "", parentId: "", icon: "", description: "", image: "", featured: false, seoTitle: "", seoDescription: "" };

function collectDescendants(tree: CategoryView[], id: string): string[] {
  const out: string[] = [];
  const find = (nodes: CategoryView[]): CategoryView | null => {
    for (const node of nodes) {
      if (node.id === id) return node;
      const hit = find(node.children);
      if (hit) return hit;
    }
    return null;
  };
  const target = find(tree);
  const walk = (node: CategoryView) => {
    out.push(node.id);
    node.children.forEach(walk);
  };
  if (target) walk(target);
  return out;
}

export default function CategoryManager({ tree, flat }: { tree: CategoryView[]; flat: FlatCategory[] }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function startEdit(cat: CategoryView) {
    setForm({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      parentId: cat.parentId ?? "",
      icon: cat.icon,
      description: cat.description,
      image: cat.image,
      featured: cat.featured,
      seoTitle: cat.seoTitle,
      seoDescription: cat.seoDescription,
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() {
    setForm(EMPTY);
    setError("");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (form.name.trim().length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }
    setBusy("save");
    const payload = { ...form, id: form.id || undefined, parentId: form.parentId || null };
    const res = await postJson<{ id?: string }>("/api/admin/marketplace/categories", payload);
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not save the category.");
      return;
    }
    setNotice(form.id ? "Category updated." : `Category "${form.name.trim()}" created.`);
    setForm(EMPTY);
    router.refresh();
  }

  async function remove(cat: CategoryView) {
    if (!window.confirm(`Delete the category "${cat.name}"? Subcategories move up one level and products stay, but lose this category.`)) return;
    setBusy(`del:${cat.id}`);
    setError("");
    setNotice("");
    const res = await postJson(`/api/admin/marketplace/categories/${cat.id}`, {}, "DELETE");
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not delete the category.");
      return;
    }
    if (form.id === cat.id) setForm(EMPTY);
    setNotice("Category deleted.");
    router.refresh();
  }

  async function reorder(cat: CategoryView, direction: "up" | "down") {
    setBusy(`move:${cat.id}:${direction}`);
    setError("");
    const res = await postJson("/api/admin/marketplace/categories/reorder", { id: cat.id, direction });
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not reorder the category.");
      return;
    }
    router.refresh();
  }

  const blocked = form.id ? collectDescendants(tree, form.id) : [];
  const parentOptions = flat.filter((cat) => !blocked.includes(cat.id));

  function renderRows(nodes: CategoryView[], depth = 0): React.ReactNode {
    return nodes.map((cat) => (
      <li key={cat.id}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5" style={{ paddingLeft: `${12 + depth * 22}px` }}>
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-[#5cc8ff]">
              <CategoryIcon name={cat.icon || cat.slug} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold text-slate-900">
                {cat.name}
                {cat.featured && <span className="ml-2 text-[10px] font-bold text-[#ffb547]">FEATURED</span>}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                /{cat.slug} · {cat.productCount} {cat.productCount === 1 ? "product" : "products"}
                {cat.description ? ` · ${cat.description.slice(0, 70)}${cat.description.length > 70 ? "…" : ""}` : ""}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => void reorder(cat, "up")} disabled={busy !== ""} aria-label={`Move ${cat.name} up`} title="Move up" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40">
              {busy === `move:${cat.id}:up` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowUp className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={() => void reorder(cat, "down")} disabled={busy !== ""} aria-label={`Move ${cat.name} down`} title="Move down" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40">
              {busy === `move:${cat.id}:down` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowDown className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={() => startEdit(cat)} aria-label={`Edit ${cat.name}`} title="Edit" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => void remove(cat)} disabled={busy !== ""} aria-label={`Delete ${cat.name}`} title="Delete" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-400/10 disabled:opacity-40">
              {busy === `del:${cat.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        {cat.children.length > 0 && <ul className="divide-y divide-slate-200/40">{renderRows(cat.children, depth + 1)}</ul>}
      </li>
    ));
  }

  const flatCount = flat.length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mkt-heading text-2xl font-bold text-slate-900">Categories</h1>
          <p className="mt-0.5 text-[13px] text-slate-500">{flatCount} {flatCount === 1 ? "category" : "categories"}, stored in the database. Add, edit, nest, reorder and delete them here.</p>
        </div>
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-500">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-500">{notice}</p>}

      <form onSubmit={save} className="mkt-card mt-4 space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="mkt-heading flex items-center gap-2 text-base font-semibold text-slate-900">
            <FolderPlus className="h-4 w-4 text-[#5cc8ff]" /> {form.id ? "Edit category" : "New category"}
          </h2>
          {form.id && (
            <button type="button" onClick={reset} className="text-[12px] font-medium text-slate-500 hover:text-slate-900">
              Cancel edit / new category
            </button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cat-name" className="label">Name</label>
            <input id="cat-name" value={form.name} onChange={(event) => set("name", event.target.value)} maxLength={120} placeholder="e.g. Templates & Documents" className="field" />
          </div>
          <div>
            <label htmlFor="cat-slug" className="label">Slug (URL)</label>
            <input id="cat-slug" value={form.slug} onChange={(event) => set("slug", event.target.value)} maxLength={90} placeholder="auto from name" className="field" />
          </div>
          <div>
            <label htmlFor="cat-parent" className="label">Parent category</label>
            <select id="cat-parent" value={form.parentId} onChange={(event) => set("parentId", event.target.value)} className="field">
              <option value="">None (top-level category)</option>
              {parentOptions.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.depth > 0 ? `${"– ".repeat(cat.depth)}` : ""}
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cat-icon" className="label">Icon name</label>
            <input id="cat-icon" value={form.icon} onChange={(event) => set("icon", event.target.value)} maxLength={40} placeholder="book-open, palette, code, package…" className="field" />
            <p className="mt-1.5 text-[11px] text-slate-500">Icon keys: book-open, graduation-cap, compass, layout-template, palette, app-window, briefcase, megaphone, film, printer, gamepad-2, sparkles, calendar-days, table-2, code, package.</p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="cat-desc" className="label">Description</label>
            <textarea id="cat-desc" value={form.description} onChange={(event) => set("description", event.target.value)} rows={2} maxLength={1000} placeholder="Shown at the top of the category page." className="field" />
          </div>
          <div className="sm:col-span-2">
            <ImageField label="Category image (optional)" value={form.image} onChange={(value) => set("image", value)} hint="Used for category social previews and category cards." />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700 sm:col-span-2">
            <input type="checkbox" checked={form.featured} onChange={(event) => set("featured", event.target.checked)} className="h-4 w-4 accent-blue-600" />
            Feature this category on the marketplace homepage
          </label>
          <div>
            <label htmlFor="cat-seotitle" className="label">SEO title (optional)</label>
            <input id="cat-seotitle" value={form.seoTitle} onChange={(event) => set("seoTitle", event.target.value)} maxLength={180} className="field" />
          </div>
          <div>
            <label htmlFor="cat-seodesc" className="label">SEO description (optional)</label>
            <input id="cat-seodesc" value={form.seoDescription} onChange={(event) => set("seoDescription", event.target.value)} maxLength={320} className="field" />
          </div>
        </div>
        <button type="submit" disabled={busy === "save"} className="btn-primary !px-4 !py-2 text-[13px]">
          {busy === "save" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {form.id ? "Save changes" : "Create category"}
        </button>
      </form>

      <div className="mkt-card mt-4 overflow-hidden">
        {tree.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No categories yet. Create the first one above.</p>
        ) : (
          <ul className="divide-y divide-slate-200/50">{renderRows(tree)}</ul>
        )}
      </div>
    </div>
  );
}
