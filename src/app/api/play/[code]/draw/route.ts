import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { drawAction, loadRoom } from "@/lib/play-db";
import { isPlayCode } from "@/lib/play";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Offer a draw, accept one, or decline one. */
export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }
  if (overLimit(`play-draw:${session.id}`, 30)) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) return NextResponse.json({ error: "That code is not valid." }, { status: 400 });

  const body = (await request.json().catch(() => null)) as { action?: unknown } | null;
  const action = String(body?.action ?? "");
  if (!["offer", "accept", "decline"].includes(action)) {
    return NextResponse.json({ error: "Choose offer, accept or decline." }, { status: 400 });
  }

  try {
    const result = await drawAction({ id: session.id, name: session.name }, code, action);
    if ("error" in result) return NextResponse.json(result, { status: 400 });

    const room = await loadRoom(code, session.id);
    return NextResponse.json({ ok: true, room });
  } catch (cause) {
    console.error("[play] draw failed", cause);
    return NextResponse.json({ error: "Could not send the draw." }, { status: 500 });
  }
}
