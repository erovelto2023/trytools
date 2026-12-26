import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { listCategoryViews, logAudit, saveCategory } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const tree = await listCategoryViews();
  return NextResponse.json({ ok: true, tree }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const id = typeof body.id === "string" && body.id ? body.id : undefined;
  const result = await saveCategory(body, id);
  if (!result.ok) return jsonError(result.error || "Could not save the category.");
  await logAudit(auth.admin.email, id ? "category.update" : "category.create", "category", result.id ?? "", String(body.name ?? "").slice(0, 80));
  return NextResponse.json({ ok: true, id: result.id });
}
