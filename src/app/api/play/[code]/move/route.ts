import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadRoom, moveInRoom } from "@/lib/play-db";
import { isPlayCode } from "@/lib/play";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** One move. The server checks the turn and the rules before it writes. */
export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }
  if (overLimit(`play-move:${session.id}`, 180)) {
    return NextResponse.json({ error: "That is too fast. Wait a moment." }, { status: 429 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) return NextResponse.json({ error: "That code is not valid." }, { status: 400 });

  const body = (await request.json().catch(() => null)) as
    | { from?: unknown; to?: unknown; promotion?: unknown }
    | null;
  if (!body) return NextResponse.json({ error: "Send a move." }, { status: 400 });

  try {
    const result = await moveInRoom(
      { id: session.id, name: session.name },
      code,
      { from: body.from, to: body.to, promotion: body.promotion }
    );
    if ("error" in result) return NextResponse.json(result, { status: 400 });

    const room = await loadRoom(code, session.id);
    return NextResponse.json({ ok: true, room });
  } catch (cause) {
    console.error("[play] move failed", cause);
    return NextResponse.json({ error: "Could not save that move." }, { status: 500 });
  }
}
