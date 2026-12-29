import type { Metadata } from "next";
import Link from "next/link";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { licenseView } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing customers" };

type AnyDoc = Record<string, any>;
type LicenseRow = ReturnType<typeof licenseView>;

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

type CustomerRow = {
  key: string;
  name: string;
  email: string;
  licenseCount: number;
  activeCount: number;
  trialCount: number;
  totalDevices: number;
  apps: string[];
  lastActivityAt: string;
};

export default async function AdminLicensingCustomersPage({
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
    License.find().sort({ createdAt: -1 }).limit(5000).lean() as Promise<AnyDoc[]>,
  ]);
  const appName = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "Deleted app")]));

  const groups = new Map<string, CustomerRow & { _apps: Set<string> }>();
  for (const doc of licenseDocs) {
    const view: LicenseRow = licenseView(doc as never, now);
    const email = view.customerEmail.trim().toLowerCase();
    const name = view.customerName.trim();
    if (!email && !name) continue;
    const key = email || `name:${name.toLowerCase()}`;
    const existing = groups.get(key);
    const label = appName.get(view.appId) ?? "Deleted app";
    const last = [view.lastValidatedAt, view.updatedAt]
      .filter((value): value is string => Boolean(value))
      .sort()
      .pop() ?? view.updatedAt;

    if (!existing) {
      groups.set(key, {
        key,
        name,
        email,
        licenseCount: 1,
        activeCount: view.status === "active" ? 1 : 0,
        trialCount: view.isTrial ? 1 : 0,
        totalDevices: view.activationsUsed,
        apps: [],
        lastActivityAt: last,
        _apps: new Set([label]),
      });
    } else {
      if (!existing.name && name) existing.name = name;
      existing.licenseCount += 1;
      if (view.status === "active") existing.activeCount += 1;
      if (view.isTrial) existing.trialCount += 1;
      existing.totalDevices += view.activationsUsed;
      existing._apps.add(label);
      if (last > existing.lastActivityAt) existing.lastActivityAt = last;
    }
  }

  const allCustomers: CustomerRow[] = [...groups.values()].map(({ _apps, ...row }) => ({
    ...row,
    apps: [..._apps].sort(),
  }));
  const customers = allCustomers
    .filter((row) => {
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.apps.some((name) => name.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => b.licenseCount - a.licenseCount || b.lastActivityAt.localeCompare(a.lastActivityAt));

  const stats = [
    { label: "Customers", value: allCustomers.length, hint: "With a name or email on a license" },
    {
      label: "With active licenses",
      value: allCustomers.filter((row) => row.activeCount > 0).length,
      hint: "At least one active key",
    },
    { label: "With trials", value: allCustomers.filter((row) => row.trialCount > 0).length, hint: "Trial keys issued" },
    {
      label: "Total licenses",
      value: allCustomers.reduce((sum, row) => sum + row.licenseCount, 0),
      hint: "Across all customers",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Customers</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Customers are grouped by email (or name when no email is set). Review their keys, devices
          and last license check.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((item) => (
          <div key={item.label} className="card p-4">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{item.label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">{item.hint}</p>
          </div>
        ))}
      </div>

      <section className="card p-5 sm:p-6">
        <form method="get" className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            name="q"
            defaultValue={q}
            className="field min-w-[220px] flex-1"
            placeholder="Search name, email or app…"
            aria-label="Search customers"
          />
          <button type="submit" className="btn-secondary !px-4 !py-2 text-[13px]">
            Search
          </button>
          {q && (
            <Link href="/admin/licensing/customers" className="text-[12px] font-semibold text-slate-500 hover:text-slate-800">
              Clear
            </Link>
          )}
        </form>

        <p className="mt-3 text-[12px] text-slate-500">
          Showing {customers.length} of {allCustomers.length} customers.
        </p>

        {customers.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center">
            <p className="text-sm text-slate-500">
              {allCustomers.length === 0
                ? "No customers yet. Add a customer email when you create a key."
                : "No customers match this search."}
            </p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-3 font-semibold">Customer</th>
                  <th className="py-2 pr-3 font-semibold">Apps</th>
                  <th className="py-2 pr-3 font-semibold">Licenses</th>
                  <th className="py-2 pr-3 font-semibold">Active</th>
                  <th className="py-2 pr-3 font-semibold">Trials</th>
                  <th className="py-2 pr-3 font-semibold">Devices</th>
                  <th className="py-2 pr-3 font-semibold">Last activity</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((row) => (
                  <tr key={row.key} className="border-b border-slate-100 align-top">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-800">{row.name || "No name"}</p>
                      {row.email ? (
                        <a href={`mailto:${row.email}`} className="break-all text-brand-600 hover:underline">
                          {row.email}
                        </a>
                      ) : (
                        <span className="text-slate-400">No email</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{row.apps.join(", ")}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{row.licenseCount}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.activeCount}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.trialCount}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.totalDevices}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{formatDateTime(row.lastActivityAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
