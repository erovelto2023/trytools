"use client";

import { useMemo, useState, type FormEvent } from "react";
import { BadgeCheck, Ban, Plus, RotateCcw, Trash2 } from "lucide-react";
import type { LicenseView } from "@/lib/licensing/types";

export type TrialAppOption = {
  id: string;
  name: string;
  defaultMaxDevices: number;
};

export type TrialRow = LicenseView & { appName: string };

type ApiData = Record<string, unknown>;

const TINY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const TINY_DANGER =
  "inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50";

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

function formatDate(value: string | null): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

async function readApi(response: Response): Promise<ApiData> {
  const data = await response.json().catch(() => ({}));
  return data && typeof data === "object" ? (data as ApiData) : {};
}

export default function TrialsManager({
  apps,
  initialTrials,
  defaultTrialDays,
}: {
  apps: TrialAppOption[];
  initialTrials: TrialRow[];
  defaultTrialDays: number;
}) {
  const [trials, setTrials] = useState<TrialRow[]>(initialTrials);
  const [appId, setAppId] = useState(apps[0]?.id ?? "");
  const [days, setDays] = useState(String(defaultTrialDays));
  const [plan, setPlan] = useState("Standard");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [maxDevices, setMaxDevices] = useState("");
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState("");
  const [deleteId, setDeleteId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedApp = apps.find((app) => app.id === appId);

  const stats = useMemo(() => {
    const active = trials.filter((item) => item.status === "active" && !item.trialConvertedAt).length;
    const converted = trials.filter((item) => Boolean(item.trialConvertedAt)).length;
    return { active, converted, total: trials.length };
  }, [trials]);

  function mergeTrial(license: LicenseView) {
    setTrials((current) =>
      current.map((item) =>
        item.id === license.id ? { ...item, ...license, appName: item.appName } : item
      )
    );
  }

  async function startTrial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!appId) {
      setError("Choose an app for the trial.");
      return;
    }
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        appId,
        days,
        plan,
        customerName,
        customerEmail,
      };
      if (maxDevices.trim() !== "") body.maxDevices = maxDevices;
      const response = await fetch("/api/admin/licensing/trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not start the trial."));
      const created = data.license as TrialRow | undefined;
      if (created) {
        setTrials((current) => [{ ...created, appName: created.appName || selectedApp?.name || "App" }, ...current]);
      }
      setNotice(`Trial key created and emailed to ${customerEmail.trim().toLowerCase()}.`);
      setCustomerName("");
      setCustomerEmail("");
      setMaxDevices("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the trial.");
    } finally {
      setBusy(false);
    }
  }

  async function updateTrial(license: TrialRow, body: Record<string, unknown>, action: string) {
    setError("");
    setNotice("");
    setRowBusy(`${action}:${license.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the trial."));
      mergeTrial(data.license as LicenseView);
      if (action === "convert") setNotice(`Converted the trial for ${license.customerEmail || license.key}.`);
      else if (body.status === "revoked") setNotice(`Revoked ${license.key}.`);
      else setNotice(`Restored ${license.key}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the trial.");
    } finally {
      setRowBusy("");
    }
  }

  async function deleteTrial(license: TrialRow) {
    setError("");
    setNotice("");
    setRowBusy(`delete:${license.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, { method: "DELETE" });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not delete the trial."));
      setTrials((current) => current.filter((item) => item.id !== license.id));
      setDeleteId("");
      setNotice(`Deleted ${license.key}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the trial.");
    } finally {
      setRowBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Active trials", value: stats.active },
          { label: "Converted", value: stats.converted },
          { label: "All trials", value: stats.total },
        ].map((item) => (
          <div key={item.label} className="card p-4">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{item.label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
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
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Start a trial</h2>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-5 text-slate-500">
          Creates a trial key that expires after the chosen days. The key is emailed to the customer
          and appears in their Licenses &amp; devices page.
        </p>
        {apps.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
            Create a software app first.
          </p>
        ) : (
          <form onSubmit={startTrial} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-[12px] font-medium text-slate-700">
              App
              <select className="field mt-1 w-full" value={appId} onChange={(event) => setAppId(event.target.value)} required>
                {apps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[12px] font-medium text-slate-700">
              Trial days
              <input
                type="number"
                min={1}
                max={365}
                className="field mt-1 w-full"
                value={days}
                onChange={(event) => setDays(event.target.value)}
                required
              />
            </label>
            <label className="block text-[12px] font-medium text-slate-700">
              Plan
              <input
                type="text"
                className="field mt-1 w-full"
                maxLength={40}
                value={plan}
                onChange={(event) => setPlan(event.target.value)}
                placeholder="Standard"
              />
            </label>
            <label className="block text-[12px] font-medium text-slate-700">
              Customer name
              <input
                type="text"
                className="field mt-1 w-full"
                maxLength={100}
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="Optional"
              />
            </label>
            <label className="block text-[12px] font-medium text-slate-700">
              Customer email
              <input
                type="email"
                className="field mt-1 w-full"
                maxLength={200}
                value={customerEmail}
                onChange={(event) => setCustomerEmail(event.target.value)}
                placeholder="customer@example.com"
                required
              />
            </label>
            <label className="block text-[12px] font-medium text-slate-700">
              Device limit
              <input
                type="number"
                min={1}
                max={50}
                className="field mt-1 w-full"
                value={maxDevices}
                onChange={(event) => setMaxDevices(event.target.value)}
                placeholder={`App default (${selectedApp?.defaultMaxDevices ?? 1})`}
              />
            </label>
            <div className="sm:col-span-2 lg:col-span-3">
              <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]" disabled={busy}>
                <Plus className="h-4 w-4" /> {busy ? "Starting…" : "Start trial"}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Trial licenses</h2>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-500">
          Convert a trial when the customer buys. The license keeps its history and stops showing as a trial.
        </p>
        {trials.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No trials yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {trials.map((license) => {
              const converted = Boolean(license.trialConvertedAt);
              const busyKey = (action: string) => rowBusy === `${action}:${license.id}`;
              const confirmingDelete = deleteId === license.id;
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
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            converted ? "bg-emerald-50 text-emerald-700" : "bg-brand-50 text-brand-700"
                          }`}
                        >
                          {converted ? "Converted" : "Trial"}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {license.plan}
                        </span>
                      </div>
                      <code className="mt-2 block font-mono text-[12px] font-semibold break-all text-slate-800 select-all">
                        {license.key}
                      </code>
                    </div>
                  </div>
                  <dl className="mt-3 grid gap-2 text-[12.5px] text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <dt className="text-[11px] text-slate-500">Customer</dt>
                      <dd className="font-semibold break-all text-slate-800">
                        {license.customerName || "No name"}
                        {license.customerEmail ? ` · ${license.customerEmail}` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">Expires</dt>
                      <dd className="font-semibold text-slate-800">{formatDate(license.expiresAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">Devices</dt>
                      <dd className="font-semibold text-slate-800">
                        {license.activationsUsed} / {license.maxDevices}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-slate-500">Converted</dt>
                      <dd className="font-semibold text-slate-800">
                        {license.trialConvertedAt ? formatDate(license.trialConvertedAt) : "—"}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {!converted && (
                      <button
                        type="button"
                        className={TINY_BUTTON}
                        disabled={busyKey("convert")}
                        onClick={() => updateTrial(license, { convertTrial: true }, "convert")}
                      >
                        <BadgeCheck className="h-3.5 w-3.5" />
                        {busyKey("convert") ? "Converting…" : "Convert trial"}
                      </button>
                    )}
                    {license.status === "revoked" ? (
                      <button
                        type="button"
                        className={TINY_BUTTON}
                        disabled={busyKey("status")}
                        onClick={() => updateTrial(license, { status: "active" }, "status")}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {busyKey("status") ? "Restoring…" : "Restore"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={TINY_BUTTON}
                        disabled={busyKey("status")}
                        onClick={() => updateTrial(license, { status: "revoked" }, "status")}
                      >
                        <Ban className="h-3.5 w-3.5" />
                        {busyKey("status") ? "Revoking…" : "Revoke"}
                      </button>
                    )}
                    {confirmingDelete ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[11.5px] text-slate-500">Delete this trial key?</span>
                        <button
                          type="button"
                          className={TINY_DANGER}
                          disabled={busyKey("delete")}
                          onClick={() => deleteTrial(license)}
                        >
                          {busyKey("delete") ? "Deleting…" : "Yes, delete"}
                        </button>
                        <button
                          type="button"
                          className={TINY_BUTTON}
                          disabled={busyKey("delete")}
                          onClick={() => setDeleteId("")}
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button type="button" className={TINY_DANGER} onClick={() => setDeleteId(license.id)}>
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
