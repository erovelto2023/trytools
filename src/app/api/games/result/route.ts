import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isGameKey, recordGame } from "@/lib/player-stats";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60_000;
const WINDOW_LIMIT = 30;
const hits = new Map<string, { count: number; reset: number }>();

/** One account can send only a few results a minute. */
function limited(key: string): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > WINDOW_LIMIT;
}

/**
 * Saves one finished game for the signed-in player: a card deal or a chess
 * game, win or loss. The server checks the numbers and keeps the best time.
 */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (limited(session.id)) {
    return NextResponse.json({ error: "Too many results. Wait a minute." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send a game result." }, { status: 400 });

  const game = typeof body.game === "string" ? body.game : "";
  if (!isGameKey(game)) {
    return NextResponse.json({ error: "Unknown game." }, { status: 400 });
  }

  const drawn = body.drawn === true;
  const won = body.won === true && !drawn;
  /* 2048 sends its score and its highest tile. The other games leave them out. */
  const score = body.score === undefined ? null : Math.floor(Number(body.score));
  const tile = body.tile === undefined ? null : Math.floor(Number(body.tile));
  const moves = Math.floor(Number(body.moves));
  const timeMs = Math.floor(Number(body.timeMs));
  const seed = Math.floor(Number(body.seed));
  /* Chess sends the computer level, so a win on Hard can count on its own. */
  const level = body.level === undefined ? 2 : Math.floor(Number(body.level));

  if (!Number.isFinite(level) || level < 1 || level > 3) {
    return NextResponse.json({ error: "The level is not valid." }, { status: 400 });
  }

  if (score !== null && (!Number.isFinite(score) || score < 0 || score > 10_000_000)) {
    return NextResponse.json({ error: "The score is not valid." }, { status: 400 });
  }
  if (
    tile !== null &&
    (!Number.isFinite(tile) || tile < 2 || tile > 1 << 21 || (tile & (tile - 1)) !== 0)
  ) {
    return NextResponse.json({ error: "The tile is not valid." }, { status: 400 });
  }
  if (!Number.isFinite(moves) || moves < 0 || moves > 100_000) {
    return NextResponse.json({ error: "The move count is not valid." }, { status: 400 });
  }
  if (!Number.isFinite(timeMs) || timeMs < 0 || timeMs > 86_400_000) {
    return NextResponse.json({ error: "The time is not valid." }, { status: 400 });
  }
  if (!Number.isFinite(seed) || seed < 0) {
    return NextResponse.json({ error: "The deal is not valid." }, { status: 400 });
  }

  try {
    const result = await recordGame(session, {
      game,
      won,
      drawn,
      moves,
      timeMs,
      seed,
      level,
      score: score ?? undefined,
      tile: tile ?? undefined,
    });
    return NextResponse.json({ record: result.record, newBadges: result.newBadges });
  } catch (cause) {
    console.error("[games] result failed", cause);
    return NextResponse.json({ error: "Could not save the result." }, { status: 500 });
  }
}
