import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { deleteCategory, logAudit, saveCategory } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const result = await saveCategory(body, id);
  if (!result.ok) return jsonError(result.error || "Could not save the category.", 404);
  await logAudit(auth.admin.email, "category.update", "category", id, String(body.name ?? "").slice(0, 80));
  return NextResponse.json({ ok: true, id });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const result = await deleteCategory(id);
  if (!result.ok) return jsonError(result.error || "Could not delete the category.", 404);
  await logAudit(auth.admin.email, "category.delete", "category", id);
  return NextResponse.json({ ok: true });
}
