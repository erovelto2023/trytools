import { NextResponse } from "next/server";
import { clientIp, jsonError, readJson } from "@/lib/marketplace/api";
import { getCartView, mutateCart } from "@/lib/marketplace/commerce";
import { overLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cart = await getCartView();
    return NextResponse.json({ ok: true, cart, count: cart.count }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("Could not load your cart. Try again.", 500);
  }
}

export async function POST(req: Request) {
  if (overLimit(`mkt-cart:${clientIp(req)}`, 120, 60_000)) return jsonError("Too many requests. Please wait a moment.", 429);
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const action = String(body.action ?? "");
  try {
    const result = await mutateCart(action, body);
    if (!result.ok) return NextResponse.json({ error: result.error || "Could not update your cart.", cart: result.cart, externalUrl: result.externalUrl }, { status: 400 });
    return NextResponse.json({ ok: true, cart: result.cart, count: result.count, messages: result.messages ?? [] });
  } catch {
    return jsonError("Could not update your cart. Try again.", 500);
  }
}
