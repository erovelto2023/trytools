import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { removeComment, setCommentStatus } from "@/lib/comments";
import type { CommentStatus } from "@/lib/models";

const STATUSES: CommentStatus[] = ["pending", "approved", "rejected"];

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
  const status = STATUSES.includes(body?.status as CommentStatus)
    ? (body?.status as CommentStatus)
    : null;
  if (!status) {
    return NextResponse.json({ error: "Pick a valid status." }, { status: 400 });
  }

  try {
    const ok = await setCommentStatus(id, status);
    if (!ok) return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    return NextResponse.json({ ok: true, status });
  } catch (error) {
    console.error("[admin/comments PATCH]", error);
    return NextResponse.json({ error: "Could not update the comment." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  try {
    const ok = await removeComment(id);
    if (!ok) return NextResponse.json({ error: "Comment not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/comments DELETE]", error);
    return NextResponse.json({ error: "Could not delete the comment." }, { status: 500 });
  }
}
