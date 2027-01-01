import { NextResponse } from "next/server";
import { adEndDate, isAdDuration, isAdPlacement, parseDateInput, startOfEasternDay } from "@/lib/ad-constants";
import { isValidEmail } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { Advertisement } from "@/lib/models";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;

const globalCache = globalThis as unknown as { __trytoolsAdRequestHits?: Map<string, number[]> };
const hitsByIp = (globalCache.__trytoolsAdRequestHits ??= new Map<string, number[]>());

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hitsByIp.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  recent.push(now);
  hitsByIp.set(ip, recent);

  if (hitsByIp.size > 500) {
    for (const [key, times] of hitsByIp) {
      if (!times.some((at) => now - at < WINDOW_MS)) hitsByIp.delete(key);
    }
  }

  return recent.length > MAX_PER_WINDOW;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function validUrl(value: string): boolean {
  return /^https?:\/\/.+\..+/.test(value);
}

export async function POST(request: Request) {
  if (rateLimited(clientIp(request))) {
    return NextResponse.json(
      { error: "You have sent several requests already. Please try again later." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Hidden honeypot field: real people never fill it in.
  if (String(body.website ?? "").trim()) {
    return NextResponse.json({ ok: true, spam: true }, { status: 201 });
  }

  const name = String(body.name ?? "").trim();
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const url = String(body.url ?? "").trim();
  const imageUrl = String(body.imageUrl ?? "").trim();
  const ctaText = String(body.ctaText ?? "Learn more").trim() || "Learn more";
  const contactName = String(body.contactName ?? "").trim();
  const contactEmail = String(body.contactEmail ?? "").trim().toLowerCase();
  const placement = body.placement;
  const duration = Number(body.durationMonths);
  const start = parseDateInput(String(body.startDate ?? ""));

  if (name.length < 2 || name.length > 120) {
    return NextResponse.json({ error: "Enter the company or brand name." }, { status: 400 });
  }
  if (title.length < 3 || title.length > 120) {
    return NextResponse.json({ error: "Give your ad a headline (3–120 characters)." }, { status: 400 });
  }
  if (description.length < 10 || description.length > 300) {
    return NextResponse.json({ error: "Describe the ad in 10–300 characters." }, { status: 400 });
  }
  if (!validUrl(url)) {
    return NextResponse.json({ error: "Enter a full destination link starting with http:// or https://." }, { status: 400 });
  }
  if (imageUrl && !validUrl(imageUrl)) {
    return NextResponse.json({ error: "The image URL must start with http:// or https://." }, { status: 400 });
  }
  if (contactName.length < 2 || contactName.length > 120) {
    return NextResponse.json({ error: "Enter the contact person's name." }, { status: 400 });
  }
  if (!isValidEmail(contactEmail)) {
    return NextResponse.json({ error: "Enter a valid contact email address." }, { status: 400 });
  }
  if (!isAdDuration(duration)) {
    return NextResponse.json({ error: "Choose a valid advertising run length." }, { status: 400 });
  }
  if (!start || start < startOfEasternDay()) {
    return NextResponse.json({ error: "Choose a start date today or later." }, { status: 400 });
  }

  const end = adEndDate(start, duration);
  if (!end) {
    return NextResponse.json({ error: "Could not calculate the end date." }, { status: 400 });
  }

  try {
    await dbConnect();
    const saved = await Advertisement.create({
      name,
      title,
      url,
      description,
      imageUrl,
      ctaText: ctaText.slice(0, 40),
      placement: isAdPlacement(placement) ? placement : "both",
      active: false,
      paid: false,
      priority: 0,
      startDate: start,
      endDate: end,
      durationMonths: duration,
      contactName,
      contactEmail,
      notes: "",
      source: "request",
      clicks: 0,
    });

    return NextResponse.json({ ok: true, id: String(saved._id) }, { status: 201 });
  } catch (error) {
    console.error("[advertise POST]", error);
    return NextResponse.json(
      { error: "We could not save your ad request right now. Please try again in a minute." },
      { status: 500 }
    );
  }
}