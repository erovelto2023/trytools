"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  Check,
  Download,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import CopyKeyButton from "@/components/licensing/CopyKeyButton";
import FeatureCheckboxes from "@/components/licensing/FeatureCheckboxes";
import { cleanKeyPrefix, isValidKeyPrefix } from "@/lib/licensing/keys";
import {
  LICENSE_LIMITS,
  cleanCustomerEmail,
  isValidEmailAddress,
  parseBoundedInt,
} from "@/lib/licensing/rules";
import type { LicenseAppView, LicenseView } from "@/lib/licensing/types";
import { ErrorNote, Input, Segmented, Stat, TextArea, ToolPanel } from "./ui";

type AuthState = "loading" | "guest" | "ready" | "error";
type MainTab = "licenses" | "connect";
type AppPanel = "edit" | "rotate" | "delete" | "new-app" | null;
type LicenseFilter = "all" | "active" | "expired" | "revoked" | "suspended";
type LicenseNotice = { text: string; keys: string[] } | null;

const SMALL_PRIMARY = "btn-primary !px-3.5 !py-2 text-[12.5px]";
const SMALL_SECONDARY = "btn-secondary !px-4 !py-2 text-[13px]";
const TINY_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-600 shadow-xs transition hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-slate-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";
const TINY_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";
const SMALL_DANGER =
  "inline-flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 py-2 text-[13px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";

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

const FILTER_OPTIONS: { value: LicenseFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "expired", label: "Expired" },
  { value: "suspended", label: "Suspended" },
  { value: "revoked", label: "Revoked" },
];

const ENDPOINTS = [
  {
    path: "/activate",
    title: "Activate a device",
    text: "Adds this device to the license when the license has room for it. Calling it again for the same device is safe and does not use a second device.",
  },
  {
    path: "/validate",
    title: "Check a device",
    text: "Checks that the license is active and that this device is active on it. Updates the last seen time.",
  },
  {
    path: "/deactivate",
    title: "Free a device",
    text: "Removes the device from the license. The app can then use that device place on another machine.",
  },
  {
    path: "/transfer",
    title: "Move a device seat",
    text: "Moves an active seat from fromDeviceId to deviceId without using a new seat. Send licenseKey, deviceId (the new device) and fromDeviceId (the old device).",
  },
  {
    path: "/status",
    title: "Show license status",
    text: "Returns the plan, expiry, status, features, version limit and active devices so your app can show a license screen.",
  },
];

const ERROR_CODES = [
  { code: "invalid_app_key", status: 401, text: "The X-App-Key header is missing or does not match an app." },
  { code: "invalid_request", status: 400, text: "A field is missing or has the wrong shape." },
  { code: "license_not_found", status: 404, text: "No license key with that value belongs to this app." },
  { code: "license_revoked", status: 403, text: "The license key was revoked." },
  { code: "license_suspended", status: 403, text: "The license key is suspended." },
  { code: "license_expired", status: 403, text: "The expiry date has passed." },
  { code: "version_not_allowed", status: 403, text: "The client version is higher than the license version limit." },
  { code: "seat_limit_reached", status: 409, text: "Every device place is in use. Remove or transfer a device first." },
  { code: "device_not_activated", status: 403, text: "validate, transfer or deactivate ran for a device that is not active on this license." },
  { code: "rate_limited", status: 429, text: "Too many calls came from one address in a minute." },
];

async function apiError(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return body?.error?.trim() || fallback;
}

function formatExpiryDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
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

function toDateInput(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

function customerText(license: LicenseView): string {
  if (license.customerName && license.customerEmail) {
    return `${license.customerName} · ${license.customerEmail}`;
  }
  return license.customerName || license.customerEmail || "";
}

function CreateAppForm({
  onCreated,
  onCancel,
}: {
  onCreated: (app: LicenseAppView, appKey: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [version, setVersion] = useState("1.0.0");
  const [defaultMaxDevices, setDefaultMaxDevices] = useState("1");
  const [keyPrefix, setKeyPrefix] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const cleanName = name.trim();
    if (!cleanName) {
      setError("Enter an app name.");
      return;
    }
    const devices = parseBoundedInt(defaultMaxDevices, 1, LICENSE_LIMITS.maxDevices);
    if (devices === null) {
      setError(
        `The default device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}.`
      );
      return;
    }
    let prefix = "";
    if (keyPrefix.trim()) {
      prefix = cleanKeyPrefix(keyPrefix);
      if (!isValidKeyPrefix(prefix)) {
        setError("The key prefix must be 2 to 8 letters or numbers.");
        return;
      }
    }

    setBusy(true);
    try {
      const response = await fetch("/api/licensing/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          version: version.trim() || "1.0.0",
          description,
          defaultMaxDevices: devices,
          keyPrefix: prefix,
        }),
      });
      if (!response.ok) {
        setError(await apiError(response, "Could not create the app."));
        return;
      }
      const body = (await response.json()) as { app: LicenseAppView; appKey: string };
      onCreated(body.app, body.appKey);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5 sm:p-6">
      <h2 className="text-base font-semibold tracking-tight text-slate-900">Create an app</h2>
      <p className="mt-1 text-[12.5px] leading-5 text-slate-500">
        Add one app for each product that will check license keys.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="App name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={LICENSE_LIMITS.appName}
            placeholder="For example: My Desktop Notes"
            required
          />
          <Input
            label="Version"
            value={version}
            onChange={(event) => setVersion(event.target.value)}
            maxLength={LICENSE_LIMITS.version}
            placeholder="1.0.0"
          />
          <Input
            label="Default device limit"
            type="number"
            min={1}
            max={LICENSE_LIMITS.maxDevices}
            step={1}
            value={defaultMaxDevices}
            onChange={(event) => setDefaultMaxDevices(event.target.value)}
            hint={`How many devices one new key can use. 1 to ${LICENSE_LIMITS.maxDevices}.`}
          />
          <Input
            label="Key prefix (optional)"
            value={keyPrefix}
            onChange={(event) => setKeyPrefix(event.target.value)}
            maxLength={LICENSE_LIMITS.keyPrefixMax}
            placeholder="Uses the app name"
            hint="2 to 8 letters or numbers at the start of each key. Leave empty to use the app name."
          />
          <div className="sm:col-span-2">
            <TextArea
              label="Description (optional)"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              maxLength={LICENSE_LIMITS.appDescription}
              placeholder="What does this app do?"
            />
          </div>
        </div>

        {error && <ErrorNote message={error} />}

        <div className="flex flex-wrap gap-2">
          <button type="submit" className={SMALL_PRIMARY} disabled={busy}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {busy ? "Creating…" : "Create app"}
          </button>
          <button type="button" className={SMALL_SECONDARY} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function AppEditForm({
  app,
  onUpdated,
  onCancel,
}: {
  app: LicenseAppView;
  onUpdated: (app: LicenseAppView) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(app.name);
  const [version, setVersion] = useState(app.version);
  const [defaultMaxDevices, setDefaultMaxDevices] = useState(String(app.defaultMaxDevices));
  const [keyPrefix, setKeyPrefix] = useState(app.keyPrefix);
  const [description, setDescription] = useState(app.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const cleanName = name.trim();
    if (!cleanName) {
      setError("Enter an app name.");
      return;
    }
    const cleanVersion = version.trim();
    if (!cleanVersion) {
      setError("Enter a version, such as 1.0.0.");
      return;
    }
    const devices = parseBoundedInt(defaultMaxDevices, 1, LICENSE_LIMITS.maxDevices);
    if (devices === null) {
      setError(
        `The default device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}.`
      );
      return;
    }
    const prefix = cleanKeyPrefix(keyPrefix);
    if (!isValidKeyPrefix(prefix)) {
      setError("The key prefix must be 2 to 8 letters or numbers.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`/api/licensing/apps/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          version: cleanVersion,
          description,
          defaultMaxDevices: devices,
          keyPrefix: prefix,
        }),
      });
      if (!response.ok) {
        setError(await apiError(response, "Could not update the app."));
        return;
      }
      const body = (await response.json()) as { app: LicenseAppView };
      onUpdated(body.app);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <h3 className="text-base font-semibold tracking-tight text-slate-900">Edit app</h3>
        <p className="mt-1 text-[12px] leading-5 text-slate-500">
          A new key prefix applies to new license keys only. Existing keys keep their prefix.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="App name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={LICENSE_LIMITS.appName}
          required
        />
        <Input
          label="Version"
          value={version}
          onChange={(event) => setVersion(event.target.value)}
          maxLength={LICENSE_LIMITS.version}
        />
        <Input
          label="Default device limit"
          type="number"
          min={1}
          max={LICENSE_LIMITS.maxDevices}
          step={1}
          value={defaultMaxDevices}
          onChange={(event) => setDefaultMaxDevices(event.target.value)}
          hint={`Used by new keys when you leave their device limit empty. 1 to ${LICENSE_LIMITS.maxDevices}.`}
        />
        <Input
          label="Key prefix"
          value={keyPrefix}
          onChange={(event) => setKeyPrefix(event.target.value)}
          maxLength={LICENSE_LIMITS.keyPrefixMax}
          hint="2 to 8 letters or numbers at the start of each new key."
        />
        <div className="sm:col-span-2">
          <TextArea
            label="Description (optional)"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            maxLength={LICENSE_LIMITS.appDescription}
          />
        </div>
      </div>

      {error && <ErrorNote message={error} />}

      <div className="flex flex-wrap gap-2">
        <button type="submit" className={SMALL_PRIMARY} disabled={busy}>
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          {busy ? "Saving…" : "Save app"}
        </button>
        <button type="button" className={SMALL_SECONDARY} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function NewLicensesForm({
  app,
  onCreated,
  onCancel,
}: {
  app: LicenseAppView;
  onCreated: (licenses: LicenseView[]) => void;
  onCancel: () => void;
}) {
  const [quantity, setQuantity] = useState("1");
  const [plan, setPlan] = useState("Standard");
  const [maxDevices, setMaxDevices] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const count = parseBoundedInt(quantity, 1, LICENSE_LIMITS.quantity);
    if (count === null) {
      setError(`Choose a whole number of keys from 1 to ${LICENSE_LIMITS.quantity}.`);
      return;
    }

    let deviceLimit: number | null = null;
    if (maxDevices.trim() !== "") {
      const parsed = parseBoundedInt(maxDevices, 1, LICENSE_LIMITS.maxDevices);
      if (parsed === null) {
        setError(
          `The device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}, or empty to use the app default.`
        );
        return;
      }
      deviceLimit = parsed;
    }

    const email = cleanCustomerEmail(customerEmail);
    if (email && !isValidEmailAddress(email)) {
      setError("Enter a valid customer email address, or leave it empty.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`/api/licensing/apps/${app.id}/licenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity: count,
          plan,
          maxDevices: deviceLimit,
          expiresAt: expiresAt || null,
          customerName,
          customerEmail: email,
          notes,
          features,
        }),
      });
      if (!response.ok) {
        setError(await apiError(response, "Could not create license keys."));
        return;
      }
      const body = (await response.json()) as { licenses: LicenseView[] };
      onCreated(body.licenses);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-slate-900">New license keys</h3>
          <p className="mt-1 text-[12px] leading-5 text-slate-500">
            For {app.name}. Leave the customer fields empty for a batch you will hand out later.
          </p>
        </div>
        <button type="button" className={TINY_BUTTON} onClick={onCancel} disabled={busy}>
          Close
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Number of keys"
            type="number"
            min={1}
            max={LICENSE_LIMITS.quantity}
            step={1}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            hint={`1 to ${LICENSE_LIMITS.quantity} keys at a time.`}
          />
          <Input
            label="Plan name"
            value={plan}
            onChange={(event) => setPlan(event.target.value)}
            maxLength={LICENSE_LIMITS.plan}
            placeholder="Standard"
            hint="Shown to your app and in the license list."
          />
          <Input
            label="Device limit (optional)"
            type="number"
            min={1}
            max={LICENSE_LIMITS.maxDevices}
            step={1}
            value={maxDevices}
            onChange={(event) => setMaxDevices(event.target.value)}
            placeholder={`${app.defaultMaxDevices} (app default)`}
            hint={`Leave empty to use the app default of ${app.defaultMaxDevices}.`}
          />
          <Input
            label="Expires on (optional)"
            type="date"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
            hint="Works through the end of this day (UTC). Leave empty for no expiry."
          />
          <Input
            label="Customer name (optional)"
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            maxLength={LICENSE_LIMITS.customerName}
            placeholder="For example: Sam Reed"
          />
          <Input
            label="Customer email (optional)"
            type="email"
            value={customerEmail}
            onChange={(event) => setCustomerEmail(event.target.value)}
            maxLength={LICENSE_LIMITS.customerEmail}
            placeholder="sam@example.com"
          />
          <div className="sm:col-span-2">
            <TextArea
              label="Note (optional)"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              maxLength={LICENSE_LIMITS.notes}
              placeholder="Order number, reseller or anything you want to remember."
            />
          </div>
          <div className="sm:col-span-2">
            <FeatureCheckboxes
              features={app.features}
              selected={features}
              onChange={setFeatures}
              label="Extra features (optional)"
              hint="Added on top of the features from the license plan."
            />
          </div>
        </div>

        {error && <ErrorNote message={error} />}

        <div className="flex flex-wrap gap-2">
          <button type="submit" className={SMALL_PRIMARY} disabled={busy}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            {busy ? "Creating…" : "Create keys"}
          </button>
          <button type="button" className={SMALL_SECONDARY} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function LicenseDetails({
  license,
  catalog,
  onUpdated,
  onDeleted,
}: {
  license: LicenseView;
  catalog: LicenseAppView["features"];
  onUpdated: (license: LicenseView) => void;
  onDeleted: (id: string) => void;
}) {
  const [plan, setPlan] = useState(license.plan);
  const [customerName, setCustomerName] = useState(license.customerName);
  const [customerEmail, setCustomerEmail] = useState(license.customerEmail);
  const [expiresAt, setExpiresAt] = useState(toDateInput(license.expiresAt));
  const [maxDevices, setMaxDevices] = useState(String(license.maxDevices));
  const [notes, setNotes] = useState(license.notes);
  const [features, setFeatures] = useState<string[]>(license.features);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [deviceBusy, setDeviceBusy] = useState("");
  const [deviceError, setDeviceError] = useState("");
  const [deviceNotice, setDeviceNotice] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    setPlan(license.plan);
    setCustomerName(license.customerName);
    setCustomerEmail(license.customerEmail);
    setExpiresAt(toDateInput(license.expiresAt));
    setMaxDevices(String(license.maxDevices));
    setNotes(license.notes);
    setFeatures(license.features);
  }, [
    license.id,
    license.plan,
    license.customerName,
    license.customerEmail,
    license.expiresAt,
    license.maxDevices,
    license.notes,
    license.features,
  ]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError("");
    setSaveNotice("");

    const limit = parseBoundedInt(maxDevices, 1, LICENSE_LIMITS.maxDevices);
    if (limit === null) {
      setSaveError(`Enter a device limit from 1 to ${LICENSE_LIMITS.maxDevices}.`);
      return;
    }
    const email = cleanCustomerEmail(customerEmail);
    if (email && !isValidEmailAddress(email)) {
      setSaveError("Enter a valid customer email address, or leave it empty.");
      return;
    }

    setSaveBusy(true);
    try {
      const response = await fetch(`/api/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: plan.trim(),
          customerName: customerName.trim(),
          customerEmail: email,
          expiresAt: expiresAt || null,
          maxDevices: limit,
          notes,
          features,
        }),
      });
      if (!response.ok) {
        setSaveError(await apiError(response, "Could not update the license."));
        return;
      }
      const body = (await response.json()) as { license: LicenseView };
      onUpdated(body.license);
      setSaveNotice("Changes saved.");
    } catch {
      setSaveError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSaveBusy(false);
    }
  }

  async function removeDevice(deviceId: string) {
    setDeviceBusy(deviceId);
    setDeviceError("");
    setDeviceNotice("");
    try {
      const response = await fetch(
        `/api/licensing/licenses/${license.id}/activations?deviceId=${encodeURIComponent(deviceId)}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        setDeviceError(await apiError(response, "Could not remove that device."));
        return;
      }
      const body = (await response.json()) as { license: LicenseView; removed: boolean };
      onUpdated(body.license);
      setDeviceNotice(
        body.removed
          ? "Device removed. This license can now be used on another device."
          : "That device was already removed."
      );
    } catch {
      setDeviceError("Could not reach the server. Check your connection and try again.");
    } finally {
      setDeviceBusy("");
    }
  }

  async function deleteLicense() {
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const response = await fetch(`/api/licensing/licenses/${license.id}`, { method: "DELETE" });
      if (!response.ok) {
        setDeleteError(await apiError(response, "Could not delete the license."));
        return;
      }
      onDeleted(license.id);
    } catch {
      setDeleteError("Could not reach the server. Check your connection and try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div>
      <div>
        <h4 className="text-[12px] font-semibold text-slate-800">
          Devices ({license.activationsUsed} of {license.maxDevices})
        </h4>
        {deviceError && (
          <div className="mt-2">
            <ErrorNote message={deviceError} />
          </div>
        )}
        {deviceNotice && (
          <p role="status" className="mt-2 text-[12px] leading-5 text-emerald-700">
            {deviceNotice}
          </p>
        )}
        {license.activations.length === 0 ? (
          <p className="mt-2 text-[12px] leading-5 text-slate-500">
            No devices yet. The first device that calls activate uses one of the allowed devices.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {license.activations.map((activation) => (
              <li
                key={activation.deviceId}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-slate-800">
                    {activation.deviceName || "Unnamed device"}
                  </p>
                  <p className="break-all font-mono text-[11px] text-slate-500">
                    {activation.deviceId}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-5 text-slate-400">
                    Activated {formatDateTime(activation.activatedAt)} · Last seen{" "}
                    {formatDateTime(activation.lastSeenAt)}
                  </p>
                </div>
                <button
                  type="button"
                  className={TINY_DANGER}
                  disabled={deviceBusy === activation.deviceId}
                  onClick={() => void removeDevice(activation.deviceId)}
                >
                  {deviceBusy === activation.deviceId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={handleSave} className="mt-4 border-t border-slate-100 pt-4" noValidate>
        <h4 className="text-[12px] font-semibold text-slate-800">License details</h4>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            label="Plan name"
            value={plan}
            onChange={(event) => setPlan(event.target.value)}
            maxLength={LICENSE_LIMITS.plan}
          />
          <Input
            label="Device limit"
            type="number"
            min={1}
            max={LICENSE_LIMITS.maxDevices}
            step={1}
            value={maxDevices}
            onChange={(event) => setMaxDevices(event.target.value)}
            hint="1 to 50. Must be at least the number of active devices."
          />
          <Input
            label="Customer name"
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            maxLength={LICENSE_LIMITS.customerName}
          />
          <Input
            label="Customer email"
            type="email"
            value={customerEmail}
            onChange={(event) => setCustomerEmail(event.target.value)}
            maxLength={LICENSE_LIMITS.customerEmail}
          />
          <Input
            label="Expires on"
            type="date"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
            hint="Works through the end of this day (UTC). Leave empty for no expiry."
          />
          <div className="sm:col-span-2">
            <TextArea
              label="Note"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              maxLength={LICENSE_LIMITS.notes}
            />
          </div>
          <div className="sm:col-span-2">
            <FeatureCheckboxes
              features={catalog}
              selected={features}
              onChange={setFeatures}
              hint="Added on top of the features from the license plan. Save changes to apply."
            />
          </div>
        </div>

        {saveError && (
          <div className="mt-3">
            <ErrorNote message={saveError} />
          </div>
        )}
        {saveNotice && (
          <p role="status" className="mt-3 text-[12px] leading-5 text-emerald-700">
            {saveNotice}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className={SMALL_PRIMARY} disabled={saveBusy}>
            {saveBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-4 w-4" aria-hidden="true" />
            )}
            {saveBusy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>

      <div className="mt-4 border-t border-slate-100 pt-4">
        {deleteConfirm ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
            <p className="text-[12.5px] font-semibold text-rose-900">Delete this license key?</p>
            <p className="mt-1 text-[12px] leading-5 text-rose-800">
              The app will reject this key and its device places are released. This cannot be undone.
            </p>
            {deleteError && (
              <div className="mt-3">
                <ErrorNote message={deleteError} />
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className={SMALL_DANGER}
                disabled={deleteBusy}
                onClick={() => void deleteLicense()}
              >
                {deleteBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                )}
                {deleteBusy ? "Deleting…" : "Delete license"}
              </button>
              <button
                type="button"
                className={SMALL_SECONDARY}
                disabled={deleteBusy}
                onClick={() => setDeleteConfirm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={TINY_DANGER} onClick={() => setDeleteConfirm(true)}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete license
          </button>
        )}
      </div>
    </div>
  );
}

function LicenseCard({
  license,
  catalog,
  open,
  onToggle,
  onUpdated,
  onDeleted,
}: {
  license: LicenseView;
  catalog: LicenseAppView["features"];
  open: boolean;
  onToggle: () => void;
  onUpdated: (license: LicenseView) => void;
  onDeleted: (id: string) => void;
}) {
  const [statusBusy, setStatusBusy] = useState(false);
  const [error, setError] = useState("");
  const isRevoked = license.status === "revoked" || license.status === "suspended";
  const customer = customerText(license);

  async function toggleStatus() {
    setStatusBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/licensing/licenses/${license.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: isRevoked ? "active" : "revoked" }),
      });
      if (!response.ok) {
        setError(await apiError(response, "Could not update the license."));
        return;
      }
      const body = (await response.json()) as { license: LicenseView };
      onUpdated(body.license);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setStatusBusy(false);
    }
  }

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <code className="break-all font-mono text-[13px] font-semibold text-slate-900">
            {license.key}
          </code>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold tracking-wide uppercase ring-1 ring-inset ${STATUS_STYLE[license.status]}`}
            >
              {STATUS_LABEL[license.status]}
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-600">
              {license.plan}
            </span>
            {license.isTrial && (
              <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10.5px] font-semibold text-violet-700">
                {license.trialConvertedAt ? "Trial converted" : "Trial"}
              </span>
            )}
            {customer && (
              <span className="break-all text-[11.5px] text-slate-500">{customer}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <CopyKeyButton value={license.key} />
          <button
            type="button"
            className={TINY_BUTTON}
            onClick={onToggle}
            aria-expanded={open}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {open ? "Close" : "Edit"}
          </button>
          <button
            type="button"
            className={TINY_BUTTON}
            onClick={() => void toggleStatus()}
            disabled={statusBusy}
          >
            {statusBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {isRevoked ? "Restore" : "Revoke"}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-slate-500">
        <span>
          {license.expiresAt ? `Expires ${formatExpiryDate(license.expiresAt)} (UTC)` : "No expiry"}
        </span>
        <span>
          {license.activationsUsed} of {license.maxDevices}{" "}
          {license.maxDevices === 1 ? "device" : "devices"} in use
        </span>
        <span>
          {license.lastValidatedAt
            ? `Last checked ${formatDateTime(license.lastValidatedAt)}`
            : "Not checked yet"}
        </span>
      </div>

      {license.notes && (
        <p className="mt-2 break-words text-[11.5px] leading-5 text-slate-500">
          Note: {license.notes}
        </p>
      )}

      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      {open && (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <LicenseDetails
            license={license}
            catalog={catalog}
            onUpdated={onUpdated}
            onDeleted={onDeleted}
          />
        </div>
      )}
    </li>
  );
}

function ConnectPanel({ app, appKey }: { app: LicenseAppView; appKey: string }) {
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const baseUrl = `${origin}/api/v1/licensing`;
  const keyValue = appKey || "YOUR_APP_KEY";
  const headerLine = `X-App-Key: ${keyValue}`;

  const code = useMemo(
    () =>
      [
        `const BASE_URL = "${baseUrl}";`,
        `const APP_KEY = "${keyValue}";`,
        "",
        "async function licenseCall(action, body) {",
        '  const response = await fetch(BASE_URL + "/" + action, {',
        '    method: "POST",',
        '    headers: { "Content-Type": "application/json", "X-App-Key": APP_KEY },',
        "    body: JSON.stringify(body),",
        "  });",
        "  return response.json();",
        "}",
        "",
        "// Call activate on launch. Calling it again for the same device is safe.",
        'const result = await licenseCall("activate", {',
        '  licenseKey: "YOUR-LICENSE-KEY",',
        '  deviceId: "a-stable-id-for-this-device",',
        '  deviceName: "Work laptop",',
        '  version: "1.4.0",',
        "});",
        "if (!result.valid) console.error(result.code, result.error);",
        "// result.license.features (plan + license features), result.license.versionLimit,",
        "// result.license.trial and result.nextCheckAt are ready to use.",
        "",
        "// Check again when nextCheckAt passes, or at launch.",
        '// const check = await licenseCall("validate", { licenseKey, deviceId, version });',
        "// activate and validate also return offline: { token, expiresAt, publicKey }.",
        "// Save it and verify the token's EdDSA signature with publicKey when the",
        "// server cannot be reached (Ed25519, 32-byte raw key in base64).",
        "",
        "// Free the device when the user signs out or removes the device.",
        '// await licenseCall("deactivate", { licenseKey, deviceId });',
        "",
        "// Move a seat to a new computer without using a new seat.",
        '// await licenseCall("transfer", { licenseKey, fromDeviceId: oldId, deviceId: newId, deviceName: "New laptop" });',
        "",
        "// Show the license status, plan, features and active devices inside your app.",
        '// const info = await licenseCall("status", { licenseKey, version });',
      ].join("\n"),
    [baseUrl, keyValue]
  );

  return (
    <div className="space-y-4">
      <div className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">
          Connect {app.name}
        </h2>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
          Your app sends requests to these endpoints. Every request carries the app key in the
          X-App-Key header.
        </p>
        {appKey ? (
          <p className="mt-2 text-[12px] leading-5 text-emerald-700">
            The example below uses the app key shown on this page. Copy the code before you hide
            the key or leave this app.
          </p>
        ) : (
          <p className="mt-2 text-[12px] leading-5 text-amber-700">
            Replace YOUR_APP_KEY in the example with the app key you copied when you created or
            replaced this app key. The full key is not shown again.
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Base address
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-slate-800">
                {baseUrl}
              </code>
              <CopyKeyButton value={baseUrl} label="Copy" />
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              Header
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-slate-800">
                {headerLine}
              </code>
              <CopyKeyButton value={headerLine} label="Copy" />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {ENDPOINTS.map((endpoint) => (
            <div key={endpoint.path} className="rounded-xl border border-slate-200 p-3.5">
              <p className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                  POST
                </span>
                <code className="font-mono text-[12px] font-semibold break-all text-slate-800">
                  {baseUrl}{endpoint.path}
                </code>
              </p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-slate-500">
                <span className="font-semibold text-slate-700">{endpoint.title}.</span>{" "}
                {endpoint.text}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold tracking-tight text-slate-900">
              JavaScript example
            </h3>
            <p className="mt-1 text-[12px] leading-5 text-slate-500">
              Works in a browser app, Electron, or Node.js 18 and later.
            </p>
          </div>
          <CopyKeyButton value={code} label="Copy code" />
        </div>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-[12px] leading-5 text-slate-100">
          <code>{code}</code>
        </pre>
        <p className="mt-3 text-[11.5px] leading-5 text-slate-500">
          Each app has its own key. If someone leaks a key, replace it. Apps that still use the old
          key stop working until you paste in the new one.
        </p>
      </div>

      <div className="card p-5 sm:p-6">
        <h3 className="text-base font-semibold tracking-tight text-slate-900">
          Response and error codes
        </h3>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-600">
          Activate and validate return HTTP 200 with <code className="font-mono text-[12px]">valid: true</code>{" "}
          when the call works. Status returns the license and a list of active devices in a{" "}
          <code className="font-mono text-[12px]">devices</code> array. Deactivate returns{" "}
          <code className="font-mono text-[12px]">ok: true</code> and{" "}
          <code className="font-mono text-[12px]">deactivated: true</code>. Every success response
          includes <code className="font-mono text-[12px]">productId</code> and{" "}
          <code className="font-mono text-[12px]">nextCheckAt</code> (activate, validate, transfer).
          Activate and validate also return an <code className="font-mono text-[12px]">offline</code> object with a signed
          token, its expiry and the public key. Save it so the app can keep working for a short
          grace period when the server cannot be reached. A failed call returns a
          JSON body with <code className="font-mono text-[12px]">valid: false</code>, a{" "}
          <code className="font-mono text-[12px]">code</code> and an{" "}
          <code className="font-mono text-[12px]">error</code> text.
        </p>
        <ul className="mt-3 space-y-1.5">
          {ERROR_CODES.map((item) => (
            <li
              key={item.code}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12px] leading-5"
            >
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11.5px] text-slate-800">
                {item.code}
              </code>
              <span className="text-slate-500">HTTP {item.status}</span>
              <span className="text-slate-600">{item.text}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-[12px] leading-5 text-slate-600">
          <p className="font-semibold text-slate-800">Keep app keys private when you can.</p>
          <p className="mt-1">
            A web or desktop app has to store its app key somewhere the app can read, so a user can
            find it. The server still checks every call, so you can revoke a license or replace an
            app key at any time. For higher-value apps, call the API from your own backend instead
            of the user&apos;s device.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LicenseManager() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [loadError, setLoadError] = useState("");
  const [apps, setApps] = useState<LicenseAppView[]>([]);
  const [selectedAppId, setSelectedAppId] = useState("");
  const [appPanel, setAppPanel] = useState<AppPanel>(null);
  const [appBusy, setAppBusy] = useState(false);
  const [appActionError, setAppActionError] = useState("");
  const [revealedKey, setRevealedKey] = useState<{
    appId: string;
    appKey: string;
    reason: "created" | "rotated";
  } | null>(null);
  const [tab, setTab] = useState<MainTab>("licenses");

  const [licenses, setLicenses] = useState<LicenseView[]>([]);
  const [licensesAppId, setLicensesAppId] = useState("");
  const [licensesLoading, setLicensesLoading] = useState(false);
  const [licensesError, setLicensesError] = useState("");
  const [showLicenseForm, setShowLicenseForm] = useState(false);
  const [licenseNotice, setLicenseNotice] = useState<LicenseNotice>(null);
  const [openLicenseId, setOpenLicenseId] = useState("");
  const [licenseSearch, setLicenseSearch] = useState("");
  const [licenseFilter, setLicenseFilter] = useState<LicenseFilter>("all");

  const licenseRequestRef = useRef(0);

  const loadApps = useCallback(async () => {
    setAuthState("loading");
    setLoadError("");
    try {
      const response = await fetch("/api/licensing/apps", { cache: "no-store" });
      if (response.status === 401 || response.status === 403) {
        setApps([]);
        setSelectedAppId("");
        setAuthState("guest");
        return;
      }
      if (!response.ok) {
        setLoadError(await apiError(response, "Could not load apps."));
        setAuthState("error");
        return;
      }
      const body = (await response.json()) as { apps: LicenseAppView[] };
      setApps(body.apps);
      setSelectedAppId((current) =>
        body.apps.some((app) => app.id === current) ? current : (body.apps[0]?.id ?? "")
      );
      setAuthState("ready");
    } catch {
      setLoadError("Could not load apps. Check your connection and try again.");
      setAuthState("error");
    }
  }, []);

  const loadLicenses = useCallback(async (appId: string) => {
    const requestId = ++licenseRequestRef.current;
    if (!appId) {
      setLicenses([]);
      setLicensesAppId("");
      setLicensesLoading(false);
      setLicensesError("");
      return;
    }

    setLicensesLoading(true);
    setLicensesError("");
    try {
      const response = await fetch(`/api/licensing/apps/${appId}/licenses`, {
        cache: "no-store",
      });
      if (requestId !== licenseRequestRef.current) return;
      if (response.status === 401 || response.status === 403) {
        setApps([]);
        setSelectedAppId("");
        setAuthState("guest");
        return;
      }
      if (!response.ok) {
        setLicenses([]);
        setLicensesAppId("");
        setLicensesError(await apiError(response, "Could not load license keys."));
        return;
      }
      const body = (await response.json()) as { licenses: LicenseView[] };
      if (requestId !== licenseRequestRef.current) return;
      setLicenses(body.licenses);
      setLicensesAppId(appId);
    } catch {
      if (requestId !== licenseRequestRef.current) return;
      setLicenses([]);
      setLicensesAppId("");
      setLicensesError("Could not load license keys. Check your connection and try again.");
    } finally {
      if (requestId === licenseRequestRef.current) setLicensesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApps();
  }, [loadApps]);

  useEffect(() => {
    if (authState !== "ready") return;
    if (selectedAppId && apps.some((app) => app.id === selectedAppId)) return;
    const next = apps[0]?.id ?? "";
    if (next !== selectedAppId) setSelectedAppId(next);
  }, [apps, selectedAppId, authState]);

  useEffect(() => {
    setAppPanel(null);
    setAppActionError("");
    setShowLicenseForm(false);
    setLicenseNotice(null);
    setOpenLicenseId("");
    setLicenseSearch("");
    setLicenseFilter("all");
    setTab("licenses");
    setRevealedKey((current) =>
      current && current.appId === selectedAppId ? current : null
    );
    void loadLicenses(selectedAppId);
  }, [selectedAppId, loadLicenses]);

  useEffect(() => {
    if (!selectedAppId || licensesAppId !== selectedAppId) return;
    setApps((current) =>
      current.map((app) =>
        app.id === selectedAppId
          ? {
              ...app,
              licenseCount: licenses.length,
              activationCount: licenses.reduce(
                (sum, license) => sum + license.activationsUsed,
                0
              ),
            }
          : app
      )
    );
  }, [licenses, selectedAppId, licensesAppId]);

  const selectedApp = apps.find((app) => app.id === selectedAppId) ?? null;
  const selectedReveal =
    revealedKey && selectedApp && revealedKey.appId === selectedApp.id ? revealedKey : null;
  const totalLicenses = apps.reduce((sum, app) => sum + app.licenseCount, 0);
  const totalDevices = apps.reduce((sum, app) => sum + app.activationCount, 0);

  const statusCounts = useMemo(() => {
    const counts: Record<LicenseFilter, number> = {
      all: licenses.length,
      active: 0,
      expired: 0,
      suspended: 0,
      revoked: 0,
    };
    for (const license of licenses) {
      if (license.status in counts) counts[license.status] += 1;
    }
    return counts;
  }, [licenses]);

  const visibleLicenses = useMemo(() => {
    const query = licenseSearch.trim().toLowerCase();
    return licenses.filter((license) => {
      if (licenseFilter !== "all" && license.status !== licenseFilter) return false;
      if (!query) return true;
      return [license.key, license.plan, license.customerName, license.customerEmail, license.notes].some(
        (value) => value.toLowerCase().includes(query)
      );
    });
  }, [licenses, licenseSearch, licenseFilter]);

  function handleAppCreated(app: LicenseAppView, appKey: string) {
    setApps((current) => [app, ...current]);
    setSelectedAppId(app.id);
    setRevealedKey({ appId: app.id, appKey, reason: "created" });
    setAppPanel(null);
    setTab("licenses");
  }

  function handleAppEdited(app: LicenseAppView) {
    setApps((current) => current.map((item) => (item.id === app.id ? app : item)));
    setAppPanel(null);
  }

  async function rotateAppKey() {
    if (!selectedApp) return;
    setAppBusy(true);
    setAppActionError("");
    try {
      const response = await fetch(`/api/licensing/apps/${selectedApp.id}/rotate-key`, {
        method: "POST",
      });
      if (!response.ok) {
        setAppActionError(await apiError(response, "Could not replace the app key."));
        return;
      }
      const body = (await response.json()) as { app: LicenseAppView; appKey: string };
      setApps((current) => current.map((app) => (app.id === body.app.id ? body.app : app)));
      setRevealedKey({ appId: body.app.id, appKey: body.appKey, reason: "rotated" });
      setAppPanel(null);
    } catch {
      setAppActionError("Could not reach the server. Check your connection and try again.");
    } finally {
      setAppBusy(false);
    }
  }

  async function deleteApp() {
    if (!selectedApp) return;
    setAppBusy(true);
    setAppActionError("");
    try {
      const response = await fetch(`/api/licensing/apps/${selectedApp.id}`, { method: "DELETE" });
      if (!response.ok) {
        setAppActionError(await apiError(response, "Could not delete the app."));
        return;
      }
      const removedId = selectedApp.id;
      const remaining = apps.filter((app) => app.id !== removedId);
      setApps(remaining);
      setAppPanel(null);
      setRevealedKey((current) => (current?.appId === removedId ? null : current));
      setSelectedAppId((current) => (current === removedId ? (remaining[0]?.id ?? "") : current));
    } catch {
      setAppActionError("Could not reach the server. Check your connection and try again.");
    } finally {
      setAppBusy(false);
    }
  }

  function handleLicensesCreated(created: LicenseView[]) {
    setLicenses((current) => [...created, ...current]);
    setShowLicenseForm(false);
    setOpenLicenseId("");
    setLicenseSearch("");
    setLicenseFilter("all");
    setLicenseNotice({
      text: `Created ${created.length} license ${created.length === 1 ? "key" : "keys"}.`,
      keys: created.map((license) => license.key),
    });
  }

  function handleLicenseUpdated(next: LicenseView) {
    setLicenses((current) => current.map((license) => (license.id === next.id ? next : license)));
  }

  function handleLicenseDeleted(id: string) {
    setLicenses((current) => current.filter((license) => license.id !== id));
    setOpenLicenseId((current) => (current === id ? "" : current));
  }

  function chooseApp(appId: string) {
    if (appId === selectedAppId) {
      if (appPanel === "new-app") setAppPanel(null);
      return;
    }
    setSelectedAppId(appId);
  }

  if (authState === "loading") {
    return (
      <ToolPanel>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading the licensing dashboard…
        </div>
      </ToolPanel>
    );
  }

  if (authState === "guest") {
    const next = encodeURIComponent("/tools/license-manager");
    return (
      <div className="card p-8 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
          Admin sign in required
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-[13px] leading-6 text-slate-500">
          This is the TryTools license admin tool. Sign in with an administrator account to
          manage apps and license keys.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link href={`/login?next=${next}`} className="btn-primary">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (authState === "error") {
    return (
      <div className="card p-8 text-center">
        <ErrorNote message={loadError} />
        <button type="button" className={`${SMALL_PRIMARY} mt-4`} onClick={() => void loadApps()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {apps.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Apps" value={apps.length} />
          <Stat label="License keys" value={totalLicenses} />
          <Stat label="Active devices" value={totalDevices} />
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Apps</h2>
            <button
              type="button"
              className={TINY_BUTTON}
              onClick={() => {
                setAppPanel("new-app");
                setAppActionError("");
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New app
            </button>
          </div>

          {apps.length === 0 ? (
            <p className="mt-3 text-[12px] leading-5 text-slate-500">
              No apps yet. Create one for each product you want to license.
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {apps.map((app) => {
                const selected = app.id === selectedAppId && appPanel !== "new-app";
                return (
                  <li key={app.id}>
                    <button
                      type="button"
                      onClick={() => chooseApp(app.id)}
                      aria-current={selected ? "true" : undefined}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition focus-visible:ring-4 focus-visible:ring-brand-100 focus-visible:outline-none ${
                        selected
                          ? "border-brand-200 bg-brand-50/70 text-slate-900"
                          : "border-transparent bg-slate-50/70 text-slate-700 hover:border-slate-200 hover:bg-white"
                      }`}
                    >
                      <span className="block truncate text-[13px] font-semibold">{app.name}</span>
                      <span className="mt-0.5 block text-[11.5px] text-slate-500">
                        {app.licenseCount} {app.licenseCount === 1 ? "key" : "keys"} ·{" "}
                        {app.activationCount} {app.activationCount === 1 ? "device" : "devices"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <div className="min-w-0 space-y-5">
          {appPanel === "new-app" ? (
            <CreateAppForm
              onCreated={handleAppCreated}
              onCancel={() => setAppPanel(null)}
            />
          ) : !selectedApp ? (
            <div className="card p-8 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-lg font-semibold tracking-tight text-slate-900">
                Create your first app
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-[13px] leading-6 text-slate-500">
                Add one app for each product you want to license. Each app gets its own app key,
                license keys and default device limit.
              </p>
              <button
                type="button"
                className={`${SMALL_PRIMARY} mt-4`}
                onClick={() => {
                  setAppPanel("new-app");
                  setAppActionError("");
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Create app
              </button>
            </div>
          ) : (
            <>
              <ToolPanel>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                        <KeyRound className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-semibold tracking-tight text-slate-900">
                          {selectedApp.name}
                        </h2>
                        <p className="text-[11.5px] text-slate-500">
                          Version {selectedApp.version}
                        </p>
                      </div>
                    </div>

                    {selectedApp.description && (
                      <p className="mt-3 break-words text-[13px] leading-6 text-slate-600">
                        {selectedApp.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
                        Prefix {selectedApp.keyPrefix}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
                        {selectedApp.defaultMaxDevices}{" "}
                        {selectedApp.defaultMaxDevices === 1 ? "device" : "devices"} per new key
                      </span>
                      <span
                        className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-slate-600"
                        title="Short hint for the app key. The full key is shown only when you create or replace it."
                      >
                        {selectedApp.keyHint}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      onClick={() => {
                        setAppPanel(appPanel === "edit" ? null : "edit");
                        setAppActionError("");
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit app
                    </button>
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      onClick={() => {
                        setAppPanel(appPanel === "rotate" ? null : "rotate");
                        setAppActionError("");
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Replace key
                    </button>
                    <button
                      type="button"
                      className={TINY_DANGER}
                      onClick={() => {
                        setAppPanel(appPanel === "delete" ? null : "delete");
                        setAppActionError("");
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                    </button>
                  </div>
                </div>

                {selectedReveal && (
                  <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-semibold text-amber-900">
                          {selectedReveal.reason === "created"
                            ? "Copy your app key now"
                            : "Copy your new app key now"}
                        </p>
                        <p className="mt-0.5 text-[11.5px] leading-5 text-amber-800">
                          Your app sends this key in the X-App-Key header. The full key is shown
                          only now. If you lose it, replace the app key.
                        </p>
                      </div>
                      <button
                        type="button"
                        className={TINY_BUTTON}
                        onClick={() => setRevealedKey(null)}
                      >
                        Hide key
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <code className="min-w-0 flex-1 break-all rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-[12px] text-slate-800">
                        {selectedReveal.appKey}
                      </code>
                      <CopyKeyButton value={selectedReveal.appKey} label="Copy app key" />
                    </div>
                  </div>
                )}

                {appPanel === "edit" && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <AppEditForm
                      app={selectedApp}
                      onUpdated={handleAppEdited}
                      onCancel={() => setAppPanel(null)}
                    />
                  </div>
                )}

                {appPanel === "rotate" && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-[13px] font-semibold text-amber-900">
                      Replace the app key for {selectedApp.name}?
                    </p>
                    <p className="mt-1 text-[12px] leading-5 text-amber-800">
                      Connected apps that still use the old key stop working. Copy the new key
                      into each app after you replace it.
                    </p>
                    {appActionError && (
                      <div className="mt-3">
                        <ErrorNote message={appActionError} />
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={SMALL_PRIMARY}
                        disabled={appBusy}
                        onClick={() => void rotateAppKey()}
                      >
                        {appBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        )}
                        {appBusy ? "Replacing…" : "Replace key"}
                      </button>
                      <button
                        type="button"
                        className={SMALL_SECONDARY}
                        disabled={appBusy}
                        onClick={() => {
                          setAppPanel(null);
                          setAppActionError("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {appPanel === "delete" && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4">
                    <p className="text-[13px] font-semibold text-rose-900">
                      Delete {selectedApp.name} and its {selectedApp.licenseCount}{" "}
                      {selectedApp.licenseCount === 1 ? "license key" : "license keys"}?
                    </p>
                    <p className="mt-1 text-[12px] leading-5 text-rose-800">
                      Connected apps stop working. This cannot be undone.
                    </p>
                    {appActionError && (
                      <div className="mt-3">
                        <ErrorNote message={appActionError} />
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={SMALL_DANGER}
                        disabled={appBusy}
                        onClick={() => void deleteApp()}
                      >
                        {appBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        {appBusy ? "Deleting…" : "Delete app"}
                      </button>
                      <button
                        type="button"
                        className={SMALL_SECONDARY}
                        disabled={appBusy}
                        onClick={() => {
                          setAppPanel(null);
                          setAppActionError("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </ToolPanel>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Segmented
                  label="App section"
                  value={tab}
                  onChange={(value) => setTab(value as MainTab)}
                  options={[
                    { value: "licenses", label: "Licenses" },
                    { value: "connect", label: "Connect an app" },
                  ]}
                />
                {tab === "licenses" && (
                  <button
                    type="button"
                    className={showLicenseForm ? SMALL_SECONDARY : SMALL_PRIMARY}
                    disabled={licensesLoading}
                    onClick={() => {
                      setShowLicenseForm((open) => !open);
                      setLicenseNotice(null);
                    }}
                  >
                    {showLicenseForm ? (
                      "Close form"
                    ) : (
                      <>
                        <Plus className="h-4 w-4" aria-hidden="true" /> New license keys
                      </>
                    )}
                  </button>
                )}
              </div>

              {tab === "licenses" && (
                <div className="space-y-4">
                  {licenseNotice && (
                    <div
                      role="status"
                      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[12px] leading-5 text-emerald-800"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">{licenseNotice.text}</span>
                        <div className="flex flex-wrap gap-2">
                          <CopyKeyButton
                            value={licenseNotice.keys.join("\n")}
                            label="Copy keys"
                          />
                          <button
                            type="button"
                            className={TINY_BUTTON}
                            onClick={() => setLicenseNotice(null)}
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {showLicenseForm && (
                    <NewLicensesForm
                      app={selectedApp}
                      onCreated={handleLicensesCreated}
                      onCancel={() => setShowLicenseForm(false)}
                    />
                  )}

                  {licensesLoading ? (
                    <div className="card flex items-center gap-2 p-6 text-[12.5px] text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Loading license keys…
                    </div>
                  ) : licensesError ? (
                    <div className="card p-5">
                      <ErrorNote message={licensesError} />
                      <button
                        type="button"
                        className={`${SMALL_SECONDARY} mt-3`}
                        onClick={() => void loadLicenses(selectedApp.id)}
                      >
                        Try again
                      </button>
                    </div>
                  ) : licenses.length === 0 ? (
                    !showLicenseForm ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center">
                        <p className="text-sm font-semibold text-slate-800">No license keys yet.</p>
                        <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-slate-500">
                          Create a key for each customer, or make a batch and hand them out later.
                        </p>
                        <button
                          type="button"
                          className={`${SMALL_PRIMARY} mt-3`}
                          onClick={() => {
                            setShowLicenseForm(true);
                            setLicenseNotice(null);
                          }}
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" /> Create license keys
                        </button>
                      </div>
                    ) : null
                  ) : (
                    <>
                      <div className="space-y-3">
                        <Input
                          label="Search license keys"
                          type="search"
                          value={licenseSearch}
                          onChange={(event) => setLicenseSearch(event.target.value)}
                          placeholder="Key, customer, plan or note"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div
                            className="flex flex-wrap items-center gap-1.5"
                            role="group"
                            aria-label="Filter by status"
                          >
                            {FILTER_OPTIONS.map((option) => {
                              const active = licenseFilter === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => setLicenseFilter(option.value)}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition focus-visible:ring-4 focus-visible:ring-brand-100 focus-visible:outline-none ${
                                    active
                                      ? "border-brand-300 bg-brand-50 text-brand-700"
                                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                  }`}
                                >
                                  {option.label}
                                  <span
                                    className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold ${
                                      active
                                        ? "bg-white text-brand-700"
                                        : "bg-slate-100 text-slate-500"
                                    }`}
                                  >
                                    {statusCounts[option.value]}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <a
                            href={`/api/admin/licensing/licenses/export?appId=${encodeURIComponent(
                              selectedApp.id
                            )}${licenseFilter === "all" ? "" : `&status=${licenseFilter}`}`}
                            className={SMALL_SECONDARY}
                            download
                          >
                            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
                          </a>
                        </div>
                      </div>

                      {visibleLicenses.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-6 text-center">
                          <p className="text-sm font-semibold text-slate-800">
                            No license keys match these filters.
                          </p>
                          <button
                            type="button"
                            className={`${SMALL_SECONDARY} mt-3`}
                            onClick={() => {
                              setLicenseSearch("");
                              setLicenseFilter("all");
                            }}
                          >
                            Clear filters
                          </button>
                        </div>
                      ) : (
                        <>
                          {(licenseSearch.trim() || licenseFilter !== "all") && (
                            <p className="text-[11.5px] text-slate-500">
                              Showing {visibleLicenses.length} of {licenses.length} keys.
                            </p>
                          )}
                          <ul className="space-y-3">
                            {visibleLicenses.map((license) => (
                              <LicenseCard
                                key={license.id}
                                license={license}
                                catalog={selectedApp.features}
                                open={openLicenseId === license.id}
                                onToggle={() =>
                                  setOpenLicenseId((current) =>
                                    current === license.id ? "" : license.id
                                  )
                                }
                                onUpdated={handleLicenseUpdated}
                                onDeleted={handleLicenseDeleted}
                              />
                            ))}
                          </ul>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}

              {tab === "connect" && (
                <ConnectPanel
                  app={selectedApp}
                  appKey={selectedReveal?.appKey ?? ""}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
