import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { joinGame } from "@/lib/play-db";
import { isPlayCode } from "@/lib/play";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Takes the open seat in a room. */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }
  if (overLimit(`play-join:${session.id}`, 20)) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = String(body?.code ?? "").trim().toLowerCase();
  if (!isPlayCode(code)) {
    return NextResponse.json({ error: "That code is not valid." }, { status: 400 });
  }

  try {
    const result = await joinGame({ id: session.id, name: session.name }, code);
    if ("error" in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  } catch (cause) {
    console.error("[play] join failed", cause);
    return NextResponse.json({ error: "Could not join that game." }, { status: 500 });
  }
}
