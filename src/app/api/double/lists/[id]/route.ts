import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { DoubleList } from "@/lib/models";
import { cleanName, notFound, unauthorized } from "@/lib/word-search/api";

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

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const doc = await DoubleList.findOne({ _id: id, userId: user.id }).lean();
    if (!doc) return notFound();

    return NextResponse.json({
      list: { id: String(doc._id), name: doc.name, words: doc.words, updatedAt: doc.updatedAt },
    });
  } catch (error) {
    console.error("[double/lists GET one]", error);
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
    const words = cleanEntries(body.words);
    if (words.length === 0) {
      return NextResponse.json({ error: "A word list needs at least one entry." }, { status: 400 });
    }

    await dbConnect();
    const doc = await DoubleList.findOneAndUpdate(
      { _id: id, userId: user.id },
      { name: cleanName(body.name, "Saved list"), words },
      { new: true }
    ).lean();

    if (!doc) return notFound();

    return NextResponse.json({
      list: { id: String(doc._id), name: doc.name, words: doc.words, updatedAt: doc.updatedAt },
    });
  } catch (error) {
    console.error("[double/lists PUT]", error);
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
    const result = await DoubleList.deleteOne({ _id: id, userId: user.id });
    if (result.deletedCount === 0) return notFound();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[double/lists DELETE]", error);
    return NextResponse.json({ error: "Could not delete that list." }, { status: 500 });
  }
}
