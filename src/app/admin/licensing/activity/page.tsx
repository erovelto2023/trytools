import type { Metadata } from "next";
import Link from "next/link";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApiLog, LicenseApp, LicenseEvent } from "@/lib/licensing/models";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Licensing activity" };

type AnyDoc = Record<string, any>;

function formatDateTime(value: unknown): string {
  if (!value) return "—";
  const date = new Date(value as string | Date);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default async function AdminLicensingActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const type = (Array.isArray(params.type) ? params.type[0] : params.type ?? "").trim().toLowerCase();

  await dbConnect();
  const prefix = escapeRegex(type);
  const eventFilter = type ? { type: { $regex: `^${prefix}`, $options: "i" } } : {};
  const logFilter = type
    ? { $or: [{ action: { $regex: prefix, $options: "i" } }, { code: { $regex: prefix, $options: "i" } }] }
    : {};

  const [appDocs, eventDocs, logDocs] = await Promise.all([
    LicenseApp.find().select("name").lean() as Promise<AnyDoc[]>,
    LicenseEvent.find(eventFilter).sort({ createdAt: -1 }).limit(100).lean() as Promise<AnyDoc[]>,
    LicenseApiLog.find(logFilter).sort({ createdAt: -1 }).limit(100).lean() as Promise<AnyDoc[]>,
  ]);
  const appName = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "Deleted app")]));
  const nameFor = (id: unknown) => (id ? appName.get(String(id)) ?? "Deleted app" : "—");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Activity</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
          Admin actions on licenses and apps, plus the latest public API verification calls. API
          verification rows are kept for 30 days.
        </p>
      </div>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="type"
          defaultValue={type}
          className="field min-w-[220px] flex-1"
          placeholder="Filter by event type, action or code (e.g. license.revoked, activate, license_suspended)…"
          aria-label="Filter activity"
        />
        <button type="submit" className="btn-secondary !px-4 !py-2 text-[13px]">
          Filter
        </button>
        {type && (
          <Link href="/admin/licensing/activity" className="text-[12px] font-semibold text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Activity log</h2>
        <p className="mt-1 text-[12.5px] text-slate-500">Latest {eventDocs.length} admin and system events.</p>
        {eventDocs.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center">
            <p className="text-sm text-slate-500">No activity yet.</p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">Type</th>
                  <th className="py-2 pr-3 font-semibold">Actor</th>
                  <th className="py-2 pr-3 font-semibold">App</th>
                  <th className="py-2 pr-3 font-semibold">Message</th>
                </tr>
              </thead>
              <tbody>
                {eventDocs.map((event) => (
                  <tr key={String(event._id)} className="border-b border-slate-100 align-top">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{formatDateTime(event.createdAt)}</td>
                    <td className="py-2.5 pr-3">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {String(event.type ?? "")}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 break-all text-slate-600">{String(event.actor ?? "") || "—"}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{nameFor(event.appId)}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{String(event.message ?? "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">API verification log</h2>
        <p className="mt-1 text-[12.5px] text-slate-500">Latest {logDocs.length} public license API calls.</p>
        {logDocs.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center">
            <p className="text-sm text-slate-500">No API calls logged yet.</p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">Action</th>
                  <th className="py-2 pr-3 font-semibold">Result</th>
                  <th className="py-2 pr-3 font-semibold">HTTP</th>
                  <th className="py-2 pr-3 font-semibold">Code</th>
                  <th className="py-2 pr-3 font-semibold">App</th>
                  <th className="py-2 pr-3 font-semibold">Version</th>
                  <th className="py-2 pr-3 font-semibold">IP</th>
                  <th className="py-2 pr-3 font-semibold">Device</th>
                </tr>
              </thead>
              <tbody>
                {logDocs.map((log) => (
                  <tr key={String(log._id)} className="border-b border-slate-100 align-top">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{formatDateTime(log.createdAt)}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11.5px] text-slate-700">{String(log.action ?? "")}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          log.ok
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-rose-50 text-rose-700 ring-rose-200"
                        }`}
                      >
                        {log.ok ? "OK" : "Failed"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{Number(log.status) || "—"}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11.5px] text-slate-600">{String(log.code ?? "")}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{nameFor(log.appId)}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{String(log.version ?? "") || "—"}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">{String(log.ip ?? "") || "—"}</td>
                    <td className="py-2.5 pr-3 max-w-[160px] truncate font-mono text-[11px] text-slate-500" title={String(log.deviceId ?? "")}>
                      {String(log.deviceId ?? "") || "—"}
                    </td>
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
