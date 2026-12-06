import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LetterTilesList } from "@/lib/models";
import { cleanName, notFound, unauthorized } from "@/lib/word-search/api";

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

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const doc = await LetterTilesList.findOne({ _id: id, userId: user.id }).lean();
    if (!doc) return notFound();

    return NextResponse.json({
      list: {
        id: String(doc._id),
        name: doc.name,
        phrases: Array.isArray(doc.phrases) ? doc.phrases : [],
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    console.error("[letter-tiles/lists GET one]", error);
    return NextResponse.json({ error: "Could not open that list." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    const body = await request.json();
    const phrases = cleanPhrases(body.phrases);
    if (phrases.length === 0) {
      return NextResponse.json({ error: "A phrase list needs at least one entry." }, { status: 400 });
    }

    await dbConnect();
    const doc = await LetterTilesList.findOneAndUpdate(
      { _id: id, userId: user.id },
      { name: cleanName(body.name, "Saved list"), phrases },
      { new: true }
    ).lean();

    if (!doc) return notFound();

    return NextResponse.json({
      list: {
        id: String(doc._id),
        name: doc.name,
        phrases: Array.isArray(doc.phrases) ? doc.phrases : [],
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    console.error("[letter-tiles/lists PUT]", error);
    return NextResponse.json({ error: "Could not update that list." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const result = await LetterTilesList.deleteOne({ _id: id, userId: user.id });
    if (result.deletedCount === 0) return notFound();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[letter-tiles/lists DELETE]", error);
    return NextResponse.json({ error: "Could not delete that list." }, { status: 500 });
  }
}
