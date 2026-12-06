import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { NumberBlocksBook } from "@/lib/models";
import { cleanName, notFound, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const doc = await NumberBlocksBook.findOne({ _id: id, userId: user.id }).lean();
    if (!doc) return notFound();

    return NextResponse.json({
      book: {
        id: String(doc._id),
        title: doc.title,
        book: doc.book,
        design: doc.design,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    console.error("[number-blocks/books GET one]", error);
    return NextResponse.json({ error: "Could not open that book." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    const body = await request.json();
    if (!payloadFits(body)) return tooLarge();

    const update: Record<string, unknown> = {};
    if (body.title !== undefined) update.title = cleanName(body.title, "My Number Blocks Book", 120);
    if (body.book && typeof body.book === "object") update.book = body.book;
    if (body.design && typeof body.design === "object") update.design = body.design;

    await dbConnect();
    const doc = await NumberBlocksBook.findOneAndUpdate({ _id: id, userId: user.id }, update, {
      new: true,
    }).lean();
    if (!doc) return notFound();

    return NextResponse.json({
      book: { id: String(doc._id), title: doc.title, updatedAt: doc.updatedAt },
    });
  } catch (error) {
    console.error("[number-blocks/books PUT]", error);
    return NextResponse.json({ error: "Could not update that book." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const result = await NumberBlocksBook.deleteOne({ _id: id, userId: user.id });
    if (result.deletedCount === 0) return notFound();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[number-blocks/books DELETE]", error);
    return NextResponse.json({ error: "Could not delete that book." }, { status: 500 });
  }
}
