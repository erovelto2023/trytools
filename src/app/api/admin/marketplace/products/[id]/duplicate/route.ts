import { NextResponse } from "next/server";
import { jsonError, requireAdminApi } from "@/lib/marketplace/api";
import { duplicateProduct, logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const result = await duplicateProduct(id);
  if (!result.ok) return jsonError(result.error || "Could not duplicate the product.", 404);
  await logAudit(auth.admin.email, "product.duplicate", "product", result.id ?? "", `Copied from ${id}`);
  return NextResponse.json({ ok: true, id: result.id });
}
