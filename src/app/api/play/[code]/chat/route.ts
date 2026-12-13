import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sendMessage } from "@/lib/play-db";
import { isPlayCode } from "@/lib/play";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** One chat line from a player in the room. */
export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }
  if (overLimit(`play-chat:${session.id}`, 20)) {
    return NextResponse.json({ error: "Slow down a little. Wait a minute." }, { status: 429 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) return NextResponse.json({ error: "That code is not valid." }, { status: 400 });

  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;

  try {
    const result = await sendMessage({ id: session.id, name: session.name }, code, body?.text);
    if ("error" in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (cause) {
    console.error("[play] chat failed", cause);
    return NextResponse.json({ error: "Could not send the message." }, { status: 500 });
  }
}
