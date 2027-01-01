import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge, utcDayKey, weekKeyFor } from "@/lib/community";
import { markChallengeDay } from "@/lib/community-db";
import { touchPlayer } from "@/lib/player-stats";

/** Marks today (Eastern time) done for a weekly challenge. A second mark on the same day changes nothing. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to mark your day." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { challengeId?: unknown } | null;
  const challenge = getChallenge(
    typeof body?.challengeId === "string" ? body.challengeId : ""
  );
  if (!challenge) {
    return NextResponse.json({ error: "That challenge is not open." }, { status: 404 });
  }

  try {
    const today = utcDayKey();
    const week = weekKeyFor(today);
    const days = await markChallengeDay(user.id, week, challenge.id, today);
    /* Marks the day as active and hands out any new badges, such as Week done. */
    let newBadges: string[] = [];
    try {
      const result = await touchPlayer({ id: user.id, name: user.name });
      newBadges = result.newBadges;
    } catch (badgeError) {
      console.error("[community/mark] badges", badgeError);
    }
    return NextResponse.json({ ok: true, days, newBadges });
  } catch (error) {
    console.error("[community/mark]", error);
    return NextResponse.json(
      { error: "Could not save your day. Please try again." },
      { status: 500 }
    );
  }
}
