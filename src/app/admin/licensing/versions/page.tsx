import type { Metadata } from "next";
import VersionsManager, {
  type VersionApp,
  type VersionLicense,
} from "@/components/admin/licensing/VersionsManager";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { licenseView } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing versions" };

type AnyDoc = Record<string, any>;

export default async function AdminLicensingVersionsPage() {
  await dbConnect();
  const [appDocs, licenseDocs] = await Promise.all([
    LicenseApp.find().sort({ createdAt: -1 }).limit(200).lean() as Promise<AnyDoc[]>,
    License.find().sort({ createdAt: -1 }).limit(500).lean() as Promise<AnyDoc[]>,
  ]);

  const appNameById = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "App")]));

  const apps: VersionApp[] = appDocs.map((app) => ({
    id: String(app._id),
    name: String(app.name ?? "App"),
    version: String(app.version ?? "1.0.0"),
    productId: String(app.productId ?? ""),
  }));

  const now = new Date();
  const initialLicenses: VersionLicense[] = licenseDocs.map((doc) => ({
    ...licenseView(doc as never, now),
    appName: appNameById.get(String(doc.appId ?? "")) ?? "Deleted app",
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Versions</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Publish the current app version and limit which app versions each license can run.
        </p>
      </div>
      <VersionsManager apps={apps} initialLicenses={initialLicenses} />
    </div>
  );
}
