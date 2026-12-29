"use client";

import { useMemo, useState } from "react";
import type { LicenseView } from "@/lib/licensing/types";
import { formatMoney } from "@/lib/marketplace/core";

type SubscriptionLicense = LicenseView & { appName: string };
type AppOption = { id: string; name: string };

const STATUS_STYLE: Record<LicenseView["status"], string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  expired: "bg-amber-50 text-amber-700 ring-amber-200",
  revoked: "bg-rose-50 text-rose-700 ring-rose-200",
  suspended: "bg-slate-100 text-slate-700 ring-slate-200",
};

const TINY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const TINY_DANGER =
  "inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50";

function monthlyCents(license: SubscriptionLicense): number {
  const sub = license.subscription;
  if (!sub || sub.status !== "active") return 0;
  return sub.interval === "year" ? sub.priceCents / 12 : sub.priceCents;
}

export default function SubscriptionsManager({
  initial,
  apps,
}: {
  initial: SubscriptionLicense[];
  apps: AppOption[];
}) {
  const [licenses, setLicenses] = useState<SubscriptionLicense[]>(initial);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const stats = useMemo(() => {
    const active = licenses.filter((item) => item.subscription?.status === "active").length;
    const canceled = licenses.filter((item) => item.subscription?.status === "canceled").length;
    const pastDue = licenses.filter((item) => item.subscription?.status === "past_due").length;
    const mrrCents = Math.round(licenses.reduce((sum, item) => sum + monthlyCents(item), 0));
    return { active, canceled, pastDue, mrrCents, arrCents: mrrCents * 12 };
  }, [licenses]);

  function updateLicense(id: string, patch: Partial<LicenseView>) {
    setLicenses((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  async function patchSubscription(license: SubscriptionLicense, subscription: Record<string, unknown> | null) {
    setNotice("");
    setError("");
    setBusy(license.id);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; license?: LicenseView };
      if (!response.ok || !data.license) throw new Error(data.error || "Could not update the subscription.");
      updateLicense(license.id, data.license);
      setNotice(
        subscription
          ? `Saved the subscription for ${license.key}.`
          : `Cleared the subscription for ${license.key}.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the subscription.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "MRR", value: formatMoney(stats.mrrCents, "USD"), hint: "Active subscriptions, monthly" },
          { label: "ARR", value: formatMoney(stats.arrCents, "USD"), hint: "MRR × 12" },
          { label: "Active", value: stats.active, hint: `${apps.length} apps in total` },
          { label: "Canceled / past due", value: `${stats.canceled} / ${stats.pastDue}`, hint: "Needs attention" },
        ].map((item) => (
          <div key={item.label} className="card p-4">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{item.label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">{item.hint}</p>
          </div>
        ))}
      </div>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">{notice}</p>
      )}
      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">{error}</p>
      )}

      {licenses.length === 0 ? (
        <div className="card rounded-xl border border-dashed border-slate-300 p-8 text-center">
          <p className="text-sm text-slate-500">
            No subscriptions yet. Add a subscription to a license through the license API
            (`subscription` field) to track it here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {licenses.map((license) => (
            <SubscriptionCard
              key={license.id}
              license={license}
              busy={busy === license.id}
              onSave={(subscription) => void patchSubscription(license, subscription)}
              onClear={() => void patchSubscription(license, null)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SubscriptionCard({
  license,
  busy,
  onSave,
  onClear,
}: {
  license: SubscriptionLicense;
  busy: boolean;
  onSave: (subscription: Record<string, unknown>) => void;
  onClear: () => void;
}) {
  const sub = license.subscription;
  const [status, setStatus] = useState(sub?.status ?? "active");
  const [interval, setIntervalValue] = useState(sub?.interval ?? "month");
  const [price, setPrice] = useState(String(sub?.priceCents ?? 0));
  const [currency, setCurrency] = useState(sub?.currency ?? "USD");
  const [renewsAt, setRenewsAt] = useState(sub?.renewsAt ? sub.renewsAt.slice(0, 10) : "");
  const [confirmClear, setConfirmClear] = useState(false);

  if (!sub) return null;

  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">{license.appName}</h2>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLE[license.status]}`}
            >
              {license.status}
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{license.plan}</span>
          </div>
          <code className="mt-1 block font-mono text-[12px] font-semibold break-all text-slate-700 select-all">{license.key}</code>
          <p className="mt-0.5 text-[12px] text-slate-500">
            {license.customerName || "No name"}
            {license.customerEmail ? ` · ${license.customerEmail}` : ""}
          </p>
        </div>
        <p className="text-[12px] text-slate-500">
          {formatMoney(sub.priceCents, sub.currency)} / {sub.interval === "year" ? "year" : "month"}
        </p>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block text-[12px] font-medium text-slate-700">
          Status
          <select className="field mt-1 w-full" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
            <option value="active">Active</option>
            <option value="canceled">Canceled</option>
            <option value="past_due">Past due</option>
          </select>
        </label>
        <label className="block text-[12px] font-medium text-slate-700">
          Interval
          <select className="field mt-1 w-full" value={interval} onChange={(event) => setIntervalValue(event.target.value as typeof interval)}>
            <option value="month">Month</option>
            <option value="year">Year</option>
          </select>
        </label>
        <label className="block text-[12px] font-medium text-slate-700">
          Price (cents)
          <input
            type="number"
            min={0}
            max={100000000}
            step={1}
            className="field mt-1 w-full"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </label>
        <label className="block text-[12px] font-medium text-slate-700">
          Currency
          <input
            type="text"
            className="field mt-1 w-full uppercase"
            maxLength={3}
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
          />
        </label>
        <label className="block text-[12px] font-medium text-slate-700">
          Renews on
          <input type="date" className="field mt-1 w-full" value={renewsAt} onChange={(event) => setRenewsAt(event.target.value)} />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-primary !px-4 !py-2 text-[13px]"
          disabled={busy}
          onClick={() =>
            onSave({
              status,
              interval,
              priceCents: Number(price) || 0,
              currency: currency || "USD",
              renewsAt: renewsAt || null,
            })
          }
        >
          {busy ? "Saving…" : "Save subscription"}
        </button>
        {confirmClear ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[11.5px] text-slate-500">Remove the subscription from this license?</span>
            <button type="button" className={TINY_DANGER} disabled={busy} onClick={onClear}>
              Yes, clear it
            </button>
            <button type="button" className={TINY_BUTTON} disabled={busy} onClick={() => setConfirmClear(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className={TINY_DANGER} disabled={busy} onClick={() => setConfirmClear(true)}>
            Clear subscription
          </button>
        )}
      </div>
    </article>
  );
}
