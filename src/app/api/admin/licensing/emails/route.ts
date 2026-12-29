import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseEmailLog, LicenseEmailTemplate } from "@/lib/licensing/models";
import {
  LICENSE_EMAIL_TEMPLATES,
  ensureLicenseEmailTemplates,
  type LicenseEmailTemplateData,
} from "@/lib/licensing/email";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import { isoRequired, readJsonBody } from "@/lib/licensing/server";
import type { LicenseEmailLogView, LicenseEmailTemplateView } from "@/lib/licensing/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TEMPLATE_KEYS = LICENSE_EMAIL_TEMPLATES.map((item) => item.key);

function templateView(
  data: LicenseEmailTemplateData,
  updatedAt: Date | string | null | undefined
): LicenseEmailTemplateView {
  return {
    key: data.key,
    name: data.name,
    subject: data.subject,
    body: data.body,
    enabled: Boolean(data.enabled),
    updatedAt: updatedAt ? isoRequired(updatedAt) : new Date(0).toISOString(),
  };
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const templates = await ensureLicenseEmailTemplates();
    const docs = await LicenseEmailTemplate.find({ key: { $in: TEMPLATE_KEYS } })
      .select("key updatedAt")
      .lean();
    const updatedByKey = new Map(
      docs.map((doc) => [String(doc.key), doc.updatedAt as Date | undefined])
    );
    const logs = await LicenseEmailLog.find().sort({ createdAt: -1 }).limit(50).lean();

    return NextResponse.json({
      templates: templates.map((template) =>
        templateView(template, updatedByKey.get(template.key))
      ),
      logs: logs.map(
        (log): LicenseEmailLogView => ({
          id: String(log._id),
          templateKey: String(log.templateKey ?? ""),
          to: String(log.to ?? ""),
          subject: String(log.subject ?? ""),
          status:
            log.status === "sent" || log.status === "failed" || log.status === "queued"
              ? log.status
              : "queued",
          error: String(log.error ?? ""),
          createdAt: isoRequired(log.createdAt),
        })
      ),
    });
  } catch (error) {
    console.error("[admin/licensing/emails GET]", error);
    return NextResponse.json({ error: "Could not load email templates." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the template changes as JSON." }, { status: 400 });
    }

    const key = typeof body.key === "string" ? body.key.trim() : "";
    const fallback = LICENSE_EMAIL_TEMPLATES.find((item) => item.key === key);
    if (!fallback) {
      return NextResponse.json({ error: "The email template does not exist." }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    if (Object.prototype.hasOwnProperty.call(body, "subject")) {
      const subject = typeof body.subject === "string" ? body.subject.trim() : "";
      if (!subject) return NextResponse.json({ error: "Enter an email subject." }, { status: 400 });
      if (subject.length > 200) {
        return NextResponse.json({ error: "The subject can be up to 200 characters." }, { status: 400 });
      }
      updates.subject = subject;
    }
    if (Object.prototype.hasOwnProperty.call(body, "body")) {
      const text = typeof body.body === "string" ? body.body.trim() : "";
      if (!text) return NextResponse.json({ error: "Enter the email body." }, { status: 400 });
      if (text.length > 5000) {
        return NextResponse.json({ error: "The body can be up to 5000 characters." }, { status: 400 });
      }
      updates.body = text;
    }
    if (Object.prototype.hasOwnProperty.call(body, "enabled")) {
      if (typeof body.enabled !== "boolean") {
        return NextResponse.json({ error: "enabled must be true or false." }, { status: 400 });
      }
      updates.enabled = body.enabled;
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Send at least one field to update." }, { status: 400 });
    }

    await dbConnect();
    await ensureLicenseEmailTemplates();
    const doc = await LicenseEmailTemplate.findOneAndUpdate(
      { key },
      { $set: { ...updates, key, name: fallback.name } },
      { new: true }
    ).lean();
    if (!doc) {
      return NextResponse.json({ error: "Could not save the email template." }, { status: 500 });
    }

    await logLicenseEvent({
      type: "email_template.updated",
      actor: admin.email || admin.id,
      message: `Email template “${fallback.name}” updated`,
    });
    void dispatchLicenseWebhooks("email_template.updated", {
      key: doc.key,
      name: doc.name,
      subject: doc.subject,
      enabled: Boolean(doc.enabled),
    });

    return NextResponse.json({
      template: templateView(
        {
          key: doc.key,
          name: doc.name,
          subject: doc.subject,
          body: doc.body,
          enabled: Boolean(doc.enabled),
        },
        doc.updatedAt
      ),
    });
  } catch (error) {
    console.error("[admin/licensing/emails PATCH]", error);
    return NextResponse.json({ error: "Could not update the email template." }, { status: 500 });
  }
}
