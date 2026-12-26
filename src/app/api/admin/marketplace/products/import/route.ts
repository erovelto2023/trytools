import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { importProductsCsv, logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const csv = String(body.csv ?? "");
  if (!csv.trim()) return jsonError("Paste or choose a CSV file first.");
  if (csv.length > 2_000_000) return jsonError("CSV is too large (2 MB maximum).");
  const result = await importProductsCsv(csv);
  if (!result.ok) return jsonError(result.error || "Import failed.");
  await logAudit(auth.admin.email, "product.import", "product", "", `created ${result.created}, updated ${result.updated}, skipped ${result.skipped}`);
  return NextResponse.json(result);
}
