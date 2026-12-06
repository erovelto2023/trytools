import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { NumberBlocksPuzzle } from "@/lib/models";
import { cleanName, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    const docs = await NumberBlocksPuzzle.find({ userId: user.id })
      .select("title updatedAt")
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();

    return NextResponse.json({
      puzzles: docs.map((doc) => ({
        id: String(doc._id),
        title: doc.title,
        updatedAt: doc.updatedAt,
      })),
    });
  } catch (error) {
    console.error("[number-blocks/puzzles GET]", error);
    return NextResponse.json({ error: "Could not load your saved puzzles." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    if (!payloadFits(body)) return tooLarge();

    const spec = body.spec && typeof body.spec === "object" ? body.spec : null;
    if (!spec) {
      return NextResponse.json({ error: "Nothing to save — build a puzzle first." }, { status: 400 });
    }

    await dbConnect();
    const doc = await NumberBlocksPuzzle.create({
      userId: user.id,
      title: cleanName(body.title ?? (spec as { title?: string }).title, "Untitled number blocks", 120),
      spec,
      design: body.design && typeof body.design === "object" ? body.design : {},
    });

    return NextResponse.json(
      { puzzle: { id: String(doc._id), title: doc.title, updatedAt: doc.updatedAt } },
      { status: 201 }
    );
  } catch (error) {
    console.error("[number-blocks/puzzles POST]", error);
    return NextResponse.json({ error: "Could not save that puzzle." }, { status: 500 });
  }
}
