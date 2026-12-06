import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { NumberBlocksPuzzle } from "@/lib/models";
import { cleanName, notFound, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const doc = await NumberBlocksPuzzle.findOne({ _id: id, userId: user.id }).lean();
    if (!doc) return notFound();

    return NextResponse.json({
      puzzle: {
        id: String(doc._id),
        title: doc.title,
        spec: doc.spec,
        design: doc.design,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    console.error("[number-blocks/puzzles GET one]", error);
    return NextResponse.json({ error: "Could not open that puzzle." }, { status: 500 });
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
    if (body.title !== undefined) update.title = cleanName(body.title, "Untitled number blocks", 120);
    if (body.spec && typeof body.spec === "object") update.spec = body.spec;
    if (body.design && typeof body.design === "object") update.design = body.design;

    await dbConnect();
    const doc = await NumberBlocksPuzzle.findOneAndUpdate({ _id: id, userId: user.id }, update, {
      new: true,
    }).lean();
    if (!doc) return notFound();

    return NextResponse.json({
      puzzle: { id: String(doc._id), title: doc.title, updatedAt: doc.updatedAt },
    });
  } catch (error) {
    console.error("[number-blocks/puzzles PUT]", error);
    return NextResponse.json({ error: "Could not update that puzzle." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const result = await NumberBlocksPuzzle.deleteOne({ _id: id, userId: user.id });
    if (result.deletedCount === 0) return notFound();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[number-blocks/puzzles DELETE]", error);
    return NextResponse.json({ error: "Could not delete that puzzle." }, { status: 500 });
  }
}
