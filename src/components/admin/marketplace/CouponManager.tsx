"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Pencil, Ticket, Trash2 } from "lucide-react";
import { postJson } from "@/lib/marketplace/client";
import { centsToInput, formatShortDate } from "@/lib/marketplace/core";
import type { CouponView } from "@/lib/marketplace/types";

type FormState = {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: string;
  appliesTo: "all" | "products" | "categories";
  productIds: string[];
  categoryIds: string[];
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  perCustomerLimit: string;
  minOrder: string;
  active: boolean;
  description: string;
};

const EMPTY: FormState = {
  id: "",
  code: "",
  type: "percent",
  value: "10",
  appliesTo: "all",
  productIds: [],
  categoryIds: [],
  startsAt: "",
  endsAt: "",
  usageLimit: "0",
  perCustomerLimit: "0",
  minOrder: "",
  active: true,
  description: "",
};

function toLocalInput(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function CouponManager({
  coupons,
  products,
  categories,
}: {
  coupons: CouponView[];
  products: { id: string; title: string }[];
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleId(key: "productIds" | "categoryIds", id: string) {
    setForm((current) => {
      const list = current[key];
      return { ...current, [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] };
    });
  }

  function startEdit(coupon: CouponView) {
    setForm({
      id: coupon.id,
      code: coupon.code,
      type: coupon.type,
      value: coupon.type === "percent" ? String(coupon.value) : centsToInput(coupon.value),
      appliesTo: coupon.appliesTo,
      productIds: coupon.productIds,
      categoryIds: coupon.categoryIds,
      startsAt: toLocalInput(coupon.startsAt),
      endsAt: toLocalInput(coupon.endsAt),
      usageLimit: String(coupon.usageLimit),
      perCustomerLimit: String(coupon.perCustomerLimit),
      minOrder: coupon.minOrderCents > 0 ? centsToInput(coupon.minOrderCents) : "",
      active: coupon.active,
      description: coupon.description,
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const raw = Number(form.value);
    if (!Number.isFinite(raw) || raw <= 0) {
      setError(form.type === "percent" ? "Enter a percentage between 0 and 100." : "Enter the discount amount in dollars, e.g. 5 or 5.50.");
      return;
    }
    const minOrderNum = form.minOrder.trim() ? Number(form.minOrder) : 0;
    if (!Number.isFinite(minOrderNum) || minOrderNum < 0) {
      setError("Minimum order must be 0 or more.");
      return;
    }
    setBusy("save");
    const payload = {
      id: form.id || undefined,
      code: form.code,
      type: form.type,
      value: form.type === "percent" ? raw : Math.round(raw * 100),
      appliesTo: form.appliesTo,
      productIds: form.productIds,
      categoryIds: form.categoryIds,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : "",
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : "",
      usageLimit: Number(form.usageLimit) || 0,
      perCustomerLimit: Number(form.perCustomerLimit) || 0,
      minOrderCents: Math.round(minOrderNum * 100),
      active: form.active,
      description: form.description,
    };
    const res = await postJson("/api/admin/marketplace/coupons", payload);
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not save the coupon.");
      return;
    }
    setNotice(form.id ? `Coupon ${form.code.toUpperCase()} updated.` : `Coupon ${form.code.toUpperCase()} created.`);
    setForm(EMPTY);
    router.refresh();
  }

  async function remove(coupon: CouponView) {
    if (!window.confirm(`Delete the coupon "${coupon.code}"? Past redemptions stay in order history.`)) return;
    setBusy(`del:${coupon.id}`);
    setError("");
    setNotice("");
    const res = await postJson(`/api/admin/marketplace/coupons/${coupon.id}`, {}, "DELETE");
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not delete the coupon.");
      return;
    }
    if (form.id === coupon.id) setForm(EMPTY);
    setNotice("Coupon deleted.");
    router.refresh();
  }

  const statusOf = (coupon: CouponView): { label: string; tone: string } => {
    const now = Date.now();
    if (!coupon.active) return { label: "Inactive", tone: "bg-slate-400/15 text-slate-500" };
    if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) return { label: "Scheduled", tone: "bg-blue-400/15 text-blue-400" };
    if (coupon.endsAt && new Date(coupon.endsAt).getTime() < now) return { label: "Expired", tone: "bg-amber-400/15 text-amber-500" };
    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) return { label: "Limit reached", tone: "bg-amber-400/15 text-amber-500" };
    return { label: "Active", tone: "bg-emerald-400/15 text-emerald-500" };
  };

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900">Coupons</h1>
      <p className="mt-0.5 text-[13px] text-slate-500">Percentage or fixed-amount discounts for the whole order, selected products or selected categories. Set limits, dates and minimum order values.</p>

      {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-500">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-500">{notice}</p>}

      <form onSubmit={save} className="mkt-card mt-4 space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="mkt-heading flex items-center gap-2 text-base font-semibold text-slate-900">
            <Ticket className="h-4 w-4 text-[#5cc8ff]" /> {form.id ? `Edit coupon ${form.code}` : "Create coupon"}
          </h2>
          {form.id && (
            <button type="button" onClick={() => setForm(EMPTY)} className="text-[12px] font-medium text-slate-500 hover:text-slate-900">
              Cancel edit / new coupon
            </button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="cp-code" className="label">Coupon code</label>
            <input id="cp-code" value={form.code} onChange={(event) => set("code", event.target.value.toUpperCase().replace(/\s+/g, ""))} maxLength={40} placeholder="LAUNCH20" className="field uppercase" />
          </div>
          <div>
            <label htmlFor="cp-type" className="label">Discount type</label>
            <select id="cp-type" value={form.type} onChange={(event) => set("type", event.target.value as FormState["type"])} className="field">
              <option value="percent">Percentage off</option>
              <option value="fixed">Fixed amount off</option>
            </select>
          </div>
          <div>
            <label htmlFor="cp-value" className="label">{form.type === "percent" ? "Percent off (1–100)" : "Amount off (store currency)"}</label>
            <input id="cp-value" value={form.value} onChange={(event) => set("value", event.target.value)} inputMode="decimal" placeholder={form.type === "percent" ? "10" : "5.00"} className="field" />
          </div>
          <div>
            <label htmlFor="cp-applies" className="label">Applies to</label>
            <select id="cp-applies" value={form.appliesTo} onChange={(event) => set("appliesTo", event.target.value as FormState["appliesTo"])} className="field">
              <option value="all">Whole order</option>
              <option value="products">Selected products</option>
              <option value="categories">Selected categories</option>
            </select>
          </div>
          <div>
            <label htmlFor="cp-min" className="label">Minimum order (optional)</label>
            <input id="cp-min" value={form.minOrder} onChange={(event) => set("minOrder", event.target.value)} inputMode="decimal" placeholder="e.g. 20.00" className="field" />
          </div>
          <div>
            <label htmlFor="cp-desc" className="label">Internal note (optional)</label>
            <input id="cp-desc" value={form.description} onChange={(event) => set("description", event.target.value)} maxLength={200} placeholder="Spring campaign" className="field" />
          </div>
          <div>
            <label htmlFor="cp-start" className="label">Starts (optional)</label>
            <input id="cp-start" type="datetime-local" value={form.startsAt} onChange={(event) => set("startsAt", event.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="cp-end" className="label">Ends (optional)</label>
            <input id="cp-end" type="datetime-local" value={form.endsAt} onChange={(event) => set("endsAt", event.target.value)} className="field" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cp-usage" className="label">Total uses</label>
              <input id="cp-usage" type="number" min={0} value={form.usageLimit} onChange={(event) => set("usageLimit", event.target.value)} className="field" />
            </div>
            <div>
              <label htmlFor="cp-per" className="label">Per customer</label>
              <input id="cp-per" type="number" min={0} value={form.perCustomerLimit} onChange={(event) => set("perCustomerLimit", event.target.value)} className="field" />
            </div>
          </div>
        </div>
        <p className="-mt-1 text-[11px] text-slate-500">Use 0 for unlimited uses. Per-customer limits are checked by account or billing email.</p>

        {form.appliesTo === "products" && (
          <div>
            <span className="label">Products this coupon applies to</span>
            {products.length === 0 ? (
              <p className="text-[12px] text-slate-500">No products exist yet.</p>
            ) : (
              <div className="grid max-h-48 gap-1 overflow-y-auto rounded-xl border border-slate-200/70 p-2 sm:grid-cols-2">
                {products.map((product) => (
                  <label key={product.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] text-slate-700 hover:bg-slate-50">
                    <input type="checkbox" checked={form.productIds.includes(product.id)} onChange={() => toggleId("productIds", product.id)} className="h-3.5 w-3.5 accent-blue-600" />
                    <span className="truncate">{product.title}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        {form.appliesTo === "categories" && (
          <div>
            <span className="label">Categories this coupon applies to</span>
            {categories.length === 0 ? (
              <p className="text-[12px] text-slate-500">No categories exist yet.</p>
            ) : (
              <div className="grid max-h-48 gap-1 overflow-y-auto rounded-xl border border-slate-200/70 p-2 sm:grid-cols-2">
                {categories.map((category) => (
                  <label key={category.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] text-slate-700 hover:bg-slate-50">
                    <input type="checkbox" checked={form.categoryIds.includes(category.id)} onChange={() => toggleId("categoryIds", category.id)} className="h-3.5 w-3.5 accent-blue-600" />
                    <span className="truncate">{category.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700">
          <input type="checkbox" checked={form.active} onChange={(event) => set("active", event.target.checked)} className="h-4 w-4 accent-blue-600" />
          Coupon is active
        </label>

        <button type="submit" disabled={busy === "save"} className="btn-primary !px-4 !py-2 text-[13px]">
          {busy === "save" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {form.id ? "Save coupon" : "Create coupon"}
        </button>
      </form>

      {coupons.length === 0 ? (
        <div className="mkt-card mt-4 p-8 text-center text-sm text-slate-500">No coupons yet. Create the first one above.</div>
      ) : (
        <div className="mkt-card mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead className="border-b border-slate-200/60">
              <tr className="text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-3 py-2.5">Code</th>
                <th className="px-3 py-2.5">Discount</th>
                <th className="px-3 py-2.5">Applies to</th>
                <th className="px-3 py-2.5">Window</th>
                <th className="px-3 py-2.5">Used / limit</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 text-[12.5px]">
              {coupons.map((coupon) => {
                const status = statusOf(coupon);
                return (
                  <tr key={coupon.id} className="hover:bg-slate-50/60">
                    <td className="px-3 py-2.5">
                      <span className="font-mono font-semibold text-slate-900">{coupon.code}</span>
                      {coupon.description && <span className="block text-[11px] text-slate-500">{coupon.description}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">{coupon.type === "percent" ? `${coupon.value}% off` : `${(coupon.value / 100).toFixed(2)} off`}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {coupon.appliesTo === "all" ? "Whole order" : coupon.appliesTo === "products" ? `${coupon.productIds.length} product(s)` : `${coupon.categoryIds.length} category(ies)`}
                      {coupon.minOrderCents > 0 && <span className="block text-[11px] text-slate-500">Min order {(coupon.minOrderCents / 100).toFixed(2)}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {coupon.startsAt || coupon.endsAt ? (
                        <>
                          {coupon.startsAt ? formatShortDate(coupon.startsAt) : "Now"} → {coupon.endsAt ? formatShortDate(coupon.endsAt) : "No end"}
                        </>
                      ) : (
                        "Always"
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {coupon.usedCount} / {coupon.usageLimit > 0 ? coupon.usageLimit : "∞"}
                      <span className="block text-[11px] text-slate-500">Per customer: {coupon.perCustomerLimit > 0 ? coupon.perCustomerLimit : "∞"}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${status.tone}`}>{status.label}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <button type="button" onClick={() => startEdit(coupon)} aria-label={`Edit ${coupon.code}`} title="Edit" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => void remove(coupon)} disabled={busy !== ""} aria-label={`Delete ${coupon.code}`} title="Delete" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-400/10 disabled:opacity-40">
                          {busy === `del:${coupon.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
