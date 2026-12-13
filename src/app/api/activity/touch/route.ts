import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { touchPlayer } from "@/lib/player-stats";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60_000;
const WINDOW_LIMIT = 60;
const hits = new Map<string, { count: number; reset: number }>();

/** Stops a broken page from writing to the database in a loop. */
function limited(key: string): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > WINDOW_LIMIT;
}

/**
 * Marks the signed-in player as active today. The page calls this once a day,
 * and again for each tool it opens, so the day count and the tool list stay
 * true. Guests get no record.
 */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  if (limited(`${session.id}:${ip}`)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const tool = typeof body?.tool === "string" ? body.tool : "";
  const hour = Number(body?.hour);

  try {
    const result = await touchPlayer(session, {
      tool,
      hour: Number.isFinite(hour) ? Math.floor(hour) : undefined,
    });
    return NextResponse.json({ streak: result.streak, newBadges: result.newBadges });
  } catch (cause) {
    console.error("[activity] touch failed", cause);
    return NextResponse.json({ error: "Could not save your activity." }, { status: 500 });
  }
}
