import { NextResponse } from "next/server";
import { isAdPlacement, parseDateInput } from "@/lib/ad-constants";
import { requireAdmin, isValidEmail } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Advertisement } from "@/lib/models";
import { serializeAdvertisement } from "@/lib/serialize";

export const dynamic = "force-dynamic";

function validUrl(value: string): boolean {
  return /^https?:\/\/.+\..+/.test(value);
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const docs = await Advertisement.find().sort({ startDate: -1, createdAt: -1 }).lean();
    return NextResponse.json({ ads: docs.map(serializeAdvertisement) });
  } catch (error) {
    console.error("[admin/ads GET]", error);
    return NextResponse.json({ error: "Could not load ads." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const title = String(body.title ?? "").trim();
    const url = String(body.url ?? "").trim();
    const start = parseDateInput(String(body.startDate ?? ""));
    const end = parseDateInput(String(body.endDate ?? ""));

    if (name.length < 2) {
      return NextResponse.json({ error: "Give the advertiser a name." }, { status: 400 });
    }
    if (title.length < 3) {
      return NextResponse.json({ error: "Give the ad a headline." }, { status: 400 });
    }
    if (!validUrl(url)) {
      return NextResponse.json({ error: "Enter a full destination link starting with http:// or https://." }, { status: 400 });
    }
    if (!start || !end) {
      return NextResponse.json({ error: "Choose both a start date and an end date." }, { status: 400 });
    }
    if (end < start) {
      return NextResponse.json({ error: "The end date must be on or after the start date." }, { status: 400 });
    }

    const contactEmail = String(body.contactEmail ?? "").trim().toLowerCase();
    if (contactEmail && !isValidEmail(contactEmail)) {
      return NextResponse.json({ error: "The contact email does not look right." }, { status: 400 });
    }

    const imageUrl = String(body.imageUrl ?? "").trim();
    if (imageUrl && !validUrl(imageUrl)) {
      return NextResponse.json({ error: "The image URL must start with http:// or https://." }, { status: 400 });
    }

    await dbConnect();
    const doc = await Advertisement.create({
      name,
      title,
      url,
      description: String(body.description ?? "").slice(0, 300),
      imageUrl,
      ctaText: String(body.ctaText ?? "Learn more") || "Learn more",
      placement: isAdPlacement(body.placement) ? body.placement : "both",
      active: body.active !== false,
      paid: body.paid !== false,
      priority: Number(body.priority) || 0,
      startDate: start,
      endDate: end,
      durationMonths: Number(body.durationMonths) || 1,
      contactName: String(body.contactName ?? "").slice(0, 120),
      contactEmail,
      notes: String(body.notes ?? "").slice(0, 2000),
      source: "admin",
      clicks: 0,
    });

    return NextResponse.json({ ad: serializeAdvertisement(doc) }, { status: 201 });
  } catch (error) {
    console.error("[admin/ads POST]", error);
    return NextResponse.json({ error: "Could not save the ad." }, { status: 500 });
  }
}