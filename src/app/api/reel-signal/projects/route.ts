import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createProject, listProjects, ProjectError } from "@/lib/reel-signal/projects";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ projects: await listProjects(user.email) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as {
    title?: unknown;
    goal?: unknown;
  } | null;

  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 120) : "";
  const goal = typeof body?.goal === "string" ? body.goal.trim().slice(0, 500) : "";

  if (!title) return NextResponse.json({ error: "Give the project a name." }, { status: 400 });

  try {
    const project = await createProject(user.email, title, goal);
    return NextResponse.json({ project }, { status: 201 });
  } catch (cause) {
    if (cause instanceof ProjectError) {
      return NextResponse.json({ error: cause.message }, { status: cause.status });
    }
    return NextResponse.json({ error: "Could not create the project." }, { status: 500 });
  }
}
