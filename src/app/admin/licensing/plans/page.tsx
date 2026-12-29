import type { Metadata } from "next";
import PlansManager, { type PlanAppOption } from "@/components/admin/licensing/PlansManager";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp, LicensePlan } from "@/lib/licensing/models";
import { planView } from "@/lib/licensing/plans";
import type { LicensePlanView } from "@/lib/licensing/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing plans" };

export default async function AdminLicensingPlansPage() {
  await dbConnect();
  const [appDocs, planDocs] = await Promise.all([
    LicenseApp.find().sort({ name: 1 }).select("name features").lean(),
    LicensePlan.find().sort({ name: 1 }).lean(),
  ]);

  const apps: PlanAppOption[] = appDocs.map((app) => ({
    id: String(app._id),
    name: String(app.name ?? "App"),
    features: Array.isArray(app.features) ? app.features.map((item) => String(item.key ?? "")) : [],
  }));
  const appNameById = new Map(apps.map((app) => [app.id, app.name]));

  const plans: LicensePlanView[] = planDocs
    .map((doc) => planView(doc as unknown as Parameters<typeof planView>[0], appNameById))
    .sort((a, b) => a.appName.localeCompare(b.appName) || a.name.localeCompare(b.name));

  return <PlansManager initialPlans={plans} apps={apps} />;
}
