"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Plus, Save, Trash2 } from "lucide-react";
import type { LicenseFeatureDef } from "@/lib/licensing/rules";

export type FeatureApp = {
  id: string;
  name: string;
  productId: string;
  version: string;
  features: LicenseFeatureDef[];
};

export type FeaturePlanRef = {
  id: string;
  appId: string;
  appName: string;
  name: string;
  features: string[];
};

type ApiData = Record<string, unknown>;

const TINY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const TINY_DANGER =
  "inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50";

async function readApi(response: Response): Promise<ApiData> {
  const data = await response.json().catch(() => ({}));
  return data && typeof data === "object" ? (data as ApiData) : {};
}

export default function FeaturesManager({
  apps,
  plans,
}: {
  apps: FeatureApp[];
  plans: FeaturePlanRef[];
}) {
  const [appList, setAppList] = useState<FeatureApp[]>(apps);
  const [appId, setAppId] = useState(apps[0]?.id ?? "");
  const [rows, setRows] = useState<LicenseFeatureDef[]>(() => apps[0]?.features ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedApp = appList.find((app) => app.id === appId);
  const appPlans = useMemo(() => plans.filter((plan) => plan.appId === appId), [plans, appId]);
  const catalogKeys = useMemo(
    () => new Set(rows.map((row) => row.key.trim().toLowerCase()).filter(Boolean)),
    [rows]
  );
  const missingByPlan = useMemo(() => {
    return appPlans
      .map((plan) => ({
        plan,
        missing: plan.features.filter((key) => !catalogKeys.has(key.trim().toLowerCase())),
      }))
      .filter((item) => item.missing.length > 0);
  }, [appPlans, catalogKeys]);
  const allMissing = useMemo(() => {
    const keys: string[] = [];
    for (const item of missingByPlan) {
      for (const key of item.missing) {
        if (!keys.includes(key)) keys.push(key);
      }
    }
    return keys;
  }, [missingByPlan]);

  function selectApp(nextId: string) {
    setAppId(nextId);
    setRows(appList.find((app) => app.id === nextId)?.features.map((item) => ({ ...item })) ?? []);
    setError("");
    setNotice("");
  }

  function updateRow(index: number, patch: Partial<LicenseFeatureDef>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addRow(key = "") {
    setRows((current) => [
      ...current,
      { key: key.toLowerCase(), name: key ? key : "", description: "" },
    ]);
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
  }

  async function save() {
    if (!appId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = rows
        .map((row) => ({
          key: row.key.trim().toLowerCase(),
          name: row.name.trim(),
          description: row.description.trim(),
        }))
        .filter((row) => row.key !== "" || row.name !== "" || row.description !== "");
      const response = await fetch(`/api/admin/licensing/apps/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features: payload }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not save the feature catalog."));
      const updated = data.app as FeatureApp | undefined;
      const nextFeatures = Array.isArray(updated?.features) ? updated.features : payload;
      setRows(nextFeatures.map((item) => ({ ...item })));
      if (updated) {
        setAppList((current) =>
          current.map((app) => (app.id === appId ? { ...app, ...updated } : app))
        );
      }
      setNotice(`Saved ${nextFeatures.length} ${nextFeatures.length === 1 ? "feature" : "features"} for ${selectedApp?.name ?? "the app"}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the feature catalog.");
    } finally {
      setBusy(false);
    }
  }

  if (appList.length === 0) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-slate-500">Create a software app first, then add its features here.</p>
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

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="block text-[12px] font-medium text-slate-700">
            App
            <select className="field mt-1 min-w-[240px]" value={appId} onChange={(event) => selectApp(event.target.value)}>
              {appList.map((app) => (
                <option key={app.id} value={app.id}>
                  {app.name} ({app.productId || "no product id"})
                </option>
              ))}
            </select>
          </label>
          <p className="text-[12px] text-slate-500">
            {selectedApp ? `Latest version v${selectedApp.version}` : ""}
          </p>
        </div>

        <p className="mt-3 text-[12.5px] leading-5 text-slate-500">
          Enter lowercase keys such as <code className="font-mono text-[12px]">pro.reports</code>. The
          API merges plan features with extra license features and returns the unique keys in the
          license <code className="font-mono text-[12px]">features</code> list.
        </p>

        <div className="mt-4 space-y-3">
          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
              No features yet. Add the first feature key for this app.
            </p>
          ) : (
            rows.map((row, index) => {
              const usedBy = appPlans.filter((plan) =>
                plan.features.some((key) => key.trim().toLowerCase() === row.key.trim().toLowerCase() && row.key.trim() !== "")
              );
              return (
                <div key={index} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-[11.5px] font-medium text-slate-600">
                      Key
                      <input
                        type="text"
                        className="field mt-1 w-full font-mono"
                        maxLength={40}
                        value={row.key}
                        onChange={(event) => updateRow(index, { key: event.target.value })}
                        placeholder="pro.reports"
                      />
                    </label>
                    <label className="block text-[11.5px] font-medium text-slate-600">
                      Name
                      <input
                        type="text"
                        className="field mt-1 w-full"
                        maxLength={60}
                        value={row.name}
                        onChange={(event) => updateRow(index, { name: event.target.value })}
                        placeholder="Reports"
                      />
                    </label>
                    <label className="block text-[11.5px] font-medium text-slate-600">
                      Description
                      <input
                        type="text"
                        className="field mt-1 w-full"
                        maxLength={160}
                        value={row.description}
                        onChange={(event) => updateRow(index, { description: event.target.value })}
                        placeholder="Optional"
                      />
                    </label>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11.5px] text-slate-500">
                      {usedBy.length > 0
                        ? `Used by plans: ${usedBy.map((plan) => plan.name).join(", ")}`
                        : "Not used by any plan yet"}
                    </p>
                    <button type="button" className={TINY_DANGER} onClick={() => removeRow(index)} disabled={busy}>
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={TINY_BUTTON} onClick={() => addRow()} disabled={busy}>
            <Plus className="h-3.5 w-3.5" /> Add feature
          </button>
          <button type="button" className="btn-primary !px-4 !py-2 text-[13px]" onClick={save} disabled={busy}>
            <Save className="h-4 w-4" /> {busy ? "Saving…" : "Save catalog"}
          </button>
        </div>
      </section>

      {missingByPlan.length > 0 && (
        <section className="card border-amber-200 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Plan features not in the catalog
          </h2>
          <p className="mt-1 text-[12.5px] leading-5 text-slate-500">
            These keys are granted by plans but are not defined in the app catalog yet. Add them so
            your app can list and check them.
          </p>
          <ul className="mt-3 space-y-2">
            {missingByPlan.map((item) => (
              <li key={item.plan.id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className="font-semibold text-slate-800">{item.plan.name}:</span>
                {item.missing.map((key) => (
                  <code key={key} className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[11.5px] text-amber-800">
                    {key}
                  </code>
                ))}
              </li>
            ))}
          </ul>
          {allMissing.length > 0 && (
            <button
              type="button"
              className="btn-secondary mt-3 !px-4 !py-2 text-[13px]"
              onClick={() => {
                setRows((current) => [
                  ...current,
                  ...allMissing.map((key) => ({ key, name: key, description: "" })),
                ]);
              }}
            >
              <Plus className="h-4 w-4" /> Add missing keys to catalog
            </button>
          )}
        </section>
      )}
    </div>
  );
}
