import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadDiceProgress } from "@/lib/dicebingo/progress";
import { actInDiceRoom, isPlayCode, loadDiceRoom } from "@/lib/dicebingo/room";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** One room action. The server checks the player, the turn and the dice. */
export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play online." }, { status: 401 });
  }
  if (overLimit(`dice-bingo-action:${session.id}`, 180)) {
    return NextResponse.json({ error: "That is too fast. Wait a moment." }, { status: 429 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) {
    return NextResponse.json({ error: "That code is not valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);

  try {
    const result = await actInDiceRoom(
      { id: session.id, name: session.name },
      code,
      body
    );
    if ("error" in result) return NextResponse.json(result, { status: 400 });

    const room = await loadDiceRoom(code, session.id);
    /* A finished round can add a win to the viewer's account, so send the fresh totals. */
    const progress = room && room.status === "finished" ? await loadDiceProgress(session.id) : null;
    return NextResponse.json({ ok: true, room, progress });
  } catch (cause) {
    console.error("[dice-bingo] action failed", cause);
    return NextResponse.json({ error: "Could not save that action." }, { status: 500 });
  }
}
