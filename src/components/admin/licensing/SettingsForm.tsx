"use client";

import { useState } from "react";
import type { LicenseSettingsView } from "@/lib/licensing/types";

type Bounds = {
  offlineGraceDays: { min: number; max: number };
  checkIntervalHours: { min: number; max: number };
  defaultTrialDays: { min: number; max: number };
};

const FIELDS: Array<{
  key: keyof LicenseSettingsView;
  label: string;
  hint: string;
}> = [
  {
    key: "offlineGraceDays",
    label: "Offline grace days",
    hint: "How many days a signed offline token lets the app run without reaching the server.",
  },
  {
    key: "checkIntervalHours",
    label: "Check interval (hours)",
    hint: "How often the app should call validate again. Returned as nextCheckAt by the API.",
  },
  {
    key: "defaultTrialDays",
    label: "Default trial days",
    hint: "Trial length used when you create a trial on the Trials page and leave days empty.",
  },
];

export default function SettingsForm({
  initial,
  bounds,
}: {
  initial: LicenseSettingsView;
  bounds: Bounds;
}) {
  const [values, setValues] = useState<Record<string, string>>({
    offlineGraceDays: String(initial.offlineGraceDays),
    checkIntervalHours: String(initial.checkIntervalHours),
    defaultTrialDays: String(initial.defaultTrialDays),
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setNotice("");
    setError("");
    setBusy(true);
    try {
      const payload: Record<string, number> = {};
      for (const field of FIELDS) {
        const range = bounds[field.key];
        const value = Number(values[field.key]);
        if (!Number.isInteger(value) || value < range.min || value > range.max) {
          throw new Error(
            `${field.label} must be a whole number from ${range.min} to ${range.max}.`
          );
        }
        payload[field.key] = value;
      }
      const response = await fetch("/api/admin/licensing/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(String(data.error || "Could not save settings."));
      const saved = data.settings as LicenseSettingsView;
      setValues({
        offlineGraceDays: String(saved.offlineGraceDays),
        checkIntervalHours: String(saved.checkIntervalHours),
        defaultTrialDays: String(saved.defaultTrialDays),
      });
      setNotice("Settings saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="card max-w-2xl space-y-4 p-5 sm:p-6" noValidate>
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
      {FIELDS.map((field) => {
        const range = bounds[field.key];
        return (
          <label key={field.key} className="block text-[12.5px] font-medium text-slate-700">
            {field.label}
            <input
              type="number"
              min={range.min}
              max={range.max}
              step={1}
              className="field mt-1 w-full"
              value={values[field.key] ?? ""}
              disabled={busy}
              onChange={(event) =>
                setValues((current) => ({ ...current, [field.key]: event.target.value }))
              }
              required
            />
            <span className="mt-1 block text-[11.5px] font-normal leading-5 text-slate-500">
              {field.hint} Range: {range.min} to {range.max}.
            </span>
          </label>
        );
      })}
      <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]" disabled={busy}>
        {busy ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
