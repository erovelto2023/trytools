"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  KeyRound,
  Laptop,
  Link2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import CopyKeyButton from "@/components/licensing/CopyKeyButton";
import FeatureCheckboxes from "@/components/licensing/FeatureCheckboxes";
import type {
  AdminLicenseAppView,
  AdminLicenseView,
  AdminLicensingData,
  LicenseAppView,
  LicenseView,
} from "@/lib/licensing/types";

type ApiData = Record<string, any>;

type CreateFormState = {
  appId: string;
  quantity: string;
  plan: string;
  customerName: string;
  customerEmail: string;
  maxDevices: string;
  expiresAt: string;
  notes: string;
  features: string[];
};

type EditFormState = {
  plan: string;
  customerName: string;
  customerEmail: string;
  maxDevices: string;
  expiresAt: string;
  notes: string;
  versionLimit: string;
  features: string[];
};

const STATUS_STYLE: Record<LicenseView["status"], string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  expired: "bg-amber-50 text-amber-700 ring-amber-200",
  revoked: "bg-rose-50 text-rose-700 ring-rose-200",
  suspended: "bg-slate-100 text-slate-700 ring-slate-300",
};

const STATUS_LABEL: Record<LicenseView["status"], string> = {
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
  suspended: "Suspended",
};

const TINY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const TINY_DANGER =
  "inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function toDateInput(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

async function readApi(response: Response): Promise<ApiData> {
  const data = await response.json().catch(() => ({}));
  return data && typeof data === "object" ? (data as ApiData) : {};
}

function emptyCreateForm(appId: string): CreateFormState {
  return {
    appId,
    quantity: "1",
    plan: "Standard",
    customerName: "",
    customerEmail: "",
    maxDevices: "",
    expiresAt: "",
    notes: "",
    features: [],
  };
}

export default function AdminLicenseManager({ initial }: { initial: AdminLicensingData }) {
  const [apps, setApps] = useState<AdminLicenseAppView[]>(initial.apps);
  const [licenses, setLicenses] = useState<AdminLicenseView[]>(initial.licenses);
  const { products } = initial;

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [linkBusy, setLinkBusy] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormState>(() =>
    emptyCreateForm(initial.apps[0]?.id ?? "")
  );
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState("");

  const [search, setSearch] = useState("");
  const [appFilter, setAppFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState<EditFormState>({
    plan: "",
    customerName: "",
    customerEmail: "",
    maxDevices: "",
    expiresAt: "",
    notes: "",
    versionLimit: "",
    features: [],
  });
  const [rowBusy, setRowBusy] = useState("");
  const [deleteId, setDeleteId] = useState("");

  const stats = useMemo(() => {
    const licenseCount = apps.reduce((sum, app) => sum + app.licenseCount, 0);
    const deviceCount = apps.reduce((sum, app) => sum + app.activationCount, 0);
    const buyers = new Set(
      licenses
        .map((license) => license.buyerUserId || license.customerEmail.trim().toLowerCase())
        .filter(Boolean)
    ).size;
    return { apps: apps.length, licenseCount, deviceCount, buyers };
  }, [apps, licenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return licenses.filter((license) => {
      if (appFilter !== "all" && license.appId !== appFilter) return false;
      if (statusFilter !== "all" && license.status !== statusFilter) return false;
      if (!q) return true;
      return [license.key, license.appName, license.customerName, license.customerEmail, license.plan, license.notes, license.orderNumber]
        .some((value) => String(value ?? "").toLowerCase().includes(q));
    });
  }, [licenses, search, appFilter, statusFilter]);

  const selectedCreateApp = apps.find((app) => app.id === createForm.appId);
  const hasFilters = search.trim() !== "" || appFilter !== "all" || statusFilter !== "all";

  function adjustApp(
    appId: string,
    delta: { licenseCount?: number; activationCount?: number }
  ) {
    setApps((current) =>
      current.map((app) =>
        app.id === appId
          ? {
              ...app,
              licenseCount: Math.max(0, app.licenseCount + (delta.licenseCount ?? 0)),
              activationCount: Math.max(0, app.activationCount + (delta.activationCount ?? 0)),
            }
          : app
      )
    );
  }

  function mergeLicense(licenseId: string, patch: Partial<LicenseView>) {
    setLicenses((current) =>
      current.map((item) => (item.id === licenseId ? { ...item, ...patch } : item))
    );
  }

  async function linkProduct(appId: string, productId: string) {
    if (linkBusy) return;
    setNotice("");
    setError("");
    const product = products.find((item) => item.id === productId);
    setLinkBusy(appId);
    try {
      const response = await fetch(`/api/admin/licensing/apps/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketplaceProductId: productId }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the product link."));
      const updated = data.app as Partial<LicenseAppView>;
      setApps((current) =>
        current.map((app) => {
          if (app.id === appId) {
            return {
              ...app,
              ...updated,
              linkedProductTitle: product?.title ?? "",
              linkedProductSlug: product?.slug ?? "",
              linkedProductType: product?.productType ?? "",
            };
          }
          if (productId && app.marketplaceProductId === productId) {
            return {
              ...app,
              marketplaceProductId: "",
              linkedProductTitle: "",
              linkedProductSlug: "",
              linkedProductType: "",
            };
          }
          return app;
        })
      );
      setNotice(
        productId
          ? `Linked ${updated.name ?? "app"} to ${product?.title ?? "the product"}. Paid orders now issue a license key for this app.`
          : `Removed the marketplace link from ${updated.name ?? "the app"}. New orders will not issue keys for it.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the product link.");
    } finally {
      setLinkBusy("");
    }
  }

  async function createLicenses(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    setError("");
    setCreateError("");
    if (!createForm.appId) {
      setCreateError("Choose an app.");
      return;
    }
    setCreateBusy(true);
    try {
      const body: Record<string, unknown> = {
        appId: createForm.appId,
        quantity: createForm.quantity,
        plan: createForm.plan,
        customerName: createForm.customerName,
        customerEmail: createForm.customerEmail,
        expiresAt: createForm.expiresAt || null,
        notes: createForm.notes,
        features: createForm.features,
      };
      if (createForm.maxDevices.trim() !== "") body.maxDevices = createForm.maxDevices;
      const response = await fetch("/api/admin/licensing/licenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not create license keys."));
      const created = Array.isArray(data.licenses) ? (data.licenses as AdminLicenseView[]) : [];
      setLicenses((current) => [...created, ...current]);
      adjustApp(createForm.appId, { licenseCount: created.length });
      setNotice(
        `Created ${created.length} license ${created.length === 1 ? "key" : "keys"} for ${created[0]?.appName ?? "the app"}.`
      );
      setCreateForm(emptyCreateForm(createForm.appId));
      setShowCreate(false);
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : "Could not create license keys.");
    } finally {
      setCreateBusy(false);
    }
  }

  function startEdit(license: AdminLicenseView) {
    setEditingId(license.id);
    setDeleteId("");
    setEditForm({
      plan: license.plan,
      customerName: license.customerName,
      customerEmail: license.customerEmail,
      maxDevices: String(license.maxDevices),
      expiresAt: toDateInput(license.expiresAt),
      notes: license.notes,
      versionLimit: license.versionLimit,
      features: license.features,
    });
  }

  async function saveEdit(license: AdminLicenseView) {
    setNotice("");
    setError("");
    setRowBusy(`edit:${license.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: editForm.plan,
          customerName: editForm.customerName,
          customerEmail: editForm.customerEmail,
          maxDevices: editForm.maxDevices,
          expiresAt: editForm.expiresAt || null,
          notes: editForm.notes,
          versionLimit: editForm.versionLimit,
          features: editForm.features,
        }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the license."));
      mergeLicense(license.id, data.license as Partial<LicenseView>);
      setEditingId("");
      setNotice(`Updated the license for ${license.appName}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the license.");
    } finally {
      setRowBusy("");
    }
  }

  async function toggleStatus(license: AdminLicenseView) {
    setNotice("");
    setError("");
    const nextStatus = license.status === "revoked" ? "active" : "revoked";
    setRowBusy(`toggle:${license.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the license."));
      mergeLicense(license.id, data.license as Partial<LicenseView>);
      setNotice(
        nextStatus === "revoked"
          ? `Revoked ${license.key}. The software can no longer validate this key.`
          : `Restored ${license.key}.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the license.");
    } finally {
      setRowBusy("");
    }
  }

  async function suspendLicense(license: AdminLicenseView) {
    setNotice("");
    setError("");
    const nextStatus = license.status === "suspended" ? "active" : "suspended";
    setRowBusy(`suspend:${license.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the license."));
      mergeLicense(license.id, data.license as Partial<LicenseView>);
      setNotice(
        nextStatus === "suspended"
          ? `Suspended ${license.key}. The app rejects checks with license_suspended until you restore it.`
          : `Restored ${license.key}.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the license.");
    } finally {
      setRowBusy("");
    }
  }

  async function deleteLicense(license: AdminLicenseView) {
    setNotice("");
    setError("");
    setRowBusy(`delete:${license.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, {
        method: "DELETE",
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not delete the license."));
      setLicenses((current) => current.filter((item) => item.id !== license.id));
      adjustApp(license.appId, {
        licenseCount: -1,
        activationCount: -license.activationsUsed,
      });
      setDeleteId("");
      if (editingId === license.id) setEditingId("");
      setNotice(`Deleted ${license.key}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the license.");
    } finally {
      setRowBusy("");
    }
  }

  async function removeDevice(license: AdminLicenseView, deviceId: string) {
    setNotice("");
    setError("");
    setRowBusy(`device:${license.id}:${deviceId}`);
    try {
      const response = await fetch(
        `/api/admin/licensing/licenses/${license.id}/activations?deviceId=${encodeURIComponent(deviceId)}`,
        { method: "DELETE" }
      );
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not remove that device."));
      mergeLicense(license.id, data.license as Partial<LicenseView>);
      if (data.removed) adjustApp(license.appId, { activationCount: -1 });
      setNotice(`Removed ${deviceId} from ${license.key}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove that device.");
    } finally {
      setRowBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Software apps", value: stats.apps, hint: "License apps in the system" },
          { label: "License keys", value: stats.licenseCount, hint: "Across all apps" },
          { label: "Active devices", value: stats.deviceCount, hint: "Activated seats" },
          { label: "Buyers", value: stats.buyers, hint: "In the loaded keys" },
        ].map((item) => (
          <div key={item.label} className="card p-4">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              {item.label}
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">{item.hint}</p>
          </div>
        ))}
      </div>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
          {error}
        </p>
      )}

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900">
              <Link2 className="h-4 w-4 text-slate-500" /> Software apps and products
            </h2>
            <p className="mt-1 max-w-3xl text-[12.5px] leading-5 text-slate-500">
              Link each license app to the marketplace product that sells it. After a buyer pays for a
              linked product, the key is created automatically, added to the order receipt email and
              shown on the order confirmation page. Expiry follows the product access period, and the
              plan starts as Standard.
            </p>
          </div>
          <Link href="/tools/license-manager" className="text-[12px] font-semibold text-brand-600 hover:underline">
            Create or edit apps
          </Link>
        </div>

        {apps.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center">
            <p className="text-sm text-slate-500">
              No license apps yet. Create one in the license tool, then link it to a marketplace
              product here.
            </p>
            <Link href="/tools/license-manager" className="btn-primary mt-3 !px-4 !py-2 text-[13px]">
              Open the license tool
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {apps.map((app) => {
              const linkedMissing = app.marketplaceProductId && !app.linkedProductTitle;
              return (
                <article key={app.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-slate-900">{app.name}</h3>
                      <p className="truncate text-[11.5px] text-slate-500">
                        Owner: {app.ownerName || "Admin"}
                        {app.ownerEmail ? ` · ${app.ownerEmail}` : ""}
                      </p>
                    </div>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                      {app.keyPrefix}
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] text-slate-600">
                    <strong>{app.licenseCount}</strong>{" "}
                    {app.licenseCount === 1 ? "key" : "keys"} ·{" "}
                    <strong>{app.activationCount}</strong> active{" "}
                    {app.activationCount === 1 ? "device" : "devices"} · v{app.version}
                  </p>
                  <label className="mt-3 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Marketplace product
                    <select
                      className="field mt-1.5 w-full"
                      value={app.marketplaceProductId}
                      disabled={linkBusy === app.id}
                      onChange={(event) => linkProduct(app.id, event.target.value)}
                    >
                      <option value="">Not linked — no automatic keys</option>
                      {linkedMissing && (
                        <option value={app.marketplaceProductId}>Linked product (not in list)</option>
                      )}
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.title} — {product.productType.replace(/_/g, " ")} ({product.status})
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="mt-1.5 text-[11.5px] leading-5 text-slate-500">
                    {linkBusy === app.id
                      ? "Saving the product link…"
                      : app.marketplaceProductId
                        ? `Linked to ${app.linkedProductTitle || "a product"}. Each paid order issues one key per unit.`
                        : "Choose a product so buyers get this app's license key after they pay."}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900">
              <KeyRound className="h-4 w-4 text-slate-500" /> License keys
            </h2>
            <p className="mt-1 max-w-3xl text-[12.5px] leading-5 text-slate-500">
              Search keys by customer, email, order or key value. Edit a key, revoke it, remove a
              device or issue a new key for a customer. Keys with a matching customer email appear in
              that user&apos;s Licenses &amp; devices page.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary !px-4 !py-2 text-[13px]"
            disabled={apps.length === 0}
            onClick={() => {
              setCreateError("");
              setCreateForm((form) => ({
                ...form,
                appId: form.appId || apps[0]?.id || "",
              }));
              setShowCreate((open) => !open);
            }}
          >
            <Plus className="h-4 w-4" /> New license key
          </button>
        </div>

        {showCreate && (
          <form onSubmit={createLicenses} className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Issue license keys</h3>
                <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
                  Use the customer email so the buyer can see and manage the key in their account.
                </p>
              </div>
              <button
                type="button"
                className={TINY_BUTTON}
                onClick={() => setShowCreate(false)}
                disabled={createBusy}
              >
                Close
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-[12px] font-medium text-slate-700">
                App
                <select
                  className="field mt-1 w-full"
                  value={createForm.appId}
                  onChange={(event) =>
                    setCreateForm((form) => ({
                      ...form,
                      appId: event.target.value,
                      features: [],
                    }))
                  }
                  required
                >
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name} ({app.keyPrefix})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[12px] font-medium text-slate-700">
                Quantity
                <input
                  type="number"
                  min={1}
                  max={100}
                  className="field mt-1 w-full"
                  value={createForm.quantity}
                  onChange={(event) =>
                    setCreateForm((form) => ({ ...form, quantity: event.target.value }))
                  }
                  required
                />
              </label>
              <label className="block text-[12px] font-medium text-slate-700">
                Plan
                <input
                  type="text"
                  className="field mt-1 w-full"
                  value={createForm.plan}
                  maxLength={40}
                  onChange={(event) =>
                    setCreateForm((form) => ({ ...form, plan: event.target.value }))
                  }
                  placeholder="Standard"
                />
              </label>
              <label className="block text-[12px] font-medium text-slate-700">
                Customer name
                <input
                  type="text"
                  className="field mt-1 w-full"
                  value={createForm.customerName}
                  maxLength={100}
                  onChange={(event) =>
                    setCreateForm((form) => ({ ...form, customerName: event.target.value }))
                  }
                  placeholder="Optional"
                />
              </label>
              <label className="block text-[12px] font-medium text-slate-700">
                Customer email
                <input
                  type="email"
                  className="field mt-1 w-full"
                  value={createForm.customerEmail}
                  maxLength={200}
                  onChange={(event) =>
                    setCreateForm((form) => ({ ...form, customerEmail: event.target.value }))
                  }
                  placeholder="buyer@example.com"
                />
              </label>
              <label className="block text-[12px] font-medium text-slate-700">
                Device limit
                <input
                  type="number"
                  min={1}
                  max={50}
                  className="field mt-1 w-full"
                  value={createForm.maxDevices}
                  onChange={(event) =>
                    setCreateForm((form) => ({ ...form, maxDevices: event.target.value }))
                  }
                  placeholder={`App default (${selectedCreateApp?.defaultMaxDevices ?? 1})`}
                />
              </label>
              <label className="block text-[12px] font-medium text-slate-700">
                Expiry date
                <input
                  type="date"
                  className="field mt-1 w-full"
                  value={createForm.expiresAt}
                  onChange={(event) =>
                    setCreateForm((form) => ({ ...form, expiresAt: event.target.value }))
                  }
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-400">
                  Leave empty for no expiry.
                </span>
              </label>
              <label className="block text-[12px] font-medium text-slate-700 sm:col-span-2">
                Notes
                <input
                  type="text"
                  className="field mt-1 w-full"
                  value={createForm.notes}
                  maxLength={500}
                  onChange={(event) =>
                    setCreateForm((form) => ({ ...form, notes: event.target.value }))
                  }
                  placeholder="Optional note for this customer or order"
                />
              </label>
              <div className="sm:col-span-2 lg:col-span-3">
                <FeatureCheckboxes
                  features={selectedCreateApp?.features ?? []}
                  selected={createForm.features}
                  onChange={(next) => setCreateForm((form) => ({ ...form, features: next }))}
                  label="Extra features"
                  hint="Added on top of the features from the license plan."
                />
              </div>
            </div>
            {createError && (
              <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
                {createError}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]" disabled={createBusy}>
                {createBusy
                  ? "Creating…"
                  : `Create ${createForm.quantity || "1"} ${createForm.quantity === "1" ? "key" : "keys"}`}
              </button>
              <button
                type="button"
                className={TINY_BUTTON}
                onClick={() => setShowCreate(false)}
                disabled={createBusy}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              className="field w-full !pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search key, customer, email, order…"
              aria-label="Search license keys"
            />
          </div>
          <select
            className="field w-auto"
            value={appFilter}
            onChange={(event) => setAppFilter(event.target.value)}
            aria-label="Filter by app"
          >
            <option value="all">All apps</option>
            {apps.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name}
              </option>
            ))}
          </select>
          <select
            className="field w-auto"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="suspended">Suspended</option>
            <option value="revoked">Revoked</option>
          </select>
          {hasFilters && (
            <button
              type="button"
              className={TINY_BUTTON}
              onClick={() => {
                setSearch("");
                setAppFilter("all");
                setStatusFilter("all");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <p className="mt-3 text-[12px] text-slate-500">
          Showing {filtered.length} of {licenses.length} loaded keys
          {licenses.length >= 500 ? " (latest 500)" : ""}.
        </p>

        {filtered.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center">
            <p className="text-sm text-slate-500">
              {licenses.length === 0
                ? "No license keys yet. Link a product or create a key for a customer."
                : "No keys match these filters."}
            </p>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {filtered.map((license) => {
              const isEditing = editingId === license.id;
              const isConfirmingDelete = deleteId === license.id;
              const toggleBusy = rowBusy === `toggle:${license.id}`;
              const deleteBusy = rowBusy === `delete:${license.id}`;
              const editBusy = rowBusy === `edit:${license.id}`;
              const editApp = apps.find((app) => app.id === license.appId);
              return (
                <article key={license.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{license.appName}</h3>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLE[license.status]}`}
                        >
                          {STATUS_LABEL[license.status]}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {license.plan}
                        </span>
                        {license.isTrial && (
                          <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                            {license.trialConvertedAt ? "Trial converted" : "Trial"}
                          </span>
                        )}
                        {license.versionLimit && (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                            Max v{license.versionLimit}
                          </span>
                        )}
                        {license.orderNumber && (
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                            Order {license.orderNumber}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400 capitalize">
                          {license.source}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <code className="font-mono text-[12px] font-semibold break-all text-slate-800 select-all">
                          {license.key}
                        </code>
                        <CopyKeyButton value={license.key} className="self-start sm:self-auto" />
                      </div>
                    </div>
                  </div>

                  <dl className="mt-3 grid gap-2 text-[12.5px] sm:grid-cols-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <UserRound className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="font-semibold text-slate-800">
                        {license.customerName || "No customer name"}
                      </span>
                      {license.customerEmail ? (
                        <Link
                          href={`/admin/users?q=${encodeURIComponent(license.customerEmail)}`}
                          className="text-brand-600 hover:underline"
                        >
                          {license.customerEmail}
                        </Link>
                      ) : (
                        <span className="text-slate-400">No email</span>
                      )}
                      {license.buyerUserId && (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                          Buyer account
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                      <span>
                        Devices:{" "}
                        <strong className="text-slate-800">
                          {license.activationsUsed} / {license.maxDevices}
                        </strong>
                      </span>
                      <span>
                        Expires:{" "}
                        <strong className="text-slate-800">
                          {license.expiresAt ? formatDate(license.expiresAt) : "Never"}
                        </strong>
                      </span>
                    </div>
                    {license.notes && (
                      <div className="text-slate-500 sm:col-span-2">Notes: {license.notes}</div>
                    )}
                  </dl>

                  {license.activations.length > 0 && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                        <Laptop className="h-3.5 w-3.5" /> Activated devices
                      </p>
                      <ul className="mt-2 space-y-2">
                        {license.activations.map((device) => {
                          const busyKey = `device:${license.id}:${device.deviceId}`;
                          const deviceBusy = rowBusy === busyKey;
                          return (
                            <li
                              key={device.deviceId}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-[12px] font-semibold text-slate-800">
                                  {device.deviceName || "Unnamed device"}
                                </p>
                                <p className="font-mono text-[11px] break-all text-slate-500">
                                  {device.deviceId} · last seen {formatDate(device.lastSeenAt)}
                                </p>
                              </div>
                              <button
                                type="button"
                                className={TINY_DANGER}
                                disabled={deviceBusy}
                                onClick={() => removeDevice(license, device.deviceId)}
                              >
                                {deviceBusy ? "Removing…" : "Remove device"}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {isEditing && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block text-[12px] font-medium text-slate-700">
                          Plan
                          <input
                            type="text"
                            className="field mt-1 w-full"
                            value={editForm.plan}
                            maxLength={40}
                            onChange={(event) =>
                              setEditForm((form) => ({ ...form, plan: event.target.value }))
                            }
                          />
                        </label>
                        <label className="block text-[12px] font-medium text-slate-700">
                          Device limit
                          <input
                            type="number"
                            min={1}
                            max={50}
                            className="field mt-1 w-full"
                            value={editForm.maxDevices}
                            onChange={(event) =>
                              setEditForm((form) => ({ ...form, maxDevices: event.target.value }))
                            }
                          />
                        </label>
                        <label className="block text-[12px] font-medium text-slate-700">
                          Customer name
                          <input
                            type="text"
                            className="field mt-1 w-full"
                            value={editForm.customerName}
                            maxLength={100}
                            onChange={(event) =>
                              setEditForm((form) => ({ ...form, customerName: event.target.value }))
                            }
                          />
                        </label>
                        <label className="block text-[12px] font-medium text-slate-700">
                          Customer email
                          <input
                            type="email"
                            className="field mt-1 w-full"
                            value={editForm.customerEmail}
                            maxLength={200}
                            onChange={(event) =>
                              setEditForm((form) => ({ ...form, customerEmail: event.target.value }))
                            }
                          />
                        </label>
                        <label className="block text-[12px] font-medium text-slate-700">
                          Expiry date
                          <input
                            type="date"
                            className="field mt-1 w-full"
                            value={editForm.expiresAt}
                            onChange={(event) =>
                              setEditForm((form) => ({ ...form, expiresAt: event.target.value }))
                            }
                          />
                          <span className="mt-1 block text-[11px] font-normal text-slate-400">
                            Leave empty for no expiry.
                          </span>
                        </label>
                        <label className="block text-[12px] font-medium text-slate-700">
                          Max version (optional)
                          <input
                            type="text"
                            className="field mt-1 w-full"
                            value={editForm.versionLimit}
                            maxLength={30}
                            placeholder="For example 2.1.0"
                            onChange={(event) =>
                              setEditForm((form) => ({ ...form, versionLimit: event.target.value }))
                            }
                          />
                          <span className="mt-1 block text-[11px] font-normal text-slate-400">
                            Empty allows every version.
                          </span>
                        </label>
                        <label className="block text-[12px] font-medium text-slate-700">
                          Notes
                          <input
                            type="text"
                            className="field mt-1 w-full"
                            value={editForm.notes}
                            maxLength={500}
                            onChange={(event) =>
                              setEditForm((form) => ({ ...form, notes: event.target.value }))
                            }
                          />
                        </label>
                      </div>
                      <div className="mt-3">
                        <FeatureCheckboxes
                          features={editApp?.features ?? []}
                          selected={editForm.features}
                          onChange={(next) => setEditForm((form) => ({ ...form, features: next }))}
                          hint="Added on top of the features from the license plan."
                        />
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn-primary !px-4 !py-2 text-[13px]"
                          disabled={editBusy}
                          onClick={() => saveEdit(license)}
                        >
                          {editBusy ? "Saving…" : "Save changes"}
                        </button>
                        <button
                          type="button"
                          className={TINY_BUTTON}
                          disabled={editBusy}
                          onClick={() => setEditingId("")}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      onClick={() => {
                        if (isEditing) setEditingId("");
                        else startEdit(license);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> {isEditing ? "Close edit" : "Edit details"}
                    </button>
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      disabled={toggleBusy}
                      onClick={() => toggleStatus(license)}
                    >
                      {license.status === "revoked" ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />{" "}
                          {toggleBusy ? "Restoring…" : "Restore"}
                        </>
                      ) : (
                        <>
                          <Ban className="h-3.5 w-3.5" /> {toggleBusy ? "Revoking…" : "Revoke"}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      disabled={rowBusy === `suspend:${license.id}`}
                      onClick={() => suspendLicense(license)}
                    >
                      {license.status === "suspended"
                        ? rowBusy === `suspend:${license.id}`
                          ? "Restoring…"
                          : "Unsuspend"
                        : rowBusy === `suspend:${license.id}`
                          ? "Suspending…"
                          : "Suspend"}
                    </button>
                    {isConfirmingDelete ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[11.5px] text-slate-500">Delete this key?</span>
                        <button
                          type="button"
                          className={TINY_DANGER}
                          disabled={deleteBusy}
                          onClick={() => deleteLicense(license)}
                        >
                          {deleteBusy ? "Deleting…" : "Yes, delete"}
                        </button>
                        <button
                          type="button"
                          className={TINY_BUTTON}
                          disabled={deleteBusy}
                          onClick={() => setDeleteId("")}
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={TINY_DANGER}
                        onClick={() => {
                          setDeleteId(license.id);
                          setEditingId("");
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
