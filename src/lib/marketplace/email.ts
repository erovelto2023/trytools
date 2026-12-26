import { dbConnect } from "@/lib/mongodb";
import { MarketplaceEmailLog } from "./models";

/**
 * Marketplace email delivery.
 * Uses Resend when RESEND_API_KEY is set. Without a key, each message is
 * stored in the email log with status "queued" so nothing is silently lost.
 */

export type EmailKind =
  | "receipt"
  | "payment_failed"
  | "refund"
  | "download"
  | "product_announcement"
  | "coupon"
  | "support"
  | "abandoned_cart"
  | "admin_note"
  | "sale_alert";

export type EmailInput = { kind: EmailKind; to: string; subject: string; text: string; orderId?: string };

export function emailProviderConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
}

export async function sendMarketplaceEmail(input: EmailInput): Promise<{ status: "sent" | "queued" | "failed"; error?: string }> {
  const to = String(input.to ?? "").trim().toLowerCase().slice(0, 254);
  const subject = String(input.subject ?? "").slice(0, 240);
  const text = String(input.text ?? "").slice(0, 20_000);
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { status: "failed", error: "Invalid recipient" };

  await dbConnect();
  const key = process.env.RESEND_API_KEY?.trim();
  const from = (process.env.RESEND_FROM || "TryTools Marketplace <onboarding@resend.dev>").trim();
  if (!key) {
    await MarketplaceEmailLog.create({ kind: input.kind, to, subject, text, status: "queued", orderId: input.orderId ?? "" });
    return { status: "queued" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      await MarketplaceEmailLog.create({ kind: input.kind, to, subject, text, status: "failed", error: detail || `HTTP ${res.status}`, orderId: input.orderId ?? "" });
      return { status: "failed", error: detail || `HTTP ${res.status}` };
    }
    await MarketplaceEmailLog.create({ kind: input.kind, to, subject, text, status: "sent", orderId: input.orderId ?? "" });
    return { status: "sent" };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "Network error";
    await MarketplaceEmailLog.create({ kind: input.kind, to, subject, text, status: "failed", error: message, orderId: input.orderId ?? "" });
    return { status: "failed", error: message };
  }
}

export async function listEmailLogs(limit = 40): Promise<{ id: string; kind: string; to: string; subject: string; status: string; error: string; orderId: string; createdAt: string }[]> {
  await dbConnect();
  const rows = await MarketplaceEmailLog.find({}).sort({ createdAt: -1 }).limit(limit).lean();
  return rows.map((row) => ({
    id: String(row._id),
    kind: String(row.kind ?? ""),
    to: String(row.to ?? ""),
    subject: String(row.subject ?? ""),
    status: String(row.status ?? ""),
    error: String(row.error ?? ""),
    orderId: String(row.orderId ?? ""),
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : "",
  }));
}
