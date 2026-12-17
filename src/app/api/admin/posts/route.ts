import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Post } from "@/lib/models";
import { slugify } from "@/lib/markdown";
import { serializePost } from "@/lib/serialize";
import { clampPreviewParagraphs } from "@/lib/blog-preview";
import {
  clampPostLayout,
  clampReaderPlan,
  mergeToolSlugs,
  parseScheduledAt,
  sanitizeConnectedSlugs,
  sanitizeFaqs,
  sanitizeKeyPoints,
  sanitizeSeriesOrder,
} from "@/lib/blog-query";
import { getTool } from "@/lib/tools";
import { sanitizeEngagements } from "@/lib/engagement";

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
    const selectedTools = Array.isArray(body.toolSlugs) ? body.toolSlugs.map(String) : [];
    const toolSlugs = mergeToolSlugs(selectedTools, content)
      .filter((slug) => Boolean(getTool(slug)))
      .slice(0, 12);
    const connectedSlugs = sanitizeConnectedSlugs(body.connectedSlugs, slug);

    const doc = await Post.create({
      title,
      slug,
      excerpt:
        String(body.excerpt ?? "").slice(0, 320) ||
        content.replace(/[#*`>\-\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 180),
      content,
      coverImage: String(body.coverImage ?? ""),
      author: String(body.author ?? "").trim().slice(0, 80) || admin.name || "TryTools Team",
      authorBio: String(body.authorBio ?? "").trim().slice(0, 400),
      tags: Array.isArray(body.tags)
        ? body.tags.map(String).slice(0, 8)
        : String(body.tags ?? "")
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean)
            .slice(0, 8),
      published: Boolean(body.published),
      membersOnly: Boolean(body.membersOnly),
      minPlan: clampReaderPlan(body.minPlan),
      previewParagraphs: clampPreviewParagraphs(body.previewParagraphs),
      scheduledAt: parseScheduledAt(body.scheduledAt),
      previewToken: randomBytes(16).toString("hex"),
      toolSlugs,
      layout: clampPostLayout(body.layout),
      sponsor: String(body.sponsor ?? "").trim().slice(0, 80),
      videoUrl: String(body.videoUrl ?? "").trim().slice(0, 600),
      engagements: sanitizeEngagements(body.engagements),
      keyPoints: sanitizeKeyPoints(body.keyPoints),
      faqs: sanitizeFaqs(body.faqs),
      series: String(body.series ?? "").trim().slice(0, 120),
      seriesOrder: sanitizeSeriesOrder(body.seriesOrder),
      connectedSlugs,
      affiliateId: body.affiliateId || null,
    });

    if (connectedSlugs.length > 0) {
      await Post.updateMany(
        { slug: { $in: connectedSlugs } },
        { $addToSet: { connectedSlugs: slug } }
      );
    }

    return NextResponse.json({ post: serializePost(doc) }, { status: 201 });
  } catch (error) {
    console.error("[admin/posts POST]", error);
    return NextResponse.json({ error: "Could not save the post." }, { status: 500 });
  }
}
