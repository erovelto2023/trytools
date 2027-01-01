"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Loader2, Send } from "lucide-react";
import { ErrorNote, Input, Select, TextArea } from "@/components/tools/ui";
import {
  AD_DURATIONS,
  AD_DURATION_LABELS,
  adEndDate,
  adMonthlyPrice,
  adPrice,
  formatAdDate,
  formatAdPrice,
  type AdDurationMonths,
  type AdPlacement,
} from "@/lib/ad-constants";
import { easternDayKey } from "@/lib/daily-date";

type FormState = {
  name: string;
  contactName: string;
  contactEmail: string;
  title: string;
  description: string;
  url: string;
  imageUrl: string;
  ctaText: string;
  placement: AdPlacement;
  startDate: string;
  duration: string;
  website: string;
};

function initialForm(): FormState {
  return {
    name: "",
    contactName: "",
    contactEmail: "",
    title: "",
    description: "",
    url: "",
    imageUrl: "",
    ctaText: "Learn more",
    placement: "both",
    startDate: easternDayKey(),
    duration: "1",
    website: "",
  };
}

export default function AdvertiseForm() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const today = easternDayKey();
  const duration = Number(form.duration) as AdDurationMonths;
  const runEnd = adEndDate(form.startDate, duration);
  const price = adPrice(duration);
  const monthlyPrice = adMonthlyPrice(duration);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/advertise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          durationMonths: duration,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { id?: string; error?: string };

      if (!response.ok) {
        setError(data.error ?? "Could not send your ad request.");
        return;
      }
      if (!data.id) {
        setError("Your request was received, but we could not open the payment page. Please contact us.");
        return;
      }

      router.push(`/advertise/payment/${data.id}`);
    } catch {
      setError("Network error while sending your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-5 p-6 sm:p-7">
      <div>
        <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Your campaign</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">Tell us what to show</h2>
        <p className="mt-1 text-[12px] leading-5 text-slate-500">
          Add your details and dates here. Every booking runs on both placements — the floating card
          on tool pages and the featured card in blog posts — and nothing goes live until the
          request is reviewed and paid.
        </p>
      </div>

      {error && <ErrorNote message={error} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Company or brand"
          value={form.name}
          onChange={(event) => update("name", event.target.value)}
          placeholder="Northstar Studio"
          required
          maxLength={120}
        />
        <Input
          label="Contact name"
          value={form.contactName}
          onChange={(event) => update("contactName", event.target.value)}
          placeholder="Alex Morgan"
          required
          maxLength={120}
        />
      </div>

      <Input
        label="Contact email"
        type="email"
        value={form.contactEmail}
        onChange={(event) => update("contactEmail", event.target.value)}
        placeholder="alex@northstar.example"
        required
      />

      <Input
        label="Ad headline"
        value={form.title}
        onChange={(event) => update("title", event.target.value)}
        placeholder="The notebook that keeps up with your ideas"
        required
        maxLength={120}
      />

      <TextArea
        label="Short description"
        rows={3}
        value={form.description}
        onChange={(event) => update("description", event.target.value)}
        placeholder="A sentence or two about the offer, in the same voice as your brand."
        required
        maxLength={300}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Destination link"
          type="url"
          value={form.url}
          onChange={(event) => update("url", event.target.value)}
          placeholder="https://your-site.com/offer"
          required
          hint="Where should the ad send people?"
        />
        <Input
          label="Image URL (optional)"
          type="url"
          value={form.imageUrl}
          onChange={(event) => update("imageUrl", event.target.value)}
          placeholder="https://your-site.com/logo.png"
          hint="Square images work best in the floating card."
        />
      </div>

      <Input
        label="Button text"
        value={form.ctaText}
        onChange={(event) => update("ctaText", event.target.value)}
        placeholder="Learn more"
        maxLength={40}
      />

      <div className="rounded-2xl border border-brand-100 bg-brand-50/50 p-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-brand-600" />
          <p className="text-[12px] font-semibold text-slate-900">Run dates</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            label="Start date"
            type="date"
            min={today}
            value={form.startDate}
            onChange={(event) => update("startDate", event.target.value)}
            required
          />
          <Select
            label="Run length"
            value={form.duration}
            onChange={(event) => update("duration", event.target.value)}
            options={AD_DURATIONS.map((months) => ({
              value: String(months),
              label: AD_DURATION_LABELS[months],
            }))}
          />
        </div>
        <p className="mt-2 text-[11px] leading-5 text-slate-500">
          {runEnd
            ? `Your ad is scheduled to run ${formatAdDate(form.startDate)} – ${formatAdDate(runEnd)}.`
            : "Choose a valid start date to see when the run ends."}
        </p>
        {price !== null && (
          <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[11px] leading-5 text-slate-600">
            <span className="font-semibold text-slate-900">{formatAdPrice(price)}</span>
            <span>prepaid for the run</span>
            {monthlyPrice !== null && (
              <span className="text-slate-400">· {formatAdPrice(monthlyPrice)} / month</span>
            )}
          </p>
        )}
      </div>

      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(event) => update("website", event.target.value)}
          />
        </label>
      </div>

      <button type="submit" disabled={submitting} className="btn-primary w-full">
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {submitting ? "Sending request…" : "Continue to payment"}
      </button>
      <p className="text-center text-[10px] leading-5 text-slate-400">
        You will see a summary and a secure GrooveSell checkout link on the next step.
      </p>
    </form>
  );
}