import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addDiceWin,
  finishDiceDaily,
  loadDiceProgress,
  mergeDiceProgress,
  setCardTheme,
  setDiceChoice,
  startDiceDaily,
} from "@/lib/dicebingo/progress";
import { isDailyKey } from "@/lib/dicebingo/engine";
import { overLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** The signed-in player's Dice Bingo wins, dice, card theme, trophies and achievements. */
export async function GET() {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save your progress." }, { status: 401 });
  }

  try {
    return NextResponse.json({ progress: await loadDiceProgress(session.id) });
  } catch (cause) {
    console.error("[dice-bingo] progress read failed", cause);
    return NextResponse.json({ error: "Could not read your progress." }, { status: 500 });
  }
}

/**
 * Saves progress for the signed-in player:
 * - { dice: "id" } picks a dice style that the wins have unlocked.
 * - { theme: "id" } picks a card theme that the wins have unlocked.
 * - { win: true, kind } adds one game won. kind is local, online, local-match,
 *   online-match, local-tournament or online-tournament.
 * - { daily: "start", date } uses one daily challenge try for that date.
 * - { daily: "result", date, won } saves that day's result one time.
 * - { merge: { wins, dice, theme, dailyPlayed, dailyWon, dailyRun }, token } adds guest
 *   progress from this browser, once.
 */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save your progress." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | {
        win?: unknown;
        kind?: unknown;
        dice?: unknown;
        theme?: unknown;
        merge?: unknown;
        token?: unknown;
        daily?: unknown;
        date?: unknown;
        won?: unknown;
      }
    | null;

  try {
    if (body && typeof body.merge === "object" && body.merge !== null) {
      if (typeof body.token !== "string" || !body.token.trim()) {
        return NextResponse.json({ error: "Send merge wins with a token." }, { status: 400 });
      }
      if (overLimit(`dice-bingo-merge:${session.id}`, 10)) {
        return NextResponse.json({ error: "That is too fast. Wait a moment." }, { status: 429 });
      }
      return NextResponse.json({ progress: await mergeDiceProgress(session.id, body.merge, body.token) });
    }
    if (body && (body.daily === "start" || body.daily === "result")) {
      if (!isDailyKey(body.date) || (body.daily === "result" && typeof body.won !== "boolean")) {
        return NextResponse.json({ error: "Send a real daily date, and won for a result." }, { status: 400 });
      }
      if (overLimit(`dice-bingo-daily:${session.id}`, 20, 10 * 60_000)) {
        return NextResponse.json({ error: "That is too fast. Wait a moment." }, { status: 429 });
      }
      if (body.daily === "start") {
        const result = await startDiceDaily(session.id, body.date);
        if ("error" in result) return NextResponse.json({ error: result.error }, { status: 409 });
        return NextResponse.json(result);
      }
      const result = await finishDiceDaily(session.id, body.date, body.won === true);
      if ("error" in result) return NextResponse.json({ error: result.error }, { status: 409 });
      return NextResponse.json(result);
    }
    if (body && (typeof body.dice === "string" || typeof body.theme === "string")) {
      if (overLimit(`dice-bingo-dice:${session.id}`, 60)) {
        return NextResponse.json({ error: "That is too fast. Wait a moment." }, { status: 429 });
      }
      const result =
        typeof body.dice === "string"
          ? await setDiceChoice(session.id, body.dice)
          : await setCardTheme(session.id, body.theme);
      if ("error" in result) return NextResponse.json(result, { status: 400 });
      return NextResponse.json({ progress: result.progress });
    }
    if (body?.win === true) {
      /* A game takes a while, so many wins in a short time is not normal play. */
      if (overLimit(`dice-bingo-win:${session.id}`, 30, 10 * 60_000)) {
        return NextResponse.json({ error: "Too many wins at once. Wait a few minutes." }, { status: 429 });
      }
      return NextResponse.json({ progress: await addDiceWin(session.id, body.kind) });
    }
    return NextResponse.json({ error: "Send a win or a dice choice." }, { status: 400 });
  } catch (cause) {
    console.error("[dice-bingo] progress save failed", cause);
    return NextResponse.json({ error: "Could not save your progress." }, { status: 500 });
  }
}
