import { LicensePlan, type LicensePlanDoc } from "./models.ts";
import type { LicensePlanView } from "./types.ts";

type PlanDocLike = LicensePlanDoc & { _id: unknown };

/** Combines plan features with extra license features. Keys are unique. */
export async function resolveLicenseFeatures(
  appId: string,
  planName: string,
  extra: string[] = []
): Promise<string[]> {
  let planFeatures: string[] = [];
  try {
    const plans = await LicensePlan.find({ appId }).select("name features").lean();
    const key = String(planName ?? "").trim().toLowerCase();
    const plan = plans.find((item) => String(item.name ?? "").trim().toLowerCase() === key);
    planFeatures = Array.isArray(plan?.features) ? plan!.features.map(String) : [];
  } catch (error) {
    console.error("[licensing/plans features]", error);
  }
  const out: string[] = [];
  for (const feature of [...planFeatures, ...(Array.isArray(extra) ? extra : [])]) {
    const key = String(feature ?? "").trim();
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

export async function resolvePlan(appId: string, planName: string): Promise<PlanDocLike | null> {
  const plans = (await LicensePlan.find({ appId }).lean()) as unknown as PlanDocLike[];
  const key = String(planName ?? "").trim().toLowerCase();
  return plans.find((item) => String(item.name ?? "").trim().toLowerCase() === key) ?? null;
}

export function planView(
  doc: PlanDocLike,
  appNameByAppId: Map<string, string> = new Map()
): LicensePlanView {
  const iso = (value: Date | string | null | undefined) => {
    if (!value) return new Date(0).toISOString();
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
  };
  return {
    id: String(doc._id),
    appId: String(doc.appId ?? ""),
    appName: appNameByAppId.get(String(doc.appId ?? "")) ?? "",
    name: String(doc.name ?? ""),
    description: String(doc.description ?? ""),
    priceCents: Number(doc.priceCents) || 0,
    currency: String(doc.currency ?? "USD"),
    interval: doc.interval === "month" || doc.interval === "year" || doc.interval === "lifetime" ? doc.interval : "one_time",
    features: Array.isArray(doc.features) ? doc.features.map(String) : [],
    accessDays: Number(doc.accessDays) || 0,
    maxDevices: Number(doc.maxDevices) || 0,
    isDefault: Boolean(doc.isDefault),
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt),
  };
}
