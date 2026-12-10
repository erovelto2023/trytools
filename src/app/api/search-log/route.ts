import { NextResponse } from "next/server";
import { logSearch } from "@/lib/search-log";

export const dynamic = "force-dynamic";

/** Anonymous search analytics. Bad input is ignored. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { query?: unknown; results?: unknown };
  const query = typeof body.query === "string" ? body.query.trim() : "";

  if (!query) {
    return NextResponse.json({ error: "Send a search query." }, { status: 400 });
  }

  const results = Number(body.results);
  await logSearch(query, Number.isFinite(results) ? results : 0);
  return NextResponse.json({ ok: true });
}
