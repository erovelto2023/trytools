import { createHmac, randomBytes } from "node:crypto";
import { dbConnect } from "../mongodb.ts";
import { LicenseWebhook } from "./models.ts";

export const LICENSE_WEBHOOK_EVENTS = [
  "license.created",
  "license.updated",
  "license.activated",
  "license.deactivated",
  "license.transferred",
  "license.revoked",
  "license.suspended",
  "license.restored",
  "license.deleted",
  "license.trial_started",
  "license.trial_converted",
  "license.trial_ended",
  "app.created",
  "app.updated",
  "app.deleted",
  "plan.created",
  "plan.updated",
  "plan.deleted",
  "settings.updated",
  "email_template.updated",
  "webhook.created",
  "webhook.updated",
  "webhook.deleted",
] as const;

export type LicenseWebhookEvent = (typeof LICENSE_WEBHOOK_EVENTS)[number];

export function newWebhookSecret(): string {
  return `whsec_${randomBytes(16).toString("hex")}`;
}

/** Sends one signed JSON request to a webhook URL. */
export async function sendLicenseWebhook(
  target: { url: string; secret: string },
  event: string,
  data: Record<string, unknown>
): Promise<{ ok: boolean; status: number }> {
  const body = JSON.stringify({ event, sentAt: new Date().toISOString(), data });
  const signature = target.secret
    ? `sha256=${createHmac("sha256", target.secret).update(body).digest("hex")}`
    : "";
  try {
    const response = await fetch(target.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "TryTools-Licensing/1.0",
        "X-TryTools-Event": event,
        ...(signature ? { "X-TryTools-Signature": signature } : {}),
      },
      body,
      signal: AbortSignal.timeout(5000),
    });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** Sends an event to every active webhook that listens for it. Never throws. */
export async function dispatchLicenseWebhooks(
  event: LicenseWebhookEvent | string,
  data: Record<string, unknown>
): Promise<void> {
  try {
    await dbConnect();
    const hooks = await LicenseWebhook.find({ active: true }).lean();
    const matching = hooks.filter(
      (hook) => !Array.isArray(hook.events) || hook.events.length === 0 || hook.events.includes(event)
    );
    await Promise.all(
      matching.map(async (hook) => {
        const result = await sendLicenseWebhook(hook, event, data);
        await LicenseWebhook.updateOne(
          { _id: hook._id },
          { $set: { lastStatus: result.status, lastAttemptAt: new Date() } }
        ).catch(() => {});
      })
    );
  } catch (error) {
    console.error("[licensing/webhooks]", error);
  }
}
