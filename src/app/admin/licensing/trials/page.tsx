import type { Metadata } from "next";
import TrialsManager, {
  type TrialAppOption,
  type TrialRow,
} from "@/components/admin/licensing/TrialsManager";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { licenseView } from "@/lib/licensing/server";
import { getLicenseSettings } from "@/lib/licensing/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing trials" };

type AnyDoc = Record<string, any>;

export default async function AdminLicensingTrialsPage() {
  await dbConnect();
  const [appDocs, trialDocs, settings] = await Promise.all([
    LicenseApp.find().sort({ createdAt: -1 }).limit(200).lean() as Promise<AnyDoc[]>,
    License.find({ isTrial: true }).sort({ createdAt: -1 }).limit(500).lean() as Promise<AnyDoc[]>,
    getLicenseSettings(),
  ]);

  const appNameById = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "App")]));
  const apps: TrialAppOption[] = appDocs.map((app) => ({
    id: String(app._id),
    name: String(app.name ?? "App"),
    defaultMaxDevices: Number(app.defaultMaxDevices) || 1,
  }));

  const now = new Date();
  const initialTrials: TrialRow[] = trialDocs.map((doc) => ({
    ...licenseView(doc as never, now),
    appName: appNameById.get(String(doc.appId ?? "")) ?? "Deleted app",
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Trials</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Start time-limited trial keys, email them to customers, and convert trials to paid licenses.
        </p>
      </div>
      <TrialsManager
        apps={apps}
        initialTrials={initialTrials}
        defaultTrialDays={settings.defaultTrialDays}
      />
    </div>
  );
}
