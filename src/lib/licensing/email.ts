import { dbConnect } from "../mongodb.ts";
import { LicenseEmailLog, LicenseEmailTemplate } from "./models.ts";

export const LICENSE_EMAIL_TEMPLATES = [
  {
    key: "license_delivery",
    name: "License key delivery",
    subject: "Your {{appName}} license key",
    body:
      "Hi {{customerName}},\n\n" +
      "Here is your license key for {{appName}}:\n\n" +
      "{{licenseKey}}\n\n" +
      "Plan: {{plan}}\n" +
      "Expires: {{expiresAt}}\n" +
      "Product ID: {{productId}}\n\n" +
      "Manage your licenses and devices: {{manageUrl}}\n",
  },
  {
    key: "trial_started",
    name: "Trial started",
    subject: "Your {{appName}} trial has started",
    body:
      "Hi {{customerName}},\n\n" +
      "Your trial for {{appName}} is active until {{expiresAt}}.\n\n" +
      "Trial key: {{licenseKey}}\n" +
      "Plan: {{plan}}\n\n" +
      "Manage your licenses and devices: {{manageUrl}}\n",
  },
] as const;

export type LicenseEmailTemplateData = {
  key: string;
  name: string;
  subject: string;
  body: string;
  enabled: boolean;
};

export function licenseSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/+$/, "");
}

export function renderLicenseTemplate(template: string, vars: Record<string, string>): string {
  return String(template ?? "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? "");
}

export function sampleLicenseVars(origin = licenseSiteUrl()): Record<string, string> {
  return {
    appName: "My App",
    productId: "prd_demo123456",
    customerName: "Alex",
    customerEmail: "alex@example.com",
    licenseKey: "MYAPP-AAAA-BBBB-CCCC-DDDD",
    plan: "Standard",
    expiresAt: "Never",
    manageUrl: `${origin}/account/licenses`,
  };
}

/** Builds the template variables for one license. */
export function licenseEmailVars(input: {
  appName: string;
  productId?: string;
  customerName?: string;
  customerEmail?: string;
  licenseKey: string;
  plan?: string;
  expiresAt?: string | Date | null;
}): Record<string, string> {
  const expires = input.expiresAt ? new Date(input.expiresAt) : null;
  const expiresText =
    expires && !Number.isNaN(expires.getTime()) ? expires.toISOString().slice(0, 10) : "Never";
  return {
    appName: input.appName,
    productId: input.productId ?? "",
    customerName: input.customerName || "there",
    customerEmail: input.customerEmail ?? "",
    licenseKey: input.licenseKey,
    plan: input.plan || "Standard",
    expiresAt: expiresText,
    manageUrl: `${licenseSiteUrl()}/account/licenses`,
  };
}

/** Sends the delivery or trial email to the license customer when an email is set. */
export async function sendLicenseDeliveryEmail(
  app: { _id?: unknown; name: string; productId?: string | null },
  license: {
    id?: string;
    key: string;
    plan?: string;
    customerName?: string;
    customerEmail?: string;
    expiresAt?: string | null;
    isTrial?: boolean;
  }
): Promise<void> {
  const to = String(license.customerEmail ?? "").trim().toLowerCase();
  if (!to) return;
  await sendLicenseEmail({
    appId: app._id ? String(app._id) : "",
    licenseId: license.id ?? "",
    templateKey: license.isTrial ? "trial_started" : "license_delivery",
    to,
    vars: licenseEmailVars({
      appName: app.name,
      productId: app.productId ?? "",
      customerName: license.customerName,
      customerEmail: to,
      licenseKey: license.key,
      plan: license.plan,
      expiresAt: license.expiresAt,
    }),
  });
}

/** Reads one template, or returns the built-in default without writing it. */
export async function getLicenseEmailTemplate(key: string): Promise<LicenseEmailTemplateData | null> {
  try {
    await dbConnect();
    const doc = await LicenseEmailTemplate.findOne({ key }).lean();
    if (doc) {
      return {
        key: doc.key,
        name: doc.name,
        subject: doc.subject,
        body: doc.body,
        enabled: Boolean(doc.enabled),
      };
    }
  } catch (error) {
    console.error("[licensing/email template read]", error);
  }
  const fallback = LICENSE_EMAIL_TEMPLATES.find((item) => item.key === key);
  return fallback ? { ...fallback, enabled: true } : null;
}

/** Stores any missing default template, then returns all templates. */
export async function ensureLicenseEmailTemplates(): Promise<LicenseEmailTemplateData[]> {
  await dbConnect();
  for (const template of LICENSE_EMAIL_TEMPLATES) {
    await LicenseEmailTemplate.updateOne(
      { key: template.key },
      { $setOnInsert: { ...template, enabled: true } },
      { upsert: true }
    ).exec();
  }
  const keys = LICENSE_EMAIL_TEMPLATES.map((item) => item.key);
  const docs = await LicenseEmailTemplate.find({ key: { $in: keys } }).lean();
  const byKey = new Map(docs.map((doc) => [doc.key, doc]));
  return keys.map((key) => {
    const doc = byKey.get(key);
    const fallback = LICENSE_EMAIL_TEMPLATES.find((item) => item.key === key)!;
    return doc
      ? { key: doc.key, name: doc.name, subject: doc.subject, body: doc.body, enabled: Boolean(doc.enabled) }
      : { ...fallback, enabled: true };
  });
}

/** Renders and sends one licensing email. Logs every attempt. Never throws. */
export async function sendLicenseEmail(input: {
  appId?: string;
  licenseId?: string;
  templateKey: string;
  to: string;
  vars: Record<string, string>;
  skipDisabled?: boolean;
}): Promise<{ status: "sent" | "queued" | "failed"; error?: string }> {
  const to = String(input.to ?? "").trim().toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { status: "failed", error: "Invalid recipient" };
  }
  const template = await getLicenseEmailTemplate(input.templateKey);
  if (!template) return { status: "failed", error: "The email template does not exist." };
  if (!template.enabled && !input.skipDisabled) {
    return { status: "failed", error: "The email template is disabled." };
  }

  const subject = renderLicenseTemplate(template.subject, input.vars).slice(0, 200);
  const text = renderLicenseTemplate(template.body, input.vars).slice(0, 20000);
  let status: "sent" | "queued" | "failed" = "queued";
  let error = "";

  const key = process.env.RESEND_API_KEY?.trim();
  const from = (process.env.RESEND_FROM || "TryTools Licensing <onboarding@resend.dev>").trim();
  if (key) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text }),
      });
      if (response.ok) {
        status = "sent";
      } else {
        status = "failed";
        error = `Resend returned ${response.status}.`;
      }
    } catch (cause) {
      status = "failed";
      error = cause instanceof Error ? cause.message : "Could not send the email.";
    }
  }

  try {
    await dbConnect();
    await LicenseEmailLog.create({
      appId: String(input.appId ?? "").slice(0, 80),
      licenseId: String(input.licenseId ?? "").slice(0, 80),
      templateKey: input.templateKey,
      to,
      subject,
      text,
      status,
      error: error.slice(0, 300),
    });
  } catch (logError) {
    console.error("[licensing/email log]", logError);
  }
  return { status, ...(error ? { error } : {}) };
}
