import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, CreditCard, LockKeyhole } from "lucide-react";
import { AD_DURATION_LABELS, AD_PLACEMENT_LABELS, adPrice, formatAdDate, formatAdPrice, type AdDurationMonths } from "@/lib/ad-constants";
import { checkoutUrlForDuration, getAdvertisementById, getAdSettings } from "@/lib/ads";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Advertising payment",
  robots: { index: false, follow: false },
};

export default async function AdvertisingPaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ad = await getAdvertisementById(id);
  if (!ad) notFound();

  const settings = await getAdSettings();
  const checkoutUrl = checkoutUrlForDuration(settings, ad.durationMonths);
  const reference = `AD-${id.slice(-6).toUpperCase()}`;
  const durationLabel = AD_DURATION_LABELS[ad.durationMonths as AdDurationMonths] ?? `${ad.durationMonths} months`;
  const price = adPrice(ad.durationMonths);

  return (
    <div id="top" className="mx-auto max-w-5xl px-5 py-12 sm:px-6">
      <Link href="/advertise" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to advertising
      </Link>

      <div className="mt-6 max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Request saved</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          {ad.paid ? "Your payment is on file." : "One last step: payment."}
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-600">
          {ad.paid
            ? "We have recorded your payment. Your campaign is now in the review queue, and we will schedule it for the dates below."
            : "Your ad request is saved. Continue to the secure GrooveSell checkout below, then we will review and schedule the campaign."}
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Campaign summary</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">{ad.title}</h2>
                <p className="text-[12px] text-slate-500">{ad.name}</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[10px] text-slate-500">
                {reference}
              </span>
            </div>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Creative preview</p>
              <div className="mt-3 flex items-start gap-3">
                {ad.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ad.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover" />
                ) : (
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-lg font-semibold text-white">
                    {ad.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900">{ad.title}</p>
                  <p className="mt-0.5 text-[12px] leading-5 text-slate-500">{ad.description}</p>
                  <p className="mt-1 text-[11px] font-semibold text-brand-600">{ad.ctaText} ↗</p>
                </div>
              </div>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 px-4 py-3">
                <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Run dates</dt>
                <dd className="mt-1 text-[13px] font-medium text-slate-800">
                  {formatAdDate(ad.startDate)} – {formatAdDate(ad.endDate)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 px-4 py-3">
                <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Run length</dt>
                <dd className="mt-1 text-[13px] font-medium text-slate-800">{durationLabel}</dd>
              </div>
              <div className="rounded-xl border border-slate-200 px-4 py-3">
                <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Placement</dt>
                <dd className="mt-1 text-[13px] font-medium text-slate-800">{AD_PLACEMENT_LABELS[ad.placement]}</dd>
              </div>
              <div className="rounded-xl border border-slate-200 px-4 py-3">
                <dt className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Total</dt>
                <dd className="mt-1 text-[13px] font-medium text-slate-800">
                  {price === null ? "—" : formatAdPrice(price)}
                  {price !== null && <span className="ml-1 text-[11px] font-normal text-slate-400">prepaid</span>}
                </dd>
              </div>
            </dl>

            <p className="text-[11px] leading-5 text-slate-400">
              Requested by {ad.contactName}. Use reference {reference} in any correspondence.
            </p>
          </div>
        </section>

        <aside className="card h-fit p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-brand-500" />
            <h2 className="text-sm font-semibold text-slate-900">Payment</h2>
          </div>

          {ad.paid ? (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> Payment recorded
              </p>
              <p className="mt-1 text-[11px] leading-5 text-emerald-700">
                Your ad is waiting for review. We will contact you if anything else is needed.
              </p>
            </div>
          ) : checkoutUrl ? (
            <>
              <p className="mt-3 text-[12px] leading-6 text-slate-600">
                Checkout for the <strong>{durationLabel}</strong> run
                {price === null ? "" : ` is ${formatAdPrice(price)} prepaid`}, handled securely by
                GrooveSell.
              </p>
              <a href={checkoutUrl} rel="noreferrer" className="btn-primary mt-4 w-full">
                <LockKeyhole className="h-4 w-4" /> Continue to GrooveSell
              </a>
              <p className="mt-3 text-[10px] leading-5 text-slate-400">
                Keep this page handy. You can return to this request after checkout.
              </p>
            </>
          ) : (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-[12px] font-semibold text-amber-800">Online checkout is being set up</p>
              <p className="mt-1 text-[11px] leading-5 text-amber-700">
                Your request is saved. We will send a payment link before your start date
                {settings.contactEmail ? " from " : "."}
                {settings.contactEmail ? (
                  <a href={`mailto:${settings.contactEmail}`} className="font-semibold underline">
                    {settings.contactEmail}
                  </a>
                ) : null}
                {settings.contactEmail ? "." : ""}
              </p>
            </div>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Need to change something?</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              Reply to the email you used for this request, or send a note to us with reference {reference}.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}