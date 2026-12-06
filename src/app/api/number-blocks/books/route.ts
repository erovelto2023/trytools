import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { NumberBlocksBook } from "@/lib/models";
import { cleanName, payloadFits, tooLarge, unauthorized } from "@/lib/word-search/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    await dbConnect();
    const docs = await NumberBlocksBook.find({ userId: user.id })
      .select("title book updatedAt")
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    return NextResponse.json({
      books: docs.map((doc) => {
        const book = (doc.book ?? {}) as { pages?: unknown };
        return {
          id: String(doc._id),
          title: doc.title,
          pages: Array.isArray(book.pages) ? book.pages.length : 0,
          updatedAt: doc.updatedAt,
        };
      }),
    });
  } catch (error) {
    console.error("[number-blocks/books GET]", error);
    return NextResponse.json({ error: "Could not load your books." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const body = await request.json();
    if (!payloadFits(body)) return tooLarge();

    const book = body.book && typeof body.book === "object" ? body.book : null;
    const pages = book && Array.isArray((book as { pages?: unknown }).pages) ? (book as { pages: unknown[] }).pages : null;
    if (!book || !pages) {
      return NextResponse.json({ error: "Add some pages before saving a book." }, { status: 400 });
    }

    await dbConnect();
    const doc = await NumberBlocksBook.create({
      userId: user.id,
      title: cleanName(body.title ?? (book as { title?: string }).title, "My Number Blocks Book", 120),
      book,
      design: body.design && typeof body.design === "object" ? body.design : {},
    });

    return NextResponse.json(
      { book: { id: String(doc._id), title: doc.title, updatedAt: doc.updatedAt } },
      { status: 201 }
    );
  } catch (error) {
    console.error("[number-blocks/books POST]", error);
    return NextResponse.json({ error: "Could not save that book." }, { status: 500 });
  }
}
