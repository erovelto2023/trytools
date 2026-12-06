import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { MathSquareSet } from "@/lib/models";
import { cleanName, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

type SetBody = { name?: unknown; min?: unknown; max?: unknown };

function cleanRange(body: SetBody): { min: number; max: number } | null {
  const min = Number(body.min);
  const max = Number(body.max);
  if (!Number.isInteger(min) || !Number.isInteger(max)) return null;
  if (min < 1 || min > 99 || max < 1 || max > 99) return null;
  if (min > max) return null;
  return { min, max };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    const docs = await MathSquareSet.find({ userId: user.id })
      .select("name min max updatedAt")
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();

    return NextResponse.json({
      sets: docs.map((doc) => ({
        id: String(doc._id),
        name: doc.name,
        min: doc.min,
        max: doc.max,
        updatedAt: doc.updatedAt,
      })),
    });
  } catch (error) {
    console.error("[math-squares/lists GET]", error);
    return NextResponse.json({ error: "Could not load your number sets." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const body = (await request.json()) as SetBody;
    const range = cleanRange(body);
    if (!range) {
      return NextResponse.json(
        { error: "Pick whole numbers between 1 and 99, with the lowest first." },
        { status: 400 }
      );
    }
    if (!payloadFits(body)) return tooLarge();

    await dbConnect();
    const doc = await MathSquareSet.create({
      userId: user.id,
      name: cleanName(body.name, "Untitled number set"),
      min: range.min,
      max: range.max,
    });

    return NextResponse.json(
      {
        set: {
          id: String(doc._id),
          name: doc.name,
          min: doc.min,
          max: doc.max,
          updatedAt: doc.updatedAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[math-squares/lists POST]", error);
    return NextResponse.json({ error: "Could not save that number set." }, { status: 500 });
  }
}
