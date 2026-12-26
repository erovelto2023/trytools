import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import {
  cancelOrder,
  getOrderAdmin,
  markOrderFailed,
  recordManualPayment,
  refundOrder,
  resendReceipt,
  restoreOrderAccess,
  revokeOrderAccess,
  syncOrderAccess,
} from "@/lib/marketplace/commerce";
import { logAudit } from "@/lib/marketplace/data";
import { MarketplaceOrder } from "@/lib/marketplace/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const detail = await getOrderAdmin(id);
  if (!detail) return jsonError("Order not found.", 404);
  return NextResponse.json({ ok: true, ...detail }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const action = String(body.action ?? "");
  const note = String(body.note ?? "").trim().slice(0, 400);
  let result: { ok: boolean; error?: string } = { ok: false, error: "Unknown order action." };

  switch (action) {
    case "refund": {
      const amount = body.amountCents === undefined || body.amountCents === null || body.amountCents === "" ? undefined : Math.round(Number(body.amountCents));
      if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) return jsonError("Refund amount must be more than zero.");
      result = await refundOrder(id, { amountCents: amount, note, manual: Boolean(body.manual), adminEmail: auth.admin.email });
      if (result.ok) await logAudit(auth.admin.email, body.manual ? "order.refund_manual" : "order.refund", "order", id, note || `amount ${amount ?? "full"}`);
      break;
    }
    case "mark_paid":
      result = await recordManualPayment(id, auth.admin.email, note);
      if (result.ok) await logAudit(auth.admin.email, "order.mark_paid", "order", id, note);
      break;
    case "cancel":
      result = await cancelOrder(id, auth.admin.email, note);
      if (result.ok) await logAudit(auth.admin.email, "order.cancel", "order", id, note);
      break;
    case "mark_failed": {
      await dbConnect();
      const order = await MarketplaceOrder.findById(id).lean();
      if (!order) result = { ok: false, error: "Order not found." };
      else if (order.paidAt) result = { ok: false, error: "Paid orders cannot be marked failed." };
      else {
        await markOrderFailed(id, note || `Marked failed by ${auth.admin.email}`);
        result = { ok: true };
        await logAudit(auth.admin.email, "order.mark_failed", "order", id, note);
      }
      break;
    }
    case "revoke":
      result = await revokeOrderAccess(id, auth.admin.email, note);
      if (result.ok) await logAudit(auth.admin.email, "order.revoke_access", "order", id, note);
      break;
    case "restore":
      result = await restoreOrderAccess(id, auth.admin.email, note);
      if (result.ok) await logAudit(auth.admin.email, "order.restore_access", "order", id, note);
      break;
    case "sync": {
      const synced = await syncOrderAccess(id);
      result = synced.ok ? { ok: true } : { ok: false, error: synced.error };
      if (result.ok) await logAudit(auth.admin.email, "order.sync_access", "order", id, `granted ${synced.granted ?? 0}`);
      break;
    }
    case "resend": {
      const sent = await resendReceipt(id);
      result = sent.ok ? { ok: true } : { ok: false, error: sent.error };
      if (result.ok) await logAudit(auth.admin.email, "order.resend_receipt", "order", id);
      break;
    }
    case "note": {
      if (note.length < 2) return jsonError("Write a short note first.");
      await dbConnect();
      const res = await MarketplaceOrder.updateOne(
        { _id: id },
        {
          $push: { statusHistory: { status: "note", at: new Date(), note: `${auth.admin.email}: ${note}` } },
          $set: { notes: `${auth.admin.email}: ${note}`.slice(0, 2000) },
        }
      );
      result = res.matchedCount ? { ok: true } : { ok: false, error: "Order not found." };
      break;
    }
    default:
      return jsonError("Unknown order action.");
  }
  if (!result.ok) return jsonError(result.error || "The order action failed.", 400);
  const detail = await getOrderAdmin(id);
  return NextResponse.json({ ok: true, ...(detail ?? {}) });
}
