import type { Metadata } from "next";
import Link from "next/link";
import DevicesTable from "@/components/admin/licensing/DevicesTable";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { licenseView } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing devices" };

type AnyDoc = Record<string, any>;

export default async function AdminLicensingDevicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q ?? "").trim().toLowerCase();

  await dbConnect();
  const now = new Date();
  const [appDocs, licenseDocs] = await Promise.all([
    LicenseApp.find().select("name").lean() as Promise<AnyDoc[]>,
    License.find({ "activations.0": { $exists: true } })
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean() as Promise<AnyDoc[]>,
  ]);
  const appName = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "Deleted app")]));

  const allDevices = licenseDocs.flatMap((doc) => {
    const view = licenseView(doc as never, now);
    return view.activations.map((device) => ({
      licenseId: view.id,
      key: view.key,
      appName: appName.get(view.appId) ?? "Deleted app",
      customerName: view.customerName,
      customerEmail: view.customerEmail,
      licenseStatus: view.status,
      deviceId: device.deviceId,
      deviceName: device.deviceName,
      activatedAt: device.activatedAt,
      lastSeenAt: device.lastSeenAt,
    }));
  });

  allDevices.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));

  const devices = allDevices.filter((device) => {
    if (!q) return true;
    return [device.deviceId, device.deviceName, device.key, device.customerEmail, device.customerName, device.appName].some(
      (value) => value.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Devices</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Every device seat that is active on a license key. Remove a device to free one seat for the
          customer.
        </p>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">Registered installations</h2>
            <p className="mt-1 text-[12.5px] text-slate-500">
              {allDevices.length} {allDevices.length === 1 ? "device" : "devices"} across the latest 1000 keys.
            </p>
          </div>
          <form method="get" className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              name="q"
              defaultValue={q}
              className="field w-auto min-w-[200px]"
              placeholder="Search device, key, customer…"
              aria-label="Search devices"
            />
            <button type="submit" className="btn-secondary !px-4 !py-2 text-[13px]">
              Search
            </button>
            {q && (
              <Link href="/admin/licensing/devices" className="text-[12px] font-semibold text-slate-500 hover:text-slate-800">
                Clear
              </Link>
            )}
          </form>
        </div>
        <DevicesTable initial={devices} />
      </section>
    </div>
  );
}
