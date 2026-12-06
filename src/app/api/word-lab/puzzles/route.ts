import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { WordLabPuzzle } from "@/lib/models";
import { cleanName, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const tool = new URL(request.url).searchParams.get("tool")?.trim();
    await dbConnect();
    const docs = await WordLabPuzzle.find({ userId: user.id, ...(tool ? { tool } : {}) })
      .select("tool title updatedAt")
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();

    return NextResponse.json({
      puzzles: docs.map((doc) => ({
        id: String(doc._id),
        tool: doc.tool,
        title: doc.title,
        updatedAt: doc.updatedAt,
      })),
    });
  } catch (error) {
    console.error("[word-lab/puzzles GET]", error);
    return NextResponse.json({ error: "Could not load your saved puzzles." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    if (!payloadFits(body)) return tooLarge();

    const tool = typeof body.tool === "string" ? body.tool.trim().slice(0, 80) : "";
    if (!tool) {
      return NextResponse.json({ error: "Choose a puzzle type before saving." }, { status: 400 });
    }

    const spec = body.spec && typeof body.spec === "object" ? body.spec : null;
    if (!spec) {
      return NextResponse.json({ error: "Nothing to save — build a puzzle first." }, { status: 400 });
    }

    await dbConnect();
    const doc = await WordLabPuzzle.create({
      userId: user.id,
      tool,
      title: cleanName(body.title ?? (spec as { title?: string }).title, "Untitled puzzle", 120),
      spec,
      design: body.design && typeof body.design === "object" ? body.design : {},
    });

    return NextResponse.json(
      { puzzle: { id: String(doc._id), tool: doc.tool, title: doc.title, updatedAt: doc.updatedAt } },
      { status: 201 }
    );
  } catch (error) {
    console.error("[word-lab/puzzles POST]", error);
    return NextResponse.json({ error: "Could not save that puzzle." }, { status: 500 });
  }
}
