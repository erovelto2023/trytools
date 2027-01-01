import { NextResponse } from "next/server";
import { listPublishedTerms } from "@/lib/glossary";

export const dynamic = "force-dynamic";

/* Public flashcard list for study mode: term, slug, short meaning and category. */
export async function GET() {
  try {
    const terms = await listPublishedTerms();
    return NextResponse.json(
      terms.map((term) => ({
        term: term.term,
        slug: term.slug,
        description: term.shortDefinition || `${(term.definition || "").slice(0, 150)}...`,
        category: term.category,
        contentLevel: term.contentLevel,
      }))
    );
  } catch (error) {
    console.error("[api/glossary/all]", error);
    return NextResponse.json({ error: "Could not load glossary terms." }, { status: 500 });
  }
}
