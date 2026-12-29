import type { Metadata } from "next";
import SubscriptionsManager from "@/components/admin/licensing/SubscriptionsManager";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { licenseView } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing subscriptions" };

type AnyDoc = Record<string, any>;

export default async function AdminLicensingSubscriptionsPage() {
  await dbConnect();
  const now = new Date();
  const [appDocs, licenseDocs] = await Promise.all([
    LicenseApp.find().select("name").sort({ createdAt: -1 }).limit(200).lean() as Promise<AnyDoc[]>,
    License.find({ subscription: { $ne: null } })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean() as Promise<AnyDoc[]>,
  ]);
  const appName = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "Deleted app")]));

  const licenses = licenseDocs.map((doc) => {
    const view = licenseView(doc as never, now);
    return { ...view, appName: appName.get(view.appId) ?? "Deleted app" };
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Subscriptions</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Recurring licenses and their billing state. Marketplace renewals move the renewal date
          forward automatically.
        </p>
      </div>

      <SubscriptionsManager initial={licenses} apps={appDocs.map((app) => ({ id: String(app._id), name: String(app.name ?? "Deleted app") }))} />
    </div>
  );
}
