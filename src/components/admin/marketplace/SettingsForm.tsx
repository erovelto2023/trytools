"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { postJson } from "@/lib/marketplace/client";
import { CURRENCIES, formatShortDate } from "@/lib/marketplace/core";
import type { SettingsView } from "@/lib/marketplace/types";

type EmailLog = { id: string; kind: string; to: string; subject: string; status: string; error: string; orderId: string; createdAt: string };
type AuditLog = { adminEmail: string; action: string; entity: string; entityId: string; note: string; createdAt: string };

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export default function SettingsForm({
  initial,
  payment,
  webhookUrl,
  scaleWebhookUrl,
  emailLogs,
  auditLogs,
}: {
  initial: SettingsView;
  payment: { stripe: boolean; webhook: boolean; resend: boolean; testPayments: boolean; scale: boolean };
  webhookUrl: string;
  scaleWebhookUrl: string;
  emailLogs: EmailLog[];
  auditLogs: AuditLog[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<SettingsView>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function set<K extends keyof SettingsView>(key: K, value: SettingsView[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    const res = await postJson<{ settings?: SettingsView }>("/api/admin/marketplace/settings", form);
    setBusy(false);
    if (!res.ok) {
      setError(res.data.error || "Could not save settings.");
      return;
    }
    if (res.data.settings) setForm(res.data.settings);
    setNotice("Settings saved.");
    router.refresh();
  }

  const toggleRow = (label: string, key: keyof SettingsView, hint?: string) => (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/70 px-3.5 py-2.5 text-[13px] text-slate-700 hover:border-slate-300">
      <input type="checkbox" checked={Boolean(form[key])} onChange={(event) => set(key, event.target.checked as SettingsView[typeof key])} className="mt-0.5 h-4 w-4 accent-blue-600" />
      <span>
        <span className="block font-medium text-slate-800">{label}</span>
        {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
      </span>
    </label>
  );

  const dot = (ok: boolean) => <span className={`inline-block h-2 w-2 rounded-full ${ok ? "bg-emerald-400" : "bg-slate-400"}`} />;

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900">Marketplace settings</h1>
      <p className="mt-0.5 text-[13px] text-slate-500">Store identity, tax, delivery defaults, checkout options and the promotional banner.</p>

      {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-500">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-500">{notice}</p>}

      <form onSubmit={save} className="mt-4 space-y-4">
        <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <h2 className="mkt-heading text-base font-semibold text-slate-900 sm:col-span-2">Store</h2>
          <Field label="Store name" htmlFor="s-name">
            <input id="s-name" value={form.storeName} onChange={(event) => set("storeName", event.target.value)} maxLength={120} className="field" />
          </Field>
          <Field label="Tagline" htmlFor="s-tagline">
            <input id="s-tagline" value={form.tagline} onChange={(event) => set("tagline", event.target.value)} maxLength={200} className="field" />
          </Field>
          <Field label="Store currency" htmlFor="s-currency" hint="Default currency for new products and orders.">
            <select id="s-currency" value={form.currency} onChange={(event) => set("currency", event.target.value)} className="field">
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </Field>
          <Field label="Support email" htmlFor="s-support" hint="Shown in receipt emails as the reply contact. Also receives ScalePay sale, refund and failure alerts (when empty, the admin account email is used).">
            <input id="s-support" type="email" value={form.supportEmail} onChange={(event) => set("supportEmail", event.target.value)} maxLength={200} placeholder="support@yourdomain.com" className="field" />
          </Field>
        </section>

        <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <h2 className="mkt-heading text-base font-semibold text-slate-900 sm:col-span-2">Checkout, tax &amp; delivery</h2>
          <div className="space-y-2.5 sm:col-span-2">
            {toggleRow("Allow guest checkout", "allowGuestCheckout", "Guests can buy with an email address and get a private order link.")}
            {toggleRow("Charge tax on orders", "taxEnabled", "Adds a tax line to every order based on the rate below.")}
            {toggleRow("Revoke download access after a full refund", "revokeOnRefund", "When off, buyers keep access after a refund.")}
          </div>
          <Field label="Tax rate (%)" htmlFor="s-tax" hint="Between 0 and 50. Only used when tax is enabled.">
            <input id="s-tax" type="number" min={0} max={50} step="0.01" value={form.taxRatePercent} onChange={(event) => set("taxRatePercent", Number(event.target.value) || 0)} className="field" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Default download limit" htmlFor="s-dlimit" hint="0 = unlimited">
              <input id="s-dlimit" type="number" min={0} value={form.defaultDownloadLimit} onChange={(event) => set("defaultDownloadLimit", Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="field" />
            </Field>
            <Field label="Default access days" htmlFor="s-adays" hint="0 = lifetime">
              <input id="s-adays" type="number" min={0} value={form.defaultAccessDays} onChange={(event) => set("defaultAccessDays", Math.max(0, Math.floor(Number(event.target.value) || 0)))} className="field" />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Checkout note shown on the payment step (optional)" htmlFor="s-note">
              <textarea id="s-note" value={form.externalCheckoutNote} onChange={(event) => set("externalCheckoutNote", event.target.value)} rows={2} maxLength={400} className="field" />
            </Field>
          </div>
        </section>

        <section className="mkt-card grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <h2 className="mkt-heading text-base font-semibold text-slate-900 sm:col-span-2">Promotional banner</h2>
          <div className="sm:col-span-2">{toggleRow("Show the promotional banner on the marketplace homepage", "bannerEnabled")}</div>
          <Field label="Banner title" htmlFor="s-btitle">
            <input id="s-btitle" value={form.bannerTitle} onChange={(event) => set("bannerTitle", event.target.value)} maxLength={160} placeholder="Spring sale: 20% off with code SPRING20" className="field" />
          </Field>
          <Field label="Button label" htmlFor="s-blabel">
            <input id="s-blabel" value={form.bannerLabel} onChange={(event) => set("bannerLabel", event.target.value)} maxLength={40} className="field" />
          </Field>
          <Field label="Banner text" htmlFor="s-btext">
            <textarea id="s-btext" value={form.bannerText} onChange={(event) => set("bannerText", event.target.value)} rows={2} maxLength={400} className="field" />
          </Field>
          <Field label="Button link" htmlFor="s-blink" hint="A full URL or a site path such as /marketplace/bundles">
            <input id="s-blink" value={form.bannerLink} onChange={(event) => set("bannerLink", event.target.value)} maxLength={600} placeholder="/marketplace/bundles" className="field" />
          </Field>
        </section>

        <button type="submit" disabled={busy} className="btn-primary !px-4 !py-2 text-[13px]">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save settings
        </button>
      </form>

      <section className="mkt-card mt-5 p-4 sm:p-5">
        <h2 className="mkt-heading text-base font-semibold text-slate-900">Payment &amp; email configuration</h2>
        <p className="mt-1 text-[12px] text-slate-500">Secrets are read from environment variables on the server and never shown in the browser.</p>
        <ul className="mt-3 space-y-2 text-[13px]">
          <li className="flex flex-wrap items-center gap-2">
            {dot(payment.stripe)} <strong className="text-slate-800">Stripe card payments</strong>
            <span className="text-slate-500">{payment.stripe ? "STRIPE_SECRET_KEY is set — card checkout is available." : "Not configured. Set STRIPE_SECRET_KEY in .env.local to enable card checkout."}</span>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            {dot(payment.webhook)} <strong className="text-slate-800">Stripe webhook</strong>
            <span className="text-slate-500">
              {payment.webhook ? "STRIPE_WEBHOOK_SECRET is set. Webhook endpoint:" : "Not configured. Set STRIPE_WEBHOOK_SECRET and add this endpoint in Stripe:"}{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11.5px]">{webhookUrl}</code>
            </span>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            {dot(payment.scale)} <strong className="text-slate-800">ScalePay checkout</strong>
            <span className="text-slate-500">
              {payment.scale ? "SCALE_WEBHOOK_SECRET is set. " : "SCALE_WEBHOOK_SECRET is not set (required in production). "}
              ScalePay sends paid product sales and refunds to this endpoint:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11.5px]">{scaleWebhookUrl}</code>
            </span>
          </li>
          <li className="flex flex-wrap items-start gap-2">
            <span className="mt-1.5">{dot(payment.scale)}</span>{" "}
            <span className="text-slate-500">
              To sell a product through ScalePay, open <strong className="text-slate-700">Products → product → Files &amp; delivery → ScalePay checkout</strong> and paste the ScalePay checkout link or embed code. Paid sales fulfil automatically. Enable a paid event such as <code>scalepay.sale.completed</code> and a refund event such as <code>scalepay.refund.processed</code> in ScalePay.
            </span>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            {dot(payment.resend)} <strong className="text-slate-800">Email delivery (Resend)</strong>
            <span className="text-slate-500">{payment.resend ? "RESEND_API_KEY is set — receipts and customer emails are delivered." : "No RESEND_API_KEY. Emails are stored in the log below with status queued."}</span>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            {dot(payment.testPayments)} <strong className="text-slate-800">Test payment method</strong>
            <span className="text-slate-500">
              {payment.testPayments ? "Available. Clearly labelled on checkout; the server marks the order paid without real money." : "Disabled. Only enable MARKETPLACE_TEST_PAYMENTS=1 if you accept test orders."}
            </span>
          </li>
        </ul>
        <p className="mt-3 text-[12px] text-slate-500">
          Stripe webhook events to enable: <code>checkout.session.completed</code>, <code>checkout.session.async_payment_succeeded</code>, <code>checkout.session.async_payment_failed</code>, <code>checkout.session.expired</code>, <code>payment_intent.payment_failed</code>, <code>charge.refunded</code>. Orders are fulfilled only after the signed webhook confirms the payment.
        </p>
      </section>

      <section className="mkt-card mt-5 overflow-hidden">
        <div className="px-4 pt-4 sm:px-5">
          <h2 className="mkt-heading text-base font-semibold text-slate-900">Email log (last {emailLogs.length})</h2>
          <p className="mt-1 text-[12px] text-slate-500">Every receipt, refund notice and customer email is recorded here with its delivery status.</p>
        </div>
        {emailLogs.length === 0 ? (
          <p className="p-5 text-[13px] text-slate-500">No emails yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead className="border-t border-slate-200/60 bg-slate-50/60">
                <tr className="text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Kind</th>
                  <th className="px-3 py-2">To</th>
                  <th className="px-3 py-2">Subject</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 text-[12.5px]">
                {emailLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2 text-slate-600">{formatShortDate(log.createdAt)}</td>
                    <td className="px-3 py-2 text-slate-600">{log.kind}</td>
                    <td className="px-3 py-2 text-slate-600">{log.to || "—"}</td>
                    <td className="max-w-[260px] truncate px-3 py-2 text-slate-600" title={log.subject}>{log.subject}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${log.status === "sent" ? "bg-emerald-400/15 text-emerald-500" : log.status === "failed" ? "bg-rose-400/15 text-rose-500" : "bg-amber-400/15 text-amber-500"}`} title={log.error || undefined}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mkt-card mt-5 overflow-hidden">
        <div className="px-4 pt-4 sm:px-5">
          <h2 className="mkt-heading text-base font-semibold text-slate-900">Recent admin activity (last {auditLogs.length})</h2>
          <p className="mt-1 text-[12px] text-slate-500">Audit trail of marketplace changes made by administrators.</p>
        </div>
        {auditLogs.length === 0 ? (
          <p className="p-5 text-[13px] text-slate-500">No admin actions logged yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200/50 text-[12.5px]">
            {auditLogs.map((log, index) => (
              <li key={index} className="flex flex-wrap gap-x-3 gap-y-1 px-4 py-2.5 sm:px-5">
                <span className="w-24 shrink-0 text-slate-500">{formatShortDate(log.createdAt)}</span>
                <span className="font-mono text-[11.5px] font-semibold text-slate-800">{log.action}</span>
                <span className="text-slate-500">{log.adminEmail}</span>
                {log.note && <span className="text-slate-600">{log.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
