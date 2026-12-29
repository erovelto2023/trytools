import type { Metadata } from "next";
import WebhooksManager from "@/components/admin/licensing/WebhooksManager";
import { dbConnect } from "@/lib/mongodb";
import { LicenseWebhook } from "@/lib/licensing/models";
import { LICENSE_WEBHOOK_EVENTS } from "@/lib/licensing/webhooks";
import { isoRequired } from "@/lib/licensing/server";
import type { LicenseWebhookView } from "@/lib/licensing/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Licensing webhooks" };

type AnyDoc = Record<string, any>;

export default async function AdminLicensingWebhooksPage() {
  await dbConnect();
  const docs = (await LicenseWebhook.find().sort({ createdAt: -1 }).lean()) as unknown as AnyDoc[];

  const webhooks: LicenseWebhookView[] = docs.map((doc) => ({
    id: String(doc._id),
    url: String(doc.url ?? ""),
    events: Array.isArray(doc.events) ? doc.events.map(String) : [],
    secret: String(doc.secret ?? ""),
    active: Boolean(doc.active),
    lastStatus: Number(doc.lastStatus) || 0,
    lastAttemptAt: doc.lastAttemptAt ? isoRequired(doc.lastAttemptAt) : null,
    createdAt: isoRequired(doc.createdAt),
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Webhooks</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Send license events to your own server as signed JSON requests. Choose which events each
          webhook receives, or leave the list empty to receive all events.
        </p>
      </div>
      <WebhooksManager initial={webhooks} events={[...LICENSE_WEBHOOK_EVENTS]} />
    </div>
  );
}
