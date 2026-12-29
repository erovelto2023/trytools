import type { Metadata } from "next";
import EmailsManager from "@/components/admin/licensing/EmailsManager";
import { dbConnect } from "@/lib/mongodb";
import { LicenseEmailLog, LicenseEmailTemplate } from "@/lib/licensing/models";
import { ensureLicenseEmailTemplates, sampleLicenseVars } from "@/lib/licensing/email";
import { isoRequired } from "@/lib/licensing/server";
import type { LicenseEmailLogView, LicenseEmailTemplateView } from "@/lib/licensing/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Licensing emails" };

export default async function AdminLicensingEmailsPage() {
  await dbConnect();
  const templates = await ensureLicenseEmailTemplates();
  const docs = await LicenseEmailTemplate.find({ key: { $in: templates.map((item) => item.key) } })
    .select("key updatedAt")
    .lean();
  const updatedByKey = new Map(docs.map((doc) => [String(doc.key), doc.updatedAt as Date | undefined]));

  const templateViews: LicenseEmailTemplateView[] = templates.map((template) => ({
    key: template.key,
    name: template.name,
    subject: template.subject,
    body: template.body,
    enabled: Boolean(template.enabled),
    updatedAt: updatedByKey.get(template.key)
      ? isoRequired(updatedByKey.get(template.key))
      : new Date(0).toISOString(),
  }));

  const logDocs = await LicenseEmailLog.find().sort({ createdAt: -1 }).limit(50).lean();
  const logs: LicenseEmailLogView[] = logDocs.map((log) => ({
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
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Emails</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Edit the license key delivery and trial emails. Templates use{" "}
          <code className="font-mono text-[11.5px]">{"{{variable}}"}</code> placeholders. Emails are
          sent through Resend when RESEND_API_KEY is set; otherwise they are queued in the log below.
        </p>
      </div>
      <EmailsManager initialTemplates={templateViews} initialLogs={logs} sampleVars={sampleLicenseVars()} />
    </div>
  );
}
