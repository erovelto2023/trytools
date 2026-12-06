import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { WordSearchList } from "@/lib/models";
import { cleanName, cleanWords, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    const docs = await WordSearchList.find({ userId: user.id })
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();

    return NextResponse.json({
      lists: docs.map((doc) => ({
        id: String(doc._id),
        name: doc.name,
        words: doc.words ?? [],
        updatedAt: doc.updatedAt,
      })),
    });
  } catch (error) {
    console.error("[word-search/lists GET]", error);
    return NextResponse.json({ error: "Could not load your word lists." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    const words = cleanWords(body.words);
    if (words.length === 0) {
      return NextResponse.json({ error: "Add at least one word before saving." }, { status: 400 });
    }
    if (!payloadFits(words)) return tooLarge();

    await dbConnect();
    const doc = await WordSearchList.create({
      userId: user.id,
      name: cleanName(body.name, `Word list ${new Date().toLocaleDateString()}`),
      words,
    });

    return NextResponse.json(
      {
        list: {
          id: String(doc._id),
          name: doc.name,
          words: doc.words,
          updatedAt: doc.updatedAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[word-search/lists POST]", error);
    return NextResponse.json({ error: "Could not save that word list." }, { status: 500 });
  }
}
