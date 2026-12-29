import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  KeyRound,
  Laptop,
  Layers,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  Webhook,
} from "lucide-react";
import { loadLicensingOverview } from "@/lib/licensing/overview";
import { formatMoney } from "@/lib/marketplace/core";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Licensing overview" };

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const QUICK_ACTIONS = [
  { href: "/admin/licensing/keys", label: "Issue license keys", icon: KeyRound },
  { href: "/admin/licensing/plans", label: "Manage plans", icon: Layers },
  { href: "/admin/licensing/trials", label: "Start a trial", icon: Clock },
  { href: "/admin/licensing/webhooks", label: "Add a webhook", icon: Webhook },
  { href: "/admin/licensing/reports", label: "View reports", icon: BarChart3 },
  { href: "/admin/licensing/settings", label: "Change settings", icon: Settings },
];

export default async function AdminLicensingDashboardPage() {
  const data = await loadLicensingOverview();
  const { stats } = data;

  const cards = [
    {
      label: "Active licenses",
      value: stats.activeLicenses,
      hint: `${stats.totalLicenses} total · ${stats.lifetimeLicenses} lifetime`,
      icon: ShieldCheck,
    },
    {
      label: "Active trials",
      value: stats.activeTrials,
      hint: `${stats.trialConversionRate}% converted (${stats.convertedTrials} of ${stats.totalTrials})`,
      icon: Clock,
    },
    {
      label: "Active installations",
      value: stats.activeInstallations,
      hint: `${stats.todayActivations} activated today`,
      icon: Laptop,
    },
    {
      label: "Products",
      value: stats.totalProducts,
      hint: `${stats.expiringSoon} expiring in 30 days`,
      icon: Layers,
    },
    {
      label: "MRR",
      value: formatMoney(stats.mrrCents, "USD"),
      hint: `ARR ${formatMoney(stats.arrCents, "USD")}`,
      icon: RefreshCw,
    },
    {
      label: "Verifications",
      value: stats.verificationRequests,
      hint: `${stats.failedVerifications} failed · ${stats.apiErrorRate}% error rate`,
      icon: Activity,
    },
    {
      label: "Suspended",
      value: stats.suspendedLicenses,
      hint: `${stats.revokedLicenses} revoked · ${stats.expiredLicenses} expired`,
      icon: AlertTriangle,
    },
    {
      label: "Customers",
      value: new Set(
        data.recentActivations.map((item) => item.customerEmail).filter(Boolean)
      ).size,
      hint: "Active in the latest activations",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Overview
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
            Live numbers from the licensing API. Activity and error counts cover the latest 30
            days of verification requests.
          </p>
        </div>
        <Link href="/admin/licensing/keys" className="btn-primary !px-4 !py-2 text-[13px]">
          <Plus className="h-4 w-4" /> New license key
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((item) => (
          <div key={item.label} className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                {item.label}
              </p>
              <item.icon className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
            <p className="mt-0.5 text-[11.5px] text-slate-500">{item.hint}</p>
          </div>
        ))}
      </div>

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-slate-900">Quick actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <action.icon className="h-3.5 w-3.5 text-slate-500" />
              {action.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Top apps</h2>
          {data.topApps.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">No apps yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.topApps.map((app) => (
                <li key={app.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-slate-800">{app.name}</p>
                    <p className="truncate font-mono text-[11px] text-slate-400">
                      {app.productId || "No product id"} · v{app.version}
                    </p>
                  </div>
                  <p className="shrink-0 text-right text-[11.5px] text-slate-500">
                    <strong className="text-slate-800">{app.licenseCount}</strong> keys ·{" "}
                    <strong className="text-slate-800">{app.activationCount}</strong> devices
                    {app.errors > 0 ? ` · ${app.errors} errors` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Recent activations</h2>
          {data.recentActivations.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">No device activations yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.recentActivations.slice(0, 8).map((item, index) => (
                <li key={`${item.licenseId}-${item.deviceId}-${index}`} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-slate-800">
                      {item.deviceName || item.deviceId}
                      <span className="font-normal text-slate-500"> · {item.appName}</span>
                    </p>
                    <p className="text-[11px] text-slate-400">{formatDateTime(item.activatedAt)}</p>
                  </div>
                  <p className="mt-0.5 truncate text-[11.5px] text-slate-500">
                    {item.customerName || item.customerEmail || "No customer"} · {item.key}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Recent failed checks</h2>
          {data.recentFailedChecks.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">No failed checks in the last 30 days.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.recentFailedChecks.slice(0, 8).map((item, index) => (
                <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-slate-800">
                      {item.code}
                      <span className="font-normal text-slate-500"> · {item.action}</span>
                    </p>
                    <p className="truncate text-[11.5px] text-slate-500">
                      {item.appName || "Unknown app"}
                      {item.version ? ` · v${item.version}` : ""}
                      {item.ip ? ` · ${item.ip}` : ""}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-400">{formatDateTime(item.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Expiring soon</h2>
          {data.expiringSoonList.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">No licenses expire in the next 30 days.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.expiringSoonList.slice(0, 8).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-slate-800">
                      {item.appName}
                      <span className="font-normal text-slate-500"> · {item.plan}</span>
                    </p>
                    <p className="truncate text-[11.5px] text-slate-500">
                      {item.customerName || item.customerEmail || "No customer"} · {item.key}
                    </p>
                  </div>
                  <p className="text-[11.5px] font-semibold text-amber-700">
                    {formatDate(item.expiresAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Upcoming renewals</h2>
          {data.upcomingRenewals.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">No active subscriptions yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.upcomingRenewals.slice(0, 8).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-slate-800">
                      {item.customerName || item.customerEmail || "No customer"}
                      <span className="font-normal text-slate-500"> · {item.appName}</span>
                    </p>
                    <p className="truncate text-[11.5px] text-slate-500">{item.key}</p>
                  </div>
                  <p className="text-[11.5px] text-slate-600">
                    {item.renewsAt ? formatDate(item.renewsAt) : "—"} ·{" "}
                    {formatMoney(item.priceCents, item.currency)}/{item.interval}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
          {data.events.length === 0 ? (
            <p className="mt-3 text-[12.5px] text-slate-500">No admin activity yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {data.events.slice(0, 8).map((event, index) => (
                <li key={index} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-slate-800">{event.type}</p>
                    <p className="truncate text-[11.5px] text-slate-500">
                      {event.message || event.appName}
                      {event.actor ? ` · ${event.actor}` : ""}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-400">{formatDateTime(event.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
