import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { listSalesTemplates, logAudit, saveSalesTemplate } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const templates = await listSalesTemplates();
  return NextResponse.json({ ok: true, templates }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const result = await saveSalesTemplate(body);
  if (!result.ok) return jsonError(result.error || "Could not save the template.");
  await logAudit(auth.admin.email, "sales_template.save", "template", result.template?.id ?? "", String(body.name ?? "").slice(0, 80));
  return NextResponse.json({ ok: true, template: result.template });
}
