import type { Metadata } from "next";
import { dbConnect } from "@/lib/mongodb";
import { loadLicensingOverview } from "@/lib/licensing/overview";
import { formatMoney } from "@/lib/marketplace/core";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing reports" };

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(value: string): string {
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

export default async function AdminLicensingReportsPage() {
  await dbConnect();
  const data = await loadLicensingOverview();
  const { stats } = data;
  const maxActivations = Math.max(1, ...data.activationsByDay.map((day) => day.count));

  const cards = [
    { label: "MRR", value: formatMoney(stats.mrrCents, "USD"), hint: "Active subscriptions" },
    { label: "ARR", value: formatMoney(stats.arrCents, "USD"), hint: "Annual run rate" },
    { label: "Total licenses", value: stats.totalLicenses, hint: `${stats.activeLicenses} active` },
    { label: "Trials", value: `${stats.activeTrials} active`, hint: `${stats.trialConversionRate}% converted (${stats.convertedTrials} of ${stats.totalTrials})` },
    { label: "API requests", value: stats.verificationRequests, hint: `${stats.failedVerifications} failed` },
    { label: "API error rate", value: `${stats.apiErrorRate}%`, hint: "Failed calls / all calls (30 days)" },
    { label: "Installations", value: stats.activeInstallations, hint: `${stats.todayActivations} activated today` },
    { label: "Expiring soon", value: stats.expiringSoon, hint: "Active keys ending in 30 days" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Reports</h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
            License usage, activations, errors and renewals. Generated {formatDateTime(data.generatedAt)}.
          </p>
        </div>
        <a
          href="/api/admin/licensing/licenses/export"
          className="btn-primary !px-4 !py-2 text-[13px]"
          download
        >
          Export licenses CSV
        </a>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((item) => (
          <div key={item.label} className="card p-4">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{item.label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">{item.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Top apps</h2>
          {data.topApps.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] tracking-wide text-slate-500 uppercase">
                    <th className="py-2 pr-3 font-semibold">App</th>
                    <th className="py-2 pr-3 font-semibold">Product ID</th>
                    <th className="py-2 pr-3 font-semibold">Licenses</th>
                    <th className="py-2 pr-3 font-semibold">Devices</th>
                    <th className="py-2 pr-3 font-semibold">Errors</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topApps.map((app) => (
                    <tr key={app.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-semibold text-slate-800">{app.name}</td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">{app.productId || "—"}</td>
                      <td className="py-2 pr-3 text-slate-700">{app.licenseCount}</td>
                      <td className="py-2 pr-3 text-slate-700">{app.activationCount}</td>
                      <td className="py-2 pr-3 text-slate-700">{app.errors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Activations (last 14 days)</h2>
          {stats.todayActivations === 0 && data.activationsByDay.every((day) => day.count === 0) ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : null}
          <ul className="mt-3 space-y-1.5">
            {data.activationsByDay.map((day) => (
              <li key={day.date} className="flex items-center gap-2 text-[11.5px]">
                <span className="w-20 shrink-0 font-mono text-slate-500">{day.date.slice(5)}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className="block h-full rounded-full bg-brand-500"
                    style={{ width: `${Math.round((day.count / maxActivations) * 100)}%` }}
                  />
                </span>
                <span className="w-8 shrink-0 text-right font-semibold text-slate-700">{day.count}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Errors by app</h2>
          {data.errorsByApp.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.errorsByApp.map((row) => (
                <li key={row.appId} className="flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="text-slate-700">{row.appName}</span>
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200 ring-inset">
                    {row.failures} failed
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Expiring soon (30 days)</h2>
          {data.expiringSoonList.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.expiringSoonList.map((row) => (
                <li key={row.id} className="text-[12.5px]">
                  <p className="font-semibold text-slate-800">
                    {row.appName} · expires {formatDate(row.expiresAt)}
                  </p>
                  <p className="font-mono text-[11px] break-all text-slate-500">{row.key}</p>
                  <p className="text-[11.5px] text-slate-500">
                    {row.customerName || "No name"}
                    {row.customerEmail ? ` · ${row.customerEmail}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Recently expired</h2>
          {data.recentlyExpired.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.recentlyExpired.map((row) => (
                <li key={row.id} className="text-[12.5px]">
                  <p className="font-semibold text-slate-800">
                    {row.appName} · expired {formatDate(row.expiresAt)}
                  </p>
                  <p className="font-mono text-[11px] break-all text-slate-500">{row.key}</p>
                  <p className="text-[11.5px] text-slate-500">
                    {row.customerName || "No name"}
                    {row.customerEmail ? ` · ${row.customerEmail}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Near device limit</h2>
          {data.nearDeviceLimit.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.nearDeviceLimit.map((row) => (
                <li key={row.id} className="text-[12.5px]">
                  <p className="font-semibold text-slate-800">
                    {row.appName} · {row.activationsUsed} of {row.maxDevices} devices
                  </p>
                  <p className="font-mono text-[11px] break-all text-slate-500">{row.key}</p>
                  <p className="text-[11.5px] text-slate-500">
                    {row.customerName || "No name"}
                    {row.customerEmail ? ` · ${row.customerEmail}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Upcoming renewals</h2>
          {data.upcomingRenewals.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.upcomingRenewals.map((row) => (
                <li key={row.id} className="text-[12.5px]">
                  <p className="font-semibold text-slate-800">
                    {row.appName} · {formatDate(row.renewsAt)}
                  </p>
                  <p className="font-mono text-[11px] break-all text-slate-500">{row.key}</p>
                  <p className="text-[11.5px] text-slate-500">
                    {row.customerName || "No name"}
                    {row.customerEmail ? ` · ${row.customerEmail}` : ""} ·{" "}
                    {formatMoney(row.priceCents, row.currency)} / {row.interval}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Recent activity</h2>
          {data.events.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">None yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.events.slice(0, 12).map((event, index) => (
                <li key={`${event.createdAt}-${index}`} className="text-[12.5px]">
                  <p className="text-slate-800">
                    <span className="font-mono text-[11px] font-semibold text-slate-500">{event.type}</span>{" "}
                    {event.message}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {formatDateTime(event.createdAt)}
                    {event.actor ? ` · ${event.actor}` : ""}
                    {event.appName ? ` · ${event.appName}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
