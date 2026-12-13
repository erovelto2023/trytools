import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { myGames, openGames } from "@/lib/play-db";

export const dynamic = "force-dynamic";

/** Waiting rooms for the lobby, and the rooms this player is already in. */
export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }

  try {
    const [games, mine] = await Promise.all([openGames(), myGames(session.id)]);
    return NextResponse.json({ games, mine });
  } catch (cause) {
    console.error("[play] lobby failed", cause);
    return NextResponse.json({ games: [], mine: [] }, { status: 200 });
  }
}
