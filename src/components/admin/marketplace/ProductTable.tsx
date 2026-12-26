"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Archive, CheckSquare, Copy, Download, ExternalLink, Loader2, Plus, Square, Trash2, Upload } from "lucide-react";
import { PRODUCT_STATUSES, PRODUCT_TYPES, formatShortDate } from "@/lib/marketplace/core";
import type { AdminProductSummary } from "@/lib/marketplace/types";
import { postJson } from "@/lib/marketplace/client";

const BULK_ACTIONS = [
  { value: "publish", label: "Publish selected" },
  { value: "draft", label: "Move to draft" },
  { value: "feature", label: "Mark as featured" },
  { value: "unfeature", label: "Remove featured" },
  { value: "archive", label: "Archive selected" },
  { value: "delete", label: "Delete selected (soft)" },
];

export default function ProductTable({
  items,
  total,
  page,
  pageCount,
  query,
}: {
  items: AdminProductSummary[];
  total: number;
  page: number;
  pageCount: number;
  query: { q: string; status: string; type: string };
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("publish");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const importFileRef = useRef<HTMLInputElement>(null);

  const allSelected = items.length > 0 && items.every((item) => selected.includes(item.id));

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  function pageHref(targetPage: number): string {
    const params = new URLSearchParams();
    if (query.q) params.set("q", query.q);
    if (query.status) params.set("status", query.status);
    if (query.type) params.set("type", query.type);
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return `/admin/marketplace/products${qs ? `?${qs}` : ""}`;
  }

  async function runBulk() {
    if (!selected.length) return;
    if (bulkAction === "delete" && !window.confirm(`Delete ${selected.length} product(s)? They are removed from the storefront but order history stays.`)) return;
    setBusy("bulk");
    setError("");
    setNotice("");
    const res = await postJson<{ changed?: number }>("/api/admin/marketplace/products/bulk", { ids: selected, action: bulkAction });
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Bulk action failed.");
      return;
    }
    setNotice(`Bulk action applied (${res.data.changed ?? 0} changed).`);
    setSelected([]);
    router.refresh();
  }

  async function rowAction(id: string, action: "duplicate" | "archive" | "delete") {
    if (action === "delete" && !window.confirm("Delete this product? It is removed from the storefront but order history stays.")) return;
    setBusy(`${action}:${id}`);
    setError("");
    setNotice("");
    let res;
    if (action === "duplicate") res = await postJson<{ id?: string }>(`/api/admin/marketplace/products/${id}/duplicate`, {});
    else if (action === "archive") res = await postJson(`/api/admin/marketplace/products/${id}/archive`, {});
    else res = await postJson(`/api/admin/marketplace/products/${id}`, {}, "DELETE");
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Action failed.");
      return;
    }
    if (action === "duplicate") {
      const newId = (res.data as { id?: string }).id;
      if (newId) {
        router.push(`/admin/marketplace/products/${newId}`);
        return;
      }
    }
    setNotice(action === "duplicate" ? "Product duplicated as a draft." : action === "archive" ? "Product archived." : "Product deleted.");
    router.refresh();
  }

  async function runImport() {
    if (!csvText.trim()) {
      setError("Choose a CSV file or paste CSV text first.");
      return;
    }
    setBusy("import");
    setError("");
    setNotice("");
    const res = await postJson<{ created?: number; updated?: number; skipped?: number; errors?: string[] }>("/api/admin/marketplace/products/import", { csv: csvText });
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Import failed.");
      return;
    }
    setNotice(`Import finished: ${res.data.created ?? 0} created, ${res.data.updated ?? 0} updated, ${res.data.skipped ?? 0} skipped.${res.data.errors?.length ? ` Issues: ${res.data.errors.join(" | ")}` : ""}`);
    setCsvText("");
    router.refresh();
  }

  const th = "px-3 py-2.5 text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase";
  const td = "px-3 py-2.5 text-[12.5px] text-slate-600 align-middle";

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mkt-heading text-2xl font-bold text-slate-900">Products</h1>
          <p className="mt-0.5 text-[13px] text-slate-500">{total} {total === 1 ? "product" : "products"} in the catalog (drafts, live and archived).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/admin/marketplace/products/export" className="btn-secondary !px-4 !py-2 text-[12.5px]">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <button type="button" onClick={() => setImportOpen((open) => !open)} className="btn-secondary !px-4 !py-2 text-[12.5px]">
            <Upload className="h-3.5 w-3.5" /> Import CSV
          </button>
          <Link href="/admin/marketplace/products/new" className="btn-primary !px-4 !py-2 text-[12.5px]">
            <Plus className="h-4 w-4" /> Add product
          </Link>
        </div>
      </div>

      <form method="get" action="/admin/marketplace/products" className="mkt-card mt-4 flex flex-wrap items-end gap-2 p-3">
        <div className="min-w-44 flex-1">
          <label htmlFor="adm-q" className="label">Search</label>
          <input id="adm-q" name="q" defaultValue={query.q} placeholder="Name, slug, SKU, vendor, tag" className="field !py-2 text-[13px]" />
        </div>
        <div className="w-36">
          <label htmlFor="adm-status" className="label">Status</label>
          <select id="adm-status" name="status" defaultValue={query.status} className="field !py-2 text-[13px]">
            <option value="">All statuses</option>
            {PRODUCT_STATUSES.map((status) => (
              <option key={status.id} value={status.id}>{status.label}</option>
            ))}
          </select>
        </div>
        <div className="w-40">
          <label htmlFor="adm-type" className="label">Type</label>
          <select id="adm-type" name="type" defaultValue={query.type} className="field !py-2 text-[13px]">
            <option value="">All types</option>
            {PRODUCT_TYPES.map((type) => (
              <option key={type.id} value={type.id}>{type.label}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]">Filter</button>
        {(query.q || query.status || query.type) && (
          <Link href="/admin/marketplace/products" className="btn-secondary !px-4 !py-2 text-[13px]">Reset</Link>
        )}
      </form>

      {importOpen && (
        <div className="mkt-card mt-3 p-4">
          <h2 className="mkt-heading text-[14px] font-semibold text-slate-900">Import products from CSV</h2>
          <p className="mt-1 text-[12px] text-slate-500">
            Use the exported file as a template. Rows are matched to existing products by <code>id</code>, <code>slug</code> or <code>sku</code>, otherwise a new product is created. Columns: title, slug, short_description, status, type, sku, price, sale_price, currency, categories (slugs separated by ;), tags, keywords, vendor, featured, bestseller, sales_mode, external_url, download_limit, access_days, seo_title, seo_description.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => importFileRef.current?.click()} className="btn-secondary !px-3.5 !py-2 text-[12px]">
              Choose CSV file
            </button>
            <input
              ref={importFileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (file) setCsvText((await file.text()).slice(0, 2_000_000));
                if (importFileRef.current) importFileRef.current.value = "";
              }}
            />
            <span className="text-[12px] text-slate-500">or paste the CSV below</span>
          </div>
          <textarea value={csvText} onChange={(event) => setCsvText(event.target.value)} rows={5} placeholder="title,price,status,type,categories&#10;My new ebook,19,published,ebook,ebooks" className="field mt-2 font-mono text-[12px]" />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => void runImport()} disabled={busy === "import"} className="btn-primary !px-4 !py-2 text-[12.5px]">
              {busy === "import" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Import products
            </button>
            <button type="button" onClick={() => { setImportOpen(false); setCsvText(""); }} className="btn-secondary !px-4 !py-2 text-[12.5px]">Close</button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-500">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-500">{notice}</p>}

      {selected.length > 0 && (
        <div className="mkt-card mt-3 flex flex-wrap items-center gap-2 p-3">
          <span className="text-[12.5px] font-semibold text-slate-800">{selected.length} selected</span>
          <select value={bulkAction} onChange={(event) => setBulkAction(event.target.value)} aria-label="Bulk action" className="field !w-auto !py-2 text-[12.5px]">
            {BULK_ACTIONS.map((action) => (
              <option key={action.value} value={action.value}>{action.label}</option>
            ))}
          </select>
          <button type="button" onClick={() => void runBulk()} disabled={busy === "bulk"} className="btn-primary !px-4 !py-2 text-[12.5px]">
            {busy === "bulk" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Apply
          </button>
          <button type="button" onClick={() => setSelected([])} className="text-[12px] font-medium text-slate-500 hover:text-slate-900">Clear selection</button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="mkt-card mt-4 p-10 text-center">
          <h2 className="mkt-heading text-lg font-semibold text-slate-900">No products found</h2>
          <p className="mt-1 text-sm text-slate-500">{query.q || query.status || query.type ? "No product matches these filters." : "Add your first product to open the store."}</p>
          <Link href="/admin/marketplace/products/new" className="btn-primary mt-4">
            <Plus className="h-4 w-4" /> Add product
          </Link>
        </div>
      ) : (
        <div className="mkt-card mt-4 overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse">
            <thead className="border-b border-slate-200/60">
              <tr>
                <th className={`${th} w-8`}>
                  <button
                    type="button"
                    aria-label={allSelected ? "Clear selection" : "Select all products on this page"}
                    onClick={() => setSelected(allSelected ? [] : items.map((item) => item.id))}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    {allSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                  </button>
                </th>
                <th className={th}>Product</th>
                <th className={th}>Status</th>
                <th className={th}>Type</th>
                <th className={th}>Price</th>
                <th className={th}>Categories</th>
                <th className={th}>Sales / views</th>
                <th className={th}>Updated</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60">
                  <td className={td}>
                    <button
                      type="button"
                      aria-label={`Select ${item.title}`}
                      aria-pressed={selected.includes(item.id)}
                      onClick={() => toggle(item.id)}
                      className="text-slate-500 hover:text-slate-900"
                    >
                      {selected.includes(item.id) ? <CheckSquare className="h-4 w-4 text-brand-600" /> : <Square className="h-4 w-4" />}
                    </button>
                  </td>
                  <td className={td}>
                    <div className="flex items-center gap-2.5">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" className="h-10 w-14 shrink-0 rounded-lg border border-slate-200 object-cover" />
                      ) : (
                        <span className="grid h-10 w-14 shrink-0 place-items-center rounded-lg bg-slate-100 text-[9px] text-slate-400">No image</span>
                      )}
                      <div className="min-w-0">
                        <Link href={`/admin/marketplace/products/${item.id}`} className="block max-w-[220px] truncate font-semibold text-slate-900 hover:text-brand-600">
                          {item.title}
                        </Link>
                        <span className="block max-w-[220px] truncate text-[11px] text-slate-500">/{item.slug}</span>
                      </div>
                    </div>
                  </td>
                  <td className={td}>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${item.status === "published" ? "bg-emerald-400/15 text-emerald-500" : item.status === "draft" ? "bg-amber-400/15 text-amber-500" : item.status === "scheduled" ? "bg-blue-400/15 text-blue-400" : "bg-slate-400/15 text-slate-500"}`}>
                      {item.status}
                    </span>
                    {item.featured && <span className="mt-1 block text-[10px] font-semibold text-[#ffb547]">Featured</span>}
                  </td>
                  <td className={td}>{item.typeLabel}</td>
                  <td className={td}>
                    <span className="font-semibold text-slate-800">{item.finalPriceCents === 0 ? "Free" : `${(item.finalPriceCents / 100).toFixed(2)} ${item.currency}`}</span>
                    {item.salePriceCents !== null && item.salePriceCents < item.priceCents && (
                      <span className="block text-[11px] text-slate-400 line-through">{(item.priceCents / 100).toFixed(2)} {item.currency}</span>
                    )}
                  </td>
                  <td className={td}>
                    <span className="block max-w-[150px] truncate" title={item.categoryNames.join(", ")}>{item.categoryNames[0] || "—"}</span>
                  </td>
                  <td className={td}>
                    {item.salesCount} / {item.viewCount}
                    <span className="block text-[11px] text-slate-400">{item.fileCount} {item.fileCount === 1 ? "file" : "files"}</span>
                  </td>
                  <td className={td}>{formatShortDate(item.updatedAt)}</td>
                  <td className={`${td} text-right`}>
                    <div className="flex flex-wrap justify-end gap-1">
                      <Link href={`/admin/marketplace/products/${item.id}`} className="rounded-lg px-2 py-1 text-[12px] font-semibold text-brand-600 hover:bg-blue-400/10">Edit</Link>
                      {item.status === "published" && (
                        <a href={`/marketplace/product/${item.slug}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${item.title} live`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button type="button" onClick={() => void rowAction(item.id, "duplicate")} disabled={busy !== ""} aria-label={`Duplicate ${item.title}`} title="Duplicate" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
                        {busy === `duplicate:${item.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <button type="button" onClick={() => void rowAction(item.id, "archive")} disabled={busy !== "" || item.status === "archived"} aria-label={`Archive ${item.title}`} title="Archive" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40">
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => void rowAction(item.id, "delete")} disabled={busy !== ""} aria-label={`Delete ${item.title}`} title="Delete" className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-400/10 hover:text-rose-500 disabled:opacity-50">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pageCount > 1 && (
        <nav aria-label="Products pagination" className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[12.5px]">
          {page > 1 && <Link href={pageHref(page - 1)} className="btn-secondary !px-3.5 !py-1.5 text-[12.5px]">← Previous</Link>}
          <span className="text-slate-500">Page {page} of {pageCount}</span>
          {page < pageCount && <Link href={pageHref(page + 1)} className="btn-secondary !px-3.5 !py-1.5 text-[12.5px]">Next →</Link>}
        </nav>
      )}
    </div>
  );
}
