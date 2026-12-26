import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { createProduct, listAdminProducts, logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const url = new URL(req.url);
  const data = await listAdminProducts({
    q: url.searchParams.get("q") ?? "",
    status: url.searchParams.get("status") ?? "",
    type: url.searchParams.get("type") ?? "",
    page: Number(url.searchParams.get("page")) || 1,
  });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const result = await createProduct(body);
  if (!result.ok) return jsonError(result.error || "Could not create the product.");
  await logAudit(auth.admin.email, "product.create", "product", result.id ?? "", String(body.title ?? "").slice(0, 120));
  return NextResponse.json({ ok: true, id: result.id, slug: result.slug });
}
