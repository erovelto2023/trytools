import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge, utcDayKey, weekKeyFor } from "@/lib/community";
import {
  addComment,
  commentLimiter,
  communityTalkKey,
  listApprovedComments,
} from "@/lib/comments";

const tooMany = commentLimiter();

/** Approved tips for this week's thread on one challenge. */
export async function GET(request: Request) {
  const id = (new URL(request.url).searchParams.get("challenge") ?? "").trim();
  const challenge = getChallenge(id);
  if (!challenge) {
    return NextResponse.json({ error: "That challenge is not open." }, { status: 404 });
  }
  try {
    const week = weekKeyFor(utcDayKey());
    const comments = await listApprovedComments(communityTalkKey(challenge.id, week));
    return NextResponse.json({ comments });
  } catch (error) {
    console.error("[community/talk GET]", error);
    return NextResponse.json({ comments: [] });
  }
}

/** A new tip waits for admin approval, like a blog comment or a tool tip. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to share a tip." }, { status: 401 });
  }

  if (tooMany(user.id)) {
    return NextResponse.json(
      { error: "Too many tips. Wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { challengeId?: unknown; body?: unknown }
    | null;
  const challenge = getChallenge(
    typeof body?.challengeId === "string" ? body.challengeId : ""
  );
  const text = typeof body?.body === "string" ? body.body.trim() : "";

  if (!challenge) {
    return NextResponse.json({ error: "That challenge is not open." }, { status: 404 });
  }
  if (text.length < 2) {
    return NextResponse.json({ error: "Write a tip first." }, { status: 400 });
  }
  if (text.length > 2000) {
    return NextResponse.json({ error: "Keep your tip under 2000 characters." }, { status: 400 });
  }

  try {
    const week = weekKeyFor(utcDayKey());
    await addComment({
      postSlug: communityTalkKey(challenge.id, week),
      userId: user.id,
      name: user.name || "Member",
      email: user.email,
      body: text,
    });
    return NextResponse.json({
      ok: true,
      message: "Your tip is waiting for approval.",
    });
  } catch (error) {
    console.error("[community/talk POST]", error);
    return NextResponse.json(
      { error: "Could not save your tip. Please try again." },
      { status: 500 }
    );
  }
}
