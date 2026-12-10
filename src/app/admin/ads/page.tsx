import Link from "next/link";
import { ArrowUpRight, Megaphone } from "lucide-react";
import AdManager from "@/components/admin/AdManager";
import { getAdSettings } from "@/lib/ads";
import { safeDb } from "@/lib/mongodb";
import { Advertisement } from "@/lib/models";
import { serializeAdvertisement } from "@/lib/serialize";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ads" };

export default async function AdminAdsPage() {
  const ads = await safeDb(async () => {
    const docs = await Advertisement.find().sort({ startDate: -1, createdAt: -1 }).lean();
    return docs.map(serializeAdvertisement);
  }, []);
  const settings = await getAdSettings();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Ads</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
            Manage direct campaigns and public ad requests. Active, paid campaigns run between their
            start and end dates and appear as floating cards or featured blog placements.
          </p>
        </div>
        <Link href="/advertise" className="btn-secondary" target="_blank">
          <Megaphone className="h-4 w-4" /> View public form <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <AdManager initialAds={ads} initialSettings={settings} />
    </div>
  );
}