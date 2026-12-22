import { NextResponse } from "next/server";
import { topDicePlayers } from "@/lib/dicebingo/progress";

export const dynamic = "force-dynamic";

/** The top Dice Bingo players by games won. Names follow each account's privacy choice. */
export async function GET() {
  try {
    return NextResponse.json({ players: await topDicePlayers(10) });
  } catch (cause) {
    console.error("[dice-bingo] leaderboard failed", cause);
    return NextResponse.json({ error: "Could not read the top players." }, { status: 500 });
  }
}
