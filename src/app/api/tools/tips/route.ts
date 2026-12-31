import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getTool } from "@/lib/tools";
import { addComment, commentLimiter, listApprovedComments, toolTipKey } from "@/lib/comments";

const tooMany = commentLimiter();

export async function GET(request: Request) {
  const slug = (new URL(request.url).searchParams.get("slug") ?? "").trim();
  if (!slug) {
    return NextResponse.json({ error: "Missing tool." }, { status: 400 });
  }
  try {
    const comments = await listApprovedComments(toolTipKey(slug));
    return NextResponse.json({ comments });
  } catch (error) {
    console.error("[tools/tips GET]", error);
    return NextResponse.json({ comments: [] });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to share a tip." }, { status: 401 });
  }

  if (tooMany(user.id)) {
    return NextResponse.json(
      { error: "Too many tips. Wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { slug?: unknown; body?: unknown }
    | null;
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const text = typeof body?.body === "string" ? body.body.trim() : "";

  if (!slug) {
    return NextResponse.json({ error: "Missing tool." }, { status: 400 });
  }
  if (text.length < 2) {
    return NextResponse.json({ error: "Write a tip first." }, { status: 400 });
  }
  if (text.length > 2000) {
    return NextResponse.json({ error: "Keep your tip under 2000 characters." }, { status: 400 });
  }

  try {
    const tool = getTool(slug);
    if (!tool || tool.adminOnly) {
      return NextResponse.json({ error: "This tool is not open." }, { status: 404 });
    }

    await addComment({
      postSlug: toolTipKey(tool.slug),
      userId: user.id,
      name: user.name || "Reader",
      email: user.email,
      body: text,
    });

    return NextResponse.json({
      ok: true,
      message: "Your tip is waiting for approval.",
    });
  } catch (error) {
    console.error("[tools/tips POST]", error);
    return NextResponse.json(
      { error: "Could not save your tip. Please try again." },
      { status: 500 }
    );
  }
}
