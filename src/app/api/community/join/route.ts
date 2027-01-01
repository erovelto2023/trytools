import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge, utcDayKey, weekKeyFor } from "@/lib/community";
import { joinChallenge } from "@/lib/community-db";

/** Joins a weekly challenge for the current week (Monday to Sunday, Eastern time). */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to join a challenge." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { challengeId?: unknown } | null;
  const challenge = getChallenge(
    typeof body?.challengeId === "string" ? body.challengeId : ""
  );
  if (!challenge) {
    return NextResponse.json({ error: "That challenge is not open." }, { status: 404 });
  }

  try {
    const week = weekKeyFor(utcDayKey());
    const days = await joinChallenge(user.id, week, challenge.id);
    return NextResponse.json({ ok: true, days });
  } catch (error) {
    console.error("[community/join]", error);
    return NextResponse.json(
      { error: "Could not join the challenge. Please try again." },
      { status: 500 }
    );
  }
}
