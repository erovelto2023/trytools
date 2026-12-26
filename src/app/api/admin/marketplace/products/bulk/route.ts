import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { bulkUpdateProducts, logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 200) : [];
  const action = String(body.action ?? "");
  const result = await bulkUpdateProducts(ids, action);
  if (!result.ok) return jsonError(result.error || "Bulk action failed.");
  await logAudit(auth.admin.email, `product.bulk.${action}`, "product", "", `${ids.length} selected, ${result.changed} changed`);
  return NextResponse.json({ ok: true, changed: result.changed });
}
