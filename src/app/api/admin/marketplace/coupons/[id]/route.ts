import { NextResponse } from "next/server";
import { jsonError, requireAdminApi } from "@/lib/marketplace/api";
import { deleteCoupon } from "@/lib/marketplace/commerce";
import { logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const result = await deleteCoupon(id);
  if (!result.ok) return jsonError(result.error || "Coupon not found.", 404);
  await logAudit(auth.admin.email, "coupon.delete", "coupon", id);
  return NextResponse.json({ ok: true });
}
