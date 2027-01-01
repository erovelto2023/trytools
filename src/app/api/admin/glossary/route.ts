import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  createGlossaryTerm,
  getGlossarySearchGaps,
  listAllGlossaryTerms,
} from "@/lib/glossary";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const [terms, gaps] = await Promise.all([listAllGlossaryTerms(), getGlossarySearchGaps()]);
    return NextResponse.json({ terms, gaps });
  } catch (error) {
    console.error("[admin/glossary GET]", error);
    return NextResponse.json({ error: "Could not load glossary terms." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const body = await request.json();
    const result = await createGlossaryTerm(body as Record<string, unknown>);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ term: result.term }, { status: 201 });
  } catch (error) {
    console.error("[admin/glossary POST]", error);
    return NextResponse.json({ error: "Could not create the term." }, { status: 500 });
  }
}
