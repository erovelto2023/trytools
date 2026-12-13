import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { recordWordRound } from "@/lib/player-stats";
import { answerForDate, ANSWER_SCHEDULE_VERSION } from "@/lib/word-guess/daily";
import { isRecentUtcDate, utcDateKey } from "@/lib/word-guess/date";
import { normalizeWord, scoreGuess } from "@/lib/word-guess/engine";
import { isAllowedGuess } from "@/lib/word-guess/words";
import type { GuessRow, GameStatus } from "@/lib/word-guess/types";

export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 6;
const WINDOW_MS = 60_000;
const WINDOW_LIMIT = 40;
const hits = new Map<string, { count: number; reset: number }>();

function limited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > WINDOW_LIMIT;
}

function noStore(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: { "cache-control": "no-store", ...(init?.headers ?? {}) },
  });
}

/**
 * Scores every submitted guess on the server. The answer leaves the server
 * only when the round is over, so a player cannot read it in the page source
 * or ask for a future puzzle.
 */
export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (limited(ip)) {
    return noStore(
      { error: "rate-limit", message: "Too many requests. Wait a minute and try again." },
      { status: 429 }
    );
  }

  let body: { date?: unknown; guesses?: unknown; elapsedMs?: unknown };
  try {
    body = await request.json();
  } catch {
    return noStore({ error: "bad-json", message: "The request was not valid JSON." }, { status: 400 });
  }

  const date = typeof body.date === "string" ? body.date : utcDateKey();
  if (!isRecentUtcDate(date)) {
    return noStore(
      {
        error: "closed",
        message: "This daily puzzle has closed. Start today's puzzle.",
        today: utcDateKey(),
      },
      { status: 409 }
    );
  }

  if (!Array.isArray(body.guesses)) {
    return noStore({ error: "bad-guesses", message: "Send a list of guesses." }, { status: 400 });
  }
  if (body.guesses.length > MAX_ATTEMPTS) {
    return noStore(
      { error: "too-many", message: `A daily round allows ${MAX_ATTEMPTS} guesses.` },
      { status: 400 }
    );
  }

  const answer = answerForDate(date);
  if (!answer) {
    return noStore({ error: "no-answer", message: "The puzzle date is not valid." }, { status: 400 });
  }

  const guesses: string[] = [];
  for (let index = 0; index < body.guesses.length; index += 1) {
    const raw = body.guesses[index];
    const guess = typeof raw === "string" ? normalizeWord(raw) : "";
    if (!/^[A-Z]{5}$/.test(guess)) {
      return noStore(
        {
          error: "invalid",
          message: "Use five A–Z letters.",
          index,
        },
        { status: 400 }
      );
    }
    if (!isAllowedGuess(guess)) {
      return noStore(
        {
          error: "invalid",
          message: "That word is not in the daily word list. Try another one.",
          index,
        },
        { status: 400 }
      );
    }
    guesses.push(guess);
    if (guess === answer) break;
  }

  const rows: GuessRow[] = guesses.map((guess) => ({
    guess,
    marks: scoreGuess(answer, guess),
  }));
  const solved = guesses[guesses.length - 1] === answer;
  const status: GameStatus = solved ? "won" : guesses.length >= MAX_ATTEMPTS ? "lost" : "playing";

  /* A finished round joins the player's record and today's board. A database
     problem must never fail the guess, so the save stays in its own try. */
  if (status !== "playing") {
    const session = await getCurrentUser().catch(() => null);
    if (session) {
      const raw = Number(body.elapsedMs);
      const elapsedMs = Number.isFinite(raw)
        ? Math.max(0, Math.min(86_400_000, Math.floor(raw)))
        : 0;
      try {
        await recordWordRound(session, {
          day: date,
          won: status === "won",
          attempts: guesses.length,
          timeMs: elapsedMs,
        });
      } catch (cause) {
        console.error("[word-guess] result not saved", cause);
      }
    }
  }

  return noStore({
    date,
    maxAttempts: MAX_ATTEMPTS,
    scheduleVersion: ANSWER_SCHEDULE_VERSION,
    status,
    rows,
    ...(status === "playing" ? {} : { answer }),
  });
}

export function GET() {
  return noStore({ error: "method", message: "Submit guesses with POST." }, { status: 405 });
}
