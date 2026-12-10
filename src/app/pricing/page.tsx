import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { getCurrentUserRecord } from "@/lib/auth";
import {
  checkoutUrl,
  effectivePlan,
  PLAN_IDS,
  planBadgeClass,
  planRank,
  plans,
  type PlanId,
} from "@/lib/plans";
import { tools } from "@/lib/tools";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Free, Pro and Premium memberships for TryTools: everyday browser tools, the producer toolkit and the full AI campaign studio.",
  alternates: { canonical: "/pricing" },
};

const CARD_STYLES: Record<PlanId, string> = {
  free: "border-slate-200",
  pro: "border-brand-300 shadow-lg shadow-brand-900/5",
  premium: "border-violet-300",
};

export default async function PricingPage() {
  const viewer = await getCurrentUserRecord();
  const currentPlan = effectivePlan(viewer);
  const viewerRank = planRank(currentPlan);

  const accessMap = await getToolAccessMap();
  const includedIn = (plan: PlanId) => tools.filter((tool) => accessFor(accessMap, tool.slug).includes(plan));

  const counts: Record<PlanId, number> = {
    free: includedIn("free").length,
    pro: includedIn("pro").length,
    premium: includedIn("premium").length,
  };

  /** Tools that are new at a level, rather than already available below it. */
  const onlyAt = (plan: PlanId): number => {
    const below = PLAN_IDS.filter((id) => planRank(id) < planRank(plan));
    return tools.filter((tool) => {
      const access = accessFor(accessMap, tool.slug);
      return access.includes(plan) && !below.some((id) => access.includes(id));
    }).length;
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      <div className="text-center">
        <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">Membership</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Pick the level that fits the work
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-[14px] leading-7 text-slate-600">
          Everyday tools stay free. Pro adds the producer toolkit, and Premium unlocks the AI
          campaign and book studio. Cancel whenever you like.
        </p>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {PLAN_IDS.map((id) => {
          const plan = plans[id];
          const level = planRank(id);
          const isCurrent = Boolean(viewer) && currentPlan === id;
          const isIncluded = Boolean(viewer) && viewerRank > level;
          const url = checkoutUrl(id);

          return (
            <section
              key={id}
              className={`relative flex flex-col rounded-3xl border bg-white p-6 ${CARD_STYLES[id]} ${
                id === "pro" ? "lg:-mt-2 lg:mb-2" : ""
              }`}
            >
              {id === "pro" && (
                <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white uppercase">
                  Most popular
                </span>
              )}

              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">{plan.name}</h2>
                {viewer && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${
                      isCurrent || isIncluded ? planBadgeClass(id) : "bg-slate-50 text-slate-400 ring-slate-200"
                    }`}
                  >
                    {isCurrent ? "Current plan" : isIncluded ? "Included" : plan.name}
                  </span>
                )}
              </div>

              <p className="mt-2 text-[13px] leading-6 text-slate-500">{plan.blurb}</p>

              <p className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-semibold tracking-tight text-slate-900">
                  ${plan.price}
                </span>
                <span className="text-[12px] text-slate-400">
                  {plan.price === 0 ? "forever" : "/ month"}
                </span>
              </p>

              <ul className="mt-5 flex-1 space-y-2.5">
                {plan.highlights.map((highlight) => (
                  <li key={highlight} className="flex items-start gap-2 text-[13px] leading-5 text-slate-600">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    {highlight}
                  </li>
                ))}
                <li className="flex items-start gap-2 border-t border-slate-100 pt-3 text-[12px] leading-5 text-slate-500">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
                  {id === "free"
                    ? `${counts.free} free tools, and new ones join them as they ship.`
                    : `Opens ${counts[id]} of ${tools.length} tools today${onlyAt(id) > 0 ? ` — ${onlyAt(id)} new at this level` : ""}.`}
                </li>
              </ul>

              <div className="mt-6">
                {isCurrent ? (
                  <span className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[13px] font-semibold text-slate-500">
                    <Check className="h-4 w-4" /> Your current plan
                  </span>
                ) : isIncluded ? (
                  <span className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[13px] font-semibold text-slate-500">
                    <Check className="h-4 w-4" /> Included in your plan
                  </span>
                ) : id === "free" ? (
                  <Link href={viewer ? "/dashboard" : "/register"} className="btn-secondary w-full">
                    {viewer ? "Go to dashboard" : "Create free account"}
                  </Link>
                ) : !viewer ? (
                  <Link href={`/register?plan=${id}`} className="btn-primary w-full">
                    Create account &amp; get {plan.name} <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : url ? (
                  <a href={url} className="btn-primary w-full" rel="noreferrer">
                    Upgrade to {plan.name} <ArrowRight className="h-4 w-4" />
                  </a>
                ) : (
                  <span className="flex w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-2.5 text-center text-[12px] text-slate-500">
                    Checkout coming soon
                    {viewer?.role === "admin" && (
                      <code className="font-mono text-[10px] text-slate-400">{plan.checkoutEnv}</code>
                    )}
                  </span>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <section className="mt-12 rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-500" />
            <h2 className="text-sm font-semibold text-slate-900">What each level unlocks</h2>
          </div>
          <Link href="/tools" className="text-[12px] font-semibold text-brand-600 hover:underline">
            Browse all {tools.length} tools →
          </Link>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {PLAN_IDS.map((id) => (
            <div key={id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {plans[id].name}
              </p>
              <p className="mt-1.5 text-[20px] font-semibold tracking-tight text-slate-900">
                {counts[id]} <span className="text-[12px] font-medium text-slate-400">tools</span>
              </p>
              <p className="mt-1 text-[12px] leading-5 text-slate-500">
                {id === "free"
                  ? "Everything open to free members, across text, developer, puzzles, cards and boards."
                  : `Adds ${onlyAt(id)} tool${onlyAt(id) === 1 ? "" : "s"} that lower levels cannot open.`}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-4 text-[11px] leading-5 text-slate-400">
          The library grows every week, and new tools land in the free tier unless they are assigned to a
          membership.
        </p>
      </section>

      <p className="mt-6 text-center text-[11px] leading-5 text-slate-400">
        Payments run through ScalePay (Stripe or PayPal) and GrooveSell. Your plan activates
        automatically after checkout — sign in with the same email you used to pay.
      </p>
    </div>
  );
}
