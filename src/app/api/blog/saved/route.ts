import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPostBySlug } from "@/lib/blog";
import { getSavedPostSlugs, setPostSaved } from "@/lib/blog-saved";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to save posts." }, { status: 401 });
  }

  try {
    const slugs = await getSavedPostSlugs(user.id);
    return NextResponse.json({ slugs });
  } catch (error) {
    console.error("[blog/saved GET]", error);
    return NextResponse.json({ error: "Could not load your saved posts." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to save posts." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | { slug?: unknown; saved?: unknown }
    | null;
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  if (!slug) {
    return NextResponse.json({ error: "Missing post." }, { status: 400 });
  }

  try {
    const post = await getPostBySlug(slug);
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const slugs = await setPostSaved(user.id, post.slug, Boolean(body?.saved));
    return NextResponse.json({ slugs });
  } catch (error) {
    console.error("[blog/saved POST]", error);
    return NextResponse.json({ error: "Could not save the post. Please try again." }, { status: 500 });
  }
}
