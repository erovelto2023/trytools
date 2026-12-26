import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { sendCustomerEmail } from "@/lib/marketplace/commerce";
import { logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sends a marketplace email to one customer (receipt resend, coupon, announcement, support reply). */
export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const kindRaw = String(body.kind ?? "admin_note");
  const kind = ["coupon", "product_announcement", "support", "admin_note"].includes(kindRaw) ? (kindRaw as "coupon" | "product_announcement" | "support" | "admin_note") : "admin_note";
  const result = await sendCustomerEmail(String(body.to ?? ""), String(body.subject ?? ""), String(body.text ?? ""), kind);
  if (!result.ok) return jsonError(result.error || "Email could not be sent.");
  await logAudit(auth.admin.email, "customer.email", "customer", String(body.to ?? "").slice(0, 80), kind);
  return NextResponse.json({ ok: true, status: result.status });
}
