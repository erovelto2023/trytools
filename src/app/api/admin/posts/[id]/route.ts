import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Post } from "@/lib/models";
import { slugify } from "@/lib/markdown";
import { serializePost } from "@/lib/serialize";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const update: Record<string, unknown> = {};

    if (typeof body.title === "string") update.title = body.title.trim().slice(0, 160);
    if (typeof body.excerpt === "string") update.excerpt = body.excerpt.slice(0, 320);
    if (typeof body.content === "string") update.content = body.content;
    if (typeof body.coverImage === "string") update.coverImage = body.coverImage;
    if (typeof body.published === "boolean") update.published = body.published;
    if (body.affiliateId !== undefined) update.affiliateId = body.affiliateId || null;

    if (typeof body.tags !== "undefined") {
      update.tags = Array.isArray(body.tags)
        ? body.tags.map(String).slice(0, 8)
        : String(body.tags)
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean)
            .slice(0, 8);
    }

    if (typeof body.slug === "string" && body.slug.trim()) {
      const base = slugify(body.slug);
      let candidate = base;
      let counter = 2;
      while (await Post.exists({ slug: candidate, _id: { $ne: id } })) {
        candidate = `${base}-${counter}`;
        counter += 1;
      }
      update.slug = candidate;
    }

    await dbConnect();
    const doc = await Post.findByIdAndUpdate(id, update, { new: true }).lean();

    if (!doc) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    return NextResponse.json({ post: serializePost(doc) });
  } catch (error) {
    console.error("[admin/posts PATCH]", error);
    return NextResponse.json({ error: "Could not update the post." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    await Post.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/posts DELETE]", error);
    return NextResponse.json({ error: "Could not delete the post." }, { status: 500 });
  }
}
