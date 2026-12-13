import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { openGames } from "@/lib/play-db";

export const dynamic = "force-dynamic";

/** Waiting rooms, for the lobby list. */
export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }

  try {
    return NextResponse.json({ games: await openGames() });
  } catch (cause) {
    console.error("[play] lobby failed", cause);
    return NextResponse.json({ games: [] }, { status: 200 });
  }
}
