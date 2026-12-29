"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, Laptop, RefreshCw, ShieldAlert } from "lucide-react";
import CopyKeyButton from "@/components/licensing/CopyKeyButton";
import type { BuyerLicenseView } from "@/lib/licensing/types";
import { formatMoney } from "@/lib/marketplace/core";

const STATUS_STYLE: Record<BuyerLicenseView["status"], string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  expired: "bg-amber-50 text-amber-700 ring-amber-200",
  revoked: "bg-rose-50 text-rose-700 ring-rose-200",
  suspended: "bg-slate-100 text-slate-700 ring-slate-300",
};

const STATUS_LABEL: Record<BuyerLicenseView["status"], string> = {
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
  suspended: "Suspended",
};

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function AccountLicenseManager({
  initialLicenses,
  stripeEnabled,
  testPaymentsEnabled,
}: {
  initialLicenses: BuyerLicenseView[];
  stripeEnabled: boolean;
  testPaymentsEnabled: boolean;
}) {
  const [licenses, setLicenses] = useState(initialLicenses);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  async function renewLicense(license: BuyerLicenseView, provider: "stripe" | "test") {
    if (!license.renewal) return;
    setError("");
    setNotice("");
    setBusy(`renew:${license.id}:${provider}`);
    try {
      const response = await fetch(`/api/account/licenses/${license.id}/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not start the renewal.");
      if (data.redirect) {
        window.location.href = String(data.redirect);
        return;
      }
      if (data.expiresAt) {
        const nextExpiresAt = String(data.expiresAt);
        const expired = new Date(nextExpiresAt).getTime() <= Date.now();
        setLicenses((current) =>
          current.map((item) =>
            item.id === license.id
              ? { ...item, expiresAt: nextExpiresAt, status: expired ? "expired" : "active" }
              : item
          )
        );
        setNotice(`Renewed ${license.appName}. New expiry: ${formatDate(nextExpiresAt)}.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the renewal.");
    } finally {
      setBusy("");
    }
  }

  async function removeDevice(license: BuyerLicenseView, deviceId: string) {
    const device = license.activations.find((item) => item.deviceId === deviceId);
    const name = device?.deviceName || deviceId;
    if (!window.confirm(`Remove "${name}" from this license? That device must activate again to use the software.`)) {
      return;
    }
    setError("");
    setNotice("");
    setBusy(`${license.id}:${deviceId}`);
    try {
      const response = await fetch(
        `/api/account/licenses/${license.id}/activations?deviceId=${encodeURIComponent(deviceId)}`,
        { method: "DELETE" }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not remove that device.");
      setLicenses((current) =>
        current.map((item) => (item.id === license.id ? { ...item, ...data.license } : item))
      );
      setNotice(`Removed ${name} from ${license.appName}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove that device.");
    } finally {
      setBusy("");
    }
  }

  if (licenses.length === 0) {
    return (
      <div className="mkt-card p-8 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-500/10 text-brand-600">
          <KeyRound className="h-5 w-5" />
        </span>
        <h2 className="mkt-heading mt-3 text-xl font-bold text-slate-900">No software licenses yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          When you buy a software product that includes a license key, the key appears here. Use this
          page to copy your key and remove devices when you move to a new computer.
        </p>
        <Link href="/marketplace/all" className="btn-primary mt-4 !px-4 !py-2 text-[13px]">
          Browse software
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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

      {licenses.map((license) => (
        <article key={license.id} className="mkt-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mkt-heading text-lg font-bold text-slate-900">{license.appName}</h2>
                <span className="mkt-chip font-mono text-[11px]">v{license.appVersion}</span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLE[license.status]}`}
                >
                  {STATUS_LABEL[license.status]}
                </span>
              </div>
              {license.appDescription && (
                <p className="mt-1 text-[13px] leading-5 text-slate-500">{license.appDescription}</p>
              )}
            </div>
            {license.productSlug && (
              <Link
                href={`/marketplace/product/${license.productSlug}`}
                className="text-[12px] font-semibold text-brand-600 hover:underline"
              >
                View product
              </Link>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              License key
            </p>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="min-w-0 flex-1 font-mono text-[13px] font-semibold break-all text-slate-900 select-all">
                {license.key}
              </code>
              <CopyKeyButton value={license.key} className="self-start sm:self-auto" />
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-slate-500">
              Enter this key in {license.appName} to register the software on this device.
            </p>
          </div>

          <dl className="mt-4 grid gap-2 text-[12.5px] sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-[11px] text-slate-500">Plan</dt>
              <dd className="font-semibold text-slate-800">{license.plan}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Expires</dt>
              <dd className="font-semibold text-slate-800">
                {license.expiresAt ? formatDate(license.expiresAt) : "No expiry"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Devices</dt>
              <dd className="font-semibold text-slate-800">
                {license.activationsUsed} of {license.maxDevices} in use
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Order</dt>
              <dd className="font-semibold text-slate-800">{license.orderNumber || "—"}</dd>
            </div>
          </dl>

          {license.renewal && license.status !== "revoked" && license.status !== "suspended" && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
              <p className="text-[12.5px] leading-5 text-slate-600">
                Extend this license by{" "}
                <strong className="text-slate-800">
                  {license.renewal.days} {license.renewal.days === 1 ? "day" : "days"}
                </strong>{" "}
                for{" "}
                <strong className="text-slate-800">
                  {formatMoney(license.renewal.priceCents, license.renewal.currency)}
                </strong>
                .
              </p>
              <div className="flex flex-wrap gap-2">
                {stripeEnabled && (
                  <button
                    type="button"
                    onClick={() => renewLicense(license, "stripe")}
                    disabled={busy !== ""}
                    className="btn-primary !px-3.5 !py-2 text-[12.5px]"
                  >
                    {busy === `renew:${license.id}:stripe` ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Renew license
                  </button>
                )}
                {testPaymentsEnabled && (
                  <button
                    type="button"
                    onClick={() => renewLicense(license, "test")}
                    disabled={busy !== ""}
                    className={stripeEnabled ? "btn-secondary !px-3.5 !py-2 text-[12.5px]" : "btn-primary !px-3.5 !py-2 text-[12.5px]"}
                  >
                    {busy === `renew:${license.id}:test` ? "Renewing…" : stripeEnabled ? "Renew with test payment" : "Renew license"}
                  </button>
                )}
                {!stripeEnabled && !testPaymentsEnabled && (
                  <span className="text-[12px] text-slate-500">Renewal checkout is not available right now.</span>
                )}
              </div>
            </div>
          )}

          {license.notes && (
            <p className="mt-3 text-[12px] leading-5 text-slate-500">{license.notes}</p>
          )}

          {license.status === "revoked" && (
            <p className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] leading-5 text-rose-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              This license was revoked by the software vendor. Contact support if you think this is a
              mistake.
            </p>
          )}

          <div className="mt-4">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
              <Laptop className="h-4 w-4 text-slate-500" /> Activated devices
            </h3>
            {license.activations.length === 0 ? (
              <p className="mt-1.5 text-[12.5px] text-slate-500">
                No devices are activated yet. Enter the key in the software to register a device.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200/60 rounded-xl border border-slate-200">
                {license.activations.map((device) => {
                  const rowBusy = busy === `${license.id}:${device.deviceId}`;
                  return (
                    <li
                      key={device.deviceId}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-slate-800">
                          {device.deviceName || "Unnamed device"}
                        </p>
                        <p className="truncate font-mono text-[11px] text-slate-500">
                          {device.deviceId}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Last seen {formatDateTime(device.lastSeenAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDevice(license, device.deviceId)}
                        disabled={rowBusy}
                        className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {rowBusy ? "Removing…" : "Remove device"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </article>
      ))}

      <p className="text-[12px] text-slate-500">
        Need the installer or files?{" "}
        <Link href="/account/purchases" className="font-medium text-brand-600 hover:underline">
          Open My Purchases
        </Link>
        .
      </p>
    </div>
  );
}
