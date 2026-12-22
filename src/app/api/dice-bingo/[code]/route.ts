import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadDiceProgress } from "@/lib/dicebingo/progress";
import { isPlayCode, loadDiceRoom } from "@/lib/dicebingo/room";

export const dynamic = "force-dynamic";

/** The room as this viewer may see it. The page polls this address. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play online." }, { status: 401 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) {
    return NextResponse.json({ error: "That code is not valid." }, { status: 400 });
  }

  try {
    const room = await loadDiceRoom(code, session.id);
    if (!room) return NextResponse.json({ error: "No room has that code." }, { status: 404 });
    /* A finished round can add a win to the viewer's account, so send the fresh totals. */
    const progress = room.status === "finished" ? await loadDiceProgress(session.id) : null;
    return NextResponse.json({ room, progress });
  } catch (cause) {
    console.error("[dice-bingo] read failed", cause);
    return NextResponse.json({ error: "Could not read the room." }, { status: 500 });
  }
}
