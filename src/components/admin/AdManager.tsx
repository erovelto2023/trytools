"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CreditCard,
  ExternalLink,
  Loader2,
  Megaphone,
  MousePointerClick,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { ErrorNote, Input, Select, TextArea } from "@/components/tools/ui";
import {
  AD_DURATIONS,
  AD_DURATION_LABELS,
  AD_PLACEMENT_LABELS,
  adEndDate,
  adMonthlyPrice,
  adPrice,
  adSavingsPercent,
  formatAdDate,
  formatAdPrice,
  formatDateInput,
  type AdPlacement,
} from "@/lib/ad-constants";
import type { AdminAdvertisement } from "@/lib/serialize";

type Settings = {
  checkoutLinks: Record<string, string>;
  fallbackCheckoutUrl: string;
  contactEmail: string;
};

type FormState = {
  name: string;
  title: string;
  url: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  placement: AdPlacement;
  priority: string;
  startDate: string;
  endDate: string;
  durationMonths: string;
  contactName: string;
  contactEmail: string;
  notes: string;
  active: boolean;
  paid: boolean;
};

const statusStyles: Record<AdminAdvertisement["status"], string> = {
  live: "bg-emerald-50 text-emerald-700",
  scheduled: "bg-brand-50 text-brand-700",
  expired: "bg-slate-100 text-slate-500",
  paused: "bg-amber-50 text-amber-700",
};

const statusLabels: Record<AdminAdvertisement["status"], string> = {
  live: "Live",
  scheduled: "Scheduled",
  expired: "Expired",
  paused: "Paused",
};

function emptyForm(): FormState {
  const start = formatDateInput(new Date());
  return {
    name: "",
    title: "",
    url: "",
    description: "",
    imageUrl: "",
    ctaText: "Learn more",
    placement: "both",
    priority: "0",
    startDate: start,
    endDate: formatDateInput(adEndDate(start, 1) ?? new Date()),
    durationMonths: "1",
    contactName: "",
    contactEmail: "",
    notes: "",
    active: true,
    paid: true,
  };
}

export default function AdManager({
  initialAds,
  initialSettings,
}: {
  initialAds: AdminAdvertisement[];
  initialSettings: Settings;
}) {
  const router = useRouter();
  const [ads, setAds] = useState(initialAds);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState("");
  const [settingsError, setSettingsError] = useState("");

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function reset() {
    setForm(emptyForm());
    setEditingId(null);
    setError("");
  }

  function startEdit(ad: AdminAdvertisement) {
    setEditingId(ad.id);
    setForm({
      name: ad.name,
      title: ad.title,
      url: ad.url,
      description: ad.description,
      imageUrl: ad.imageUrl,
      ctaText: ad.ctaText,
      placement: ad.placement,
      priority: String(ad.priority),
      startDate: ad.startDate,
      endDate: ad.endDate,
      durationMonths: String(ad.durationMonths),
      contactName: ad.contactName,
      contactEmail: ad.contactEmail,
      notes: ad.notes,
      active: ad.active,
      paid: ad.paid,
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch(editingId ? `/api/admin/ads/${editingId}` : "/api/admin/ads", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, priority: Number(form.priority) || 0 }),
      });
      const data = (await response.json().catch(() => ({}))) as { ad?: AdminAdvertisement; error?: string };

      if (!response.ok || !data.ad) {
        setError(data.error ?? "Could not save this ad.");
        return;
      }

      if (editingId) {
        setAds((list) => list.map((item) => (item.id === data.ad!.id ? data.ad! : item)));
      } else {
        setAds((list) => [data.ad!, ...list]);
      }

      reset();
      router.refresh();
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function patchAd(ad: AdminAdvertisement, patch: Record<string, unknown>) {
    const response = await fetch(`/api/admin/ads/${ad.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!response.ok) return;
    const data = (await response.json().catch(() => ({}))) as { ad?: AdminAdvertisement };
    if (!data.ad) return;
    setAds((list) => list.map((item) => (item.id === data.ad!.id ? data.ad! : item)));
  }

  async function remove(id: string) {
    const response = await fetch(`/api/admin/ads/${id}`, { method: "DELETE" });
    if (!response.ok) return;
    setAds((list) => list.filter((item) => item.id !== id));
    setConfirmDelete(null);
    if (editingId === id) reset();
    router.refresh();
  }

  function updateCheckoutLink(months: number, value: string) {
    setSettings((current) => ({
      ...current,
      checkoutLinks: { ...current.checkoutLinks, [String(months)]: value },
    }));
    setSettingsMessage("");
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    setSavingSettings(true);
    setSettingsError("");
    setSettingsMessage("");

    try {
      const response = await fetch("/api/admin/ads/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = (await response.json().catch(() => ({}))) as { settings?: Settings; error?: string };
      if (!response.ok || !data.settings) {
        setSettingsError(data.error ?? "Could not save the payment links.");
        return;
      }
      setSettings(data.settings);
      setSettingsMessage("Payment links saved.");
    } catch {
      setSettingsError("Network error while saving payment links.");
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <>
      <form onSubmit={saveSettings} className="card mt-6 space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold text-slate-900">GrooveSell payment links</h2>
            </div>
            <p className="mt-1 max-w-2xl text-[11px] leading-5 text-slate-500">
              Paste the checkout or order-form URL for each run length. The public payment page
              chooses the matching link, then falls back to the general link if that duration is blank.
              The amount under each field is what the public rate card charges, so set every GrooveSell
              product to that same total.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">
            Public payment page
          </span>
        </div>

        {settingsError && <ErrorNote message={settingsError} />}
        {settingsMessage && <p className="text-[11px] font-medium text-emerald-600">{settingsMessage}</p>}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AD_DURATIONS.map((months) => {
            const total = adPrice(months);
            const monthly = adMonthlyPrice(months);
            const savings = adSavingsPercent(months);
            const amount = total === null ? "No public price" : formatAdPrice(total);
            const perMonth = monthly === null ? "" : `${formatAdPrice(monthly)}/month`;
            return (
              <div key={months}>
                <Input
                  label={`${AD_DURATION_LABELS[months]} checkout`}
                  type="url"
                  value={settings.checkoutLinks[String(months)] ?? ""}
                  onChange={(event) => updateCheckoutLink(months, event.target.value)}
                  placeholder="https://groovesell.com/checkout/…"
                />
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">
                    {amount} prepaid
                  </span>
                  <span className="text-slate-400">
                    {perMonth}
                    {savings !== null && savings > 0 ? ` · save ${savings}%` : ""}
                  </span>
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Fallback checkout link"
            type="url"
            value={settings.fallbackCheckoutUrl}
            onChange={(event) => {
              setSettings((current) => ({ ...current, fallbackCheckoutUrl: event.target.value }));
              setSettingsMessage("");
            }}
            placeholder="https://groovesell.com/checkout/…"
            hint="Used when an advertiser picks a run length with no specific link."
          />
          <Input
            label="Contact email"
            type="email"
            value={settings.contactEmail}
            onChange={(event) => {
              setSettings((current) => ({ ...current, contactEmail: event.target.value }));
              setSettingsMessage("");
            }}
            placeholder="ads@your-site.com"
            hint="Shown to advertisers if checkout is not configured."
          />
        </div>

        <button type="submit" disabled={savingSettings} className="btn-secondary">
          {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {savingSettings ? "Saving…" : "Save payment links"}
        </button>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-[380px_1fr]">
        <form onSubmit={save} className="card h-fit space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{editingId ? "Edit ad" : "Add ad"}</h2>
            {editingId && (
              <button type="button" onClick={reset} className="text-[11px] text-slate-500 hover:text-slate-800">
                Cancel
              </button>
            )}
          </div>

          {error && <ErrorNote message={error} />}

          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Advertiser"
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="Northstar Studio"
              required
            />
            <Input
              label="Contact name"
              value={form.contactName}
              onChange={(event) => update("contactName", event.target.value)}
              placeholder="Alex Morgan"
            />
          </div>

          <Input
            label="Contact email"
            type="email"
            value={form.contactEmail}
            onChange={(event) => update("contactEmail", event.target.value)}
            placeholder="alex@northstar.example"
          />

          <Input
            label="Ad headline"
            value={form.title}
            onChange={(event) => update("title", event.target.value)}
            placeholder="The notebook that keeps up with your ideas"
            required
          />

          <Input
            label="Destination link"
            type="url"
            value={form.url}
            onChange={(event) => update("url", event.target.value)}
            placeholder="https://your-site.com/offer"
            required
          />

          <TextArea
            label="Short description"
            rows={2}
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="One or two lines about the offer."
          />

          <Input
            label="Image URL (optional)"
            type="url"
            value={form.imageUrl}
            onChange={(event) => update("imageUrl", event.target.value)}
            placeholder="https://your-site.com/logo.png"
          />

          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Button text"
              value={form.ctaText}
              onChange={(event) => update("ctaText", event.target.value)}
              placeholder="Learn more"
            />
            <Input
              label="Priority"
              type="number"
              value={form.priority}
              onChange={(event) => update("priority", event.target.value)}
              hint="Higher shows first."
            />
          </div>

          <Select
            label="Show as"
            value={form.placement}
            onChange={(event) => update("placement", event.target.value as AdPlacement)}
            options={[
              { value: "both", label: AD_PLACEMENT_LABELS.both },
              { value: "floating", label: AD_PLACEMENT_LABELS.floating },
              { value: "inline", label: AD_PLACEMENT_LABELS.inline },
            ]}
          />

          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Start date"
              type="date"
              value={form.startDate}
              onChange={(event) => {
                const startDate = event.target.value;
                const nextEnd = adEndDate(startDate, Number(form.durationMonths) || 1);
                setForm((current) => ({
                  ...current,
                  startDate,
                  endDate: nextEnd ? formatDateInput(nextEnd) : current.endDate,
                }));
              }}
              required
            />
            <Input
              label="End date"
              type="date"
              value={form.endDate}
              onChange={(event) => update("endDate", event.target.value)}
              required
            />
          </div>

          <Select
            label="Payment run length"
            value={form.durationMonths}
            onChange={(event) => update("durationMonths", event.target.value)}
            options={AD_DURATIONS.map((months) => ({
              value: String(months),
              label: `${AD_DURATION_LABELS[months]} — ${adPrice(months) === null ? "no price" : formatAdPrice(adPrice(months)!)} checkout`,
            }))}
          />

          <TextArea
            label="Private notes"
            rows={2}
            value={form.notes}
            onChange={(event) => update("notes", event.target.value)}
            placeholder="Payment, approval or scheduling notes."
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-[12px] text-slate-700">Active</span>
              <button
                type="button"
                role="switch"
                aria-checked={form.active}
                aria-label="Ad active"
                onClick={() => update("active", !form.active)}
                className={`relative h-5 w-9 rounded-full transition ${form.active ? "bg-emerald-500" : "bg-slate-200"}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${form.active ? "left-4.5" : "left-0.5"}`} />
              </button>
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="text-[12px] text-slate-700">Paid</span>
              <button
                type="button"
                role="switch"
                aria-checked={form.paid}
                aria-label="Ad paid"
                onClick={() => update("paid", !form.paid)}
                className={`relative h-5 w-9 rounded-full transition ${form.paid ? "bg-emerald-500" : "bg-slate-200"}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${form.paid ? "left-4.5" : "left-0.5"}`} />
              </button>
            </label>
          </div>

          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving ? "Saving…" : editingId ? "Save changes" : "Add ad"}
          </button>
        </form>

        <div>
          {ads.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
                <Megaphone className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-slate-900">No ads yet</h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-slate-500">
                Add a direct campaign here, or wait for an advertiser to submit the public request form.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {ads.map((ad) => (
                <li key={ad.id} className="card p-4">
                  <div className="flex flex-wrap items-start gap-3">
                    {ad.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={ad.imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-xl border border-slate-100 object-cover" />
                    ) : (
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-sm font-semibold text-white">
                        {ad.name.charAt(0).toUpperCase()}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-semibold text-slate-900">{ad.name}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyles[ad.status]}`}>
                          {statusLabels[ad.status]}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${ad.paid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                          {ad.paid ? "Paid" : "Payment pending"}
                        </span>
                        <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200 ring-inset">
                          {ad.source === "request" ? "Public request" : "Admin entry"}
                        </span>
                      </div>

                      <p className="mt-1 text-[12px] font-medium text-slate-700">{ad.title}</p>
                      <a
                        href={ad.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-400 hover:text-brand-600"
                      >
                        {ad.url}
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      </a>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {formatAdDate(ad.startDate)} – {formatAdDate(ad.endDate)} · {AD_DURATION_LABELS[ad.durationMonths as keyof typeof AD_DURATION_LABELS] ?? `${ad.durationMonths} months`} · {AD_PLACEMENT_LABELS[ad.placement]}
                      </p>
                      {ad.contactEmail && (
                        <a href={`mailto:${ad.contactEmail}`} className="mt-1 inline-block text-[11px] text-slate-500 hover:text-brand-600">
                          {ad.contactName ? `${ad.contactName} · ` : ""}{ad.contactEmail}
                        </a>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <MousePointerClick className="h-3 w-3" /> {ad.clicks} clicks
                        </span>
                        <span>·</span>
                        <span>Priority {ad.priority}</span>
                      </div>
                      {ad.notes && <p className="mt-1 text-[11px] text-slate-400">{ad.notes}</p>}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <a
                        href={`/advertise/payment/${ad.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
                        title="Open payment page"
                      >
                        Payment page
                      </a>
                      <button
                        type="button"
                        onClick={() => patchAd(ad, { paid: !ad.paid })}
                        className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
                      >
                        {ad.paid ? "Mark unpaid" : "Mark paid"}
                      </button>
                      <button
                        type="button"
                        onClick={() => patchAd(ad, { active: !ad.active })}
                        className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
                      >
                        {ad.active ? "Pause" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(ad)}
                        aria-label={`Edit ${ad.name}`}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {confirmDelete === ad.id ? (
                        <span className="flex items-center gap-1">
                          <button type="button" onClick={() => remove(ad.id)} className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white">
                            Delete
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(null)} aria-label="Cancel delete" className="rounded-md border border-slate-200 p-1 text-slate-500">
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(ad.id)}
                          aria-label={`Delete ${ad.name}`}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}