import Link from "next/link";
import { AlertTriangle, Check, CreditCard, Webhook } from "lucide-react";
import { CopyButton } from "@/components/tools/ui";
import { safeDb } from "@/lib/mongodb";
import { BillingEvent } from "@/lib/models";
import { PLAN_IDS, planRank, plans, type PlanId } from "@/lib/plans";
import { tools } from "@/lib/tools";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Plans & billing" };

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const CONFIG_ROWS: { key: string; label: string; note: string }[] = [
  {
    key: "GROOVESELL_WEBHOOK_SECRET",
    label: "GrooveSell webhook secret",
    note: "Shared secret appended to the GrooveSell webhook URL.",
  },
  {
    key: "GROOVESELL_SIGNING_SECRET",
    label: "GrooveSell signing secret",
    note: "Optional HMAC secret if your Groove webhook signs requests.",
  },
  {
    key: "GROOVESELL_PRODUCT_PRO",
    label: "GrooveSell product ID — Pro",
    note: "One or more product IDs (comma separated) that grant Pro.",
  },
  {
    key: "GROOVESELL_PRODUCT_PREMIUM",
    label: "GrooveSell product ID — Premium",
    note: "One or more product IDs that grant Premium.",
  },
  {
    key: "SCALE_WEBHOOK_SECRET",
    label: "Scale webhook secret",
    note: "HMAC-SHA256 secret used to verify Scale signed events.",
  },
  {
    key: "SCALE_PRODUCT_PRO",
    label: "Scale product ID — Pro",
    note: "Product IDs from ScalePay that grant Pro.",
  },
  {
    key: "SCALE_PRODUCT_PREMIUM",
    label: "Scale product ID — Premium",
    note: "Product IDs from ScalePay that grant Premium.",
  },
  {
    key: "NEXT_PUBLIC_CHECKOUT_PRO_URL",
    label: "Pro checkout URL",
    note: "Where the Pro button on /pricing sends buyers.",
  },
  {
    key: "NEXT_PUBLIC_CHECKOUT_PREMIUM_URL",
    label: "Premium checkout URL",
    note: "Where the Premium button on /pricing sends buyers.",
  },
];

const PLAN_COLOURS: Record<PlanId, string> = {
  free: "border-slate-200",
  pro: "border-brand-200",
  premium: "border-violet-200",
};

export default async function AdminPlansPage() {
  const events = await safeDb(
    async () => {
      const docs = await BillingEvent.find().sort({ createdAt: -1 }).limit(15).lean();
      return docs.map((doc) => ({
        id: String(doc._id),
        provider: doc.provider,
        type: doc.type,
        email: doc.email,
        plan: doc.plan,
        status: doc.status,
        message: doc.message,
        createdAt: (doc.createdAt ?? new Date()).toISOString(),
      }));
    },
    [] as {
      id: string;
      provider: string;
      type: string;
      email: string;
      plan: PlanId | null;
      status: string;
      message: string;
      createdAt: string;
    }[]
  );

  const accessMap = await getToolAccessMap();

  const endpoints = [
    {
      name: "GrooveSell",
      url: `${siteUrl}/api/webhooks/groovesell?secret=YOUR_GROOVESELL_WEBHOOK_SECRET`,
      note: "Set this on each product under Product Funnels → product → Fulfillment → Webhooks.",
    },
    {
      name: "Scale / ScalePay",
      url: `${siteUrl}/api/webhooks/scale`,
      note: "Add as a webhook endpoint in Scale, with events signed using SCALE_WEBHOOK_SECRET.",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Plans &amp; billing</h1>
          <p className="mt-1 text-sm text-slate-500">
            Membership levels, which tools each one unlocks, and the payment wiring.
          </p>
        </div>
        <Link href="/pricing" className="btn-secondary">
          <CreditCard className="h-4 w-4" /> View public pricing
        </Link>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {PLAN_IDS.map((id) => {
          const plan = plans[id];
          const accessOf = (slug: string) => accessFor(accessMap, slug);
          const opens = tools.filter((tool) => accessOf(tool.slug).includes(id)).length;
          const onlyHere = tools.filter((tool) => {
            const allowed = accessOf(tool.slug);
            return (
              allowed.includes(id) &&
              !PLAN_IDS.some((other) => planRank(other) < planRank(id) && allowed.includes(other))
            );
          });
          return (
            <section key={id} className={`rounded-2xl border bg-white p-5 ${PLAN_COLOURS[id]}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">{plan.name}</h2>
                <span className="text-[12px] font-semibold text-slate-500">{plan.priceLabel}</span>
              </div>
              <p className="mt-1.5 text-[12px] leading-5 text-slate-500">{plan.blurb}</p>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span>{opens} tools open</span>
                <span>{plan.limits.studioProjects} studio projects</span>
                <span>{plan.limits.campaignBriefs} campaign briefs</span>
              </div>

              <p className="mt-4 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                New at this level
              </p>
              <ul className="mt-1.5 space-y-1">
                {onlyHere.length === 0 && <li className="text-[12px] text-slate-400">—</li>}
                {onlyHere.slice(0, 4).map((tool) => (
                  <li key={tool.slug} className="flex items-start gap-1.5 text-[12px] text-slate-600">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                    {tool.name}
                  </li>
                ))}
                {onlyHere.length > 4 && (
                  <li className="text-[11px] text-slate-400">+{onlyHere.length - 4} more</li>
                )}
              </ul>

              <Link
                href="/admin/tools"
                className="mt-3 inline-block text-[11px] font-semibold text-brand-600 hover:underline"
              >
                Manage tool access →
              </Link>
            </section>
          );
        })}
      </div>

      <section className="mt-8">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-800">Webhook endpoints</h2>
        </div>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {endpoints.map((endpoint) => (
            <div key={endpoint.name} className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[13px] font-semibold text-slate-900">{endpoint.name}</p>
              <p className="mt-1 text-[11px] leading-5 text-slate-500">{endpoint.note}</p>
              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <code className="block break-all font-mono text-[11px] leading-5 text-slate-700">
                  {endpoint.url}
                </code>
              </div>
              <div className="mt-2">
                <CopyButton value={endpoint.url} label="Copy URL" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-800">Configuration</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Values are read from the server environment. A missing value simply disables that part.
          </p>
        </div>
        <ul className="divide-y divide-slate-100">
          {CONFIG_ROWS.map((row) => {
            const set = Boolean(process.env[row.key]?.trim());
            return (
              <li key={row.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                    set
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                      : "bg-amber-50 text-amber-700 ring-amber-200"
                  }`}
                >
                  {set ? <Check className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                  {set ? "Set" : "Missing"}
                </span>
                <code className="font-mono text-[11px] text-slate-700">{row.key}</code>
                <span className="text-[11px] text-slate-500">{row.note}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Recent billing events</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Every webhook delivery is recorded; duplicates are ignored by event ID.
            </p>
          </div>
          <Link href="/admin/users" className="text-[11px] font-semibold text-brand-600 hover:underline">
            Manage members →
          </Link>
        </div>

        {events.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">
            No billing events yet. They appear here as soon as GrooveSell or Scale calls the webhook.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-slate-50/70 text-[10px] tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-2 font-semibold">When</th>
                  <th className="px-3 py-2 font-semibold">Provider</th>
                  <th className="px-3 py-2 font-semibold">Event</th>
                  <th className="px-3 py-2 font-semibold">Email</th>
                  <th className="px-3 py-2 font-semibold">Plan</th>
                  <th className="px-3 py-2 font-semibold">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id}>
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-400">
                      {new Date(event.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{event.provider}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{event.type}</td>
                    <td className="px-3 py-2.5 text-slate-600">{event.email || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {event.plan ? plans[event.plan].name : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${
                          event.status === "applied"
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : event.status === "pending_user"
                              ? "bg-amber-50 text-amber-700 ring-amber-200"
                              : event.status === "error"
                                ? "bg-rose-50 text-rose-700 ring-rose-200"
                                : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                        title={event.message}
                      >
                        {event.status.replace("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-6 text-[11px] leading-5 text-slate-400">
        Plan prices and product mappings are configuration, not code: change the price on the plan
        card in <code className="font-mono">src/lib/plans.ts</code> and set the product IDs above.
      </p>
    </div>
  );
}
