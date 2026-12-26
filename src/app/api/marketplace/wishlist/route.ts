import { NextResponse } from "next/server";
import { clientIp, jsonError, readJson } from "@/lib/marketplace/api";
import { getWishlistIds, toggleWishlist } from "@/lib/marketplace/commerce";
import { overLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ids = await getWishlistIds();
  return NextResponse.json({ ok: true, ids }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (overLimit(`mkt-wishlist:${clientIp(req)}`, 90, 60_000)) return jsonError("Too many requests. Please wait a moment.", 429);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  try {
    const result = await toggleWishlist(String(body.productId ?? ""));
    if (!result.ok) return jsonError(result.error || "Could not update your wishlist.", 400);
    return NextResponse.json({ ok: true, saved: result.saved, ids: result.ids });
  } catch {
    return jsonError("Could not update your wishlist. Try again.", 500);
  }
}
