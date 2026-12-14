import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createGame } from "@/lib/play-db";
import { isPlayLevel, isRoomGame, type RoomGame } from "@/lib/play";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Starts a room for a signed-in member, against a person or the computer. */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to play with another person." }, { status: 401 });
  }
  if (overLimit(`play-create:${session.id}`, 10)) {
    return NextResponse.json({ error: "Too many games. Wait a minute." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { colour?: unknown; game?: unknown; variant?: unknown; mode?: unknown; level?: unknown }
    | null;
  const colour = body?.colour === "b" ? "b" : "w";
  const rawGame = String(body?.game ?? "chess");
  if (!isRoomGame(rawGame)) {
    return NextResponse.json(
      { error: "Pick chess, checkers, battleship, Connect Four or Hustle Squares." },
      { status: 400 }
    );
  }
  const game: RoomGame = rawGame;
  const variant = String(body?.variant ?? "");
  const mode = body?.mode === "computer" ? "computer" : "friend";
  const level = isPlayLevel(body?.level) ? body.level : "normal";

  try {
    const result = await createGame(
      { id: session.id, name: session.name },
      colour,
      game,
      variant,
      mode,
      level
    );
    if ("error" in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result, { status: 201 });
  } catch (cause) {
    console.error("[play] create failed", cause);
    return NextResponse.json({ error: "Could not start a game." }, { status: 500 });
  }
}
