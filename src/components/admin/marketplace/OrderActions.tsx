"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ban, CheckCircle2, Loader2, Mail, RefreshCw, RotateCcw, ShieldOff, Undo2 } from "lucide-react";
import { postJson } from "@/lib/marketplace/client";
import { centsToInput, formatMoney, formatShortDate, paymentProviderLabel } from "@/lib/marketplace/core";
import type { AccessView, OrderView } from "@/lib/marketplace/types";

type Transaction = { id: string; type: string; provider: string; amountCents: number; currency: string; reference: string; status: string; message: string; createdAt: string };
type Detail = { order: OrderView; accesses: AccessView[]; transactions: Transaction[] };

export default function OrderActions({ initial }: { initial: Detail }) {
  const router = useRouter();
  const [detail, setDetail] = useState<Detail>(initial);
  const { order, accesses, transactions } = detail;
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [note, setNote] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [manualRefund, setManualRefund] = useState(false);

  const remaining = Math.max(0, order.totalCents - order.refundedCents);
  const isStripe = order.provider === "stripe";

  async function act(action: string, payload: Record<string, unknown> = {}, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    setError("");
    setNotice("");
    const res = await postJson<Partial<Detail>>(`/api/admin/marketplace/orders/${order.id}`, { action, ...payload });
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "The order action failed.");
      return;
    }
    if (res.data.order) {
      setDetail({
        order: res.data.order,
        accesses: res.data.accesses ?? detail.accesses,
        transactions: res.data.transactions ?? detail.transactions,
      });
    }
    const labels: Record<string, string> = {
      refund: "Refund recorded.",
      mark_paid: "Payment recorded and access granted.",
      cancel: "Order cancelled.",
      mark_failed: "Order marked as failed.",
      revoke: "Access revoked for this order.",
      restore: "Access restored.",
      sync: "Access records checked and repaired.",
      resend: "Receipt email processed.",
      note: "Note added to the order.",
    };
    setNotice(labels[action] || "Done.");
    if (action === "note") setNote("");
    if (action === "refund") setRefundAmount("");
    router.refresh();
  }

  const th = "px-3 py-2 text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase";
  const td = "px-3 py-2 text-[12.5px] text-slate-600 align-top";

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-500">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-500">{notice}</p>}

      <section className="mkt-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="mkt-heading text-base font-semibold text-slate-900">Order {order.orderNumber}</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Placed {formatShortDate(order.createdAt)} · {order.email || "no email"} · {order.name || "no name"}
              {order.userId ? " · registered account" : " · guest checkout"}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="mkt-chip capitalize">{order.orderStatus.replace(/_/g, " ")}</span>
            <span className="mkt-chip capitalize">payment: {order.paymentStatus.replace(/_/g, " ")}</span>
            <span className="mkt-chip capitalize">delivery: {order.fulfillmentStatus.replace(/_/g, " ")}</span>
          </div>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="label">Items</h3>
            <ul className="divide-y divide-slate-200/60 text-[13px]">
              {order.items.map((item) => (
                <li key={item.productId} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-slate-800">{item.title}</span>
                    <span className="text-[11px] text-slate-500">Qty {item.quantity} · {item.productType}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-slate-800">{formatMoney(item.unitPriceCents * item.quantity, order.currency)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-slate-200/60 pt-3 text-[13px]">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="text-slate-800">{formatMoney(order.subtotalCents, order.currency)}</dd></div>
              {order.discountCents > 0 && <div className="flex justify-between text-emerald-500"><dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt><dd>−{formatMoney(order.discountCents, order.currency)}</dd></div>}
              {order.taxCents > 0 && <div className="flex justify-between"><dt className="text-slate-500">Tax</dt><dd className="text-slate-800">{formatMoney(order.taxCents, order.currency)}</dd></div>}
              <div className="flex justify-between font-semibold text-slate-900"><dt>Total</dt><dd>{formatMoney(order.totalCents, order.currency)}</dd></div>
              {order.refundedCents > 0 && <div className="flex justify-between text-amber-500"><dt>Refunded</dt><dd>−{formatMoney(order.refundedCents, order.currency)}</dd></div>}
            </dl>
          </div>

          <div>
            <h3 className="label">Payment</h3>
            <dl className="space-y-1.5 text-[13px]">
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Provider</dt><dd className="text-slate-800">{order.totalCents === 0 ? "Free order" : paymentProviderLabel(order.provider)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Paid at</dt><dd className="text-slate-800">{order.paidAt ? formatShortDate(order.paidAt) : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Refunded at</dt><dd className="text-slate-800">{order.refundedAt ? formatShortDate(order.refundedAt) : "—"}</dd></div>
              {order.paymentRef && <div className="flex justify-between gap-3"><dt className="text-slate-500">Checkout ref</dt><dd className="max-w-[220px] truncate text-right font-mono text-[11px] text-slate-600" title={order.paymentRef}>{order.paymentRef}</dd></div>}
              {order.transactionRef && <div className="flex justify-between gap-3"><dt className="text-slate-500">Transaction ref</dt><dd className="max-w-[220px] truncate text-right font-mono text-[11px] text-slate-600" title={order.transactionRef}>{order.transactionRef}</dd></div>}
              {order.notes && <div><dt className="text-slate-500">Last note</dt><dd className="mt-0.5 text-slate-700">{order.notes}</dd></div>}
            </dl>

            <h3 className="label mt-4">Fulfillment history</h3>
            <ol className="max-h-48 space-y-1.5 overflow-y-auto text-[12px]">
              {order.statusHistory.map((entry, index) => (
                <li key={index} className="flex gap-2">
                  <span className="shrink-0 text-slate-400">{formatShortDate(entry.at)}</span>
                  <span className="text-slate-700"><span className="font-semibold capitalize">{entry.status.replace(/_/g, " ")}</span> — {entry.note}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="mkt-card p-4 sm:p-5">
        <h2 className="mkt-heading text-base font-semibold text-slate-900">Actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {!order.paidAt && order.orderStatus !== "cancelled" && (
            <>
              <button type="button" onClick={() => void act("mark_paid", { note }, "Record this order as paid and grant product access? Only do this after you received the money.")} disabled={busy !== ""} className="btn-primary !px-3.5 !py-2 text-[12.5px]">
                {busy === "mark_paid" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Mark as paid (manual / external payment)
              </button>
              <button type="button" onClick={() => void act("mark_failed", { note })} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
                {busy === "mark_failed" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />} Mark failed
              </button>
              <button type="button" onClick={() => void act("cancel", { note }, "Cancel this unpaid order?")} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
                {busy === "cancel" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />} Cancel order
              </button>
            </>
          )}
          {order.paidAt && order.fulfillmentStatus !== "revoked" && (
            <button type="button" onClick={() => void act("revoke", { note }, "Revoke all download access for this order?")} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
              {busy === "revoke" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldOff className="h-3.5 w-3.5" />} Revoke access
            </button>
          )}
          {order.paidAt && order.fulfillmentStatus === "revoked" && order.paymentStatus !== "refunded" && (
            <button type="button" onClick={() => void act("restore", { note }, "Restore download access for this order?")} disabled={busy !== ""} className="btn-primary !px-3.5 !py-2 text-[12.5px]">
              {busy === "restore" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />} Restore access
            </button>
          )}
          {order.paidAt && order.fulfillmentStatus !== "revoked" && (
            <button type="button" onClick={() => void act("sync")} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
              {busy === "sync" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Repair missing access
            </button>
          )}
          <button type="button" onClick={() => void act("resend")} disabled={busy !== ""} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
            {busy === "resend" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />} Resend receipt
          </button>
        </div>

        {order.paidAt && remaining > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50/60 p-3.5">
            <h3 className="text-[13px] font-semibold text-slate-900">Refund</h3>
            <p className="mt-0.5 text-[12px] text-slate-500">
              {isStripe
                ? "Stripe orders are refunded through the Stripe API. If you already refunded in the Stripe dashboard, tick the manual box to record it without a second refund."
                : "This order was not paid through Stripe. Recording a refund marks it as refunded — send the money back through your payment method first."}
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="refund-amount" className="label">Amount ({order.currency})</label>
                <input
                  id="refund-amount"
                  value={refundAmount}
                  onChange={(event) => setRefundAmount(event.target.value)}
                  inputMode="decimal"
                  placeholder={`Full: ${centsToInput(remaining)}`}
                  className="field !w-40 !py-2 text-[13px]"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  let amountCents: number | undefined;
                  if (refundAmount.trim()) {
                    const parsed = Number(refundAmount);
                    if (!Number.isFinite(parsed) || parsed <= 0) {
                      setError("Enter a valid refund amount in dollars, or leave it empty for a full refund.");
                      return;
                    }
                    amountCents = Math.round(parsed * 100);
                  }
                  const text = amountCents === undefined ? `Refund the full remaining ${centsToInput(remaining)} ${order.currency}?` : `Refund ${refundAmount.trim()} ${order.currency}?`;
                  void act("refund", { amountCents, note, manual: manualRefund }, text);
                }}
                disabled={busy !== ""}
                className="btn-primary !px-3.5 !py-2 text-[12.5px]"
              >
                {busy === "refund" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />} {refundAmount.trim() ? "Refund amount" : "Refund in full"}
              </button>
              {isStripe && (
                <label className="flex items-center gap-2 text-[12px] text-slate-600">
                  <input type="checkbox" checked={manualRefund} onChange={(event) => setManualRefund(event.target.checked)} className="h-3.5 w-3.5 accent-blue-600" />
                  Already refunded in Stripe (record only)
                </label>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Remaining refundable: {formatMoney(remaining, order.currency)}. Full refunds revoke download access when the store setting says so; partial refunds keep access.</p>
          </div>
        )}

        <div className="mt-4 border-t border-slate-200/60 pt-3.5">
          <label htmlFor="order-note" className="label">Add an internal note (optional when you click an action above)</label>
          <div className="flex flex-wrap gap-2">
            <input id="order-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={400} placeholder="e.g. Paid by bank transfer, ref 1234" className="field !w-auto min-w-52 flex-1 !py-2 text-[13px]" />
            <button type="button" onClick={() => void act("note", { note })} disabled={busy !== "" || note.trim().length < 2} className="btn-secondary !px-3.5 !py-2 text-[12.5px]">
              {busy === "note" && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save note
            </button>
          </div>
        </div>
      </section>

      <section className="mkt-card p-4 sm:p-5">
        <h2 className="mkt-heading text-base font-semibold text-slate-900">Access records ({accesses.length})</h2>
        {accesses.length === 0 ? (
          <p className="mt-2 text-[13px] text-slate-500">No access has been granted yet. Access is created automatically when the order is paid.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse">
              <thead className="border-b border-slate-200/60">
                <tr>
                  <th className={th}>Product</th>
                  <th className={th}>Source</th>
                  <th className={th}>Status</th>
                  <th className={th}>Expires</th>
                  <th className={th}>Downloads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {accesses.map((access) => (
                  <tr key={access.id}>
                    <td className={td}>
                      <span className="font-medium text-slate-800">{access.productTitle}</span>
                      {access.productSlug && <span className="block text-[11px] text-slate-500">/{access.productSlug}</span>}
                    </td>
                    <td className={`${td} capitalize`}>{access.source}</td>
                    <td className={td}>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${access.active ? "bg-emerald-400/15 text-emerald-500" : "bg-rose-400/15 text-rose-500"}`}>{access.active ? "Active" : "Inactive"}</span>
                      {access.notes && <span className="mt-1 block text-[11px] text-slate-500">{access.notes}</span>}
                    </td>
                    <td className={td}>{access.expiresAt ? formatShortDate(access.expiresAt) : "Lifetime"}</td>
                    <td className={td}>{access.downloadsUsed}{access.downloadLimit > 0 ? ` / ${access.downloadLimit}` : " / ∞"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mkt-card p-4 sm:p-5">
        <h2 className="mkt-heading text-base font-semibold text-slate-900">Transactions ({transactions.length})</h2>
        {transactions.length === 0 ? (
          <p className="mt-2 text-[13px] text-slate-500">No payment transactions recorded for this order yet.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse">
              <thead className="border-b border-slate-200/60">
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Type</th>
                  <th className={th}>Provider</th>
                  <th className={th}>Amount</th>
                  <th className={th}>Status</th>
                  <th className={th}>Reference / note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className={td}>{formatShortDate(tx.createdAt)}</td>
                    <td className={`${td} capitalize`}>{tx.type}</td>
                    <td className={td}>{tx.provider}</td>
                    <td className={td}>{formatMoney(tx.amountCents, tx.currency)}</td>
                    <td className={td}>{tx.status}</td>
                    <td className={td}>
                      <span className="block max-w-[240px] truncate font-mono text-[11px]" title={tx.reference}>{tx.reference || "—"}</span>
                      {tx.message && <span className="block max-w-[260px] truncate text-[11px] text-slate-500" title={tx.message}>{tx.message}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
