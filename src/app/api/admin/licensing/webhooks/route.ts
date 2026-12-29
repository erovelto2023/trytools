import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseWebhook, type LicenseWebhookDoc } from "@/lib/licensing/models";
import {
  LICENSE_WEBHOOK_EVENTS,
  dispatchLicenseWebhooks,
  newWebhookSecret,
} from "@/lib/licensing/webhooks";
import { logLicenseEvent } from "@/lib/licensing/events";
import { isoRequired, readJsonBody } from "@/lib/licensing/server";
import type { LicenseWebhookView } from "@/lib/licensing/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_WEBHOOKS = 20;
const MAX_URL = 500;
const EVENT_SET = new Set<string>(LICENSE_WEBHOOK_EVENTS);

type WebhookDocLike = LicenseWebhookDoc & { _id: unknown };

function webhookView(doc: WebhookDocLike): LicenseWebhookView {
  return {
    id: String(doc._id),
    url: String(doc.url ?? ""),
    events: Array.isArray(doc.events) ? doc.events.map(String) : [],
    secret: String(doc.secret ?? ""),
    active: Boolean(doc.active),
    lastStatus: Number(doc.lastStatus) || 0,
    lastAttemptAt: doc.lastAttemptAt ? isoRequired(doc.lastAttemptAt) : null,
    createdAt: isoRequired(doc.createdAt),
  };
}

function cleanWebhookUrl(value: unknown): { ok: true; url: string } | { ok: false; message: string } {
  if (typeof value !== "string") return { ok: false, message: "Enter a webhook URL." };
  const url = value.trim();
  if (!url) return { ok: false, message: "Enter a webhook URL." };
  if (url.length > MAX_URL) return { ok: false, message: "The webhook URL is too long." };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, message: "The webhook URL must start with http:// or https://." };
    }
  } catch {
    return { ok: false, message: "Enter a valid webhook URL." };
  }
  return { ok: true, url };
}

function cleanWebhookEvents(
  value: unknown
): { ok: true; events: string[] } | { ok: false; message: string } {
  if (value === undefined || value === null) return { ok: true, events: [] };
  if (!Array.isArray(value)) {
    return { ok: false, message: "Send events as a list of event names." };
  }
  const events: string[] = [];
  for (const item of value) {
    const event = typeof item === "string" ? item.trim() : "";
    if (!EVENT_SET.has(event)) {
      return { ok: false, message: `Unknown webhook event: ${String(item).slice(0, 40)}.` };
    }
    if (!events.includes(event)) events.push(event);
  }
  return { ok: true, events };
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const docs = (await LicenseWebhook.find().sort({ createdAt: -1 }).lean()) as unknown as WebhookDocLike[];
    return NextResponse.json({ webhooks: docs.map(webhookView) });
  } catch (error) {
    console.error("[admin/licensing/webhooks GET]", error);
    return NextResponse.json({ error: "Could not load webhooks." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the webhook details as JSON." }, { status: 400 });
    }

    const url = cleanWebhookUrl(body.url);
    if (!url.ok) return NextResponse.json({ error: url.message }, { status: 400 });
    const events = cleanWebhookEvents(body.events);
    if (!events.ok) return NextResponse.json({ error: events.message }, { status: 400 });
    if (body.active !== undefined && typeof body.active !== "boolean") {
      return NextResponse.json({ error: "active must be true or false." }, { status: 400 });
    }

    await dbConnect();
    const count = await LicenseWebhook.countDocuments();
    if (count >= MAX_WEBHOOKS) {
      return NextResponse.json(
        { error: `You reached the limit of ${MAX_WEBHOOKS} webhooks.` },
        { status: 400 }
      );
    }

    const doc = await LicenseWebhook.create({
      url: url.url,
      events: events.events,
      active: body.active === undefined ? true : body.active,
      secret: newWebhookSecret(),
    });

    await logLicenseEvent({
      type: "webhook.created",
      actor: admin.email || admin.id,
      message: `Webhook added for ${url.url}`,
    });
    void dispatchLicenseWebhooks("webhook.created", {
      webhookId: String(doc._id),
      url: doc.url,
      events: doc.events,
      active: Boolean(doc.active),
    });

    return NextResponse.json(
      { webhook: webhookView(doc as unknown as WebhookDocLike) },
      { status: 201 }
    );
  } catch (error) {
    console.error("[admin/licensing/webhooks POST]", error);
    return NextResponse.json({ error: "Could not create the webhook." }, { status: 500 });
  }
}
