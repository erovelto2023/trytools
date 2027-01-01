import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Affiliate } from "@/lib/models";
import { serializeAffiliate } from "@/lib/serialize";
import { legacyAffiliatePages, sanitizeAffiliatePages } from "@/lib/affiliate-pages";
import { uniqueAffiliateSlug } from "@/lib/affiliates";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const update: Record<string, unknown> = {};

    if (typeof body.name === "string") {
      update.name = body.name.trim().slice(0, 120);
      update.slug = await uniqueAffiliateSlug(String(update.name), id);
    }
    if (typeof body.url === "string") {
      const url = body.url.trim();
      if (!/^https?:\/\/.+\..+/.test(url)) {
        return NextResponse.json({ error: "Enter a full link starting with http:// or https://." }, { status: 400 });
      }
      update.url = url;
    }
    if (typeof body.description === "string") update.description = body.description.slice(0, 300);
    if (typeof body.imageUrl === "string") update.imageUrl = body.imageUrl;
    if (typeof body.bannerImageUrl === "string") {
      update.bannerImageUrl = body.bannerImageUrl.trim().slice(0, 600);
    }
    if (typeof body.ctaText === "string") update.ctaText = body.ctaText || "Learn more";
    if (["floating", "inline", "both"].includes(body.placement)) update.placement = body.placement;
    if (Array.isArray(body.pages)) {
      update.pages = sanitizeAffiliatePages(body.pages);
    } else if (["floating", "inline", "both"].includes(body.placement)) {
      update.pages = legacyAffiliatePages(body.placement);
    }
    if (typeof body.active === "boolean") update.active = body.active;
    if (body.priority !== undefined) update.priority = Number(body.priority) || 0;

    await dbConnect();
    const doc = await Affiliate.findByIdAndUpdate(id, update, { new: true }).lean();

    if (!doc) {
      return NextResponse.json({ error: "Affiliate not found." }, { status: 404 });
    }

    return NextResponse.json({ affiliate: serializeAffiliate(doc) });
  } catch (error) {
    console.error("[admin/affiliates PATCH]", error);
    return NextResponse.json({ error: "Could not update the affiliate." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    await Affiliate.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/affiliates DELETE]", error);
    return NextResponse.json({ error: "Could not delete the affiliate." }, { status: 500 });
  }
}
