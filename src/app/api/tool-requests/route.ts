import { NextResponse } from "next/server";
import { isValidEmail } from "@/lib/auth";
import { ToolRequest } from "@/lib/models";
import { dbConnect } from "@/lib/mongodb";
import { categories } from "@/lib/tools";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const CATEGORY_CHOICES = [...categories.map((category) => category.name), "Not sure"];

const globalCache = globalThis as unknown as { __trytoolsRequestHits?: Map<string, number[]> };
const hitsByIp = (globalCache.__trytoolsRequestHits ??= new Map<string, number[]>());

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

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "tool-requests",
    categories: CATEGORY_CHOICES,
  });
}

export async function POST(request: Request) {
  const ip = clientIp(request);

  if (rateLimited(ip)) {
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
    return NextResponse.json({ ok: true, spam: true });
  }

  const toolName = String(body.toolName ?? "").trim();
  const details = String(body.details ?? "").trim();
  const rawCategory = String(body.category ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();

  if (toolName.length < 3) {
    return NextResponse.json({ error: "Give the tool a name (at least 3 characters)." }, { status: 400 });
  }
  if (toolName.length > 120) {
    return NextResponse.json({ error: "That tool name is too long (120 characters max)." }, { status: 400 });
  }
  if (details.length < 10) {
    return NextResponse.json(
      { error: "Describe what the tool should do (at least 10 characters)." },
      { status: 400 }
    );
  }
  if (details.length > 2000) {
    return NextResponse.json({ error: "Please keep the description under 2000 characters." }, { status: 400 });
  }
  if (email && !isValidEmail(email)) {
    return NextResponse.json({ error: "That email address does not look right." }, { status: 400 });
  }

  const category = CATEGORY_CHOICES.includes(rawCategory) ? rawCategory : "Not sure";

  try {
    await dbConnect();
    const saved = await ToolRequest.create({
      toolName,
      category,
      details,
      email,
      ip,
      userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? "",
      status: "new",
    });

    return NextResponse.json({ ok: true, id: String(saved._id) }, { status: 201 });
  } catch (error) {
    console.error("[tool-requests] save", error);
    return NextResponse.json(
      { error: "We could not save your request right now. Please try again in a minute." },
      { status: 500 }
    );
  }
}
