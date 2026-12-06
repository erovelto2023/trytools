import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { WordSearchList } from "@/lib/models";
import { cleanName, cleanWords, notFound, unauthorized } from "@/lib/word-search/api";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    const body = await request.json();
    const words = cleanWords(body.words);
    if (words.length === 0) {
      return NextResponse.json({ error: "A word list needs at least one word." }, { status: 400 });
    }

    await dbConnect();
    const doc = await WordSearchList.findOneAndUpdate(
      { _id: id, userId: user.id },
      { name: cleanName(body.name, "Saved list"), words },
      { new: true }
    ).lean();

    if (!doc) return notFound();

    return NextResponse.json({
      list: { id: String(doc._id), name: doc.name, words: doc.words, updatedAt: doc.updatedAt },
    });
  } catch (error) {
    console.error("[word-search/lists PUT]", error);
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
    const result = await WordSearchList.deleteOne({ _id: id, userId: user.id });
    if (result.deletedCount === 0) return notFound();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[word-search/lists DELETE]", error);
    return NextResponse.json({ error: "Could not delete that list." }, { status: 500 });
  }
}
