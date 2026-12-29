import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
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

const MAX_URL = 500;
const EVENT_SET = new Set<string>(LICENSE_WEBHOOK_EVENTS);

type WebhookDocLike = LicenseWebhookDoc & { _id: unknown };
type Params = { params: Promise<{ id: string }> };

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

function cleanUrl(value: unknown): { ok: true; url: string } | { ok: false; message: string } {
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

function cleanEvents(value: unknown): { ok: true; events: string[] } | { ok: false; message: string } {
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

export async function PATCH(request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the webhook changes as JSON." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (Object.prototype.hasOwnProperty.call(body, "url")) {
      const url = cleanUrl(body.url);
      if (!url.ok) return NextResponse.json({ error: url.message }, { status: 400 });
      updates.url = url.url;
    }
    if (Object.prototype.hasOwnProperty.call(body, "events")) {
      const events = cleanEvents(body.events);
      if (!events.ok) return NextResponse.json({ error: events.message }, { status: 400 });
      updates.events = events.events;
    }
    if (Object.prototype.hasOwnProperty.call(body, "active")) {
      if (typeof body.active !== "boolean") {
        return NextResponse.json({ error: "active must be true or false." }, { status: 400 });
      }
      updates.active = body.active;
    }
    if (body.rotateSecret === true) {
      updates.secret = newWebhookSecret();
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Send at least one field to update." }, { status: 400 });
    }

    await dbConnect();
    const doc = await LicenseWebhook.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
    if (!doc) {
      return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
    }

    await logLicenseEvent({
      type: "webhook.updated",
      actor: admin.email || admin.id,
      message: `Webhook ${doc.url} updated`,
    });
    void dispatchLicenseWebhooks("webhook.updated", {
      webhookId: id,
      url: doc.url,
      events: doc.events,
      active: Boolean(doc.active),
    });

    return NextResponse.json({ webhook: webhookView(doc as unknown as WebhookDocLike) });
  } catch (error) {
    console.error("[admin/licensing/webhook PATCH]", error);
    return NextResponse.json({ error: "Could not update the webhook." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
  }

  try {
    await dbConnect();
    const deleted = await LicenseWebhook.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Webhook not found." }, { status: 404 });
    }

    await logLicenseEvent({
      type: "webhook.deleted",
      actor: admin.email || admin.id,
      message: `Webhook ${deleted.url} deleted`,
    });
    void dispatchLicenseWebhooks("webhook.deleted", {
      webhookId: id,
      url: deleted.url,
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[admin/licensing/webhook DELETE]", error);
    return NextResponse.json({ error: "Could not delete the webhook." }, { status: 500 });
  }
}
