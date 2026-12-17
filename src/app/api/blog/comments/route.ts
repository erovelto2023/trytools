import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPostBySlug } from "@/lib/blog";
import { addComment, listApprovedComments } from "@/lib/comments";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function tooMany(userId: string, now = Date.now()): boolean {
  const recent = (hits.get(userId) ?? []).filter((at) => now - at < WINDOW_MS);
  recent.push(now);
  hits.set(userId, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function GET(request: Request) {
  const slug = (new URL(request.url).searchParams.get("slug") ?? "").trim();
  if (!slug) {
    return NextResponse.json({ error: "Missing post." }, { status: 400 });
  }
  try {
    const comments = await listApprovedComments(slug);
    return NextResponse.json({ comments });
  } catch (error) {
    console.error("[blog/comments GET]", error);
    return NextResponse.json({ comments: [] });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to comment." }, { status: 401 });
  }

  if (tooMany(user.id)) {
    return NextResponse.json(
      { error: "Too many comments. Wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { postSlug?: unknown; body?: unknown }
    | null;
  const postSlug = typeof body?.postSlug === "string" ? body.postSlug.trim() : "";
  const text = typeof body?.body === "string" ? body.body.trim() : "";

  if (!postSlug) {
    return NextResponse.json({ error: "Missing post." }, { status: 400 });
  }
  if (text.length < 2) {
    return NextResponse.json({ error: "Write a comment first." }, { status: 400 });
  }
  if (text.length > 2000) {
    return NextResponse.json(
      { error: "Keep your comment under 2000 characters." },
      { status: 400 }
    );
  }

  try {
    const post = await getPostBySlug(postSlug);
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    await addComment({
      postSlug: post.slug,
      userId: user.id,
      name: user.name || "Reader",
      email: user.email,
      body: text,
    });

    return NextResponse.json({
      ok: true,
      message: "Your comment is waiting for approval.",
    });
  } catch (error) {
    console.error("[blog/comments POST]", error);
    return NextResponse.json(
      { error: "Could not save your comment. Please try again." },
      { status: 500 }
    );
  }
}
