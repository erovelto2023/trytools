import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { battleInRoom, loadRoom } from "@/lib/play-db";
import { isPlayCode } from "@/lib/play";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** One battleship action: place ships, fire, scan or fire a broadside. */
export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }
  if (overLimit(`play-action:${session.id}`, 120)) {
    return NextResponse.json({ error: "That is too fast. Wait a moment." }, { status: 429 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) return NextResponse.json({ error: "That code is not valid." }, { status: 400 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send an action." }, { status: 400 });

  try {
    const result = await battleInRoom({ id: session.id, name: session.name }, code, body);
    if ("error" in result) return NextResponse.json(result, { status: 400 });

    const room = await loadRoom(code, session.id);
    return NextResponse.json({ ok: true, room });
  } catch (cause) {
    console.error("[play] action failed", cause);
    return NextResponse.json({ error: "Could not save that action." }, { status: 500 });
  }
}
