import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadRoom } from "@/lib/play-db";
import { isPlayCode } from "@/lib/play";

export const dynamic = "force-dynamic";

/** The room and its chat. The page polls this every couple of seconds. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) return NextResponse.json({ error: "That code is not valid." }, { status: 400 });

  try {
    const room = await loadRoom(code, session.id);
    if (!room) return NextResponse.json({ error: "No game has that code." }, { status: 404 });
    return NextResponse.json({ room });
  } catch (cause) {
    console.error("[play] room failed", cause);
    return NextResponse.json({ error: "Could not read the game." }, { status: 500 });
  }
}
