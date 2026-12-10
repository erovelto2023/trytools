import { NextResponse } from "next/server";
import { AD_DURATIONS } from "@/lib/ad-constants";
import { isValidEmail, requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { AdSettings } from "@/lib/models";
import { AD_SETTINGS_KEY, getAdSettings, normalizeAdSettings } from "@/lib/ads";

function validOptionalUrl(value: string): boolean {
  return !value || /^https?:\/\/.+\..+/.test(value);
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return NextResponse.json({ settings: await getAdSettings() });
}

export async function PUT(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const rawLinks =
      body.checkoutLinks && typeof body.checkoutLinks === "object" && !Array.isArray(body.checkoutLinks)
        ? (body.checkoutLinks as Record<string, unknown>)
        : {};
    const checkoutLinks: Record<string, string> = {};

    for (const duration of AD_DURATIONS) {
      const key = String(duration);
      const value = typeof rawLinks[key] === "string" ? rawLinks[key].trim() : "";
      if (!validOptionalUrl(value)) {
        return NextResponse.json(
          { error: `The ${duration}-month checkout link must be a full http:// or https:// URL.` },
          { status: 400 }
        );
      }
      if (value) checkoutLinks[key] = value;
    }

    const fallbackCheckoutUrl = String(body.fallbackCheckoutUrl ?? "").trim();
    if (!validOptionalUrl(fallbackCheckoutUrl)) {
      return NextResponse.json(
        { error: "The fallback checkout link must be a full http:// or https:// URL." },
        { status: 400 }
      );
    }

    const contactEmail = String(body.contactEmail ?? "").trim().toLowerCase();
    if (contactEmail && !isValidEmail(contactEmail)) {
      return NextResponse.json({ error: "The contact email does not look right." }, { status: 400 });
    }

    await dbConnect();
    const doc = await AdSettings.findOneAndUpdate(
      { key: AD_SETTINGS_KEY },
      { $set: { checkoutLinks, fallbackCheckoutUrl, contactEmail } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    return NextResponse.json({ settings: normalizeAdSettings(doc) });
  } catch (error) {
    console.error("[admin/ads/settings PUT]", error);
    return NextResponse.json({ error: "Could not save the payment settings." }, { status: 500 });
  }
}