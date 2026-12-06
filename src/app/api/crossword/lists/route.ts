import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { CrosswordList } from "@/lib/models";
import { cleanName, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

type Entry = { answer: string; clue: string };

function cleanEntries(value: unknown, limit = 120): Entry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const raw of value.slice(0, limit * 2)) {
    const source = (raw ?? {}) as { answer?: unknown; clue?: unknown };
    const answer = String(source.answer ?? "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 20);
    if (answer.length < 2 || seen.has(answer)) continue;
    seen.add(answer);
    entries.push({ answer, clue: String(source.clue ?? "").trim().slice(0, 220) });
    if (entries.length >= limit) break;
  }
  return entries;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    const docs = await CrosswordList.find({ userId: user.id })
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();

    return NextResponse.json({
      lists: docs.map((doc) => ({
        id: String(doc._id),
        name: doc.name,
        words: doc.words ?? [],
        updatedAt: doc.updatedAt,
      })),
    });
  } catch (error) {
    console.error("[crossword/lists GET]", error);
    return NextResponse.json({ error: "Could not load your word lists." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    const words = cleanEntries(body.words);
    if (words.length === 0) {
      return NextResponse.json({ error: "Add at least one clue before saving." }, { status: 400 });
    }
    if (!payloadFits(words)) return tooLarge();

    await dbConnect();
    const doc = await CrosswordList.create({
      userId: user.id,
      name: cleanName(body.name, `Clue list ${new Date().toLocaleDateString()}`),
      words,
    });

    return NextResponse.json(
      {
        list: {
          id: String(doc._id),
          name: doc.name,
          words: doc.words,
          updatedAt: doc.updatedAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[crossword/lists POST]", error);
    return NextResponse.json({ error: "Could not save that clue list." }, { status: 500 });
  }
}
