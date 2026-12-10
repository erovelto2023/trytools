import type { Metadata } from "next";
import { ArrowRight, Check, CreditCard, Eye, ShieldCheck, Sparkles } from "lucide-react";
import AdvertiseForm from "./AdvertiseForm";
import {
  AD_DURATIONS,
  AD_DURATION_LABELS,
  adMonthlyPrice,
  adPrice,
  adSavingsPercent,
  formatAdPrice,
} from "@/lib/ad-constants";

export const metadata: Metadata = {
  title: "Advertise with us",
  description:
    "Put your product in front of people looking for practical browser tools. One sponsor at a time, flat monthly rates, both placements included, secure checkout through GrooveSell.",
  alternates: { canonical: "/advertise" },
};

const steps = [
  {
    title: "Send your creative",
    body: "Add a headline, short description, destination link and optional image.",
  },
  {
    title: "Choose your dates",
    body: "Pick a start date and a run length from one month to a full year.",
  },
  {
    title: "Pay securely",
    body: "Continue from your request page to the GrooveSell checkout for that run length.",
  },
  {
    title: "We review and schedule",
    body: "Once payment is confirmed, we check the creative and schedule the campaign.",
  },
];

const inclusions = [
  {
    title: "Floating card on tool pages",
    body: "A dismissible sponsored card on the pages where people are already working.",
  },
  {
    title: "Featured card in blog posts",
    body: "A card inside guides and tool notes, beside the reading your audience came for.",
  },
  {
    title: "One sponsor at a time",
    body: "Yours is the only paid card in rotation on each surface for the length of the run.",
  },
  {
    title: "Click tracking",
    body: "Every ad link is counted, so you can see how many people acted on the card.",
  },
  {
    title: "Creative review",
    body: "We check every creative before it goes live, so the site stays useful and your ad fits in.",
  },
  {
    title: "No auto-renewal",
    body: "Runs are prepaid and stop on their end date. Renew only if the campaign earned it.",
  },
];

export default function AdvertisePage() {
  return (
    <div id="top" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Advertise with us</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Reach people while they get things done.
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-7 text-slate-600">
          TryTools is used by people looking for quick, practical browser tools. Put your product
          beside that work with a floating sponsored card on tool pages and a featured card in the
          blog — both included in every booking, at one flat rate.
        </p>
        <p className="mt-3 text-[13px] font-medium text-slate-500">
          Campaigns start at {formatAdPrice(adPrice(1) ?? 0)} for one month. Prepaid, no auto-renewal.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <AdvertiseForm />

        <div className="space-y-5">
          <section className="rounded-3xl border border-slate-200 bg-slate-50/70 p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold text-slate-900">How it works</h2>
            </div>
            <ol className="mt-5 space-y-4">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-[11px] font-semibold text-brand-600 ring-1 ring-slate-200 ring-inset">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-slate-800">{step.title}</p>
                    <p className="mt-0.5 text-[12px] leading-5 text-slate-500">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold text-slate-900">Where ads appear</h2>
            </div>
            <ul className="mt-4 space-y-2.5">
              <li className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                Floating card on tool pages — a dismissible sponsored card.
              </li>
              <li className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                Featured card inside blog posts — beside practical reading.
              </li>
              <li className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                Both surfaces are included at every price — nothing is sold separately.
              </li>
              <li className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                Simple click tracking so you can see how the campaign performed.
              </li>
            </ul>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-brand-500" />
              <h2 className="text-sm font-semibold text-slate-900">Payment &amp; terms</h2>
            </div>
            <ul className="mt-4 space-y-2 text-[12px] leading-5 text-slate-500">
              <li>Prices are in USD and prepaid in full for the run.</li>
              <li>Payment is handled through GrooveSell.</li>
              <li>Your request is saved first, so you can return to the same payment page later.</li>
              <li>Runs end on their end date — there is no automatic renewal.</li>
            </ul>
          </section>

          <section className="rounded-3xl border border-slate-900 bg-slate-900 p-6 text-white">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-300" />
              <h2 className="text-sm font-semibold">A note on approval</h2>
            </div>
            <p className="mt-2 text-[12px] leading-5 text-slate-300">
              Every submission is reviewed before it goes live. We keep the ad relevant to the
              tools and readers here, and we will contact you if anything needs changing.
            </p>
            <a href="#top" className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-white hover:text-brand-200">
              Start your request <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </section>
        </div>
      </div>

      <section id="rates" className="mt-16 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Rates</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              One flat rate, both placements
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-slate-600">
              Pay for time, not impressions. Every run includes the floating card on tool pages and
              the featured card in blog posts, and only one advertiser is booked per surface at a
              time.
            </p>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500">
            Prepaid · USD
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {AD_DURATIONS.map((months) => {
            const total = adPrice(months);
            const monthly = adMonthlyPrice(months);
            const saving = adSavingsPercent(months);
            const best = months === 12;

            return (
              <div
                key={months}
                className={`relative flex flex-col rounded-2xl border bg-white p-5 ${
                  best ? "border-brand-300 shadow-lg shadow-brand-900/5" : "border-slate-200"
                }`}
              >
                {best && (
                  <span className="absolute -top-2.5 left-4 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
                    Best value
                  </span>
                )}
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  {AD_DURATION_LABELS[months]}
                </p>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
                  {total === null ? "—" : formatAdPrice(total)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {monthly === null ? "" : `${formatAdPrice(monthly)} / month`}
                </p>
                <p
                  className={`mt-4 text-[11px] font-medium ${
                    saving === null ? "text-slate-400" : "text-emerald-600"
                  }`}
                >
                  {saving === null ? "Standard rate" : `Save ${saving}% vs monthly`}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {inclusions.map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="flex items-start gap-2 text-[13px] font-semibold text-slate-900">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                {item.title}
              </p>
              <p className="mt-1.5 pl-5.5 text-[12px] leading-5 text-slate-500">{item.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-5 text-[11px] leading-5 text-slate-400">
          Advertising rates are separate from TryTools memberships. Prices shown are the total for
          the run; choose your length in the form above and the price is carried through to
          checkout. Need a different window, a longer commitment or several products at once? Send
          the request with a note and we will follow up.
        </p>
      </section>
    </div>
  );
}
