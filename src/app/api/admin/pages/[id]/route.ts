import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LandingPage } from "@/lib/models";
import { sanitizePage, slugProblem } from "@/lib/pages";
import { serializePage } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    const doc = await LandingPage.findById(id).lean();
    if (!doc) return NextResponse.json({ error: "Page not found." }, { status: 404 });
    return NextResponse.json({ page: serializePage(doc) });
  } catch (error) {
    console.error("[admin/pages GET id]", error);
    return NextResponse.json({ error: "Could not load the page." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    await dbConnect();

    const doc = await LandingPage.findById(id).exec();
    if (!doc) return NextResponse.json({ error: "Page not found." }, { status: 404 });

    const existing = serializePage(doc);
    const page = sanitizePage({ ...existing, ...body });

    if (!page.title.trim()) page.title = page.slug || "Untitled page";

    if (page.slug !== doc.slug) {
      const problem = slugProblem(page.slug);
      if (problem) return NextResponse.json({ error: problem }, { status: 400 });

      const taken = await LandingPage.exists({ slug: page.slug, _id: { $ne: doc._id } });
      if (taken) {
        return NextResponse.json(
          { error: `Another page already uses /${page.slug}.` },
          { status: 400 }
        );
      }
    }

    doc.title = page.title;
    doc.slug = page.slug;
    doc.status = page.status;
    doc.mode = page.mode;
    doc.blocks = page.blocks;
    doc.html = page.html;
    doc.headCode = page.headCode;
    doc.bodyCode = page.bodyCode;
    doc.metaTitle = page.metaTitle;
    doc.metaDescription = page.metaDescription;
    doc.ogImage = page.ogImage;
    doc.theme = page.theme;
    doc.accent = page.accent;
    doc.noindex = page.noindex;

    await doc.save();
    return NextResponse.json({ page: serializePage(doc) });
  } catch (error) {
    const duplicate = (error as { code?: number })?.code === 11000;
    console.error("[admin/pages PATCH]", error);
    return NextResponse.json(
      { error: duplicate ? "That slug is already used by another page." : "Could not save the page." },
      { status: duplicate ? 400 : 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    await LandingPage.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/pages DELETE]", error);
    return NextResponse.json({ error: "Could not delete the page." }, { status: 500 });
  }
}
