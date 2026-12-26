"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  Archive,
  Bold,
  Copy,
  Eye,
  ExternalLink,
  FileText,
  Heading3,
  Italic,
  Link2,
  List,
  Loader2,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import ImageField from "@/components/admin/ImageField";
import { ErrorNote, Toggle } from "@/components/tools/ui";
import { postJson } from "@/lib/marketplace/client";
import {
  CURRENCIES,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
  centsToInput,
  formatBytes,
  formatShortDate,
  parseDateTimeInput,
  parsePriceToCents,
  sanitizeHtml,
} from "@/lib/marketplace/core";
import type { AdminProduct, SalesTemplateView } from "@/lib/marketplace/types";
import ImageListEditor from "./ImageListEditor";
import SalesPageBuilder, { type BuilderProduct } from "./SalesPageBuilder";

type CategoryOption = { id: string; name: string; depth: number };
type BundleOption = { id: string; title: string; productType: string; finalPriceCents: number };

const TABS = [
  { id: "basics", label: "Basics" },
  { id: "media", label: "Media" },
  { id: "pricing", label: "Pricing" },
  { id: "delivery", label: "Files & delivery" },
  { id: "sales", label: "Sales page" },
  { id: "seo", label: "SEO" },
];

function toLocalInput(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export default function ProductEditor({
  initial,
  categories,
  bundleOptions,
  initialTemplates,
}: {
  initial: AdminProduct;
  categories: CategoryOption[];
  bundleOptions: BundleOption[];
  initialTemplates: SalesTemplateView[];
}) {
  const router = useRouter();
  const [product, setProduct] = useState<AdminProduct>(initial);
  const [priceText, setPriceText] = useState(centsToInput(initial.priceCents));
  const [saleText, setSaleText] = useState(initial.salePriceCents !== null ? centsToInput(initial.salePriceCents) : "");
  const [scheduleText, setScheduleText] = useState(initial.publishedAt ? toLocalInput(initial.publishedAt) : "");
  const [templates, setTemplates] = useState<SalesTemplateView[]>(initialTemplates);
  const [tab, setTab] = useState("basics");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [descPreview, setDescPreview] = useState(false);
  const [fileVersion, setFileVersion] = useState("1.0");
  const [fileEdits, setFileEdits] = useState<Record<string, { version: string; downloadable: boolean }>>({});
  const descRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isNew = !product.id;

  function set<K extends keyof AdminProduct>(key: K, value: AdminProduct[K]) {
    setProduct((current) => ({ ...current, [key]: value }));
  }

  function applyFresh(fresh: AdminProduct) {
    setProduct(fresh);
    setPriceText(centsToInput(fresh.priceCents));
    setSaleText(fresh.salePriceCents !== null ? centsToInput(fresh.salePriceCents) : "");
    setScheduleText(fresh.publishedAt ? toLocalInput(fresh.publishedAt) : "");
    setFileEdits({});
  }

  async function refreshProduct(id = product.id) {
    if (!id) return;
    try {
      const res = await fetch(`/api/admin/marketplace/products/${id}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { product?: AdminProduct };
      if (data.product) applyFresh(data.product);
    } catch {
      /* keep the current state */
    }
  }

  function toggleCategory(id: string) {
    setProduct((current) => {
      const has = current.categoryIds.includes(id);
      const next = has ? current.categoryIds.filter((catId) => catId !== id) : [...current.categoryIds, id];
      const primary = next.includes(current.primaryCategoryId) ? current.primaryCategoryId : (next[0] ?? "");
      return { ...current, categoryIds: next, primaryCategoryId: primary };
    });
  }

  function toggleBundleItem(id: string) {
    setProduct((current) => {
      const has = current.bundleProductIds.includes(id);
      return { ...current, bundleProductIds: has ? current.bundleProductIds.filter((x) => x !== id) : [...current.bundleProductIds, id] };
    });
  }

  function buildPayload(statusOverride?: string): Record<string, unknown> | null {
    const priceCents = parsePriceToCents(priceText);
    if (priceCents === null) {
      setError("Regular price is not valid. Use a number like 27 or 27.50 (or 0 for free).");
      setTab("pricing");
      return null;
    }
    let salePriceCents: number | null = null;
    if (saleText.trim()) {
      salePriceCents = parsePriceToCents(saleText);
      if (salePriceCents === null) {
        setError("Sale price is not valid. Leave it empty for no sale.");
        setTab("pricing");
        return null;
      }
    }
    const status = statusOverride ?? product.status;
    const publishedAt = scheduleText ? parseDateTimeInput(scheduleText) : "";
    if (status === "scheduled" && !publishedAt) {
      setError("Choose a publication date and time before scheduling.");
      setTab("basics");
      return null;
    }
    return {
      title: product.title,
      slug: product.slug,
      shortDescription: product.shortDescription,
      description: product.description,
      mainImage: product.mainImage,
      gallery: product.gallery,
      previewImages: product.previewImages,
      categoryIds: product.categoryIds,
      primaryCategoryId: product.primaryCategoryId,
      tags: product.tags,
      keywords: product.keywords,
      productType: product.productType,
      sku: product.sku,
      priceCents,
      salePriceCents,
      currency: product.currency,
      featured: product.featured,
      bestseller: product.bestseller,
      visibility: product.visibility,
      status,
      publishedAt,
      vendor: product.vendor,
      salesMode: product.salesMode,
      externalUrl: product.externalUrl,
      externalDeliveryUrl: product.externalDeliveryUrl,
      scaleProductId: product.scaleProductId,
      scaleCheckoutUrl: product.scaleCheckoutUrl,
      scaleDisplay: product.scaleDisplay,
      scaleNote: product.scaleNote,
      downloadLimit: product.downloadLimit,
      accessDays: product.accessDays,
      bundleProductIds: product.bundleProductIds,
      salesSections: product.salesSections,
      seoTitle: product.seoTitle,
      seoDescription: product.seoDescription,
    };
  }

  async function save(statusOverride?: string) {
    setError("");
    setNotice("");
    const payload = buildPayload(statusOverride);
    if (!payload) return;
    if (statusOverride) set("status", statusOverride as AdminProduct["status"]);
    setBusy(statusOverride || "save");
    if (product.id) {
      const res = await postJson(`/api/admin/marketplace/products/${product.id}`, payload, "PUT");
      setBusy("");
      if (!res.ok) {
        setError(res.data.error || "Could not save the product.");
        return;
      }
      await refreshProduct();
      setNotice(statusOverride === "draft" ? "Draft saved." : statusOverride === "published" ? "Product published. It is live in the storefront now." : statusOverride === "scheduled" ? "Product scheduled. It goes live at the chosen time." : "Product saved.");
      router.refresh();
    } else {
      const res = await postJson<{ id?: string }>("/api/admin/marketplace/products", payload);
      setBusy("");
      if (!res.ok || !res.data.id) {
        setError(res.data.error || "Could not create the product.");
        return;
      }
      router.replace(`/admin/marketplace/products/${res.data.id}`);
      router.refresh();
    }
  }

  async function runLifecycle(action: "archive" | "duplicate" | "delete") {
    if (!product.id) return;
    if (action === "delete" && !window.confirm("Delete this product? It is removed from the storefront but order history stays.")) return;
    setError("");
    setNotice("");
    setBusy(action);
    let res;
    if (action === "archive") res = await postJson(`/api/admin/marketplace/products/${product.id}/archive`, {});
    else if (action === "duplicate") res = await postJson<{ id?: string }>(`/api/admin/marketplace/products/${product.id}/duplicate`, {});
    else res = await postJson(`/api/admin/marketplace/products/${product.id}`, {}, "DELETE");
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Action failed.");
      return;
    }
    if (action === "duplicate") {
      const newId = (res.data as { id?: string }).id;
      if (newId) {
        router.push(`/admin/marketplace/products/${newId}`);
        router.refresh();
      }
      return;
    }
    if (action === "delete") {
      router.push("/admin/marketplace/products");
      router.refresh();
      return;
    }
    await refreshProduct();
    setNotice("Product archived. It is no longer visible in the storefront.");
    router.refresh();
  }

  async function uploadFile(file: File | undefined) {
    if (!file) return;
    if (!product.id) {
      setError("Save the product first, then upload files.");
      return;
    }
    setError("");
    setNotice("");
    setBusy("file");
    const body = new FormData();
    body.append("file", file);
    body.append("version", fileVersion.trim() || "1.0");
    try {
      const res = await fetch(`/api/admin/marketplace/products/${product.id}/files`, { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Upload failed.");
        return;
      }
      await refreshProduct();
      setNotice(`Uploaded ${file.name}.`);
      router.refresh();
    } catch {
      setError("Network error while uploading.");
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function deleteFile(fileId: string, filename: string) {
    if (!window.confirm(`Delete "${filename}"? Buyers can no longer download it.`)) return;
    setError("");
    setNotice("");
    setBusy(`file-del:${fileId}`);
    const res = await postJson(`/api/admin/marketplace/files/${fileId}`, {}, "DELETE");
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not delete the file.");
      return;
    }
    await refreshProduct();
    setNotice(`Deleted ${filename}.`);
    router.refresh();
  }

  async function saveFileMeta(fileId: string, filename: string) {
    const edit = fileEdits[fileId];
    if (!edit) return;
    setError("");
    setBusy(`file-edit:${fileId}`);
    const res = await postJson(`/api/admin/marketplace/files/${fileId}`, edit, "PATCH");
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not update the file.");
      return;
    }
    await refreshProduct();
    setNotice(`Updated ${filename}.`);
  }

  function wrapDescription(before: string, after = "") {
    const area = descRef.current;
    if (!area) return;
    const start = area.selectionStart ?? product.description.length;
    const end = area.selectionEnd ?? product.description.length;
    const selected = product.description.slice(start, end) || "text";
    const next = `${product.description.slice(0, start)}${before}${selected}${after}${product.description.slice(end)}`;
    set("description", next);
    window.setTimeout(() => {
      area.focus();
      area.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  }

  function insertDescription(snippet: string) {
    const area = descRef.current;
    const pos = area?.selectionStart ?? product.description.length;
    set("description", `${product.description.slice(0, pos)}${snippet}${product.description.slice(pos)}`);
    window.setTimeout(() => area?.focus(), 0);
  }

  const builderProduct: BuilderProduct = {
    id: product.id,
    slug: product.slug,
    title: product.title,
    shortDescription: product.shortDescription,
    description: product.description,
    mainImage: product.mainImage,
    gallery: product.gallery,
    productType: product.productType,
    externalUrl: product.externalUrl,
    externalDeliveryUrl: product.externalDeliveryUrl,
    priceCents: priceText ? (parsePriceToCents(priceText) ?? product.priceCents) : product.priceCents,
    salePriceCents: saleText.trim() ? (parsePriceToCents(saleText) ?? product.salePriceCents) : null,
    finalPriceCents: (() => {
      const regular = priceText ? (parsePriceToCents(priceText) ?? product.priceCents) : product.priceCents;
      const sale = saleText.trim() ? parsePriceToCents(saleText) : null;
      return sale !== null && sale < regular ? sale : regular;
    })(),
    currency: product.currency,
    free: ((saleText.trim() ? parsePriceToCents(saleText) : null) ?? (priceText ? (parsePriceToCents(priceText) ?? product.priceCents) : product.priceCents)) === 0,
    salesMode: product.salesMode,
    vendor: product.vendor,
  };

  const selectedCategories = product.categoryIds.map((id) => categories.find((cat) => cat.id === id)).filter(Boolean) as CategoryOption[];
  const statusTone = product.status === "published" ? "bg-emerald-400/15 text-emerald-500" : product.status === "draft" ? "bg-amber-400/15 text-amber-500" : product.status === "scheduled" ? "bg-blue-400/15 text-blue-400" : "bg-slate-400/15 text-slate-500";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/admin/marketplace/products" className="text-[12px] font-medium text-slate-500 hover:text-slate-900">
            ← All products
          </Link>
          <h1 className="mkt-heading mt-1 truncate text-2xl font-bold text-slate-900">{isNew ? "Add product" : product.title || "Untitled product"}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${statusTone}`}>{product.status}</span>
            {!isNew && <span>/{product.slug}</span>}
            {!isNew && <span>Updated {formatShortDate(product.updatedAt)}</span>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isNew && product.status === "published" && (
            <a href={`/marketplace/product/${product.slug}`} target="_blank" rel="noopener noreferrer" className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
              <ExternalLink className="h-3.5 w-3.5" /> Preview
            </a>
          )}
          {!isNew && product.status === "published" && (
            <a href={`/marketplace/product/${product.slug}/sales`} target="_blank" rel="noopener noreferrer" className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
              <Eye className="h-3.5 w-3.5" /> Sales page
            </a>
          )}
          <button type="button" onClick={() => void save("draft")} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
            {busy === "draft" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save draft
          </button>
          <button type="button" onClick={() => void save("published")} disabled={busy !== ""} className="btn-primary !px-3.5 !py-2 text-[12.5px]">
            {busy === "published" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Publish
          </button>
          <button type="button" onClick={() => void save()} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
            {busy === "save" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save
          </button>
        </div>
      </div>

      {error && <div className="mt-3"><ErrorNote message={error} /></div>}
      {notice && <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-500">{notice}</p>}
      {isNew && (
        <p className="mt-3 rounded-xl border border-blue-400/30 bg-blue-400/10 px-3.5 py-2.5 text-[12.5px] text-blue-400">
          New products are saved as a draft first. After the first save you can upload product files, preview the live page and use the full editor.
        </p>
      )}

      <div className="mkt-scroll mt-5 flex gap-1 overflow-x-auto border-b border-slate-200/60 pb-px">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setTab(entry.id)}
            aria-pressed={tab === entry.id}
            className={`shrink-0 rounded-t-xl px-4 py-2.5 text-[13px] font-semibold transition ${tab === entry.id ? "border-b-2 border-[#5cc8ff] text-slate-900" : "text-slate-500 hover:text-slate-800"}`}
          >
            {entry.label}
            {entry.id === "sales" && product.salesSections.length > 0 ? ` (${product.salesSections.length})` : ""}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {tab === "basics" && (
          <>
            <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <div className="sm:col-span-2">
                <Field label="Product name" htmlFor="p-title">
                  <input id="p-title" value={product.title} onChange={(event) => set("title", event.target.value)} maxLength={200} placeholder="e.g. Digital Business Blueprint" className="field" />
                </Field>
              </div>
              <Field label="Slug (URL)" htmlFor="p-slug" hint={product.slug ? `Public URL: /marketplace/product/${product.slug}` : "Leave empty to generate it from the product name."}>
                <input id="p-slug" value={product.slug} onChange={(event) => set("slug", event.target.value)} maxLength={110} placeholder="auto-from-name" className="field" />
              </Field>
              <Field label="Product type" htmlFor="p-type" hint={PRODUCT_TYPES.find((entry) => entry.id === product.productType)?.delivery}>
                <select id="p-type" value={product.productType} onChange={(event) => set("productType", event.target.value)} className="field">
                  {PRODUCT_TYPES.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.label}</option>
                  ))}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Short description (product card text)" htmlFor="p-short">
                  <textarea id="p-short" value={product.shortDescription} onChange={(event) => set("shortDescription", event.target.value)} rows={2} maxLength={320} placeholder="One or two sentences shown on cards and in search results." className="field" />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="label !mb-0">Full description</span>
                  <button type="button" onClick={() => setDescPreview((value) => !value)} className="text-[12px] font-medium text-brand-600 hover:underline" aria-pressed={descPreview}>
                    {descPreview ? "Back to editing" : "Preview formatted text"}
                  </button>
                </div>
                {descPreview ? (
                  <div className="mkt-article min-h-32 rounded-xl border border-slate-200 bg-white p-4" dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.description) || "<p class='text-slate-500'>Nothing to preview yet.</p>" }} />
                ) : (
                  <>
                    <div className="mb-1.5 flex flex-wrap gap-1">
                      <button type="button" onClick={() => wrapDescription("<strong>", "</strong>")} title="Bold" aria-label="Bold" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><Bold className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => wrapDescription("<em>", "</em>")} title="Italic" aria-label="Italic" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><Italic className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => insertDescription("\n<h3>Section heading</h3>\n<p></p>")} title="Heading" aria-label="Insert heading" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><Heading3 className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => insertDescription("\n<ul>\n  <li>First point</li>\n  <li>Second point</li>\n</ul>\n")} title="Bullet list" aria-label="Insert bullet list" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><List className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => { const url = window.prompt("Link URL (https://… or /marketplace/…)", "https://"); if (url && /^(\/|https?:\/\/)/i.test(url.trim())) wrapDescription(`<a href="${url.trim()}">`, "</a>"); }} title="Link" aria-label="Insert link" className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"><Link2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <textarea id="p-description" ref={descRef} value={product.description} onChange={(event) => set("description", event.target.value)} rows={10} placeholder="Describe the product, what it solves and what buyers receive. Simple HTML is allowed and cleaned on save." className="field font-mono text-[12.5px]" />
                  </>
                )}
                <p className="mt-1.5 text-[11px] text-slate-500">Rich text is sanitised on the server when saved: scripts, iframes, styles and event handlers are removed.</p>
              </div>
            </section>

            <section className="mkt-card p-4 sm:p-5">
              <h2 className="mkt-heading mb-3 text-base font-semibold text-slate-900">Categories</h2>
              {categories.length === 0 ? (
                <p className="text-[13px] text-slate-500">No categories yet. <Link href="/admin/marketplace/categories" className="font-medium text-brand-600 underline">Create one first</Link>.</p>
              ) : (
                <div className="grid max-h-60 gap-1.5 overflow-y-auto rounded-xl border border-slate-200/70 p-2 sm:grid-cols-2">
                  {categories.map((cat) => (
                    <label key={cat.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-slate-700 hover:bg-slate-50">
                      <input type="checkbox" checked={product.categoryIds.includes(cat.id)} onChange={() => toggleCategory(cat.id)} className="h-4 w-4 accent-blue-600" />
                      {cat.depth > 0 ? <span className="text-slate-400">{"– ".repeat(cat.depth)}</span> : null}
                      <span className="truncate">{cat.name}</span>
                    </label>
                  ))}
                </div>
              )}
              {selectedCategories.length > 0 && (
                <div className="mt-3 max-w-sm">
                  <Field label="Primary category" htmlFor="p-primary">
                    <select id="p-primary" value={product.primaryCategoryId} onChange={(event) => set("primaryCategoryId", event.target.value)} className="field !py-2 text-[13px]">
                      {selectedCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Tags (comma separated)" htmlFor="p-tags" hint="Used for search and tag links.">
                  <input id="p-tags" value={product.tags.join(", ")} onChange={(event) => set("tags", event.target.value.split(",").map((tag) => tag.trimStart()))} placeholder="business, startup, template" className="field" />
                </Field>
                <Field label="Search keywords (comma separated)" htmlFor="p-keywords" hint="Extra words customers may search for.">
                  <input id="p-keywords" value={product.keywords.join(", ")} onChange={(event) => set("keywords", event.target.value.split(",").map((word) => word.trimStart()))} placeholder="digital marketing, passive income" className="field" />
                </Field>
              </div>
            </section>

            <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <h2 className="mkt-heading text-base font-semibold text-slate-900 sm:col-span-2">Visibility &amp; publication</h2>
              <Field label="Status" htmlFor="p-status">
                <select id="p-status" value={product.status} onChange={(event) => set("status", event.target.value)} className="field">
                  {PRODUCT_STATUSES.map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Publication date (for scheduled products)" htmlFor="p-pubdate" hint="Scheduled products go live automatically at this date and time.">
                <input id="p-pubdate" type="datetime-local" value={scheduleText} onChange={(event) => setScheduleText(event.target.value)} className="field" />
              </Field>
              <Field label="Visibility" htmlFor="p-visibility" hint="Restricted products stay hidden from the storefront.">
                <select id="p-visibility" value={product.visibility} onChange={(event) => set("visibility", event.target.value as AdminProduct["visibility"])} className="field">
                  <option value="public">Public — shown in the storefront</option>
                  <option value="restricted">Restricted — hidden link only</option>
                </select>
              </Field>
              <Field label="Vendor / creator" htmlFor="p-vendor">
                <input id="p-vendor" value={product.vendor} onChange={(event) => set("vendor", event.target.value)} maxLength={120} className="field" />
              </Field>
              <Field label="SKU" htmlFor="p-sku" hint="Unique product identifier for your records (optional).">
                <input id="p-sku" value={product.sku} onChange={(event) => set("sku", event.target.value)} maxLength={80} className="field" />
              </Field>
              <div className="space-y-2 sm:col-span-2 sm:max-w-md">
                <Toggle label="Featured product (shown on the homepage)" checked={product.featured} onChange={(value) => set("featured", value)} />
                <Toggle label="Best seller badge" checked={product.bestseller} onChange={(value) => set("bestseller", value)} />
              </div>
              {product.status === "scheduled" && (
                <div className="sm:col-span-2">
                  <button type="button" onClick={() => void save("scheduled")} disabled={busy !== ""} className="btn-secondary !px-4 !py-2 text-[12.5px]">
                    {busy === "scheduled" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Schedule publication
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {tab === "media" && (
          <section className="mkt-card space-y-5 p-4 sm:p-5">
            <ImageField label="Main image" value={product.mainImage} onChange={(value) => set("mainImage", value)} hint="Primary product image shown on cards and at the top of the product page. PNG, JPEG, WebP, GIF or AVIF up to 6 MB." />
            <ImageListEditor label="Gallery images" hint="Additional product images. Drag images or use the arrows to reorder. The first gallery image follows the main image on the product page." images={product.gallery} onChange={(next) => set("gallery", next)} />
            <ImageListEditor label="Preview images" hint="Screenshots and sample pages shown in the Previews block of the product page." images={product.previewImages} onChange={(next) => set("previewImages", next)} />
          </section>
        )}

        {tab === "pricing" && (
          <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <Field label={`Regular price (${product.currency})`} htmlFor="p-price" hint="Set 0 to make it a free product.">
              <input id="p-price" value={priceText} onChange={(event) => setPriceText(event.target.value)} inputMode="decimal" placeholder="27.00" className="field" />
            </Field>
            <Field label={`Sale price (${product.currency})`} htmlFor="p-sale" hint="Leave empty for no sale. A sale price must be lower than the regular price.">
              <input id="p-sale" value={saleText} onChange={(event) => setSaleText(event.target.value)} inputMode="decimal" placeholder="e.g. 19.00" className="field" />
            </Field>
            <Field label="Currency" htmlFor="p-currency" hint="Store-wide currency is set in Settings; this product can override it.">
              <select id="p-currency" value={product.currency} onChange={(event) => set("currency", event.target.value)} className="field">
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </Field>
            <div className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-3.5 text-[12.5px] text-slate-600 sm:col-span-2">
              {priceText ? (
                (() => {
                  const regular = parsePriceToCents(priceText);
                  const sale = saleText.trim() ? parsePriceToCents(saleText) : null;
                  if (regular === null) return <p className="text-rose-500">Regular price is not a valid number.</p>;
                  if (saleText.trim() && sale === null) return <p className="text-rose-500">Sale price is not a valid number.</p>;
                  const final = sale !== null && sale < regular ? sale : regular;
                  const percent = regular > 0 && final < regular ? Math.round(((regular - final) / regular) * 100) : 0;
                  return (
                    <p>
                      Customers pay <strong className="text-slate-900">{final === 0 ? "nothing (free)" : `${(final / 100).toFixed(2)} ${product.currency}`}</strong>
                      {percent > 0 && (
                        <>
                          {" "}instead of {(regular / 100).toFixed(2)} {product.currency} — a <strong className="text-emerald-500">{percent}% discount</strong>.
                        </>
                      )}
                      {sale !== null && sale >= regular && <span className="block text-amber-500">The sale price is not lower than the regular price, so it is ignored.</span>}
                    </p>
                  );
                })()
              ) : (
                <p>Enter a regular price to preview what customers pay.</p>
              )}
            </div>
          </section>
        )}

        {tab === "delivery" && (
          <>
            <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <h2 className="mkt-heading text-base font-semibold text-slate-900 sm:col-span-2">Checkout &amp; delivery method</h2>
              <Field label="Sales method" htmlFor="p-salesmode" hint="External checkout sends buyers to your own sales platform.">
                <select id="p-salesmode" value={product.salesMode} onChange={(event) => set("salesMode", event.target.value as AdminProduct["salesMode"])} className="field">
                  <option value="internal">Internal checkout — customers buy on TryTools</option>
                  <option value="external">External checkout — redirect to a sales URL</option>
                </select>
              </Field>
              <Field label="External sales URL" htmlFor="p-exturl" hint="Required for external checkout. Must start with https://">
                <input id="p-exturl" value={product.externalUrl} onChange={(event) => set("externalUrl", event.target.value)} maxLength={600} placeholder="https://…" className="field" />
              </Field>
              <Field label="External delivery / access link" htmlFor="p-extdelivery" hint="Optional. Shown to buyers in My Purchases after a verified purchase (course access, license portal, etc.).">
                <input id="p-extdelivery" value={product.externalDeliveryUrl} onChange={(event) => set("externalDeliveryUrl", event.target.value)} maxLength={600} placeholder="https://…" className="field" />
              </Field>

              <div className="rounded-xl border border-slate-200/70 p-3.5 sm:col-span-2">
                <h3 className="text-[13px] font-semibold text-slate-800">ScalePay checkout (optional)</h3>
                <p className="mt-0.5 text-[11.5px] text-slate-500">
                  Sell this product on your own ScalePay checkout. Paste the ScalePay checkout link, the embed code or the iframe code for this product. The Buy button then runs on ScalePay, and every paid ScalePay sale for this checkout fulfils the order here automatically: access is granted, the buyer gets a receipt, and downloads appear in My Purchases. Refunds on ScalePay revoke access. The sales method above is then ignored for this product.
                </p>
                <div className="mt-3 grid gap-3">
                  <Field label="ScalePay checkout link or embed code" htmlFor="p-scaleurl" hint="Paste the ScalePay checkout link (https://scalepay.gg/checkout/…), the embed code or the iframe code. It is saved as a clean checkout link, and its campaign ID is used to match ScalePay sales to this product.">
                    <textarea id="p-scaleurl" value={product.scaleCheckoutUrl} onChange={(event) => set("scaleCheckoutUrl", event.target.value)} maxLength={1000} rows={3} placeholder="https://scalepay.gg/checkout/… or the ScalePay embed code" className="field font-mono text-[11.5px]" />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Checkout display" htmlFor="p-scaledisplay" hint="Button opens the ScalePay checkout in a new tab. Embedded shows the checkout inside the product and sales pages (ScalePay recommends the embed to pass affiliate referrals).">
                      <select id="p-scaledisplay" value={product.scaleDisplay} onChange={(event) => set("scaleDisplay", event.target.value as AdminProduct["scaleDisplay"])} className="field">
                        <option value="button">Button — opens the ScalePay checkout in a new tab</option>
                        <option value="embed">Embedded — show the ScalePay checkout on the page</option>
                      </select>
                    </Field>
                    <Field label="ScalePay product ID (optional)" htmlFor="p-scalepid" hint="Only needed when ScalePay sends a product ID that differs from the campaign ID in the link.">
                      <input id="p-scalepid" value={product.scaleProductId} onChange={(event) => set("scaleProductId", event.target.value)} maxLength={200} placeholder="e.g. 6f1c2a…" className="field" />
                    </Field>
                  </div>
                  <Field label="What you get (optional)" htmlFor="p-scalenote" hint="Short note shown only on ScalePay orders: on the order confirmation and in My Purchases, so buyers who are told to wait for ScalePay confirmation know where the files will appear.">
                    <input id="p-scalenote" value={product.scaleNote} onChange={(event) => set("scaleNote", event.target.value)} maxLength={300} placeholder="e.g. 12 PDF templates and a setup guide. Files appear under Downloads in My Purchases after ScalePay confirms your payment." className="field" />
                  </Field>
                </div>
                {product.scaleCheckoutUrl.trim() ? (
                  <p className="mt-2.5 text-[11.5px] text-emerald-500">
                    ScalePay checkout is active for this product{product.scaleCampaignId ? ` (campaign ${product.scaleCampaignId})` : ""}. Make sure the ScalePay webhook points to /api/webhooks/scale.
                  </p>
                ) : product.scaleProductId.trim() ? (
                  <p className="mt-2.5 text-[11.5px] text-amber-500">Add the ScalePay checkout link or embed code to enable ScalePay checkout, or clear the ScalePay product ID to use the sales method above.</p>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Download limit" htmlFor="p-dlimit" hint="0 = unlimited">
                  <input id="p-dlimit" type="number" min={0} max={100000} value={product.downloadLimit} onChange={(event) => set("downloadLimit", Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="field" />
                </Field>
                <Field label="Access days" htmlFor="p-adays" hint="0 = lifetime">
                  <input id="p-adays" type="number" min={0} max={36500} value={product.accessDays} onChange={(event) => set("accessDays", Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="field" />
                </Field>
              </div>

              {product.productType === "bundle" && (
                <div className="sm:col-span-2">
                  <span className="label">Products in this bundle (at least one)</span>
                  {bundleOptions.length === 0 ? (
                    <p className="text-[13px] text-slate-500">No other products exist yet. Create the individual products first.</p>
                  ) : (
                    <div className="grid max-h-64 gap-1.5 overflow-y-auto rounded-xl border border-slate-200/70 p-2 sm:grid-cols-2">
                      {bundleOptions.map((option) => (
                        <label key={option.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-slate-700 hover:bg-slate-50">
                          <input type="checkbox" checked={product.bundleProductIds.includes(option.id)} onChange={() => toggleBundleItem(option.id)} className="h-4 w-4 accent-blue-600" />
                          <span className="min-w-0 flex-1 truncate">{option.title || "Untitled product"}</span>
                          <span className="shrink-0 text-[11px] text-slate-500">{option.finalPriceCents === 0 ? "Free" : `${(option.finalPriceCents / 100).toFixed(2)}`}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  <p className="mt-1.5 text-[11px] text-slate-500">Buying the bundle grants every selected product to the buyer. Products already owned directly in the same order are not granted twice.</p>
                </div>
              )}
            </section>

            <section className="mkt-card p-4 sm:p-5">
              <h2 className="mkt-heading text-base font-semibold text-slate-900">Product files</h2>
              <p className="mt-1 text-[12px] text-slate-500">Files are stored privately. Buyers get signed, expiring links after a verified payment. Max file size 200 MB.</p>
              {isNew ? (
                <p className="mt-3 rounded-xl border border-blue-400/30 bg-blue-400/10 px-3.5 py-2.5 text-[12.5px] text-blue-400">Save the product first to unlock file uploads.</p>
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="w-28">
                      <label htmlFor="p-file-version" className="label">Version</label>
                      <input id="p-file-version" value={fileVersion} onChange={(event) => setFileVersion(event.target.value)} maxLength={30} className="field !py-2 text-[13px]" />
                    </div>
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={busy !== ""} className="btn-primary !px-4 !py-2 text-[12.5px]">
                      {busy === "file" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload file
                    </button>
                    <input ref={fileRef} type="file" className="hidden" onChange={(event) => void uploadFile(event.target.files?.[0])} />
                    <span className="text-[11px] text-slate-500">PDF, EPUB, ZIP, DOCX, XLSX, CSV, PNG, JPG, SVG, MP3, WAV, MP4 and more.</span>
                  </div>

                  {product.files.length === 0 ? (
                    <p className="mt-4 text-[13px] text-slate-500">No files uploaded yet.</p>
                  ) : (
                    <ul className="mt-4 space-y-2">
                      {product.files.map((file) => {
                        const edit = fileEdits[file.id] ?? { version: file.version, downloadable: file.downloadable };
                        return (
                          <li key={file.id} className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <span className="flex min-w-0 items-center gap-2">
                                <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                                <span className="min-w-0">
                                  <span className="block truncate text-[13px] font-semibold text-slate-900">{file.filename}</span>
                                  <span className="block text-[11px] text-slate-500">{formatBytes(file.size)} · {file.mimeType} · added {formatShortDate(file.createdAt)}</span>
                                </span>
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="flex items-center gap-1.5 text-[12px] text-slate-600">
                                  v
                                  <input value={edit.version} onChange={(event) => setFileEdits((current) => ({ ...current, [file.id]: { ...edit, version: event.target.value } }))} maxLength={30} aria-label={`Version for ${file.filename}`} className="field !w-16 !py-1 text-[12px]" />
                                </label>
                                <label className="flex items-center gap-1.5 text-[12px] text-slate-600">
                                  <input type="checkbox" checked={edit.downloadable} onChange={(event) => setFileEdits((current) => ({ ...current, [file.id]: { ...edit, downloadable: event.target.checked } }))} className="h-3.5 w-3.5 accent-blue-600" />
                                  Downloadable
                                </label>
                                <button type="button" onClick={() => void saveFileMeta(file.id, file.filename)} disabled={busy !== "" || !fileEdits[file.id]} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                                  {busy === `file-edit:${file.id}` && <Loader2 className="h-3 w-3 animate-spin" />} Save
                                </button>
                                <button type="button" onClick={() => void deleteFile(file.id, file.filename)} disabled={busy !== ""} aria-label={`Delete ${file.filename}`} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-400/10 disabled:opacity-50">
                                  {busy === `file-del:${file.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                                </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </section>
          </>
        )}

        {tab === "sales" && (
          <section>
            <div className="mkt-card mb-4 p-4">
              <h2 className="mkt-heading text-base font-semibold text-slate-900">Sales page builder</h2>
              <p className="mt-1 text-[12px] text-slate-500">
                Build the dedicated sales page for this product. Sections are saved with the product (use Save, Save draft or Publish at the top). The public page lives at{" "}
                <code>/marketplace/product/{product.slug || "your-slug"}/sales</code>. Drag sections to reorder, change backgrounds, add images, video, buttons and links.
              </p>
            </div>
            <SalesPageBuilder
              sections={product.salesSections}
              onChange={(next) => set("salesSections", next)}
              product={builderProduct}
              templates={templates}
              onTemplatesChange={setTemplates}
            />
          </section>
        )}

        {tab === "seo" && (
          <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <div className="sm:col-span-2">
              <h2 className="mkt-heading text-base font-semibold text-slate-900">Search engine listing</h2>
              <p className="mt-1 text-[12px] text-slate-500">Only published, public products are indexed and included in the sitemap. Canonical URL: <code>/marketplace/product/{product.slug || "your-slug"}</code></p>
            </div>
            <div className="rounded-xl border border-slate-200/70 bg-slate-50/60 p-4 sm:col-span-2">
              <p className="text-[11px] text-emerald-600">trytools.cloud › marketplace › product › {product.slug || "your-slug"}</p>
              <p className="mt-1 text-[16px] font-medium text-[#5cc8ff]">{product.seoTitle || product.title || "Product title"}</p>
              <p className="mt-0.5 line-clamp-2 text-[12.5px] text-slate-600">{product.seoDescription || product.shortDescription || "Add a short description to control how this product appears in search results."}</p>
            </div>
            <div className="sm:col-span-2">
              <Field label="SEO title" htmlFor="p-seotitle" hint={`${(product.seoTitle || product.title).length} characters. Aim for 50–60.`}>
                <input id="p-seotitle" value={product.seoTitle} onChange={(event) => set("seoTitle", event.target.value)} maxLength={180} placeholder={product.title || "Defaults to the product name"} className="field" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="SEO description" htmlFor="p-seodesc" hint={`${product.seoDescription.length} characters. Aim for 140–160.`}>
                <textarea id="p-seodesc" value={product.seoDescription} onChange={(event) => set("seoDescription", event.target.value)} rows={3} maxLength={320} placeholder="Defaults to the short description." className="field" />
              </Field>
            </div>
          </section>
        )}
      </div>

      {!isNew && (
        <section className="mkt-card mt-5 p-4">
          <h2 className="mkt-heading mb-2 text-[13px] font-semibold text-slate-900">More actions</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void runLifecycle("duplicate")} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
              {busy === "duplicate" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />} Duplicate
            </button>
            <button type="button" onClick={() => void runLifecycle("archive")} disabled={busy !== "" || product.status === "archived"} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
              {busy === "archive" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Archive className="h-3.5 w-3.5" />} Archive
            </button>
            <button type="button" onClick={() => void runLifecycle("delete")} disabled={busy !== ""} className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold text-rose-500 transition hover:bg-rose-400/10 disabled:opacity-50">
              {busy === "delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Delete product
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
