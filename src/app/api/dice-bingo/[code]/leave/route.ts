import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { closeDiceRoom, isPlayCode } from "@/lib/dicebingo/room";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Leaves a lobby seat, or closes the room when the host leaves. */
export async function POST(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play online." }, { status: 401 });
  }
  if (overLimit(`dice-bingo-leave:${session.id}`, 20)) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }

  const { code: raw } = await context.params;
  const code = String(raw ?? "").toLowerCase();
  if (!isPlayCode(code)) {
    return NextResponse.json({ error: "That code is not valid." }, { status: 400 });
  }

  try {
    const result = await closeDiceRoom({ id: session.id, name: session.name }, code);
    if ("error" in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (cause) {
    console.error("[dice-bingo] leave failed", cause);
    return NextResponse.json({ error: "Could not close the room." }, { status: 500 });
  }
}
