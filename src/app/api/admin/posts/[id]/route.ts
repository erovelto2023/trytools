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
    if (typeof body.membersOnly === "boolean") update.membersOnly = body.membersOnly;
    if (body.minPlan !== undefined) update.minPlan = clampReaderPlan(body.minPlan);
    if (body.previewParagraphs !== undefined) {
      update.previewParagraphs = clampPreviewParagraphs(body.previewParagraphs);
    }
    if (body.scheduledAt !== undefined) update.scheduledAt = parseScheduledAt(body.scheduledAt);
    if (body.layout !== undefined) update.layout = clampPostLayout(body.layout);
    if (body.sponsor !== undefined) {
      update.sponsor = String(body.sponsor ?? "").trim().slice(0, 80);
    }
    if (body.videoUrl !== undefined) {
      update.videoUrl = String(body.videoUrl ?? "").trim().slice(0, 600);
    }
    if (body.engagements !== undefined) {
      update.engagements = sanitizeEngagements(body.engagements);
    }
    if (body.author !== undefined) {
      update.author = String(body.author ?? "").trim().slice(0, 80) || "TryTools Team";
    }
    if (body.authorBio !== undefined) {
      update.authorBio = String(body.authorBio ?? "").trim().slice(0, 400);
    }
    if (body.keyPoints !== undefined) update.keyPoints = sanitizeKeyPoints(body.keyPoints);
    if (body.faqs !== undefined) update.faqs = sanitizeFaqs(body.faqs);
    if (body.series !== undefined) {
      update.series = String(body.series ?? "").trim().slice(0, 120);
    }
    if (body.seriesOrder !== undefined) {
      update.seriesOrder = sanitizeSeriesOrder(body.seriesOrder);
    }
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

    await dbConnect();
    const existing = await Post.findById(id)
      .select("slug content previewToken toolSlugs connectedSlugs")
      .lean();
    if (!existing) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    if (body.toolSlugs !== undefined || typeof body.content === "string") {
      const selected =
        body.toolSlugs !== undefined
          ? Array.isArray(body.toolSlugs)
            ? body.toolSlugs.map(String)
            : []
          : existing.toolSlugs ?? [];
      const content = typeof body.content === "string" ? body.content : existing.content ?? "";
      update.toolSlugs = mergeToolSlugs(selected, content)
        .filter((slug) => Boolean(getTool(slug)))
        .slice(0, 12);
    }

    if (!existing.previewToken) {
      update.previewToken = randomBytes(16).toString("hex");
    }

    let nextSlug = existing.slug;
    if (typeof body.slug === "string" && body.slug.trim()) {
      const base = slugify(body.slug);
      let candidate = base;
      let counter = 2;
      while (await Post.exists({ slug: candidate, _id: { $ne: id } })) {
        candidate = `${base}-${counter}`;
        counter += 1;
      }
      update.slug = candidate;
      nextSlug = candidate;
    }

    const nextConnections =
      body.connectedSlugs !== undefined
        ? sanitizeConnectedSlugs(body.connectedSlugs, nextSlug)
        : undefined;
    if (nextConnections !== undefined) update.connectedSlugs = nextConnections;

    const doc = await Post.findByIdAndUpdate(id, update, { new: true }).lean();

    if (!doc) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    // Keep network links in both directions and follow a slug change.
    if (nextSlug !== existing.slug) {
      const refs = await Post.find({ connectedSlugs: existing.slug })
        .select("slug connectedSlugs")
        .lean();
      for (const ref of refs) {
        const list = (Array.isArray(ref.connectedSlugs) ? ref.connectedSlugs : []).map((item) =>
          item === existing.slug ? nextSlug : item
        );
        await Post.updateOne(
          { _id: ref._id },
          { $set: { connectedSlugs: sanitizeConnectedSlugs(list, ref.slug) } }
        );
      }
    }
    if (nextConnections !== undefined) {
      const previous = (Array.isArray(existing.connectedSlugs) ? existing.connectedSlugs : []).filter(
        (item) => item !== existing.slug && item !== nextSlug
      );
      const added = nextConnections.filter((item) => !previous.includes(item));
      const removed = previous.filter((item) => !nextConnections.includes(item));
      if (added.length > 0) {
        await Post.updateMany(
          { slug: { $in: added } },
          { $addToSet: { connectedSlugs: nextSlug } }
        );
      }
      if (removed.length > 0) {
        await Post.updateMany(
          { slug: { $in: removed } },
          { $pull: { connectedSlugs: nextSlug } }
        );
      }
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
    const removed = await Post.findByIdAndDelete(id).select("slug").lean();
    if (removed?.slug) {
      await Post.updateMany(
        { connectedSlugs: removed.slug },
        { $pull: { connectedSlugs: removed.slug } }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/posts DELETE]", error);
    return NextResponse.json({ error: "Could not delete the post." }, { status: 500 });
  }
}
