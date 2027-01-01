import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { deleteGlossaryTerm, updateGlossaryTerm } from "@/lib/glossary";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: Context) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const result = await updateGlossaryTerm({ ...body, id: decodeURIComponent(id) });
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ term: result.term });
  } catch (error) {
    console.error("[admin/glossary PATCH]", error);
    return NextResponse.json({ error: "Could not save the term." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    const result = await deleteGlossaryTerm(decodeURIComponent(id));
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/glossary DELETE]", error);
    return NextResponse.json({ error: "Could not delete the term." }, { status: 500 });
  }
}
