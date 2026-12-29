"use client";

import { useMemo, useState } from "react";
import { Save } from "lucide-react";
import type { LicenseView } from "@/lib/licensing/types";

export type VersionApp = {
  id: string;
  name: string;
  version: string;
  productId: string;
};

export type VersionLicense = LicenseView & { appName: string };

type ApiData = Record<string, unknown>;

const TINY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

async function readApi(response: Response): Promise<ApiData> {
  const data = await response.json().catch(() => ({}));
  return data && typeof data === "object" ? (data as ApiData) : {};
}

export default function VersionsManager({
  apps,
  initialLicenses,
}: {
  apps: VersionApp[];
  initialLicenses: VersionLicense[];
}) {
  const [appList, setAppList] = useState<VersionApp[]>(apps);
  const [appDrafts, setAppDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(apps.map((app) => [app.id, app.version]))
  );
  const [licenses, setLicenses] = useState<VersionLicense[]>(initialLicenses);
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialLicenses.map((item) => [item.id, item.versionLimit]))
  );
  const [appFilter, setAppFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return licenses.filter((license) => {
      if (appFilter !== "all" && license.appId !== appFilter) return false;
      if (!q) return true;
      return [license.key, license.appName, license.customerName, license.customerEmail, license.plan]
        .some((value) => String(value ?? "").toLowerCase().includes(q));
    });
  }, [licenses, appFilter, search]);

  async function saveAppVersion(app: VersionApp) {
    setError("");
    setNotice("");
    setBusy(`app:${app.id}`);
    try {
      const version = (appDrafts[app.id] ?? "").trim();
      const response = await fetch(`/api/admin/licensing/apps/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the app version."));
      setAppList((current) =>
        current.map((item) => (item.id === app.id ? { ...item, version } : item))
      );
      setNotice(`Updated ${app.name} to version ${version}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the app version.");
    } finally {
      setBusy("");
    }
  }

  async function saveLicenseLimit(license: VersionLicense, value: string) {
    setError("");
    setNotice("");
    setBusy(`license:${license.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionLimit: value }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the version limit."));
      const updated = data.license as LicenseView;
      setLicenses((current) =>
        current.map((item) =>
          item.id === license.id ? { ...item, ...updated, appName: item.appName } : item
        )
      );
      setDrafts((current) => ({ ...current, [license.id]: updated.versionLimit }));
      setNotice(
        updated.versionLimit
          ? `${license.key} now allows versions up to ${updated.versionLimit}.`
          : `${license.key} now allows all versions.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the version limit.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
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
        <h2 className="text-base font-semibold tracking-tight text-slate-900">App versions</h2>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-5 text-slate-500">
          The app version is the latest release. Apps send their running version with each license
          call.
        </p>
        {appList.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
            No apps yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {appList.map((app) => {
              const appBusy = busy === `app:${app.id}`;
              return (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{app.name}</p>
                    <p className="font-mono text-[11.5px] text-slate-500">
                      {app.productId || "No product id"} · current v{app.version}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      className="field w-32"
                      maxLength={30}
                      value={appDrafts[app.id] ?? ""}
                      onChange={(event) =>
                        setAppDrafts((current) => ({ ...current, [app.id]: event.target.value }))
                      }
                      placeholder="1.0.0"
                      aria-label={`Latest version for ${app.name}`}
                    />
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      disabled={appBusy}
                      onClick={() => saveAppVersion(app)}
                    >
                      <Save className="h-3.5 w-3.5" /> {appBusy ? "Saving…" : "Save version"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">License version limits</h2>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-5 text-slate-500">
          Leave the limit empty to allow every version. When a client sends a{" "}
          <code className="font-mono text-[12px]">version</code> higher than the license limit, the
          API returns HTTP 403 with code <code className="font-mono text-[12px]">version_not_allowed</code>.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className="field min-w-[220px] flex-1"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search key, customer, email…"
            aria-label="Search licenses"
          />
          <select
            className="field w-auto"
            value={appFilter}
            onChange={(event) => setAppFilter(event.target.value)}
            aria-label="Filter by app"
          >
            <option value="all">All apps</option>
            {appList.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name}
              </option>
            ))}
          </select>
        </div>

        <p className="mt-3 text-[12px] text-slate-500">
          Showing {filtered.length} of {licenses.length} loaded keys
          {licenses.length >= 500 ? " (latest 500)" : ""}.
        </p>

        {filtered.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            {licenses.length === 0 ? "No license keys yet." : "No keys match these filters."}
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {filtered.map((license) => {
              const busyKey = busy === `license:${license.id}`;
              const draft = drafts[license.id] ?? license.versionLimit;
              return (
                <div
                  key={license.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{license.appName}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {license.plan}
                      </span>
                      <span className="text-[11.5px] text-slate-500">
                        {license.versionLimit ? `Limit ${license.versionLimit}` : "All versions"}
                      </span>
                    </div>
                    <code className="mt-1 block font-mono text-[11.5px] font-semibold break-all text-slate-700">
                      {license.key}
                    </code>
                    <p className="mt-0.5 text-[11.5px] break-all text-slate-500">
                      {license.customerName || "No customer name"}
                      {license.customerEmail ? ` · ${license.customerEmail}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      className="field w-28"
                      maxLength={30}
                      value={draft}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [license.id]: event.target.value }))
                      }
                      placeholder="1.9.0"
                      aria-label={`Version limit for ${license.key}`}
                    />
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      disabled={busyKey}
                      onClick={() => saveLicenseLimit(license, draft.trim())}
                    >
                      <Save className="h-3.5 w-3.5" /> {busyKey ? "Saving…" : "Save"}
                    </button>
                    {license.versionLimit !== "" && (
                      <button
                        type="button"
                        className={TINY_BUTTON}
                        disabled={busyKey}
                        onClick={() => saveLicenseLimit(license, "")}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
