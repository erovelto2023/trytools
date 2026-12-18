import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { boardName } from "@/lib/board-name";
import { dbConnect } from "@/lib/mongodb";
import { FluxballScore, User } from "@/lib/models";
import { utcDateKey, utcTimestamp } from "@/lib/word-guess/date";

export const dynamic = "force-dynamic";

const MODES = ["daily", "endless"] as const;
type BoardMode = (typeof MODES)[number];

function isMode(value: string): value is BoardMode {
  return (MODES as readonly string[]).includes(value);
}

function noStore(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: { "cache-control": "no-store", ...(init?.headers ?? {}) },
  });
}

const hits = new Map<string, { count: number; reset: number }>();
function limited(key: string): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 12;
}

async function displayNames(rows: { userId: string; name: string }[]): Promise<Map<string, string>> {
  const ids = rows.map((r) => r.userId).filter((id) => /^[a-f0-9]{24}$/.test(id));
  const users = ids.length
    ? await User.find({ _id: { $in: ids } }).select("name anonymousBoards").lean()
    : [];
  const byId = new Map(users.map((u) => [String(u._id), u.anonymousBoards ? "Anonymous" : boardName(u.name || "")]));
  const names = new Map<string, string>();
  for (const row of rows) names.set(row.userId, byId.get(row.userId) ?? boardName(row.name || "Player"));
  return names;
}

/** Top 20 scores for the Daily board (today by default) or the all-time Endless board. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") ?? "";
  if (!isMode(mode)) return noStore({ error: "Ask for the daily or endless board." }, { status: 400 });

  const day = mode === "daily" ? url.searchParams.get("day") || utcDateKey() : "all";
  if (mode === "daily" && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || utcTimestamp(day) === null)) {
    return noStore({ error: "That day is not valid." }, { status: 400 });
  }

  try {
    await dbConnect();
    const session = await getCurrentUser();
    const [rows, players] = await Promise.all([
      FluxballScore.find({ mode, day }).sort({ score: -1, round: -1, createdAt: 1 }).limit(20).lean(),
      FluxballScore.countDocuments({ mode, day }),
    ]);
    const names = await displayNames(rows.map((r) => ({ userId: r.userId, name: r.name })));
    const entries = rows.map((row, index) => ({
      rank: index + 1,
      name: names.get(row.userId) ?? boardName(row.name || "Player"),
      score: row.score ?? 0,
      round: row.round ?? 1,
    }));

    let me: { rank: number; score: number; round: number } | null = null;
    if (session) {
      const mine = await FluxballScore.findOne({ userId: session.id, mode, day }).lean();
      if (mine) {
        const ahead = await FluxballScore.countDocuments({
          mode,
          day,
          $or: [
            { score: { $gt: mine.score } },
            { score: mine.score, round: { $gt: mine.round ?? 1 } },
          ],
        });
        me = { rank: ahead + 1, score: mine.score, round: mine.round ?? 1 };
      }
    }

    return noStore({ mode, day, signedIn: Boolean(session), entries, me, players });
  } catch (cause) {
    console.error("[fluxball/scores GET]", cause);
    return noStore({ error: "The board is not ready. Try again." }, { status: 500 });
  }
}

/** Posts a finished Daily or Endless score. Keeps each player's best score per board. */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) return noStore({ error: "Sign in to post scores online." }, { status: 401 });
  if (limited(session.id)) return noStore({ error: "Too many scores. Wait a minute." }, { status: 429 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return noStore({ error: "Send a score." }, { status: 400 });

  const mode = typeof body.mode === "string" ? body.mode : "";
  if (!isMode(mode)) return noStore({ error: "Only Daily and Endless scores go on the board." }, { status: 400 });

  const score = Math.floor(Number(body.score));
  const round = Math.floor(Number(body.round ?? 1));
  const tableId = typeof body.tableId === "string" ? body.tableId.slice(0, 30) : "";
  if (!Number.isFinite(score) || score < 0 || score > 200_000_000) {
    return noStore({ error: "That score is not valid." }, { status: 400 });
  }
  if (!Number.isFinite(round) || round < 1 || round > 10_000) {
    return noStore({ error: "That round is not valid." }, { status: 400 });
  }

  const day = mode === "daily" ? utcDateKey() : "all";
  try {
    await dbConnect();
    const account = await User.findById(session.id).select("name anonymousBoards").lean();
    const name = account?.anonymousBoards ? "Anonymous" : boardName(account?.name || session.name);
    const existing = await FluxballScore.findOne({ userId: session.id, mode, day }).lean();
    const better =
      !existing ||
      score > existing.score ||
      (score === existing.score && round > (existing.round ?? 1));

    if (better) {
      await FluxballScore.updateOne(
        { userId: session.id, mode, day },
        { $set: { name, score, round, tableId }, $setOnInsert: { userId: session.id, mode, day } },
        { upsert: true }
      );
    }

    return noStore({
      ok: true,
      improved: better,
      best: better
        ? { score, round }
        : { score: existing?.score ?? score, round: existing?.round ?? round },
    });
  } catch (cause) {
    console.error("[fluxball/scores POST]", cause);
    return noStore({ error: "Could not save the score. Try again." }, { status: 500 });
  }
}
