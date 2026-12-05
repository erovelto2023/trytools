import Link from "next/link";
import { Inbox, Mail } from "lucide-react";
import ToolRequestActions from "@/components/admin/ToolRequestActions";
import { safeDb } from "@/lib/mongodb";
import { ToolRequest } from "@/lib/models";

export const dynamic = "force-dynamic";

type SearchParams = { state?: string };

function formatWhen(value: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(value) + " UTC";
}

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { state = "all" } = await searchParams;

  const filter: Record<string, unknown> = {};
  // Requests stored before the status field existed count as new.
  if (state === "new") filter.status = { $ne: "reviewed" };
  if (state === "reviewed") filter.status = "reviewed";

  const requests = await safeDb(async () => {
    const docs = await ToolRequest.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    return docs.map((doc) => ({
      id: String(doc._id),
      toolName: doc.toolName,
      category: doc.category || "Not sure",
      details: doc.details,
      email: doc.email ?? "",
      ip: doc.ip ?? "",
      status: doc.status === "reviewed" ? ("reviewed" as const) : ("new" as const),
      createdAt: doc.createdAt ?? new Date(),
    }));
  }, []);

  const counts = await safeDb(
    async () => {
      const [total, fresh, reviewed] = await Promise.all([
        ToolRequest.countDocuments(),
        ToolRequest.countDocuments({ status: { $ne: "reviewed" } }),
        ToolRequest.countDocuments({ status: "reviewed" }),
      ]);
      return { total, fresh, reviewed };
    },
    { total: 0, fresh: 0, reviewed: 0 }
  );

  const tabs = [
    { key: "all", label: "All", count: counts.total, href: "/admin/requests" },
    { key: "new", label: "New", count: counts.fresh, href: "/admin/requests?state=new" },
    { key: "reviewed", label: "Reviewed", count: counts.reviewed, href: "/admin/requests?state=reviewed" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tool requests</h1>
          <p className="mt-1 text-sm text-slate-500">
            Ideas submitted through <span className="font-medium text-slate-700">/request-tool</span>.
          </p>
        </div>
        <Link href="/request-tool" className="btn-secondary">
          View public form
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = state === tab.key || (tab.key === "all" && state !== "new" && state !== "reviewed");
          return (
            <Link
              key={tab.key}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {tab.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {requests.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-14 text-center">
          <Inbox className="mx-auto h-7 w-7 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-800">
            {state === "new" ? "No new requests." : state === "reviewed" ? "Nothing reviewed yet." : "No requests yet."}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            New ideas from the public form will show up here.
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {requests.map((item) => (
            <li key={item.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{item.toolName}</h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      {item.category}
                    </span>
                    {item.status === "new" ? (
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-200 ring-inset">
                        New
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                        Reviewed
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{formatWhen(item.createdAt)}</p>
                </div>

                <ToolRequestActions id={item.id} toolName={item.toolName} status={item.status} />
              </div>

              <p className="mt-3 whitespace-pre-wrap text-[13px] leading-6 text-slate-700">{item.details}</p>

              <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                {item.email ? (
                  <a
                    href={`mailto:${item.email}`}
                    className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-brand-600"
                  >
                    <Mail className="h-3.5 w-3.5" /> {item.email}
                  </a>
                ) : (
                  <span>No email provided</span>
                )}
                {item.ip && <span>Submitted from {item.ip}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {counts.total > requests.length && (
        <p className="mt-4 text-[11px] text-slate-400">Showing the {requests.length} most recent requests.</p>
      )}
    </div>
  );
}
