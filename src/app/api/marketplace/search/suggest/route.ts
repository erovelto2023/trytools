import { NextResponse } from "next/server";
import { clientIp } from "@/lib/marketplace/api";
import { searchSuggestions } from "@/lib/marketplace/data";
import { overLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (overLimit(`mkt-suggest:${clientIp(req)}`, 120, 60_000)) return NextResponse.json({ products: [], categories: [] }, { status: 429 });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  try {
    const data = await searchSuggestions(q);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ products: [], categories: [] });
  }
}
