import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Post } from "@/lib/models";

/** Connects or disconnects two posts in the blog network. Links work both ways. */
export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as
    | { action?: unknown; slug?: unknown; targetSlug?: unknown }
    | null;
  const action = body?.action === "disconnect" ? "disconnect" : body?.action === "connect" ? "connect" : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const targetSlug =
    typeof body?.targetSlug === "string" ? body.targetSlug.trim().toLowerCase() : "";

  if (!action || !slug || !targetSlug) {
    return NextResponse.json({ error: "Pick two posts." }, { status: 400 });
  }
  if (slug === targetSlug) {
    return NextResponse.json({ error: "Pick two different posts." }, { status: 400 });
  }

  try {
    await dbConnect();
    const found = await Post.find({ slug: { $in: [slug, targetSlug] } }).select("slug").lean();
    if (found.length < 2) {
      return NextResponse.json({ error: "One of the posts was not found." }, { status: 404 });
    }

    const update =
      action === "connect"
        ? { $addToSet: { connectedSlugs: targetSlug } }
        : { $pull: { connectedSlugs: targetSlug } };
    const reverse =
      action === "connect"
        ? { $addToSet: { connectedSlugs: slug } }
        : { $pull: { connectedSlugs: slug } };

    await Promise.all([
      Post.updateOne({ slug }, update),
      Post.updateOne({ slug: targetSlug }, reverse),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/network POST]", error);
    return NextResponse.json({ error: "Could not save the connection." }, { status: 500 });
  }
}
