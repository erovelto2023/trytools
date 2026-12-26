import SettingsForm from "@/components/admin/marketplace/SettingsForm";
import { siteOrigin, stripeConfigured, stripeWebhookConfigured, testPaymentsEnabled } from "@/lib/marketplace/commerce";
import { getSettings, listAuditLogs } from "@/lib/marketplace/data";
import { emailProviderConfigured, listEmailLogs } from "@/lib/marketplace/email";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [settings, emailLogs, auditLogs] = await Promise.all([getSettings(), listEmailLogs(30), listAuditLogs(25)]);
  return (
    <SettingsForm
      initial={settings}
      payment={{
        stripe: stripeConfigured(),
        webhook: stripeWebhookConfigured(),
        resend: emailProviderConfigured(),
        testPayments: testPaymentsEnabled(),
        scale: Boolean(process.env.SCALE_WEBHOOK_SECRET?.trim()),
      }}
      webhookUrl={`${siteOrigin()}/api/marketplace/webhooks/stripe`}
      scaleWebhookUrl={`${siteOrigin()}/api/webhooks/scale`}
      emailLogs={emailLogs}
      auditLogs={auditLogs}
    />
  );
}
