import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { DailyResult, User } from "@/lib/models";
import { utcDateKey, utcTimestamp } from "@/lib/word-guess/date";
import { boardName } from "@/lib/board-name";

export const dynamic = "force-dynamic";

const GAMES = ["word-guess", "freecell", "solitaire", "spider", "pyramid"] as const;
type Game = (typeof GAMES)[number];

function isGame(value: string): value is Game {
  return (GAMES as readonly string[]).includes(value);
}

type Score = { won: boolean; attempts: number; timeMs: number; moves: number };

/**
 * The name to show for each row. A player who chose Anonymous keeps it on every
 * board, including rounds saved before the choice, so no name leaks.
 */
async function boardNames(
  rows: { userId: string; name: string }[]
): Promise<Map<string, string>> {
  const ids = rows.map((row) => row.userId).filter((id) => /^[a-f0-9]{24}$/.test(id));
  const names = new Map<string, string>();

  if (!ids.length) {
    rows.forEach((row) => names.set(row.userId, boardName(row.name)));
    return names;
  }

  const users = await User.find({ _id: { $in: ids } })
    .select("name anonymousBoards")
    .lean();
  const byId = new Map(users.map((user) => [String(user._id), user]));

  rows.forEach((row) => {
    const user = byId.get(row.userId);
    if (!user) {
      /* The account is gone, so only the saved copy is left. */
      names.set(row.userId, boardName(row.name));
      return;
    }
    /* The account name is the truth, so turning Anonymous off restores it. */
    names.set(row.userId, user.anonymousBoards ? "Anonymous" : boardName(user.name || row.name));
  });
  return names;
}

/** The rows that beat a record on that game's board. */
function betterThan(record: Score, game: Game) {
  if (game === "word-guess") {
    return {
      $or: [
        ...(record.won ? [] : [{ won: true }]),
        { won: record.won, attempts: { $lt: record.attempts } },
        { won: record.won, attempts: record.attempts, timeMs: { $lt: record.timeMs } },
      ],
    };
  }

  return {
    $or: [
      { timeMs: { $lt: record.timeMs } },
      { timeMs: record.timeMs, moves: { $lt: record.moves } },
    ],
  };
}

function noStore(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: { "cache-control": "no-store", ...(init?.headers ?? {}) },
  });
}

/**
 * The board for one game on one Eastern day. Names only: no email and no account
 * id leaves the server.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const game = url.searchParams.get("game") ?? "";
  if (!isGame(game)) {
    return noStore({ error: "Ask for a game on the board." }, { status: 400 });
  }

  const day = url.searchParams.get("day") || utcDateKey();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || utcTimestamp(day) === null) {
    return noStore({ error: "That day is not valid." }, { status: 400 });
  }

  const sort: Record<string, 1 | -1> =
    game === "word-guess" ? { won: -1, attempts: 1, timeMs: 1 } : { timeMs: 1, moves: 1 };

  try {
    await dbConnect();
    const session = await getCurrentUser();

    const [rows, players] = await Promise.all([
      DailyResult.find({ day, game })
        .sort(sort)
        .limit(20)
        .select("userId name won moves timeMs attempts")
        .lean(),
      DailyResult.countDocuments({ day, game }),
    ]);

    const names = await boardNames(rows.map((row) => ({ userId: row.userId, name: row.name })));

    const entries = rows.map((row, index) => ({
      rank: index + 1,
      /* Older rows hold a full name, so shorten every row on the way out. */
      name: names.get(row.userId) ?? boardName(row.name),
      won: Boolean(row.won),
      moves: row.moves ?? 0,
      timeMs: row.timeMs ?? 0,
      attempts: row.attempts ?? 0,
    }));

    let me: (typeof entries)[number] | null = null;
    if (session) {
      const mine = await DailyResult.findOne({ userId: session.id, day, game })
        .select("userId name won moves timeMs attempts")
        .lean();

      if (mine) {
        const record: Score = {
          won: Boolean(mine.won),
          attempts: mine.attempts ?? 0,
          timeMs: mine.timeMs ?? 0,
          moves: mine.moves ?? 0,
        };
        const ahead = await DailyResult.countDocuments({
          day,
          game,
          ...betterThan(record, game),
        });
        me = {
          rank: ahead + 1,
          name: (await boardNames([{ userId: session.id, name: mine.name }])).get(session.id) ??
            boardName(mine.name || session.name),
          won: record.won,
          moves: record.moves,
          timeMs: record.timeMs,
          attempts: record.attempts,
        };
      }
    }

    return noStore({ day, game, entries, me, players });
  } catch (cause) {
    console.error("[leaderboard] read failed", cause);
    return noStore({ error: "The board is not ready. Try again." }, { status: 500 });
  }
}
