import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { listCoupons, saveCoupon } from "@/lib/marketplace/commerce";
import { logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const coupons = await listCoupons();
  return NextResponse.json({ ok: true, coupons }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const id = typeof body.id === "string" && body.id ? body.id : undefined;
  const result = await saveCoupon(body, id);
  if (!result.ok) return jsonError(result.error || "Could not save the coupon.");
  await logAudit(auth.admin.email, id ? "coupon.update" : "coupon.create", "coupon", result.id ?? "", String(body.code ?? "").slice(0, 40));
  return NextResponse.json({ ok: true, id: result.id });
}
