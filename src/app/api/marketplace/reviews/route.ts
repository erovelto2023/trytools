import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { clientIp, jsonError, readJson } from "@/lib/marketplace/api";
import { reviewEligibility, submitReview } from "@/lib/marketplace/commerce";
import { overLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const productId = new URL(req.url).searchParams.get("productId") ?? "";
  const result = await reviewEligibility(productId);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to write a review.", 401);
  if (overLimit(`mkt-review:${user.id}`, 5, 10 * 60_000)) return jsonError("Too many review attempts. Please wait a few minutes.", 429);
  void clientIp(req);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const result = await submitReview({
    productId: String(body.productId ?? ""),
    rating: Number(body.rating),
    title: String(body.title ?? ""),
    body: String(body.body ?? ""),
    images: Array.isArray(body.images) ? body.images.map(String) : [],
  });
  if (!result.ok) return jsonError(result.error || "Could not submit your review.", 400);
  return NextResponse.json({ ok: true, message: "Thank you. Your review was sent for approval." });
}
