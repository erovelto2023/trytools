import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { logAudit, reorderCategory } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const id = String(body.id ?? "");
  const direction = body.direction === "down" ? "down" : "up";
  const result = await reorderCategory(id, direction);
  if (!result.ok) return jsonError(result.error || "Could not reorder the category.", 404);
  await logAudit(auth.admin.email, "category.reorder", "category", id, direction);
  return NextResponse.json({ ok: true });
}
