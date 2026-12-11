import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  deleteProject,
  getProject,
  updateProject,
} from "@/lib/reel-signal/projects";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const project = await getProject(user.email, id);
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  return NextResponse.json({ project });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as {
    title?: unknown;
    goal?: unknown;
    notes?: unknown;
  } | null;

  const patch: { title?: string; goal?: string; notes?: string } = {};
  if (body?.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
    if (!title) return NextResponse.json({ error: "The name cannot be empty." }, { status: 400 });
    patch.title = title;
  }
  if (body?.goal !== undefined) {
    patch.goal = typeof body.goal === "string" ? body.goal.trim().slice(0, 500) : "";
  }
  if (body?.notes !== undefined) {
    patch.notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) : "";
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to change." }, { status: 400 });
  }

  const project = await updateProject(user.email, id, patch);
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  return NextResponse.json({ project });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const removed = await deleteProject(user.email, id);
  if (!removed) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  return NextResponse.json({ deleted: true });
}
