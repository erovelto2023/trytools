"use client";

import { useState } from "react";

export type DeviceRow = {
  licenseId: string;
  key: string;
  appName: string;
  customerName: string;
  customerEmail: string;
  licenseStatus: "active" | "expired" | "revoked" | "suspended";
  deviceId: string;
  deviceName: string;
  activatedAt: string;
  lastSeenAt: string;
};

const STATUS_STYLE: Record<DeviceRow["licenseStatus"], string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  expired: "bg-amber-50 text-amber-700 ring-amber-200",
  revoked: "bg-rose-50 text-rose-700 ring-rose-200",
  suspended: "bg-slate-100 text-slate-700 ring-slate-200",
};
const STATUS_LABEL: Record<DeviceRow["licenseStatus"], string> = {
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
  suspended: "Suspended",
};

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DevicesTable({ initial }: { initial: DeviceRow[] }) {
  const [devices, setDevices] = useState<DeviceRow[]>(initial);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const q = search.trim().toLowerCase();
  const filtered = q
    ? devices.filter((device) =>
        [device.deviceId, device.deviceName, device.key, device.appName, device.customerName, device.customerEmail].some(
          (value) => value.toLowerCase().includes(q)
        )
      )
    : devices;

  async function removeDevice(device: DeviceRow) {
    const rowKey = `${device.licenseId}:${device.deviceId}`;
    setNotice("");
    setError("");
    setBusy(rowKey);
    try {
      const response = await fetch(
        `/api/admin/licensing/licenses/${device.licenseId}/activations?deviceId=${encodeURIComponent(device.deviceId)}`,
        { method: "DELETE" }
      );
      const data = (await response.json().catch(() => ({}))) as { error?: string; removed?: boolean };
      if (!response.ok) throw new Error(data.error || "Could not remove that device.");
      setDevices((current) => current.filter((item) => !(item.licenseId === device.licenseId && item.deviceId === device.deviceId)));
      setNotice(`Removed ${device.deviceName || device.deviceId} from ${device.key}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove that device.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="mt-4 space-y-3">
      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">{notice}</p>
      )}
      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">{error}</p>
      )}

      <input
        type="search"
        className="field w-full sm:max-w-xs"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Filter the loaded devices…"
        aria-label="Filter devices"
      />

      <p className="text-[12px] text-slate-500">
        Showing {filtered.length} of {devices.length} loaded devices.
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center">
          <p className="text-sm text-slate-500">
            {devices.length === 0 ? "No activated devices yet." : "No devices match this filter."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] tracking-wide text-slate-500 uppercase">
                <th className="py-2 pr-3 font-semibold">Device</th>
                <th className="py-2 pr-3 font-semibold">License</th>
                <th className="py-2 pr-3 font-semibold">Customer</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 pr-3 font-semibold">Activated</th>
                <th className="py-2 pr-3 font-semibold">Last seen</th>
                <th className="py-2 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((device) => {
                const rowKey = `${device.licenseId}:${device.deviceId}`;
                const rowBusy = busy === rowKey;
                return (
                  <tr key={rowKey} className="border-b border-slate-100 align-top">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-800">{device.deviceName || "Unnamed device"}</p>
                      <p className="font-mono text-[11px] break-all text-slate-500">{device.deviceId}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="text-[12px] font-semibold text-slate-700">{device.appName}</p>
                      <p className="font-mono text-[11px] break-all text-slate-500">{device.key}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="text-slate-700">{device.customerName || "No name"}</p>
                      <p className="break-all text-slate-500">{device.customerEmail || "No email"}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${STATUS_STYLE[device.licenseStatus]}`}
                      >
                        {STATUS_LABEL[device.licenseStatus]}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{formatDateTime(device.activatedAt)}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{formatDateTime(device.lastSeenAt)}</td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={rowBusy}
                        onClick={() => void removeDevice(device)}
                      >
                        {rowBusy ? "Removing…" : "Remove"}
                      </button>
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
