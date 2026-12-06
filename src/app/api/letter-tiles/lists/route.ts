import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LetterTilesList } from "@/lib/models";
import { cleanName, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

function cleanPhrases(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const phrases: string[] = [];

  for (const raw of value.slice(0, 400)) {
    const phrase = String(raw ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 300);
    if (!phrase) continue;
    const key = phrase.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    phrases.push(phrase);
    if (phrases.length >= 100) break;
  }

  return phrases;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    const docs = await LetterTilesList.find({ userId: user.id }).sort({ updatedAt: -1 }).limit(200).lean();

    return NextResponse.json({
      lists: docs.map((doc) => ({
        id: String(doc._id),
        name: doc.name,
        phrases: Array.isArray(doc.phrases) ? doc.phrases : [],
        updatedAt: doc.updatedAt,
      })),
    });
  } catch (error) {
    console.error("[letter-tiles/lists GET]", error);
    return NextResponse.json({ error: "Could not load your phrase lists." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    const phrases = cleanPhrases(body.phrases);
    if (phrases.length === 0) {
      return NextResponse.json({ error: "Add at least one phrase before saving." }, { status: 400 });
    }
    if (!payloadFits(phrases)) return tooLarge();

    await dbConnect();
    const doc = await LetterTilesList.create({
      userId: user.id,
      name: cleanName(body.name, `Letter tiles list ${new Date().toLocaleDateString()}`),
      phrases,
    });

    return NextResponse.json(
      {
        list: {
          id: String(doc._id),
          name: doc.name,
          phrases: doc.phrases,
          updatedAt: doc.updatedAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[letter-tiles/lists POST]", error);
    return NextResponse.json({ error: "Could not save that phrase list." }, { status: 500 });
  }
}
