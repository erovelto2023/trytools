import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  deleteNeonBoard,
  getAdminNeonLibrary,
  saveNeonBoard,
  saveNeonSetting,
} from "@/lib/neonshift/boards";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const library = await getAdminNeonLibrary();
    return NextResponse.json(library);
  } catch (error) {
    console.error("[admin/neonshift GET]", error);
    return NextResponse.json({ error: "Could not load the Neon Shift boards." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const body = (await request.json().catch(() => ({}))) as {
      type?: unknown;
      background?: unknown;
      board?: unknown;
      originalSlug?: unknown;
    };

    if (body.type === "settings") {
      const background = await saveNeonSetting(body.background);
      return NextResponse.json({ background });
    }

    const result = await saveNeonBoard(body.board, {
      originalSlug: typeof body.originalSlug === "string" ? body.originalSlug : null,
    });
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error, check: result.check ?? null },
        { status: 400 }
      );
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("[admin/neonshift POST]", error);
    return NextResponse.json({ error: "Could not save the Neon Shift board." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  try {
    const slug = new URL(request.url).searchParams.get("slug") ?? "";
    const deleted = await deleteNeonBoard(slug);
    if (!deleted) return NextResponse.json({ error: "Board not found." }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[admin/neonshift DELETE]", error);
    return NextResponse.json({ error: "Could not delete the board." }, { status: 500 });
  }
}
