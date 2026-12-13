import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadRoom, rematchGame } from "@/lib/play-db";
import { isPlayCode } from "@/lib/play";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Ask for a new game. The second player's ask starts it. */
export async function POST(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }
  if (overLimit(`play-rematch:${session.id}`, 20)) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) return NextResponse.json({ error: "That code is not valid." }, { status: 400 });

  try {
    const result = await rematchGame({ id: session.id, name: session.name }, code);
    if ("error" in result) return NextResponse.json(result, { status: 400 });

    const room = await loadRoom(code, session.id);
    return NextResponse.json({ ok: true, room });
  } catch (cause) {
    console.error("[play] rematch failed", cause);
    return NextResponse.json({ error: "Could not start a new game." }, { status: 500 });
  }
}
