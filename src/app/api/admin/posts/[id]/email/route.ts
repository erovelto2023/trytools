import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Post } from "@/lib/models";
import { listSubscribers } from "@/lib/subscribers";
import { sendNewPostEmail } from "@/lib/blog-email";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    const post = await Post.findById(id).lean();
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const scheduledLater =
      post.scheduledAt && new Date(post.scheduledAt).getTime() > Date.now();
    if (!post.published || scheduledLater) {
      return NextResponse.json({ error: "Publish the post first." }, { status: 400 });
    }

    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");
    const rows = await listSubscribers(5000);
    const subscribers = rows
      .filter((row) => row.status === "subscribed" && row.token)
      .map((row) => ({
        email: row.email,
        unsubscribeUrl: `${siteUrl}/blog/unsubscribe?token=${encodeURIComponent(row.token)}`,
      }));

    const result = await sendNewPostEmail(
      {
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt ?? "",
        coverImage: post.coverImage ?? "",
      },
      subscribers
    );

    if (!result.ok) {
      return NextResponse.json({ error: result.error ?? "Could not send the email." }, { status: 502 });
    }

    const emailedAt = new Date();
    await Post.findByIdAndUpdate(id, { $set: { lastEmailedAt: emailedAt } });

    return NextResponse.json({ ok: true, sent: result.sent, emailedAt: emailedAt.toISOString() });
  } catch (error) {
    console.error("[admin/posts email POST]", error);
    return NextResponse.json({ error: "Could not send the email." }, { status: 500 });
  }
}
