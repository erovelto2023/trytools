import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isPlayCode, joinDiceRoom } from "@/lib/dicebingo/room";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Joins a Dice Bingo room with its short code. */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play online with another person." }, { status: 401 });
  }
  if (overLimit(`dice-bingo-join:${session.id}`, 20)) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { code?: unknown; avatar?: unknown }
    | null;
  const code = String(body?.code ?? "").trim().toLowerCase();
  if (!isPlayCode(code)) {
    return NextResponse.json({ error: "That code is not valid." }, { status: 400 });
  }

  try {
    const result = await joinDiceRoom(
      { id: session.id, name: session.name },
      code,
      { avatar: body?.avatar }
    );
    if ("error" in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (cause) {
    console.error("[dice-bingo] join failed", cause);
    return NextResponse.json({ error: "Could not join that room." }, { status: 500 });
  }
}
