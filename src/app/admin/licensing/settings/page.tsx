import type { Metadata } from "next";
import SettingsForm from "@/components/admin/licensing/SettingsForm";
import { getLicenseSettings, LICENSE_SETTING_BOUNDS } from "@/lib/licensing/settings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Licensing settings" };

export default async function AdminLicensingSettingsPage() {
  const settings = await getLicenseSettings();
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Settings</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Control how offline tokens, license checks and trials work for every app.
        </p>
      </div>
      <SettingsForm initial={settings} bounds={LICENSE_SETTING_BOUNDS} />
    </div>
  );
}
