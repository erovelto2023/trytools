import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { deleteProductFile, updateProductFile } from "@/lib/marketplace/commerce";
import { logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const result = await updateProductFile(id, body);
  if (!result.ok) return jsonError(result.error || "Could not update the file.", 404);
  await logAudit(auth.admin.email, "product.file.update", "file", id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const result = await deleteProductFile(id);
  if (!result.ok) return jsonError(result.error || "Could not delete the file.", 404);
  await logAudit(auth.admin.email, "product.file.delete", "file", id);
  return NextResponse.json({ ok: true });
}
