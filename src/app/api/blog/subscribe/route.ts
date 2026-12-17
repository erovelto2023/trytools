import { NextResponse } from "next/server";
import { normalizeEmail, addSubscriber } from "@/lib/subscribers";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 8;
const hits = new Map<string, number[]>();

function tooMany(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

/** Sends a new subscriber to the email tool chosen in BLOG_EMAIL_WEBHOOK_URL, when set. */
async function sendToWebhook(
  email: string,
  source: string,
  unsubscribeUrl: string
): Promise<void> {
  const url = process.env.BLOG_EMAIL_WEBHOOK_URL?.trim();
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, source, list: "trytools-blog", unsubscribeUrl }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // The email is already on the list here, so a slow webhook does not fail the sign-up.
  }
}

export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (tooMany(ip)) {
    return NextResponse.json(
      { error: "Too many tries. Wait a few minutes and try again." },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { email?: unknown; source?: unknown; website?: unknown }
    | null;

  // A hidden field only bots fill in. Pretend it worked.
  if (body && typeof body.website === "string" && body.website.trim()) {
    return NextResponse.json({ ok: true, message: "You are on the list." });
  }

  const email = normalizeEmail(typeof body?.email === "string" ? body.email : "");
  const source =
    typeof body?.source === "string" && body.source.trim() ? body.source.trim().slice(0, 60) : "blog";

  try {
    const result = await addSubscriber(email, source);
    if (!result.ok) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
    const unsubscribeUrl = result.token
      ? `${siteUrl}/blog/unsubscribe?token=${encodeURIComponent(result.token)}`
      : "";
    if (!result.existing) await sendToWebhook(email, source, unsubscribeUrl);
    return NextResponse.json({
      ok: true,
      message: result.existing
        ? "You are already on the list."
        : "You are on the list. Look out for new posts in your inbox.",
    });
  } catch (error) {
    console.error("[blog/subscribe]", error);
    return NextResponse.json(
      { error: "Could not save your email. Try again soon." },
      { status: 500 }
    );
  }
}
