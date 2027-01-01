import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { bulkCreateGlossaryTerms, deleteGlossaryTerms } from "@/lib/glossary";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const body = (await request.json()) as { action?: string; ids?: string[]; terms?: Record<string, unknown>[] };

    if (body.action === "delete") {
      const ids = Array.isArray(body.ids) ? body.ids : [];
      if (ids.length === 0) {
        return NextResponse.json({ error: "No terms were selected." }, { status: 400 });
      }
      const result = await deleteGlossaryTerms(ids);
      return NextResponse.json({ removed: result.removed });
    }

    if (body.action === "import") {
      const terms = Array.isArray(body.terms) ? body.terms : [];
      const result = await bulkCreateGlossaryTerms(terms);
      if ("error" in result) {
        return NextResponse.json(
          { error: result.error, skipped: result.skipped ?? [] },
          { status: 400 }
        );
      }
      return NextResponse.json({ count: result.count, skipped: result.skipped });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("[admin/glossary/bulk]", error);
    return NextResponse.json({ error: "Bulk action failed." }, { status: 500 });
  }
}
