"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, Mail, Send } from "lucide-react";
import { postJson } from "@/lib/marketplace/client";
import { formatMoney, formatShortDate } from "@/lib/marketplace/core";
import type { AdminCustomerRow } from "@/lib/marketplace/types";

const KINDS = [
  { id: "admin_note", label: "Personal message" },
  { id: "coupon", label: "Coupon promotion" },
  { id: "product_announcement", label: "New product announcement" },
  { id: "support", label: "Support reply" },
];

export default function CustomersPanel({ initial, emailReady }: { initial: AdminCustomerRow[]; emailReady: boolean }) {
  const [to, setTo] = useState("");
  const [kind, setKind] = useState("admin_note");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const res = await postJson<{ status?: string }>("/api/admin/marketplace/customers/email", { to, kind, subject, text });
    setBusy(false);
    if (!res.ok) {
      setError(res.data.error || "Email could not be sent.");
      return;
    }
    setNotice(res.data.status === "sent" ? `Email sent to ${to}.` : `Email queued for ${to} (no email provider key yet, so it is stored in the email log).`);
    setSubject("");
    setText("");
  }

  function pick(email: string) {
    setTo(email);
    setNotice("");
    setError("");
    document.getElementById("customer-email-subject")?.focus();
  }

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900">Customers</h1>
      <p className="mt-0.5 text-[13px] text-slate-500">People who placed orders. Totals count paid orders minus refunds. Send receipts, coupons, announcements or support replies.</p>

      <form method="get" action="/admin/marketplace/customers" className="mkt-card mt-4 flex flex-wrap items-end gap-2 p-3">
        <div className="min-w-52 flex-1">
          <label htmlFor="cust-q" className="label">Search customers</label>
          <input id="cust-q" name="q" placeholder="Email or name" className="field !py-2 text-[13px]" />
        </div>
        <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]">Search</button>
      </form>

      {initial.length === 0 ? (
        <div className="mkt-card mt-4 p-8 text-center text-sm text-slate-500">No customers yet. They appear here after the first order.</div>
      ) : (
        <div className="mkt-card mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead className="border-b border-slate-200/60">
              <tr className="text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Orders</th>
                <th className="px-3 py-2.5">Paid</th>
                <th className="px-3 py-2.5">Total spent</th>
                <th className="px-3 py-2.5">Last order</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 text-[12.5px]">
              {initial.map((row) => (
                <tr key={row.email} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2.5">
                    <span className="block font-semibold text-slate-900">{row.name || "—"}</span>
                    <span className="block text-[11px] text-slate-500">{row.email}</span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{row.orders}</td>
                  <td className="px-3 py-2.5 text-slate-600">{row.paidOrders}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{formatMoney(row.totalSpentCents)}</td>
                  <td className="px-3 py-2.5 text-slate-600">{formatShortDate(row.lastOrderAt)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex gap-2">
                      <Link href={`/admin/marketplace/orders?q=${encodeURIComponent(row.email)}`} className="rounded-lg px-2 py-1 text-[12px] font-semibold text-brand-600 hover:bg-blue-400/10">Orders</Link>
                      <button type="button" onClick={() => pick(row.email)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                        <Mail className="h-3 w-3" /> Email
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={send} className="mkt-card mt-5 space-y-3 p-4 sm:p-5">
        <h2 className="mkt-heading text-base font-semibold text-slate-900">Send an email to a customer</h2>
        {!emailReady && (
          <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-3.5 py-2.5 text-[12px] text-amber-500">
            No email provider key (RESEND_API_KEY) is configured. Messages are still recorded as “queued” in the email log so you can copy them, but they are not delivered.
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="customer-email-to" className="label">To</label>
            <input id="customer-email-to" type="email" required value={to} onChange={(event) => setTo(event.target.value)} placeholder="customer@example.com" className="field !py-2 text-[13px]" />
          </div>
          <div>
            <label htmlFor="customer-email-kind" className="label">Email type</label>
            <select id="customer-email-kind" value={kind} onChange={(event) => setKind(event.target.value)} className="field !py-2 text-[13px]">
              {KINDS.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="customer-email-subject" className="label">Subject</label>
            <input id="customer-email-subject" required value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} className="field !py-2 text-[13px]" />
          </div>
        </div>
        <div>
          <label htmlFor="customer-email-text" className="label">Message</label>
          <textarea id="customer-email-text" required value={text} onChange={(event) => setText(event.target.value)} rows={4} maxLength={10000} className="field text-[13px]" />
        </div>
        {error && <p role="alert" className="text-[12px] text-rose-500">{error}</p>}
        {notice && <p role="status" className="text-[12px] text-emerald-500">{notice}</p>}
        <button type="submit" disabled={busy} className="btn-primary !px-4 !py-2 text-[13px]">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send email
        </button>
      </form>
    </div>
  );
}
