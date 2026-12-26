import { NextResponse } from "next/server";
import { jsonError, requireAdminApi } from "@/lib/marketplace/api";
import { deleteSalesTemplate, logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const result = await deleteSalesTemplate(id);
  if (!result.ok) return jsonError(result.error || "Template not found.", 404);
  await logAudit(auth.admin.email, "sales_template.delete", "template", id);
  return NextResponse.json({ ok: true });
}
