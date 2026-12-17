import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Post } from "@/lib/models";
import { slugify } from "@/lib/markdown";
import { mergeToolSlugs } from "@/lib/blog-query";
import { getTool } from "@/lib/tools";
import {
  IMPORT_MAX_FILE_BYTES,
  parsePostFiles,
  type ImportedPostFile,
  type SkippedPostFile,
} from "@/lib/post-import";

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base) || `post-${Date.now()}`;
  let candidate = root;
  let counter = 2;
  while (await Post.exists({ slug: candidate })) {
    candidate = `${root}-${counter}`;
    counter += 1;
  }
  return candidate;
}

/** Creates draft (or live) blog posts from uploaded .txt and .md files. */
export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => null)) as
      | { files?: unknown; published?: unknown }
      | null;
    if (!body || !Array.isArray(body.files) || body.files.length === 0) {
      return NextResponse.json({ error: "Choose at least one text file." }, { status: 400 });
    }

    const files: ImportedPostFile[] = body.files.map((item) => {
      const row = (item ?? {}) as { name?: unknown; text?: unknown };
      return {
        name: typeof row.name === "string" ? row.name : "file.txt",
        text: typeof row.text === "string" ? row.text.slice(0, IMPORT_MAX_FILE_BYTES + 1) : "",
      };
    });

    const { posts, skipped } = parsePostFiles(files);
    if (posts.length === 0) {
      return NextResponse.json(
        { error: "No usable posts were found in these files.", created: [], skipped },
        { status: 400 }
      );
    }

    await dbConnect();
    const published = Boolean(body.published);
    const created: { id: string; slug: string; title: string }[] = [];
    const allSkipped: SkippedPostFile[] = [...skipped];

    for (const post of posts) {
      try {
        const slug = await uniqueSlug(post.slug);
        const doc = await Post.create({
          title: post.title,
          slug,
          excerpt: post.excerpt || post.content.replace(/\s+/g, " ").slice(0, 180),
          content: post.content,
          coverImage: "",
          author: post.author || admin.name || "TryTools Team",
          tags: post.tags,
          published,
          membersOnly: false,
          minPlan: "free",
          previewParagraphs: 2,
          scheduledAt: null,
          previewToken: randomBytes(16).toString("hex"),
          toolSlugs: mergeToolSlugs([], post.content)
            .filter((toolSlug) => Boolean(getTool(toolSlug)))
            .slice(0, 12),
          layout: "classic",
          engagements: [],
        });
        created.push({ id: String(doc._id), slug: doc.slug, title: doc.title });
      } catch (error) {
        console.error("[admin/posts/import]", error);
        allSkipped.push({ name: post.name, reason: "Could not save this post." });
      }
    }

    if (created.length === 0) {
      return NextResponse.json(
        { error: "Could not save the posts. Please try again.", created, skipped: allSkipped },
        { status: 500 }
      );
    }

    return NextResponse.json({ created, skipped: allSkipped }, { status: 201 });
  } catch (error) {
    console.error("[admin/posts/import POST]", error);
    return NextResponse.json({ error: "Could not import the files." }, { status: 500 });
  }
}
