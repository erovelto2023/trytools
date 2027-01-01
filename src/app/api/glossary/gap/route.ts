import { NextResponse } from "next/server";
import { logMissingSearch } from "@/lib/glossary";

export const dynamic = "force-dynamic";

/* Public: saves a search with no results, so the admin can add that term later. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const query = String((body as { query?: unknown }).query ?? "").trim();
    if (query.length < 2 || query.length > 80) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    await logMissingSearch(query);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/glossary/gap]", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
