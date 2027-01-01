import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Affiliate } from "@/lib/models";
import { serializeAffiliate } from "@/lib/serialize";
import { legacyAffiliatePages, sanitizeAffiliatePages } from "@/lib/affiliate-pages";
import { uniqueAffiliateSlug } from "@/lib/affiliates";

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const docs = await Affiliate.find().sort({ priority: -1, createdAt: -1 }).lean();
    return NextResponse.json({ affiliates: docs.map(serializeAffiliate) });
  } catch (error) {
    console.error("[admin/affiliates GET]", error);
    return NextResponse.json({ error: "Could not load affiliates." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const url = String(body.url ?? "").trim();

    if (name.length < 2) {
      return NextResponse.json({ error: "Give the affiliate a name." }, { status: 400 });
    }
    if (!/^https?:\/\/.+\..+/.test(url)) {
      return NextResponse.json({ error: "Enter a full link starting with http:// or https://." }, { status: 400 });
    }

    await dbConnect();
    const placement = ["floating", "inline", "both"].includes(body.placement) ? body.placement : "both";
    const pages = Array.isArray(body.pages)
      ? sanitizeAffiliatePages(body.pages)
      : legacyAffiliatePages(placement);
    const slug = await uniqueAffiliateSlug(name);
    const doc = await Affiliate.create({
      name,
      url,
      slug,
      description: String(body.description ?? "").slice(0, 300),
      imageUrl: String(body.imageUrl ?? ""),
      bannerImageUrl: String(body.bannerImageUrl ?? "").trim().slice(0, 600),
      ctaText: String(body.ctaText ?? "Learn more") || "Learn more",
      placement,
      pages,
      active: body.active !== false,
      priority: Number(body.priority) || 0,
    });

    return NextResponse.json({ affiliate: serializeAffiliate(doc) }, { status: 201 });
  } catch (error) {
    console.error("[admin/affiliates POST]", error);
    return NextResponse.json({ error: "Could not save the affiliate." }, { status: 500 });
  }
}
