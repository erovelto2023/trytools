import { NextResponse } from "next/server";
import { isAdPlacement, parseDateInput } from "@/lib/ad-constants";
import { isValidEmail, requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Advertisement } from "@/lib/models";
import { serializeAdvertisement } from "@/lib/serialize";

function validUrl(value: string): boolean {
  return /^https?:\/\/.+\..+/.test(value);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    await dbConnect();
    const doc = await Advertisement.findById(id).exec();
    if (!doc) {
      return NextResponse.json({ error: "Ad not found." }, { status: 404 });
    }

    if (typeof body.name === "string") doc.name = body.name.trim().slice(0, 120);
    if (typeof body.title === "string") doc.title = body.title.trim().slice(0, 120);
    if (typeof body.description === "string") doc.description = body.description.slice(0, 300);
    if (typeof body.imageUrl === "string") {
      const imageUrl = body.imageUrl.trim();
      if (imageUrl && !validUrl(imageUrl)) {
        return NextResponse.json({ error: "The image URL must start with http:// or https://." }, { status: 400 });
      }
      doc.imageUrl = imageUrl;
    }
    if (typeof body.ctaText === "string") doc.ctaText = body.ctaText || "Learn more";
    if (isAdPlacement(body.placement)) doc.placement = body.placement;
    if (typeof body.active === "boolean") doc.active = body.active;
    if (typeof body.paid === "boolean") doc.paid = body.paid;
    if (body.priority !== undefined) doc.priority = Number(body.priority) || 0;
    if (typeof body.contactName === "string") doc.contactName = body.contactName.slice(0, 120);
    if (typeof body.notes === "string") doc.notes = body.notes.slice(0, 2000);
    if (typeof body.contactEmail === "string") {
      const contactEmail = body.contactEmail.trim().toLowerCase();
      if (contactEmail && !isValidEmail(contactEmail)) {
        return NextResponse.json({ error: "The contact email does not look right." }, { status: 400 });
      }
      doc.contactEmail = contactEmail;
    }
    if (typeof body.url === "string") {
      const url = body.url.trim();
      if (!validUrl(url)) {
        return NextResponse.json({ error: "Enter a full destination link starting with http:// or https://." }, { status: 400 });
      }
      doc.url = url;
    }

    const start = body.startDate !== undefined ? parseDateInput(String(body.startDate)) : doc.startDate;
    const end = body.endDate !== undefined ? parseDateInput(String(body.endDate)) : doc.endDate;
    if (!start || !end) {
      return NextResponse.json({ error: "Choose both a start date and an end date." }, { status: 400 });
    }
    if (end < start) {
      return NextResponse.json({ error: "The end date must be on or after the start date." }, { status: 400 });
    }
    doc.startDate = start;
    doc.endDate = end;

    if (body.durationMonths !== undefined) doc.durationMonths = Number(body.durationMonths) || 1;

    await doc.save();
    return NextResponse.json({ ad: serializeAdvertisement(doc) });
  } catch (error) {
    console.error("[admin/ads PATCH]", error);
    return NextResponse.json({ error: "Could not update the ad." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    await Advertisement.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/ads DELETE]", error);
    return NextResponse.json({ error: "Could not delete the ad." }, { status: 500 });
  }
}