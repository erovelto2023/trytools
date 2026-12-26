import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { listAdminReviews, moderateReview } from "@/lib/marketplace/commerce";
import { logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const status = new URL(req.url).searchParams.get("status") ?? "";
  const reviews = await listAdminReviews(status);
  return NextResponse.json({ ok: true, reviews }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const id = String(body.id ?? "");
  const result = await moderateReview(id, body, auth.admin.email);
  if (!result.ok) return jsonError(result.error || "Could not update the review.", 400);
  await logAudit(auth.admin.email, `review.${String(body.action ?? "")}`, "review", id);
  const reviews = await listAdminReviews();
  return NextResponse.json({ ok: true, reviews });
}
