"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import type { LicensePlanView } from "@/lib/licensing/types";

export type PlanAppOption = { id: string; name: string; features: string[] };

type ApiData = Record<string, unknown>;

type PlanFormState = {
  appId: string;
  name: string;
  description: string;
  price: string;
  currency: string;
  interval: LicensePlanView["interval"];
  selectedFeatures: string[];
  customFeatures: string;
  accessDays: string;
  maxDevices: string;
  isDefault: boolean;
};

const TINY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const TINY_DANGER =
  "inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50";

const INTERVAL_LABEL: Record<LicensePlanView["interval"], string> = {
  one_time: "One time",
  month: "Monthly",
  year: "Yearly",
  lifetime: "Lifetime",
};

function emptyForm(appId: string): PlanFormState {
  return {
    appId,
    name: "",
    description: "",
    price: "0.00",
    currency: "USD",
    interval: "one_time",
    selectedFeatures: [],
    customFeatures: "",
    accessDays: "0",
    maxDevices: "0",
    isDefault: false,
  };
}

function parseDollarsToCents(value: string): number | null {
  const text = value.trim();
  if (!text) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= 100_000_000 ? cents : null;
}

function centsToDollars(cents: number): string {
  return (Math.max(0, Number(cents) || 0) / 100).toFixed(2);
}

function parseFeatureKeys(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[,\n]/)) {
    const key = part.trim().toLowerCase();
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

function mergeFeatures(selected: string[], custom: string): string[] {
  const out: string[] = [];
  for (const key of [...selected, ...parseFeatureKeys(custom)]) {
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

function formatPrice(plan: LicensePlanView): string {
  const amount = `${plan.currency} ${centsToDollars(plan.priceCents)}`;
  return plan.interval === "one_time" || plan.interval === "lifetime"
    ? amount
    : `${amount} / ${plan.interval}`;
}

function formFromPlan(plan: LicensePlanView, appFeatures: string[]): PlanFormState {
  const catalog = new Set(appFeatures);
  const selected = plan.features.filter((key) => catalog.has(key));
  const custom = plan.features.filter((key) => !catalog.has(key));
  return {
    appId: plan.appId,
    name: plan.name,
    description: plan.description,
    price: centsToDollars(plan.priceCents),
    currency: plan.currency,
    interval: plan.interval,
    selectedFeatures: selected,
    customFeatures: custom.join(", "),
    accessDays: String(plan.accessDays),
    maxDevices: String(plan.maxDevices),
    isDefault: plan.isDefault,
  };
}

async function readApi(response: Response): Promise<ApiData> {
  const data = await response.json().catch(() => ({}));
  return data && typeof data === "object" ? (data as ApiData) : {};
}

function PlanFields({
  form,
  onChange,
  featureKeys,
  showApp,
  apps,
}: {
  form: PlanFormState;
  onChange: (next: PlanFormState) => void;
  featureKeys: string[];
  showApp: boolean;
  apps: PlanAppOption[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {showApp && (
        <label className="block text-[12px] font-medium text-slate-700">
          App
          <select
            className="field mt-1 w-full"
            value={form.appId}
            onChange={(event) =>
              onChange({ ...form, appId: event.target.value, selectedFeatures: [] })
            }
            required
          >
            {apps.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block text-[12px] font-medium text-slate-700">
        Plan name
        <input
          type="text"
          className="field mt-1 w-full"
          value={form.name}
          maxLength={40}
          onChange={(event) => onChange({ ...form, name: event.target.value })}
          placeholder="For example: Pro"
          required
        />
      </label>
      <label className="block text-[12px] font-medium text-slate-700">
        Price ({form.currency || "USD"})
        <input
          type="text"
          inputMode="decimal"
          className="field mt-1 w-full"
          value={form.price}
          onChange={(event) => onChange({ ...form, price: event.target.value })}
          placeholder="0.00"
        />
        <span className="mt-1 block text-[11px] font-normal text-slate-400">
          For example 49 or 49.99. Use 0 for free plans.
        </span>
      </label>
      <label className="block text-[12px] font-medium text-slate-700">
        Currency
        <input
          type="text"
          className="field mt-1 w-full"
          value={form.currency}
          maxLength={3}
          onChange={(event) => onChange({ ...form, currency: event.target.value })}
          placeholder="USD"
        />
      </label>
      <label className="block text-[12px] font-medium text-slate-700">
        Billing interval
        <select
          className="field mt-1 w-full"
          value={form.interval}
          onChange={(event) =>
            onChange({ ...form, interval: event.target.value as PlanFormState["interval"] })
          }
        >
          {Object.entries(INTERVAL_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-[12px] font-medium text-slate-700">
        Default device limit
        <input
          type="number"
          min={0}
          max={50}
          className="field mt-1 w-full"
          value={form.maxDevices}
          onChange={(event) => onChange({ ...form, maxDevices: event.target.value })}
          placeholder="0"
        />
        <span className="mt-1 block text-[11px] font-normal text-slate-400">
          0 uses the app default.
        </span>
      </label>
      <label className="block text-[12px] font-medium text-slate-700">
        Access days
        <input
          type="number"
          min={0}
          max={3650}
          className="field mt-1 w-full"
          value={form.accessDays}
          onChange={(event) => onChange({ ...form, accessDays: event.target.value })}
          placeholder="0"
        />
        <span className="mt-1 block text-[11px] font-normal text-slate-400">
          0 means no expiry.
        </span>
      </label>
      <label className="block text-[12px] font-medium text-slate-700 sm:col-span-2 lg:col-span-3">
        Description
        <input
          type="text"
          className="field mt-1 w-full"
          value={form.description}
          maxLength={200}
          onChange={(event) => onChange({ ...form, description: event.target.value })}
          placeholder="Optional note about this plan"
        />
      </label>

      <div className="sm:col-span-2 lg:col-span-3">
        <p className="text-[12px] font-medium text-slate-700">Plan features</p>
        {featureKeys.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {featureKeys.map((key) => {
              const checked = form.selectedFeatures.includes(key);
              return (
                <label
                  key={key}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition ${
                    checked
                      ? "border-brand-300 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() =>
                      onChange({
                        ...form,
                        selectedFeatures: checked
                          ? form.selectedFeatures.filter((item) => item !== key)
                          : [...form.selectedFeatures, key],
                      })
                    }
                  />
                  {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span className="font-mono">{key}</span>
                </label>
              );
            })}
          </div>
        ) : (
          <p className="mt-1 text-[11.5px] leading-5 text-slate-500">
            This app has no feature catalog yet. Add keys below, or define them on the Features
            page.
          </p>
        )}
        <label className="mt-2 block text-[12px] font-medium text-slate-700">
          Other feature keys
          <input
            type="text"
            className="field mt-1 w-full"
            value={form.customFeatures}
            onChange={(event) => onChange({ ...form, customFeatures: event.target.value })}
            placeholder="export, ai_writer (comma separated)"
          />
        </label>
      </div>

      <label className="flex items-center gap-2 text-[12.5px] font-medium text-slate-700 sm:col-span-2 lg:col-span-3">
        <input
          type="checkbox"
          checked={form.isDefault}
          onChange={(event) => onChange({ ...form, isDefault: event.target.checked })}
        />
        Default plan for this app
      </label>
    </div>
  );
}

export default function PlansManager({
  initialPlans,
  apps,
}: {
  initialPlans: LicensePlanView[];
  apps: PlanAppOption[];
}) {
  const [plans, setPlans] = useState<LicensePlanView[]>(initialPlans);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [appFilter, setAppFilter] = useState("all");

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState<PlanFormState>(() => emptyForm(apps[0]?.id ?? ""));
  const [createError, setCreateError] = useState("");
  const [createBusy, setCreateBusy] = useState(false);

  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState<PlanFormState>(() => emptyForm(""));
  const [editError, setEditError] = useState("");
  const [rowBusy, setRowBusy] = useState("");
  const [deleteId, setDeleteId] = useState("");

  const featuresByApp = useMemo(
    () => new Map(apps.map((app) => [app.id, app.features])),
    [apps]
  );

  const filtered = useMemo(
    () => (appFilter === "all" ? plans : plans.filter((plan) => plan.appId === appFilter)),
    [plans, appFilter]
  );

  const createFeatureKeys = featuresByApp.get(createForm.appId) ?? [];
  const editFeatureKeys = featuresByApp.get(editForm.appId) ?? [];

  function payload(form: PlanFormState, title: string): Record<string, unknown> | null {
    const priceCents = parseDollarsToCents(form.price);
    if (priceCents === null) {
      return null;
    }
    const accessDays = form.accessDays.trim() === "" ? 0 : form.accessDays.trim();
    const maxDevices = form.maxDevices.trim() === "" ? 0 : form.maxDevices.trim();
    return {
      ...(title === "create" ? { appId: form.appId } : {}),
      name: form.name.trim(),
      description: form.description,
      priceCents,
      currency: form.currency.trim().toUpperCase() || "USD",
      interval: form.interval,
      features: mergeFeatures(form.selectedFeatures, form.customFeatures),
      accessDays,
      maxDevices,
      isDefault: form.isDefault,
    };
  }

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setError("");
    setCreateError("");
    if (!createForm.appId) {
      setCreateError("Choose an app for the plan.");
      return;
    }
    const body = payload(createForm, "create");
    if (!body) {
      setCreateError("Enter a price with up to 2 decimal places, for example 49 or 49.99.");
      return;
    }
    setCreateBusy(true);
    try {
      const response = await fetch("/api/admin/licensing/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not create the plan."));
      const plan = data.plan as LicensePlanView;
      setPlans((current) =>
        [...current.map((item) => (body.isDefault && item.appId === plan.appId ? { ...item, isDefault: false } : item)), plan].sort(
          (a, b) => a.appName.localeCompare(b.appName) || a.name.localeCompare(b.name)
        )
      );
      setCreateForm(emptyForm(createForm.appId));
      setShowCreate(false);
      setNotice(`Created plan “${plan.name}” for ${plan.appName}.`);
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : "Could not create the plan.");
    } finally {
      setCreateBusy(false);
    }
  }

  function startEdit(plan: LicensePlanView) {
    setEditingId(plan.id);
    setEditError("");
    setDeleteId("");
    setEditForm(formFromPlan(plan, featuresByApp.get(plan.appId) ?? []));
  }

  async function saveEdit(plan: LicensePlanView) {
    setNotice("");
    setError("");
    setEditError("");
    const body = payload(editForm, "edit");
    if (!body) {
      setEditError("Enter a price with up to 2 decimal places, for example 49 or 49.99.");
      return;
    }
    setRowBusy(`edit:${plan.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the plan."));
      const updated = data.plan as LicensePlanView;
      setPlans((current) =>
        current
          .map((item) => {
            if (item.id === updated.id) return updated;
            if (body.isDefault && item.appId === updated.appId) {
              return { ...item, isDefault: false };
            }
            return item;
          })
          .sort((a, b) => a.appName.localeCompare(b.appName) || a.name.localeCompare(b.name))
      );
      setEditingId("");
      setNotice(`Saved plan “${updated.name}”.`);
    } catch (cause) {
      setEditError(cause instanceof Error ? cause.message : "Could not update the plan.");
    } finally {
      setRowBusy("");
    }
  }

  async function deletePlan(plan: LicensePlanView) {
    setNotice("");
    setError("");
    setRowBusy(`delete:${plan.id}`);
    try {
      const response = await fetch(`/api/admin/licensing/plans/${plan.id}`, {
        method: "DELETE",
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not delete the plan."));
      setPlans((current) => current.filter((item) => item.id !== plan.id));
      setDeleteId("");
      if (editingId === plan.id) setEditingId("");
      setNotice(`Deleted plan “${plan.name}”.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the plan.");
    } finally {
      setRowBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Plans</h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
            Plans set the price, billing interval, access days and feature list for license keys.
            Licenses that use a plan name get its features.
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
          <Plus className="h-4 w-4" /> New plan
        </button>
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

      {showCreate && (
        <form
          onSubmit={createPlan}
          className="card space-y-4 p-5 sm:p-6"
          noValidate
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-slate-900">Create a plan</h2>
              <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
                Plan names are unique per app. Set the default plan for an app with the checkbox.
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

          {apps.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
              Create a license app first, then add plans to it.
            </p>
          ) : (
            <>
              <PlanFields
                form={createForm}
                onChange={setCreateForm}
                featureKeys={createFeatureKeys}
                showApp
                apps={apps}
              />
              {createError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
                  {createError}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]" disabled={createBusy}>
                  {createBusy ? "Creating…" : "Create plan"}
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
            </>
          )}
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="field w-auto"
          value={appFilter}
          onChange={(event) => setAppFilter(event.target.value)}
          aria-label="Filter plans by app"
        >
          <option value="all">All apps</option>
          {apps.map((app) => (
            <option key={app.id} value={app.id}>
              {app.name}
            </option>
          ))}
        </select>
        <span className="text-[12px] text-slate-500">
          Showing {filtered.length} of {plans.length} plans
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card rounded-xl border border-dashed border-slate-300 p-8 text-center">
          <p className="text-sm text-slate-500">
            {plans.length === 0
              ? "No plans yet. Create one to group pricing and features."
              : "No plans for this app yet."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((plan) => {
            const isEditing = editingId === plan.id;
            const isConfirmingDelete = deleteId === plan.id;
            const editBusy = rowBusy === `edit:${plan.id}`;
            const deleteBusy = rowBusy === `delete:${plan.id}`;
            return (
              <article key={plan.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">{plan.name}</h2>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {plan.appName || "Deleted app"}
                      </span>
                      {plan.isDefault && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[12.5px] font-semibold text-slate-800">{formatPrice(plan)}</p>
                    {plan.description && (
                      <p className="mt-0.5 text-[12px] leading-5 text-slate-500">{plan.description}</p>
                    )}
                  </div>
                </div>

                <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-slate-600">
                  <span>
                    Access:{" "}
                    <strong className="text-slate-800">
                      {plan.accessDays > 0 ? `${plan.accessDays} days` : "No expiry"}
                    </strong>
                  </span>
                  <span>
                    Devices:{" "}
                    <strong className="text-slate-800">
                      {plan.maxDevices > 0 ? plan.maxDevices : "App default"}
                    </strong>
                  </span>
                  <span>
                    Interval:{" "}
                    <strong className="text-slate-800">{INTERVAL_LABEL[plan.interval]}</strong>
                  </span>
                </dl>

                <div className="mt-3">
                  {plan.features.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {plan.features.map((key) => (
                        <span
                          key={key}
                          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                        >
                          {key}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11.5px] text-slate-500">No features on this plan.</p>
                  )}
                </div>

                {isEditing && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <PlanFields
                      form={editForm}
                      onChange={setEditForm}
                      featureKeys={editFeatureKeys}
                      showApp={false}
                      apps={apps}
                    />
                    {editError && (
                      <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
                        {editError}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn-primary !px-4 !py-2 text-[13px]"
                        disabled={editBusy}
                        onClick={() => saveEdit(plan)}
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
                      else startEdit(plan);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" /> {isEditing ? "Close edit" : "Edit plan"}
                  </button>
                  {isConfirmingDelete ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[11.5px] text-slate-500">Delete this plan?</span>
                      <button
                        type="button"
                        className={TINY_DANGER}
                        disabled={deleteBusy}
                        onClick={() => deletePlan(plan)}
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
                        setDeleteId(plan.id);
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
    </div>
  );
}
