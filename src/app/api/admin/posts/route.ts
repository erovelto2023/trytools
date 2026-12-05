import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Post } from "@/lib/models";
import { slugify } from "@/lib/markdown";
import { serializePost } from "@/lib/serialize";

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || `post-${Date.now()}`;
  let candidate = root;
  let counter = 2;

  while (
    await Post.exists({ slug: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })
  ) {
    candidate = `${root}-${counter}`;
    counter += 1;
  }

  return candidate;
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const docs = await Post.find().sort({ updatedAt: -1 }).lean();
    return NextResponse.json({ posts: docs.map(serializePost) });
  } catch (error) {
    console.error("[admin/posts GET]", error);
    return NextResponse.json({ error: "Could not load posts." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();

    if (title.length < 3) {
      return NextResponse.json({ error: "Give the post a title." }, { status: 400 });
    }

    await dbConnect();
    const slug = await uniqueSlug(String(body.slug || title));
    const content = String(body.content ?? "");

    const doc = await Post.create({
      title,
      slug,
      excerpt:
        String(body.excerpt ?? "").slice(0, 320) ||
        content.replace(/[#*`>\-\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 180),
      content,
      coverImage: String(body.coverImage ?? ""),
      author: admin.name || "TryTools Team",
      tags: Array.isArray(body.tags)
        ? body.tags.map(String).slice(0, 8)
        : String(body.tags ?? "")
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean)
            .slice(0, 8),
      published: Boolean(body.published),
      affiliateId: body.affiliateId || null,
    });

    return NextResponse.json({ post: serializePost(doc) }, { status: 201 });
  } catch (error) {
    console.error("[admin/posts POST]", error);
    return NextResponse.json({ error: "Could not save the post." }, { status: 500 });
  }
}
