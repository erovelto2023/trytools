import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createDiceRoom } from "@/lib/dicebingo/room";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Opens a Dice Bingo room for a signed-in player. */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play online with another person." }, { status: 401 });
  }
  if (overLimit(`dice-bingo-create:${session.id}`, 10)) {
    return NextResponse.json({ error: "Too many rooms. Wait a minute." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { settings?: unknown; avatar?: unknown }
    | null;

  try {
    const result = await createDiceRoom(
      { id: session.id, name: session.name },
      { settings: body?.settings, avatar: body?.avatar }
    );
    if ("error" in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result, { status: 201 });
  } catch (cause) {
    console.error("[dice-bingo] create failed", cause);
    return NextResponse.json({ error: "Could not open a room." }, { status: 500 });
  }
}
