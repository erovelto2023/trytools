import type { Metadata } from "next";
import FeaturesManager, {
  type FeatureApp,
  type FeaturePlanRef,
} from "@/components/admin/licensing/FeaturesManager";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp, LicensePlan } from "@/lib/licensing/models";
import { planView } from "@/lib/licensing/plans";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing features" };

type AnyDoc = Record<string, any>;

export default async function AdminLicensingFeaturesPage() {
  await dbConnect();
  const [appDocs, planDocs] = await Promise.all([
    LicenseApp.find().sort({ createdAt: -1 }).limit(200).lean() as Promise<AnyDoc[]>,
    LicensePlan.find().sort({ name: 1 }).limit(500).lean() as Promise<AnyDoc[]>,
  ]);

  const appNameById = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "App")]));

  const apps: FeatureApp[] = appDocs.map((app) => ({
    id: String(app._id),
    name: String(app.name ?? "App"),
    productId: String(app.productId ?? ""),
    version: String(app.version ?? "1.0.0"),
    features: Array.isArray(app.features)
      ? app.features.map((item: AnyDoc) => ({
          key: String(item.key ?? ""),
          name: String(item.name ?? item.key ?? ""),
          description: String(item.description ?? ""),
        }))
      : [],
  }));

  const plans: FeaturePlanRef[] = planDocs.map((doc) => {
    const view = planView(doc as never, appNameById);
    return {
      id: view.id,
      appId: view.appId,
      appName: view.appName,
      name: view.name,
      features: view.features,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Features</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Define the feature keys for each app. Plans grant features by key, and licenses can grant extra keys.
        </p>
      </div>
      <FeaturesManager apps={apps} plans={plans} />
    </div>
  );
}
