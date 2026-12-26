import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { getAdminProduct, logAudit, softDeleteProduct, updateProduct } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const product = await getAdminProduct(id);
  if (!product) return jsonError("Product not found.", 404);
  return NextResponse.json({ ok: true, product }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const result = await updateProduct(id, body);
  if (!result.ok) return jsonError(result.error || "Could not save the product.");
  await logAudit(auth.admin.email, "product.update", "product", id, `${String(body.title ?? "").slice(0, 80)} → ${String(body.status ?? "")}`);
  return NextResponse.json({ ok: true, id: result.id, slug: result.slug });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const result = await softDeleteProduct(id);
  if (!result.ok) return jsonError(result.error || "Could not delete the product.", 404);
  await logAudit(auth.admin.email, "product.delete", "product", id);
  return NextResponse.json({ ok: true });
}
