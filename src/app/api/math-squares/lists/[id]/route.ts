import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { MathSquareSet } from "@/lib/models";
import { cleanName, notFound, unauthorized } from "@/lib/word-search/api";

type SetBody = { name?: unknown; min?: unknown; max?: unknown };

function cleanRange(body: SetBody): { min: number; max: number } | null {
  const min = Number(body.min);
  const max = Number(body.max);
  if (!Number.isInteger(min) || !Number.isInteger(max)) return null;
  if (min < 1 || min > 99 || max < 1 || max > 99) return null;
  if (min > max) return null;
  return { min, max };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const doc = await MathSquareSet.findOne({ _id: id, userId: user.id }).lean();
    if (!doc) return notFound();

    return NextResponse.json({
      set: {
        id: String(doc._id),
        name: doc.name,
        min: doc.min,
        max: doc.max,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    console.error("[math-squares/lists GET one]", error);
    return NextResponse.json({ error: "Could not open that number set." }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    const body = (await request.json()) as SetBody;
    const range = cleanRange(body);
    if (!range) {
      return NextResponse.json(
        { error: "Pick whole numbers between 1 and 99, with the lowest first." },
        { status: 400 }
      );
    }

    await dbConnect();
    const doc = await MathSquareSet.findOneAndUpdate(
      { _id: id, userId: user.id },
      { name: cleanName(body.name, "Saved number set"), min: range.min, max: range.max },
      { new: true }
    ).lean();

    if (!doc) return notFound();

    return NextResponse.json({
      set: {
        id: String(doc._id),
        name: doc.name,
        min: doc.min,
        max: doc.max,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    console.error("[math-squares/lists PUT]", error);
    return NextResponse.json({ error: "Could not update that number set." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;
  if (!isValidObjectId(id)) return notFound();

  try {
    await dbConnect();
    const result = await MathSquareSet.deleteOne({ _id: id, userId: user.id });
    if (result.deletedCount === 0) return notFound();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[math-squares/lists DELETE]", error);
    return NextResponse.json({ error: "Could not delete that number set." }, { status: 500 });
  }
}
